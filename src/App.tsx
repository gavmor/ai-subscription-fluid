import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Button, Switch } from '@mantine/core';
import GUI from 'lil-gui';
import { useQueryState } from 'nuqs';
import { MODELS, PROVIDERS, spigotRadius } from './data';
import { FluidTank, TANK_HEIGHT, TANK_WIDTH, type FrameStats } from './fluid';
import { creamRisesParser, modeParser } from './searchParams';

const MODEL_LEGEND = [...MODELS]
  .sort((a, b) => b.tokensPerDollar - a.tokensPerDollar)
  .map((d) => `${d.name} ${d.tokensPerDollar.toFixed(1)}M·${d.intelligence}`)
  .join(', ');

import { ContinuousFlow } from './ContinuousFlow';

export function App() {
  const [mode, setMode] = useQueryState('mode', modeParser);
  return <>
    <nav class="mode-picker" aria-label="Visualization mode">
      <Button size="xs" variant={mode === 'tank' ? 'filled' : 'default'} aria-pressed={mode === 'tank'} onClick={() => void setMode('tank')}>Tank</Button>
      <Button size="xs" variant={mode === 'flow' ? 'filled' : 'default'} aria-pressed={mode === 'flow'} onClick={() => void setMode('flow')}>Continuous flow</Button>
    </nav>
    {mode === 'tank' ? <TankApp /> : <main><div class="card"><ContinuousFlow /></div></main>}
  </>;
}

