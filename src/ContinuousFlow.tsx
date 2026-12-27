import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Button } from '@mantine/core';
import { MODELS } from './data';
import { flowMetrics } from './flow';

/** A schematic, not a physical corrosion or token-throughput prediction. */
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
    let frame = 0;
    let last = 0;
    let phase = 0;
    const draw = (now: number) => {
      const v = values.current;
      if (last && v.running) phase += Math.min((now - last) / 1000, 0.05) * v.velocity * 60;
      last = now;
      ctx.clearRect(0, 0, el.width, el.height);
      const row = 44;
      MODELS.forEach((model, i) => {
        const y = 28 + i * row;
        const width = Math.min(23, Math.max(2, 7 * flowMetrics(v.rate, v.velocity).width));
        ctx.fillStyle = model.color;
        ctx.globalAlpha = 0.24;
        ctx.fillRect(145, y - width / 2, 525, width);
        ctx.globalAlpha = 0.9;
        ctx.font = '12px system-ui';
        ctx.fillText(model.name, 8, y + 4);
        for (let x = 145 + (phase % 40); x < 670; x += 40) {
          ctx.fillRect(x, y - width / 2, 16, width);
        }
        // A fixed coupon is the control surface, not an accumulated damage model.
        ctx.fillStyle = '#888';
        ctx.fillRect(405, y - 15, 8, 30);
      });
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#888';
      ctx.font = '12px system-ui';
      ctx.fillText('inlet →', 145, 486);
      ctx.fillText('control surface', 375, 486);
      ctx.fillText('→ outlet', 620, 486);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return <>
    <div class="title">Continuous flow over a control surface</div>
    <div class="subtitle">Once-through sample streams pass a fixed control surface and leave at the outlet. This schematic uses provider colours; it does not predict corrosion or represent measured flow rates.</div>
    <canvas ref={canvas} width={760} height={500} aria-label="Once-through sample streams over control surfaces" />
    <div class="controls flow-controls">
      <label>Relative flow rate: {rate.toFixed(1)}× <input type="range" min="0.5" max="2" step="0.1" value={rate} onInput={(e) => setRate(Number(e.currentTarget.value))} /></label>
      <label>Relative velocity: {velocity.toFixed(1)}× <input type="range" min="0.5" max="2" step="0.1" value={velocity} onInput={(e) => setVelocity(Number(e.currentTarget.value))} /></label>
      <Button variant="default" size="xs" onClick={() => setRunning(!running)}>{running ? 'Pause' : 'Play'}</Button>
    </div>
    <div class="footnote">Stream width scales with rate ÷ velocity; faster flow reduces residence time. The grey coupons represent identical controls. Corrosion is not modelled.</div>
  </>;
}
