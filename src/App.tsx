import { useEffect, useRef, useState } from 'preact/hooks';
import { Button, Switch } from '@mantine/core';
import { MODELS, PROVIDERS } from './data';
import { FluidTank, TANK_HEIGHT, TANK_WIDTH, type FrameStats } from './fluid';

const MODEL_LEGEND = [...MODELS]
  .sort((a, b) => b.tokensPerDollar - a.tokensPerDollar)
  .map((d) => `${d.name} ${d.tokensPerDollar.toFixed(1)}M·${d.intelligence}`)
  .join(', ');

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tankRef = useRef<FluidTank | null>(null);
  const [creamRises, setCreamRises] = useState(false);
  const [running, setRunning] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [stats, setStats] = useState<FrameStats | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    const tank = new FluidTank(canvasRef.current, setStats);
    tankRef.current = tank;
    tank.start();
    return () => {
      tank.destroy();
      tankRef.current = null;
    };
  }, []);

  return (
    <main>
      <div class="card">
        <div class="title">Volumes as fluid</div>
        <div class="subtitle">
          Particle count = tokens per $1.{' '}
          {creamRises
            ? 'Density inverted: smarter models are lighter, so the cream rises and DeepSeek sinks.'
            : 'Density = intelligence, so smarter models sink and DeepSeek floats.'}{' '}
          Drag to stir.
        </div>
        <canvas ref={canvasRef} width={TANK_WIDTH} height={TANK_HEIGHT} />
        <div class="controls">
          {PROVIDERS.map((p) => (
            <span key={p.name}>
              <span style={{ color: p.color }}>■</span> {p.name}
            </span>
          ))}
          <span class="spacer" />
          <Switch
            label="Cream rises"
            checked={creamRises}
            onChange={(e: { currentTarget: HTMLInputElement }) => {
              setCreamRises(e.currentTarget.checked);
              tankRef.current?.setCreamRises(e.currentTarget.checked);
            }}
          />
          <Button variant="default" size="xs" onClick={() => tankRef.current?.stir()}>
            Stir
          </Button>
          <Button variant="default" size="xs" onClick={() => tankRef.current?.reset()}>
            Reset
          </Button>
          <Button
            variant="default"
            size="xs"
            onClick={() => {
              setRunning(!running);
              tankRef.current?.setRunning(!running);
            }}
          >
            {running ? 'Pause' : 'Play'}
          </Button>
        </div>
        <div class="footnote">
          Solver: kotsoft/liquid-layers-wasm (pvfs2d, MIT), compiled to WebAssembly.
          Models: {MODEL_LEGEND} (tokens/$1 · intelligence).{' '}
          {stats &&
            `${stats.fps} fps · ${stats.substeps} ${stats.substeps > 1 ? 'steps' : 'step'}/frame · sim ${stats.simMs.toFixed(1)} ms.`}
        </div>
      </div>
      <footer>
        <p>
          Each model's fluid volume is its hypothetical exclusive-use tokens per fee dollar on a
          3:1 uncached input/output ruler (best plan per model; Wokey median quota measurements,
          December 2026; Claude Fable capped at half of Claude Ultra's weekly pool; GPT-6.3 Astra
          on pre-3x-allowance plan averages; DeepSeek V4.1 Flash pay-as-you-go via compute.cheap at
          1.0x, no subscription subsidy; Gemini Helium omitted, quota weight unmeasured). Density
          rises exponentially with Artificial Analysis Intelligence Index v5.1 score, so smarter
          models sink — or invert it with the Cream rises switch. Shares are of summed
          exclusive-use maxima: models sharing one subscription pool cannot all realise their
          maxima at once.
        </p>
        <p>
          Fluid solver:{' '}
          <a href="https://github.com/kotsoft/liquid-layers-wasm">kotsoft/liquid-layers-wasm</a>{' '}
          (pvfs2d, MIT, by Grant Kot), compiled to WebAssembly. Source:{' '}
          <a href="https://github.com/gavmor/ai-subscription-fluid">
            github.com/gavmor/ai-subscription-fluid
          </a>
          .
        </p>
      </footer>
    </main>
  );
}