function TankApp() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const guiRef = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const tankRef = useRef<FluidTank | null>(null);
  const [creamRises, setCreamRises] = useQueryState('cream', creamRisesParser);
  const [running, setRunning] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [stats, setStats] = useState<FrameStats | null>(null);
  // Extra dollars poured via spigots, beyond the initial $1 per model.
  const [spent, setSpent] = useState(0);
  const [lastPour, setLastPour] = useState<number | null>(null);
  const dollars = MODELS.length + spent;
  const headline = `You're looking at $${dollars} of inference`;

  useLayoutEffect(() => {
    if (!canvasRef.current) return;
    const tank = new FluidTank(canvasRef.current, setStats, creamRises);
    tankRef.current = tank;
    tank.start();
    return () => {
      tank.destroy();
      tankRef.current = null;
    };
  }, []);

  useEffect(() => {
    tankRef.current?.setCreamRises(creamRises);
  }, [creamRises]);

  useEffect(() => {
    const onChange = () => {
      const fs = document.fullscreenElement !== null;
      setFullscreen(fs);
      const tank = tankRef.current;
      if (!tank) return;
      if (fs) tank.resize(window.innerWidth, window.innerHeight);
      else tank.resize(TANK_WIDTH, TANK_HEIGHT);
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    if (!fullscreen || !guiRef.current) return;
    const gui = new GUI({ title: '$1 spigots', container: guiRef.current });
    const params = { spent, particles: 0, creamRises, running };
    gui.add(params, 'spent').name('$ spent').listen().disable();
    gui.add(params, 'particles').name('particles').listen().disable();
    // Main controls live in the menu during full screen; the page
    // control bar is hidden so nothing covers the canvas.
    const tank = gui.addFolder('Tank');
    tank
      .add(params, 'creamRises')
      .name('Cream rises')
      .onChange((value: boolean) => {
        void setCreamRises(value);
        tankRef.current?.setCreamRises(value);
        params.spent = 0;
        setSpent(0);
      });
    tank
      .add(params, 'running')
      .name('Running')
      .onChange((value: boolean) => {
        setRunning(value);
        tankRef.current?.setRunning(value);
      });
    const tankActions = {
      Stir: () => tankRef.current?.stir(),
      Reset: () => {
        tankRef.current?.reset();
        params.spent = 0;
        setSpent(0);
      },
      'Exit full screen': () => void document.exitFullscreen(),
    };
    tank.add(tankActions, 'Stir');
    tank.add(tankActions, 'Reset');
    tank.add(tankActions, 'Exit full screen');
    for (const provider of PROVIDERS) {
      const folder = gui.addFolder(provider.name);
      MODELS.forEach((model, i) => {
        if (model.provider !== provider.name) return;
        const label = `$1 ${model.name} · ${model.tokensPerDollar.toFixed(1)}M tok`;
        const actions = {
          [label]: () => {
            tankRef.current?.pourDollar(i);
            setLastPour(i);
            params.spent += 1;
            setSpent((value) => value + 1);
          },
        };
        const controller = folder.add(actions, label);
        // Show the brush size, don't say it: a disc in the provider
        // colour whose diameter tracks the nozzle radius.
        const button = controller.domElement.querySelector('button');
        if (button) {
          const d = Math.max(4, Math.min(30, spigotRadius(model) * 0.3));
          const disc = document.createElement('span');
          disc.className = 'brush-disc';
          disc.style.width = `${d}px`;
          disc.style.height = `${d}px`;
          disc.style.background = model.color;
          button.prepend(disc);
        }
      });
    }
    if (window.innerWidth < 760 || window.innerHeight < 520) gui.close();
    const timer = window.setInterval(() => {
      params.particles = tankRef.current?.particleCount ?? 0;
    }, 500);
    return () => {
      window.clearInterval(timer);
      gui.destroy();
    };
  }, [fullscreen]);

  useEffect(() => {
    document.title = headline;
  }, [headline]);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void wrapRef.current?.requestFullscreen();
  };

  return (
    <main>
      <div class="card">
        <div class="title">{headline}</div>
        <div class="subtitle">
          $1 of each of ten models to start — $3 Google, $3 OpenAI,
          $3 Anthropic, $1 compute.cheap. Particle count = tokens per $1.{' '}
          {creamRises
            ? 'Density inverted: smarter models are lighter, so the cream rises and DeepSeek sinks.'
            : 'Density = intelligence, so smarter models sink and DeepSeek floats.'}{' '}
          Drag to stir.
        </div>
        <div class="tank-wrap" ref={wrapRef}>
          <canvas ref={canvasRef} width={TANK_WIDTH} height={TANK_HEIGHT} />
          {fullscreen && <div class="fs-title">{headline}</div>}
          {fullscreen && lastPour !== null && (
            <div class="corner-nozzle" aria-hidden="true">
              <div
                class="spigot-disc"
                style={{
                  width: `${Math.max(4, Math.min(24, 2 * spigotRadius(MODELS[lastPour]) * 0.18))}px`,
                  height: `${Math.max(4, Math.min(24, 2 * spigotRadius(MODELS[lastPour]) * 0.18))}px`,
                  background: MODELS[lastPour].color,
                }}
              />
              <div class="spigot-name">{MODELS[lastPour].name}</div>
            </div>
          )}
          <div class="gui-host" ref={guiRef} />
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
              void setCreamRises(e.currentTarget.checked);
              tankRef.current?.setCreamRises(e.currentTarget.checked);
              setSpent(0);
            }}
          />
          <Button variant="default" size="xs" onClick={() => tankRef.current?.stir()}>
            Stir
          </Button>
          <Button
            variant="default"
            size="xs"
            onClick={() => {
              tankRef.current?.reset();
              setSpent(0);
            }}
          >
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
          <Button variant="default" size="xs" onClick={toggleFullscreen}>
            {fullscreen ? 'Exit full screen' : 'Full screen'}
          </Button>
          </div>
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
          models sink — or invert it with the Cream rises switch. Spigot width is API price
          alone; volume per $1 is the subscription multiple divided by that price — DeepSeek's
          nozzle is widest ($0.1641/M) but its multiple is 1.0x, so its $1 is 6.1M tokens,
          while Hydrogen's narrower nozzle delivers 15.8M in the same 1.2 seconds every
          $1 pour takes. Shares are of summed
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
