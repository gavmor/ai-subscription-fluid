import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Button } from '@mantine/core';
import GUI from 'lil-gui';
import { useQueryState } from 'nuqs';
import { MODELS } from './data';
import {
  CASTLE_NOZZLE_TOP,
  FLOW_HEIGHT,
  FLOW_LANES,
  FLOW_MAT_CASTLE,
  FLOW_MAT_FLUID,
  FLOW_MAT_GAS,
  FLOW_MAT_SLUDGE,
  FLOW_MAT_SPENT,
  FLOW_WIDTH,
  FlowSimulation,
  modelCorrosionPower,
} from './flowSimulation';
import { flowModelsParser, flowRateParser, flowVelocityParser } from './searchParams';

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
  clipMinX: number,
  clipMaxX: number,
  cx: number,
  cy: number,
  halfLo: number,
  halfHi: number,
  px: number,
): void {
  const x0 = Math.max(clipMinX, cx - halfLo);
  const x1 = Math.min(clipMaxX - 1, cx + halfHi);
  const y0 = Math.max(0, cy - halfLo);
  const y1 = Math.min(bufH - 1, cy + halfHi);
  for (let y = y0; y <= y1; y++) {
    const row = y * bufW;
    for (let x = x0; x <= x1; x++) buf[row + x] = px;
  }
}

interface LanePalette {
  fluidR: number;
  fluidG: number;
  fluidB: number;
  spentR: number;
  spentG: number;
  spentB: number;
  spentPx: number;
  color: string;
}

function makePalette(modelIdx: number): LanePalette {
  const color = MODELS[modelIdx].color;
  const [fluidR, fluidG, fluidB] = parseHexRgb(color);
  const spentR = mixChannel(fluidR, 155, 0.52);
  const spentG = mixChannel(fluidG, 160, 0.52);
  const spentB = mixChannel(fluidB, 168, 0.52);
  return {
    fluidR,
    fluidG,
    fluidB,
    spentR,
    spentG,
    spentB,
    spentPx: packAbgr(spentR, spentG, spentB, 215),
    color,
  };
}

