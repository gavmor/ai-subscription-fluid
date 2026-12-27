import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Button } from '@mantine/core';
import GUI from 'lil-gui';
import { MODELS } from './data';
import { FLOW_HEIGHT, FLOW_OBSTACLE_RECTS, FLOW_WIDTH, FlowSimulation } from './flowSimulation';

export function ContinuousFlow() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const guiHost = useRef<HTMLDivElement>(null);
  const [model, setModel] = useState(0);
  const [rate, setRate] = useState(1);
  const [velocity, setVelocity] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [running, setRunning] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const values = useRef({ rate, velocity, running });
  values.current = { rate, velocity, running };

  useEffect(() => {
    const change = () => setFullscreen(document.fullscreenElement === wrap.current);
    document.addEventListener('fullscreenchange', change);
    return () => document.removeEventListener('fullscreenchange', change);
  }, []);

  useEffect(() => {
    if (!fullscreen || !guiHost.current) return;
    const gui = new GUI({ title: 'Flow controls', container: guiHost.current });
    const params = { model, rate, velocity, running, 'Exit full screen': () => void document.exitFullscreen() };
    const models = Object.fromEntries(MODELS.map((item, index) => [item.name, index]));
    gui.add(params, 'model', models).name('Model').onChange((value: number) => setModel(value));
    gui.add(params, 'rate', 0.5, 2, 0.1).name('Relative flow rate').onChange((value: number) => setRate(value));
    gui.add(params, 'velocity', 0.5, 2, 0.1).name('Inlet velocity').onChange((value: number) => setVelocity(value));
    gui.add(params, 'running').name('Running').onChange((value: boolean) => setRunning(value));
    gui.add(params, 'Exit full screen');
    if (window.innerWidth < 760 || window.innerHeight < 520) gui.close();
    return () => gui.destroy();
  }, [fullscreen]);

  useLayoutEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext('2d')!;
    let frame = 0, last = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let simulation: FlowSimulation | undefined;
    const draw = (now: number) => {
      if (!simulation || stopped) return;
      const v = values.current;
      if (v.running) simulation.step(last ? Math.min((now - last) / 1000, 0.05) : 1 / 60, v.rate, v.velocity);
      last = now;
      ctx.clearRect(0, 0, el.width, el.height);
      ctx.fillStyle = '#888';
      for (const [x1, y1, x2, y2] of FLOW_OBSTACLE_RECTS) ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
      const sim = simulation.handle!;
      const count = Module._pvfs_get_particle_count!(sim);
      const pos = new Float32Array(Module.HEAPF32!.buffer, Module._pvfs_get_particle_positions!(sim), count * 2);
      ctx.fillStyle = MODELS[model].color;
      for (let i = 0; i < count; i++) ctx.fillRect(pos[2 * i] - 1, pos[2 * i + 1] - 1, 3, 3);
      frame = requestAnimationFrame(draw);
    };
    const start = () => {
      if (stopped) return;
      if (!Module._pvfs_new_sim) { timer = setTimeout(start, 30); return; }
      simulation = new FlowSimulation(model);
      frame = requestAnimationFrame(draw);
    };
    start();
    return () => { stopped = true; clearTimeout(timer); cancelAnimationFrame(frame); simulation?.destroy(); };
  }, [model]);

  return <>
    <div class="title">Continuous flow over a control surface</div>
    <div class="subtitle">One model at a time flows downward over the castle. Switching models resets the stream; flow and corrosion are not measured predictions.</div>
    <div class="flow-wrap" ref={wrap}>
      <canvas ref={canvas} width={FLOW_WIDTH} height={FLOW_HEIGHT} aria-label="Selected model stream flowing downward over a castle" />
      <div class="gui-host" ref={guiHost} />
      <div class="controls flow-controls">
        <label>Model <select value={model} onChange={(e) => setModel(Number(e.currentTarget.value))}>{MODELS.map((m, i) => <option value={i}>{m.name}</option>)}</select></label>
        <label>Relative flow rate: {rate.toFixed(1)}× <input type="range" min="0.5" max="2" step="0.1" value={rate} onInput={(e) => setRate(Number(e.currentTarget.value))} /></label>
        <label>Inlet velocity: {velocity.toFixed(1)}× <input type="range" min="0.5" max="2" step="0.1" value={velocity} onInput={(e) => setVelocity(Number(e.currentTarget.value))} /></label>
        <Button variant="default" size="xs" onClick={() => setRunning(!running)}>{running ? 'Pause' : 'Play'}</Button>
        <Button variant="default" size="xs" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void wrap.current?.requestFullscreen(); }}>{fullscreen ? 'Exit full screen' : 'Full screen'}</Button>
      </div>
    </div>
    <div class="footnote">Rate controls particle emission; velocity controls inlet speed. The grey castle is a pixel approximation of the supplied silhouette, used for both drawing and collisions. Corrosion is not modelled.</div>
  </>;
}