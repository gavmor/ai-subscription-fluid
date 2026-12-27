import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Button } from '@mantine/core';
import GUI from 'lil-gui';
import { MODELS } from './data';
import {
  FLOW_HEIGHT,
  FLOW_MAT_CASTLE,
  FLOW_MAT_FLUID,
  FLOW_MAT_GAS,
  FLOW_MAT_SLUDGE,
  FLOW_MAT_SPENT,
  FLOW_WIDTH,
  FlowSimulation,
  modelCorrosionPower,
} from './flowSimulation';

function parseHexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function packAbgr(r: number, g: number, b: number, a = 255): number {
  return (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;
}

function mixChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function paintBlock(
  buf: Uint32Array,
  bufW: number,
  bufH: number,
  cx: number,
  cy: number,
  halfLo: number,
  halfHi: number,
  px: number,
): void {
  const x0 = Math.max(0, cx - halfLo);
  const x1 = Math.min(bufW - 1, cx + halfHi);
  const y0 = Math.max(0, cy - halfLo);
  const y1 = Math.min(bufH - 1, cy + halfHi);
  for (let y = y0; y <= y1; y++) {
    const row = y * bufW;
    for (let x = x0; x <= x1; x++) buf[row + x] = px;
  }
}

export function ContinuousFlow() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const guiHost = useRef<HTMLDivElement>(null);
  const simRef = useRef<FlowSimulation | null>(null);
  const surfaceRef = useRef<{
    width: number;
    height: number;
    img: ImageData;
    buf: Uint32Array;
  } | null>(null);
  const [model, setModel] = useState(0);
  const [rate, setRate] = useState(1);
  const [velocity, setVelocity] = useState(1);
  const [resetTick, setResetTick] = useState(0);
  const [integrity, setIntegrity] = useState(100);
  const [fullscreen, setFullscreen] = useState(false);
  const [running, setRunning] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const values = useRef({ rate, velocity, running });
  values.current = { rate, velocity, running };

  const resizeCanvas = (width: number, height: number) => {
    const el = canvas.current;
    if (!el) return;
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    if (el.width !== w || el.height !== h || !surfaceRef.current) {
      el.width = w;
      el.height = h;
      const ctx = el.getContext('2d');
      if (ctx) {
        const img = ctx.createImageData(w, h);
        surfaceRef.current = { width: w, height: h, img, buf: new Uint32Array(img.data.buffer) };
      }
    }
    simRef.current?.resize(w, h);
  };

  useEffect(() => {
    const syncSize = () => {
      const fs = document.fullscreenElement === wrap.current;
      setFullscreen(fs);
      if (fs) resizeCanvas(window.innerWidth, window.innerHeight);
      else resizeCanvas(FLOW_WIDTH, FLOW_HEIGHT);
    };
    const onWindowResize = () => {
      if (document.fullscreenElement === wrap.current) {
        resizeCanvas(window.innerWidth, window.innerHeight);
      }
    };
    document.addEventListener('fullscreenchange', syncSize);
    window.addEventListener('resize', onWindowResize);
    return () => {
      document.removeEventListener('fullscreenchange', syncSize);
      window.removeEventListener('resize', onWindowResize);
    };
  }, []);

  useEffect(() => {
    if (!fullscreen || !guiHost.current) return;
    const gui = new GUI({ title: 'Flow controls', container: guiHost.current });
    const params = {
      model,
      rate,
      velocity,
      running,
      'Reset castle': () => setResetTick((t) => t + 1),
      'Exit full screen': () => void document.exitFullscreen(),
    };
    const models = Object.fromEntries(MODELS.map((item, index) => [item.name, index]));
    gui.add(params, 'model', models).name('Model').onChange((value: number) => setModel(value));
    gui.add(params, 'rate', 0.5, 2, 0.1).name('Relative flow rate').onChange((value: number) => setRate(value));
    gui.add(params, 'velocity', 0.5, 2, 0.1).name('Inlet velocity').onChange((value: number) => setVelocity(value));
    gui.add(params, 'running').name('Running').onChange((value: boolean) => setRunning(value));
    gui.add(params, 'Reset castle');
    gui.add(params, 'Exit full screen');
    if (window.innerWidth < 760 || window.innerHeight < 520) gui.close();
    return () => gui.destroy();
  }, [fullscreen]);

  useLayoutEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext('2d')!;
    const isFs = document.fullscreenElement === wrap.current;
    const initW = isFs ? window.innerWidth : FLOW_WIDTH;
    const initH = isFs ? window.innerHeight : FLOW_HEIGHT;
    resizeCanvas(initW, initH);

    const [fluidR, fluidG, fluidB] = parseHexRgb(MODELS[model].color);
    // Neutralized fluid is paler and desaturated compared to fresh acidic fluid.
    const spentR = mixChannel(fluidR, 155, 0.52);
    const spentG = mixChannel(fluidG, 160, 0.52);
    const spentB = mixChannel(fluidB, 168, 0.52);
    const spentPx = packAbgr(spentR, spentG, spentB, 215);
    const sludgePx = packAbgr(78, 72, 54, 240);

    let frame = 0, last = 0, lastHud = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let simulation: FlowSimulation | undefined;

    const draw = (now: number) => {
      if (!simulation || stopped) return;
      const surface = surfaceRef.current;
      if (!surface) return;
      const v = values.current;
      if (v.running) {
        simulation.step(
          last ? Math.min((now - last) / 1000, 0.05) : 1 / 60,
          v.rate,
          v.velocity,
        );
      }
      last = now;

      const sim = simulation.handle!;
      const count = Module._pvfs_get_particle_count!(sim);
      const pos = new Float32Array(Module.HEAPF32!.buffer, Module._pvfs_get_particle_positions!(sim), count * 2);
      const mats = new Uint8Array(Module.HEAPU8!.buffer, Module._pvfs_get_particle_material_ids!(sim), count);
      const charges = new Float32Array(Module.HEAPF32!.buffer, Module._pvfs_get_particle_charges!(sim), count);
      const flash = new Uint8Array(Module.HEAPU8!.buffer, Module._pvfs_get_particle_reaction_flash!(sim), count);

      const { width: bufW, height: bufH, img, buf } = surface;
      const sx = bufW / simulation.width;
      const sy = bufH / simulation.height;
      const scale = Math.min(sx, sy);
      const castleLo = Math.max(2, Math.round(2 * scale));
      const castleHi = Math.max(1, Math.round(1.5 * scale));
      const fluidHalf = Math.max(1, Math.round(1.25 * scale));
      const gasLo = Math.max(1, Math.round(1 * scale));
      const gasHi = Math.max(0, Math.round(0.6 * scale));

      buf.fill(0);

      // Pass 1: castle solids so active fluid and fizz paint cleanly over them.
      for (let i = 0; i < count; i++) {
        if (mats[i] !== FLOW_MAT_CASTLE) continue;
        const c = Math.max(0, Math.min(1, charges[i]));
        const f = flash[i] / 255;
        // Intact slate grey (#8e959e) -> dark pitted rust (#49362b) -> frothy reaction rim.
        let r = mixChannel(73, 142, c);
        let g = mixChannel(54, 149, c);
        let b = mixChannel(43, 158, c);
        if (f > 0.02) {
          r = mixChannel(r, 232, f * 0.72);
          g = mixChannel(g, 248, f * 0.72);
          b = mixChannel(b, 186, f * 0.72);
        }
        paintBlock(buf, bufW, bufH, (pos[2 * i] * sx) | 0, (pos[2 * i + 1] * sy) | 0, castleLo, castleHi, packAbgr(r, g, b, 255));
      }

      // Pass 2: fluid, neutralized spent fluid, and heavy sludge runoff.
      for (let i = 0; i < count; i++) {
        const m = mats[i];
        if (m === FLOW_MAT_CASTLE || m === FLOW_MAT_GAS) continue;
        const x = (pos[2 * i] * sx) | 0;
        const y = (pos[2 * i + 1] * sy) | 0;
        if (m === FLOW_MAT_SLUDGE) {
          paintBlock(buf, bufW, bufH, x, y, fluidHalf, fluidHalf, sludgePx);
        } else if (m === FLOW_MAT_SPENT) {
          paintBlock(buf, bufW, bufH, x, y, fluidHalf, fluidHalf, spentPx);
        } else if (m === FLOW_MAT_FLUID) {
          const c = Math.max(0, Math.min(1, charges[i]));
          const f = flash[i] / 255;
          let r = mixChannel(spentR, fluidR, c);
          let g = mixChannel(spentG, fluidG, c);
          let b = mixChannel(spentB, fluidB, c);
          if (f > 0.02) {
            r = mixChannel(r, 235, f * 0.65);
            g = mixChannel(g, 252, f * 0.65);
            b = mixChannel(b, 195, f * 0.65);
          }
          paintBlock(buf, bufW, bufH, x, y, fluidHalf, fluidHalf, packAbgr(r, g, b, 245));
        }
      }

      // Pass 3: buoyant fizz gas bubbles on top.
      for (let i = 0; i < count; i++) {
        if (mats[i] !== FLOW_MAT_GAS) continue;
        const c = Math.max(0, Math.min(1, charges[i]));
        const r = mixChannel(180, 238, c);
        const g = mixChannel(215, 255, c);
        const b = mixChannel(195, 232, c);
        paintBlock(buf, bufW, bufH, (pos[2 * i] * sx) | 0, (pos[2 * i + 1] * sy) | 0, gasLo, gasHi, packAbgr(r, g, b, Math.round(130 + 115 * c)));
      }

      ctx.putImageData(img, 0, 0);

      if (!lastHud || now - lastHud >= 250) {
        lastHud = now;
        setIntegrity(Math.round(simulation.getCastleIntegrity() * 100));
      }
      frame = requestAnimationFrame(draw);
    };

    const start = () => {
      if (stopped) return;
      if (!Module._pvfs_new_sim) { timer = setTimeout(start, 30); return; }
      const cur = surfaceRef.current;
      simulation = new FlowSimulation(model, cur?.width ?? FLOW_WIDTH, cur?.height ?? FLOW_HEIGHT);
      simRef.current = simulation;
      setIntegrity(100);
      frame = requestAnimationFrame(draw);
    };
    start();
    return () => {
      stopped = true;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      simulation?.destroy();
      simRef.current = null;
    };
  }, [model, resetTick]);

  const activeModel = MODELS[model];
  const power = modelCorrosionPower(activeModel.intelligence);

  return <>
    <div class="title">Continuous flow &amp; corrosion over a control surface</div>
    <div class="subtitle">
      One model at a time flows downward over the castle; corrosion power rises exponentially with intelligence ({activeModel.name}: intelligence {activeModel.intelligence}, {power.toFixed(2)}× etch power).
    </div>
    <div class="flow-wrap" ref={wrap}>
      <canvas ref={canvas} width={FLOW_WIDTH} height={FLOW_HEIGHT} aria-label="Selected model stream flowing downward and corroding a castle" />
      <div class="gui-host" ref={guiHost} />
      <div class="controls flow-controls">
        <label>Model <select value={model} onChange={(e) => setModel(Number(e.currentTarget.value))}>{MODELS.map((m, i) => <option value={i}>{m.name}</option>)}</select></label>
        <label>Relative flow rate: {rate.toFixed(1)}× <input type="range" min="0.5" max="2" step="0.1" value={rate} onInput={(e) => setRate(Number(e.currentTarget.value))} /></label>
        <label>Inlet velocity: {velocity.toFixed(1)}× <input type="range" min="0.5" max="2" step="0.1" value={velocity} onInput={(e) => setVelocity(Number(e.currentTarget.value))} /></label>
        <span>Castle: {integrity}%</span>
        <Button variant="default" size="xs" onClick={() => setResetTick((t) => t + 1)}>Reset</Button>
        <Button variant="default" size="xs" onClick={() => setRunning(!running)}>{running ? 'Pause' : 'Play'}</Button>
        <Button variant="default" size="xs" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void wrap.current?.requestFullscreen(); }}>{fullscreen ? 'Exit full screen' : 'Full screen'}</Button>
      </div>
    </div>
    <div class="footnote">
      Castle silhouette is spawned as locked, spring-welded solid particles in pvfs2d. Corrosion power follows the same 6× intelligence curve as tank density: pitted stone softens, detaches into heavy sludge runoff, and nucleates rising fizz bubbles that pop at the free surface while spent fluid neutralizes.
    </div>
  </>;
}