export function ContinuousFlow() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const guiHost = useRef<HTMLDivElement>(null);
  const simsRef = useRef<(FlowSimulation | null)[]>([null, null, null]);
  const surfaceRef = useRef<{
    width: number;
    height: number;
    img: ImageData;
    buf: Uint32Array;
  } | null>(null);

  const [models, setModels] = useQueryState('models', flowModelsParser);
  const [rate, setRate] = useQueryState('rate', flowRateParser);
  const [velocity, setVelocity] = useQueryState('velocity', flowVelocityParser);
  const [resetTick, setResetTick] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [running, setRunning] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const values = useRef({ rate, velocity, running });
  values.current = { rate, velocity, running };

  const setLaneModel = (lane: number, value: number) => {
    void setModels((prev) => {
      const next: [number, number, number] = [...prev];
      next[lane] = value;
      return next;
    });
  };

  const resizeCanvas = (width: number, height: number) => {
    const el = canvas.current;
    if (!el) return;
    const w = Math.max(FLOW_LANES, Math.round(width));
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
    const laneW = Math.floor(w / FLOW_LANES);
    for (const sim of simsRef.current) sim?.resize(laneW, h);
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
      model0: models[0],
      model1: models[1],
      model2: models[2],
      rate,
      velocity,
      running,
      'Reset castles': () => setResetTick((t) => t + 1),
      'Exit full screen': () => void document.exitFullscreen(),
    };
    const modelOptions = Object.fromEntries(MODELS.map((item, index) => [item.name, index]));
    gui.add(params, 'model0', modelOptions).name('Model 1').onChange((value: number) => setLaneModel(0, value));
    gui.add(params, 'model1', modelOptions).name('Model 2').onChange((value: number) => setLaneModel(1, value));
    gui.add(params, 'model2', modelOptions).name('Model 3').onChange((value: number) => setLaneModel(2, value));
    gui.add(params, 'rate', 0.5, 2, 0.1).name('Relative flow rate').onChange((value: number) => void setRate(value));
    gui.add(params, 'velocity', 0.5, 2, 0.1).name('Inlet velocity').onChange((value: number) => void setVelocity(value));
    gui.add(params, 'running').name('Running').onChange((value: boolean) => setRunning(value));
    gui.add(params, 'Reset castles');
    gui.add(params, 'Exit full screen');
    if (window.innerWidth < 760 || window.innerHeight < 520) gui.close();
    return () => gui.destroy();
  }, [fullscreen]);

  const [m0, m1, m2] = models;

  useLayoutEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext('2d')!;
    const isFs = document.fullscreenElement === wrap.current;
    const initW = isFs ? window.innerWidth : FLOW_WIDTH;
    const initH = isFs ? window.innerHeight : FLOW_HEIGHT;
    resizeCanvas(initW, initH);

    const laneModels: readonly number[] = [m0, m1, m2];
    const palettes = laneModels.map(makePalette);
    const sludgePx = packAbgr(78, 72, 54, 240);
    const integrities = [100, 100, 100];

    let frame = 0, last = 0, lastHud = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let simulations: FlowSimulation[] = [];

    const draw = (now: number) => {
      if (simulations.length !== FLOW_LANES || stopped) return;
      const surface = surfaceRef.current;
      if (!surface) return;
      const v = values.current;
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
      last = now;

      const { width: bufW, height: bufH, img, buf } = surface;
      buf.fill(0);

      const updateHud = !lastHud || now - lastHud >= 250;
      if (updateHud) lastHud = now;

      for (let lane = 0; lane < FLOW_LANES; lane++) {
        const simulation = simulations[lane];
        if (v.running) simulation.step(dt, v.rate, v.velocity);
        if (updateHud) integrities[lane] = Math.round(simulation.getCastleIntegrity() * 100);

        const sim = simulation.handle!;
        const count = Module._pvfs_get_particle_count!(sim);
        const pos = new Float32Array(Module.HEAPF32!.buffer, Module._pvfs_get_particle_positions!(sim), count * 2);
        const mats = new Uint8Array(Module.HEAPU8!.buffer, Module._pvfs_get_particle_material_ids!(sim), count);
        const charges = new Float32Array(Module.HEAPF32!.buffer, Module._pvfs_get_particle_charges!(sim), count);
        const flash = new Uint8Array(Module.HEAPU8!.buffer, Module._pvfs_get_particle_reaction_flash!(sim), count);

        const xStart = Math.floor((lane * bufW) / FLOW_LANES);
        const xEnd = Math.floor(((lane + 1) * bufW) / FLOW_LANES);
        const laneW = xEnd - xStart;
        // 1:1 screen pixels centered in the lane (no stretching).
        const offsetX = xStart + Math.floor((laneW - simulation.width) / 2);
        const pal = palettes[lane];

        // Pass 1: castle solids (crisp 4x4 stone blocks)
        for (let i = 0; i < count; i++) {
          if (mats[i] !== FLOW_MAT_CASTLE) continue;
          const c = Math.max(0, Math.min(1, charges[i]));
          const f = flash[i] / 255;
          let r = mixChannel(73, 142, c);
          let g = mixChannel(54, 149, c);
          let b = mixChannel(43, 158, c);
          if (f > 0.02) {
            r = mixChannel(r, 232, f * 0.72);
            g = mixChannel(g, 248, f * 0.72);
            b = mixChannel(b, 186, f * 0.72);
          }
          paintBlock(buf, bufW, bufH, xStart, xEnd, offsetX + (pos[2 * i] | 0), pos[2 * i + 1] | 0, 2, 1, packAbgr(r, g, b, 255));
        }

        // Pass 2: active fluid, neutralized spent fluid, and heavy sludge (3x3 drops)
        for (let i = 0; i < count; i++) {
          const m = mats[i];
          if (m === FLOW_MAT_CASTLE || m === FLOW_MAT_GAS) continue;
          const x = offsetX + (pos[2 * i] | 0);
          const y = pos[2 * i + 1] | 0;
          if (m === FLOW_MAT_SLUDGE) {
            paintBlock(buf, bufW, bufH, xStart, xEnd, x, y, 1, 1, sludgePx);
          } else if (m === FLOW_MAT_SPENT) {
            paintBlock(buf, bufW, bufH, xStart, xEnd, x, y, 1, 1, pal.spentPx);
          } else if (m === FLOW_MAT_FLUID) {
            const c = Math.max(0, Math.min(1, charges[i]));
            const f = flash[i] / 255;
            let r = mixChannel(pal.spentR, pal.fluidR, c);
            let g = mixChannel(pal.spentG, pal.fluidG, c);
            let b = mixChannel(pal.spentB, pal.fluidB, c);
            if (f > 0.02) {
              r = mixChannel(r, 235, f * 0.65);
              g = mixChannel(g, 252, f * 0.65);
              b = mixChannel(b, 195, f * 0.65);
            }
            paintBlock(buf, bufW, bufH, xStart, xEnd, x, y, 1, 1, packAbgr(r, g, b, 245));
          }
        }

        // Pass 3: buoyant fizz gas bubbles on top (2x2)
        for (let i = 0; i < count; i++) {
          if (mats[i] !== FLOW_MAT_GAS) continue;
          const c = Math.max(0, Math.min(1, charges[i]));
          const r = mixChannel(180, 238, c);
          const g = mixChannel(215, 255, c);
          const b = mixChannel(195, 232, c);
          paintBlock(buf, bufW, bufH, xStart, xEnd, offsetX + (pos[2 * i] | 0), pos[2 * i + 1] | 0, 1, 0, packAbgr(r, g, b, Math.round(130 + 115 * c)));
        }
      }

      ctx.putImageData(img, 0, 0);

      // Lane dividers, per-lane headers, quota/cooldown gauges, and nozzle lips
      const fontSize = Math.max(11, Math.min(14, Math.round(bufW / 72)));
      const subFontSize = Math.max(10, fontSize - 2);
      const statusFontSize = Math.max(9, fontSize - 2);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (let lane = 0; lane < FLOW_LANES; lane++) {
        const xStart = Math.floor((lane * bufW) / FLOW_LANES);
        const xEnd = Math.floor(((lane + 1) * bufW) / FLOW_LANES);
        const laneW = xEnd - xStart;
        if (lane > 0) {
          ctx.fillStyle = 'rgba(136, 136, 136, 0.28)';
          ctx.fillRect(xStart, 0, 1, bufH);
        }
        const mod = MODELS[laneModels[lane]];
        const pwr = modelCorrosionPower(mod.intelligence);
        const quota = simulations[lane].getQuotaStatus();
        const cx = (xStart + xEnd) / 2;

        // Line 1: Model name + plan
        ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
        ctx.fillStyle = mod.color;
        ctx.fillText(`${mod.name} · ${mod.plan}`, cx, 6);

        // Line 2: Intelligence, corrosion multiplier, remaining castle integrity
        ctx.font = `500 ${subFontSize}px system-ui, -apple-system, sans-serif`;
        ctx.fillStyle = 'rgba(128, 128, 128, 0.92)';
        const line2Y = 8 + fontSize;
        ctx.fillText(`intel ${mod.intelligence} · ${pwr.toFixed(2)}× · castle ${integrities[lane]}%`, cx, line2Y);

        // Quota / cooldown progress bar
        const barW = Math.min(156, Math.max(88, laneW - 56));
        const barH = 5;
        const barX = Math.round(cx - barW / 2);
        const barY = line2Y + subFontSize + 5;
        ctx.fillStyle = 'rgba(128, 128, 128, 0.22)';
        ctx.fillRect(barX, barY, barW, barH);
        const fillW = Math.round(barW * quota.barFraction);
        const isCooldown = quota.state === 'cooldown';
        ctx.fillStyle = isCooldown ? '#d97706' : mod.color;
        if (fillW > 0) ctx.fillRect(barX, barY, fillW, barH);

        // Status label
        ctx.font = `600 ${statusFontSize}px system-ui, -apple-system, sans-serif`;
        const statusY = barY + barH + 3;
        if (quota.state === 'payg') {
          ctx.fillStyle = mod.color;
          ctx.fillText('PAYG · NO CAP', cx, statusY);
        } else if (quota.state === 'pouring') {
          ctx.fillStyle = mod.color;
          ctx.fillText(`POURING · ${Math.round(quota.barFraction * 100)}%`, cx, statusY);
        } else {
          ctx.fillStyle = '#d97706';
          ctx.fillText(`COOLDOWN ${quota.cooldownRemaining.toFixed(1)}s`, cx, statusY);
        }

        // Nozzle aperture right above particle spawn
        const nozzleW = 70;
        const nozzleX = Math.round(cx - nozzleW / 2);
        const nozzleY = CASTLE_NOZZLE_TOP - 6;
        if (isCooldown) {
          ctx.strokeStyle = 'rgba(128, 128, 128, 0.42)';
          ctx.lineWidth = 1;
          ctx.strokeRect(nozzleX + 0.5, nozzleY + 0.5, nozzleW - 1, 3);
        } else {
          ctx.fillStyle = mod.color;
          ctx.fillRect(nozzleX, nozzleY, nozzleW, 4);
        }
      }

      frame = requestAnimationFrame(draw);
    };

    const start = () => {
      if (stopped) return;
      if (!Module._pvfs_new_sim) { timer = setTimeout(start, 30); return; }
      const cur = surfaceRef.current;
      const w = cur?.width ?? FLOW_WIDTH;
      const h = cur?.height ?? FLOW_HEIGHT;
      const laneW = Math.floor(w / FLOW_LANES);
      simulations = laneModels.map((idx) => new FlowSimulation(idx, laneW, h));
      simsRef.current = simulations;
      frame = requestAnimationFrame(draw);
    };
    start();
    return () => {
      stopped = true;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      for (const s of simulations) s.destroy();
      simsRef.current = [null, null, null];
    };
  }, [m0, m1, m2, resetTick]);

  return <>
    <div class="title">Usage quotas &amp; corrosion over three control surfaces</div>
    <div class="subtitle">
      Three models pour their per-dollar quota side-by-side over identical castles: subscriptions burst until capped then cool down, pay-as-you-go streams steadily, and corrosion power rises exponentially with intelligence.
    </div>
    <div class="flow-wrap" ref={wrap}>
      <canvas ref={canvas} width={FLOW_WIDTH} height={FLOW_HEIGHT} aria-label="Three model streams pouring under usage quotas and corroding identical castles" />
      <div class="gui-host" ref={guiHost} />
      <div class="controls flow-controls">
        {[0, 1, 2].map((lane) => (
          <label key={lane}>
            Model {lane + 1}{' '}
            <select value={models[lane]} onChange={(e) => setLaneModel(lane, Number(e.currentTarget.value))}>
              {MODELS.map((m, i) => <option key={m.name} value={i}>{m.name}</option>)}
            </select>
          </label>
        ))}
        <label>Relative flow rate: {rate.toFixed(1)}× <input type="range" min="0.5" max="2" step="0.1" value={rate} onInput={(e) => void setRate(Number(e.currentTarget.value))} /></label>
        <label>Inlet velocity: {velocity.toFixed(1)}× <input type="range" min="0.5" max="2" step="0.1" value={velocity} onInput={(e) => void setVelocity(Number(e.currentTarget.value))} /></label>
        <Button variant="default" size="xs" onClick={() => setResetTick((t) => t + 1)}>Reset</Button>
        <Button variant="default" size="xs" onClick={() => setRunning(!running)}>{running ? 'Pause' : 'Play'}</Button>
        <Button variant="default" size="xs" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void wrap.current?.requestFullscreen(); }}>{fullscreen ? 'Exit full screen' : 'Full screen'}</Button>
      </div>
    </div>
    <div class="footnote">
      Each castle is spawned as locked, spring-welded solid particles in pvfs2d. Subscription lanes burst their per-dollar token quota (treemap_deepseek.csv) at equal peak speed and then enter cooldown until the next window; pay-as-you-go (DeepSeek) pours steadily with no cap. Corrosion power follows the same 6× intelligence curve as tank density: pitted stone softens, detaches into heavy sludge runoff, and nucleates rising fizz bubbles.
    </div>
  </>;
}