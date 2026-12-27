import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Button } from '@mantine/core';
import { MODELS } from './data';
import { FLOW_OBSTACLE_RECTS, FlowSimulation, laneY } from './flowSimulation';

export function ContinuousFlow() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [rate, setRate] = useState(1);
  const [velocity, setVelocity] = useState(1);
  const [running, setRunning] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const values = useRef({ rate, velocity, running });
  values.current = { rate, velocity, running };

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
      ctx.font = '12px system-ui';
      MODELS.forEach((model, i) => {
        const y = laneY(i);
        ctx.fillStyle = model.color;
        ctx.fillText(model.name, 8, y + 4);
        ctx.fillStyle = '#888';
        for (const [x1, y1, x2, y2] of FLOW_OBSTACLE_RECTS) {
          ctx.fillRect(x1, y + y1, x2 - x1, y2 - y1);
        }
      });
      const sim = simulation.handle!;
      const count = Module._pvfs_get_particle_count!(sim);
      const pos = new Float32Array(Module.HEAPF32!.buffer, Module._pvfs_get_particle_positions!(sim), count * 2);
      const ids = new Uint8Array(Module.HEAPU8!.buffer, Module._pvfs_get_particle_material_ids!(sim), count);
      for (let i = 0; i < count; i++) {
        ctx.fillStyle = MODELS[ids[i]]?.color ?? '#888';
        ctx.fillRect(pos[2 * i] - 1, pos[2 * i + 1] - 1, 3, 3);
      }
      ctx.fillStyle = '#888';
      ctx.fillText('inlet →', 145, 486);
      ctx.fillText('control surface', 375, 486);
      ctx.fillText('→ outlet', 620, 486);
      frame = requestAnimationFrame(draw);
    };
    const start = () => {
      if (stopped) return;
      if (!Module._pvfs_new_sim) { timer = setTimeout(start, 30); return; }
      simulation = new FlowSimulation();
      frame = requestAnimationFrame(draw);
    };
    start();
    return () => { stopped = true; clearTimeout(timer); cancelAnimationFrame(frame); simulation?.destroy(); };
  }, []);

  return <>
    <div class="title">Continuous flow over a control surface</div>
    <div class="subtitle">Solver particles flow past fixed control surfaces and drain at the outlet. Provider colours distinguish samples; flow and corrosion are not measured predictions.</div>
    <canvas ref={canvas} width={760} height={500} aria-label="Once-through sample streams over control surfaces" />
    <div class="controls flow-controls">
      <label>Relative flow rate: {rate.toFixed(1)}× <input type="range" min="0.5" max="2" step="0.1" value={rate} onInput={(e) => setRate(Number(e.currentTarget.value))} /></label>
      <label>Inlet velocity: {velocity.toFixed(1)}× <input type="range" min="0.5" max="2" step="0.1" value={velocity} onInput={(e) => setVelocity(Number(e.currentTarget.value))} /></label>
      <Button variant="default" size="xs" onClick={() => setRunning(!running)}>{running ? 'Pause' : 'Play'}</Button>
    </div>
    <div class="footnote">Rate controls particle emission; velocity controls the inlet speed. Grey chip silhouettes are identical collision obstacles. Corrosion is not modelled.</div>
  </>;
}
