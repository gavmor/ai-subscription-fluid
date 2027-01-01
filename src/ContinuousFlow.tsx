import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import {
  Badge,
  Button,
  CloseButton,
  Divider,
  Group,
  NativeSelect,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Slider,
  Stack,
  Switch,
  Text,
} from '@mantine/core';
import GUI from 'lil-gui';
import { useQueryState } from 'nuqs';
import { MODELS, PROVIDERS, defaultAllocation, modelColor, modelRgb, type Allocation, type Budget } from './data';
import {
  CASTLE_NOZZLE_TOP,
  COMPOSITION_BY_ID,
  COMPOSITION_PRESETS,
  FLOW_BRUSH_RADIUS,
  FLOW_HEIGHT,
  FLOW_MAT_FLUID,
  FLOW_MAT_GAS,
  FLOW_MAT_SLUDGE,
  FLOW_MAT_SPENT,
  FLOW_WIDTH,
  FlowSimulation,
  MAX_FLOW_LANES,
  MIN_FLOW_LANES,
  OBSTACLE_BY_ID,
  OBSTACLE_MATERIALS,
  OBSTACLE_PRESETS,
  planLane,
  type PlanLane,
  obstacleMaterialShares,
  type CompositionId,
  type FlowBrushMode,
  type ObstacleId,
  type ObstacleMaterialSpec,
  type QuotaStatus,
} from './flowSimulation';
import {
  compositionParser,
  flowBrushParser,
  flowPlansParser,
  flowVelocityParser,
  obstacleParser,
} from './searchParams';

const SOLID_SPEC_BY_MAT: (ObstacleMaterialSpec | undefined)[] = [];
for (const spec of OBSTACLE_MATERIALS) SOLID_SPEC_BY_MAT[spec.id] = spec;

const PROVIDER_NAMES = PROVIDERS.map((p) => p.name);
const planSelectData = (budget: Budget, allocation: Allocation) => PROVIDER_NAMES.map((name) => ({
  value: name,
  label: `${name} (${planLane(name, budget, allocation).plan})`,
}));

const COMPOSITION_SELECT_DATA = COMPOSITION_PRESETS.map((p) => ({
  value: p.id,
  label: p.label,
}));

const BRUSH_OPTIONS: { value: FlowBrushMode; label: string }[] = [
  { value: 'focus', label: 'Focus (aim)' },
  { value: 'stir', label: 'Stir (drag)' },
  { value: 'compact', label: 'Compact (/clear)' },
];

const BRUSH_HINTS: Record<FlowBrushMode, string> = {
  focus: 'Hold & drag on the canvas to bend falling streams onto a load-bearing joint or weak seam.',
  stir: 'Swipe through pooled fluid to sweep and splash it across cavities or baffles.',
  compact: 'Swipe to vacuum spent fluid & sludge clogging a pit without touching fresh fluid or rock.',
};

const LANE_PRESETS: readonly { label: string; plans: readonly string[] }[] = [
  { label: 'Solo (Google)', plans: ['Google'] },
  { label: 'Duel', plans: ['compute.cheap', 'OpenAI'] },
  { label: 'Default', plans: ['compute.cheap', 'Google', 'OpenAI'] },
  { label: 'Frontier', plans: ['Google', 'OpenAI', 'Anthropic'] },
  { label: 'All plans', plans: ['Google', 'OpenAI', 'Anthropic', 'compute.cheap', 'Mistral', 'Ollama Cloud'] },
];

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

function paintNozzleLip(
  buf: Uint32Array,
  bufW: number,
  bufH: number,
  clipMinX: number,
  clipMaxX: number,
  cx: number,
  isCooldown: boolean,
  activePx: number,
  closedPx: number,
): void {
  const x0 = Math.max(clipMinX, cx - 35);
  const x1 = Math.min(clipMaxX - 1, cx + 34);
  const y0 = Math.max(0, CASTLE_NOZZLE_TOP - 6);
  const y1 = Math.min(bufH - 1, CASTLE_NOZZLE_TOP - 3);
  if (x0 > x1 || y0 > y1) return;
  for (let y = y0; y <= y1; y++) {
    const row = y * bufW;
    if (!isCooldown) {
      for (let x = x0; x <= x1; x++) buf[row + x] = activePx;
    } else if (y === y0 || y === y1) {
      for (let x = x0; x <= x1; x++) buf[row + x] = closedPx;
    } else {
      buf[row + x0] = closedPx;
      buf[row + x1] = closedPx;
    }
  }
}

interface LanePalette {
  fluidR: number;
  fluidG: number;
  fluidB: number;
  spentR: number;
  spentG: number;
  spentB: number;
  activePx: number;
  spentPx: number;
  color: string;
}

interface LaneHud {
  integrity: number;
  collapsed: number;
  quota: QuotaStatus;
}

interface BrushPointer {
  active: boolean;
  lane: number;
  simX: number;
  simY: number;
  vx: number;
  vy: number;
  /** CSS percentage position inside a lane box for the DOM reticle overlay. */
  pctX: number;
  pctY: number;
  /** Visual diameter in % of lane width for the DOM reticle overlay. */
  diamPctW: number;
  diamPctH: number;
}

function initialLaneHuds(lanes: readonly unknown[]): LaneHud[] {
  return lanes.map(() => ({
    integrity: 100,
    collapsed: 0,
    quota: {
      state: 'pouring',
      sessionFraction: 1,
      weekFraction: 1,
      cooldownRemaining: 0,
      session: 1,
      week: 1,
      emittedTotal: 0,
    },
  }));
}

function makePalette(lane: PlanLane): LanePalette {
  const total = lane.totalTokens || 1;
  const [fluidR, fluidG, fluidB] = [0, 1, 2].map((ch) =>
    Math.round(lane.mix.reduce((sum, e) => sum + (e.tokens / total) * modelRgb(MODELS[e.index])[ch], 0)),
  );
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
    activePx: packAbgr(fluidR, fluidG, fluidB, 240),
    spentPx: packAbgr(spentR, spentG, spentB, 215),
    color: MODELS[lane.mix[0]?.index ?? 0].color,
  };
}


const THUMB_COLORS: Record<string, string> = { S: '#e3cb9d', '#': '#949ca8', B: '#3b4554' };

function ObstacleThumb({ grid }: { grid: readonly string[] }) {
  const cells: { x: number; y: number; fill: string }[] = [];
  grid.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (THUMB_COLORS[ch]) cells.push({ x, y, fill: THUMB_COLORS[ch] });
    });
  });
  return (
    <svg viewBox="0 0 32 42" width="30" height="40" aria-hidden="true">
      {cells.map((c, i) => (
        <rect key={i} x={c.x} y={c.y} width="1.05" height="1.05" fill={c.fill} />
      ))}
    </svg>
  );
}

export interface ContinuousFlowProps {
  /** Coordinated viewport visibility flag so Experiment I and II never run simultaneously. */
  viewportActive?: boolean;
  /** Reports this experiment's visible intersection ratio [0, 1] to the page coordinator. */
  onVisibilityRatio?: (ratio: number) => void;
  budget?: Budget;
  allocation?: Allocation;
  intelMode?: string;
}

const OBSERVER_THRESHOLDS = [0, 0.1, 0.25, 0.5, 0.75, 1];

export function ContinuousFlow({ viewportActive = true, onVisibilityRatio, budget = 20, allocation = defaultAllocation(), intelMode = 'metalog' }: ContinuousFlowProps = {}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const guiHost = useRef<HTMLDivElement>(null);
  const simsRef = useRef<(FlowSimulation | null)[]>([]);
  const hudMetaRefs = useRef<(HTMLDivElement | null)[]>([]);
  const hudSessionFillRefs = useRef<(HTMLDivElement | null)[]>([]);
  const hudWeekFillRefs = useRef<(HTMLDivElement | null)[]>([]);
  const hudStatusRefs = useRef<(HTMLDivElement | null)[]>([]);
  const ringRefs = useRef<(HTMLDivElement | null)[]>([]);
  const statsRef = useRef<HTMLSpanElement>(null);
  const surfaceRef = useRef<{
    width: number;
    height: number;
    img: ImageData;
    buf: Uint32Array;
  } | null>(null);
  const pointerRef = useRef<BrushPointer>({
    active: false,
    lane: 0,
    simX: 0,
    simY: 0,
    vx: 0,
    vy: 0,
    pctX: 50,
    pctY: 50,
    diamPctW: 35,
    diamPctH: 20,
  });

  const [plans, setPlans] = useQueryState('plans', flowPlansParser);
  const [obstacle, setObstacle] = useQueryState('obstacle', obstacleParser);
  const [composition, setComposition] = useQueryState('composition', compositionParser);
  const [brush, setBrush] = useQueryState('brush', flowBrushParser);
  const [mirrorBrush, setMirrorBrush] = useState(true);
  const [velocity, setVelocity] = useQueryState('velocity', flowVelocityParser);
  const [resetTick, setResetTick] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [running, setRunning] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const inViewportRef = useRef(true);
  const laneCount = Math.max(MIN_FLOW_LANES, Math.min(MAX_FLOW_LANES, plans.length));
  const plansKey = plans.join(',');
  const values = useRef({ velocity, running, fullscreen, brush, mirrorBrush, viewportActive, laneCount });
  values.current = { velocity, running, fullscreen, brush, mirrorBrush, viewportActive, laneCount };

  const syncReticleDom = (ptr: BrushPointer) => {
    const v = values.current;
    const count = v.laneCount;
    for (let lane = 0; lane < count; lane++) {
      const el = ringRefs.current[lane];
      if (!el) continue;
      if (!ptr.active || (!v.mirrorBrush && ptr.lane !== lane)) {
        el.style.display = 'none';
        continue;
      }
      el.style.display = 'block';
      el.className = `flow-brush-ring mode-${v.brush}${ptr.lane !== lane ? ' is-mirrored' : ''}`;
      el.style.left = `${ptr.pctX.toFixed(2)}%`;
      el.style.top = `${ptr.pctY.toFixed(2)}%`;
      el.style.width = `${ptr.diamPctW.toFixed(2)}%`;
      el.style.height = `${ptr.diamPctH.toFixed(2)}%`;
    }
  };

  useEffect(() => {
    const el = wrap.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        const ratio = entry?.isIntersecting ? entry.intersectionRatio : 0;
        inViewportRef.current = ratio > 0;
        onVisibilityRatio?.(ratio);
      },
      { threshold: OBSERVER_THRESHOLDS },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [onVisibilityRatio]);

  const setLanePlan = (lane: number, value: string) => {
    setPlans((prev) => {
      const next = [...prev];
      if (lane >= 0 && lane < next.length) next[lane] = value;
      return next;
    });
  };

  const addLane = () => {
    setPlans((prev) => {
      if (prev.length >= MAX_FLOW_LANES) return prev;
      const used = new Set(prev);
      const next = PROVIDER_NAMES.find((name) => !used.has(name));
      return [...prev, next ?? PROVIDER_NAMES[prev.length % PROVIDER_NAMES.length]];
    });
  };

  const removeLane = (lane: number) => {
    setPlans((prev) => {
      if (prev.length <= MIN_FLOW_LANES) return prev;
      return prev.filter((_, i) => i !== lane);
    });
  };

  const updatePointerFromEvent = (e: PointerEvent, isDown: boolean) => {
    const el = canvas.current;
    const surface = surfaceRef.current;
    if (!el || !surface) return;
    const rect = el.getBoundingClientRect();
    if (!(rect.width > 0) || !(rect.height > 0)) return;
    const count = Math.max(1, values.current.laneCount);
    const bufX = ((e.clientX - rect.left) / rect.width) * surface.width;
    const bufY = ((e.clientY - rect.top) / rect.height) * surface.height;
    const lane = Math.max(0, Math.min(count - 1, Math.floor((bufX / surface.width) * count)));
    const xStart = Math.floor((lane * surface.width) / count);
    const xEnd = Math.floor(((lane + 1) * surface.width) / count);
    const laneW = Math.max(1, xEnd - xStart);
    const sim = simsRef.current[lane];
    const simW = sim?.width ?? laneW;
    const offsetX = xStart + Math.floor((laneW - simW) / 2);
    const simX = Math.max(0, Math.min(simW, bufX - offsetX));
    const simY = Math.max(0, Math.min(surface.height, bufY));

    const prev = pointerRef.current;
    const vx = isDown || !prev.active || prev.lane !== lane ? 0 : (simX - prev.simX) * 0.45;
    const vy = isDown || !prev.active || prev.lane !== lane ? 0 : (simY - prev.simY) * 0.45;
    const visualRadius = values.current.brush === 'compact' ? FLOW_BRUSH_RADIUS * 0.72 : FLOW_BRUSH_RADIUS;
    const next: BrushPointer = {
      active: true,
      lane,
      simX,
      simY,
      vx,
      vy,
      pctX: ((bufX - xStart) / laneW) * 100,
      pctY: (bufY / surface.height) * 100,
      diamPctW: ((visualRadius * 2) / laneW) * 100,
      diamPctH: ((visualRadius * 2) / surface.height) * 100,
    };
    pointerRef.current = next;
    syncReticleDom(next);
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    canvas.current?.setPointerCapture(e.pointerId);
    updatePointerFromEvent(e, true);
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!pointerRef.current.active) return;
    updatePointerFromEvent(e, false);
  };

  const endPointer = () => {
    if (!pointerRef.current.active) return;
    pointerRef.current.active = false;
    pointerRef.current.vx = 0;
    pointerRef.current.vy = 0;
    syncReticleDom(pointerRef.current);
  };

  const resizeCanvas = (width: number, height: number) => {
    const el = canvas.current;
    if (!el) return;
    const count = Math.max(1, values.current.laneCount);
    const w = Math.max(count, Math.round(width));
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
    const laneW = Math.floor(w / count);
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
    const params: Record<string, unknown> = {
      obstacle,
      composition,
      brush,
      mirrorBrush,
      velocity,
      running,
      '+ Add lane': () => addLane(),
      '− Remove last lane': () => removeLane(plans.length - 1),
      'Reset obstacles': () => setResetTick((t) => t + 1),
      'Exit full screen': () => void document.exitFullscreen(),
    };
    const planOptions = Object.fromEntries(PROVIDER_NAMES.map((name) => [name, name]));
    const obstacleOptions = Object.fromEntries(OBSTACLE_PRESETS.map((item) => [item.label, item.id]));
    const compositionOptions = Object.fromEntries(COMPOSITION_PRESETS.map((item) => [item.label, item.id]));
    const brushOptions = Object.fromEntries(BRUSH_OPTIONS.map((item) => [item.label, item.value]));
    for (let i = 0; i < plans.length; i++) {
      const key = `plan${i}`;
      params[key] = plans[i];
      gui.add(params, key, planOptions).name(plans.length === 1 ? 'Plan' : `Lane ${i + 1}`)
        .onChange((value: string) => setLanePlan(i, value));
    }
    if (plans.length < MAX_FLOW_LANES) gui.add(params, '+ Add lane');
    if (plans.length > MIN_FLOW_LANES) gui.add(params, '− Remove last lane');
    gui.add(params, 'obstacle', obstacleOptions).name('Obstacle').onChange((value: ObstacleId) => void setObstacle(value));
    gui.add(params, 'composition', compositionOptions).name('Composition').onChange((value: CompositionId) => void setComposition(value));
    gui.add(params, 'brush', brushOptions).name('Brush tool').onChange((value: FlowBrushMode) => void setBrush(value));
    if (plans.length > 1) {
      gui.add(params, 'mirrorBrush').name(`Mirror ${plans.length} lanes`).onChange((value: boolean) => setMirrorBrush(value));
    }
    gui.add(params, 'velocity', 0.5, 2, 0.1).name('Inlet velocity').onChange((value: number) => void setVelocity(value));
    gui.add(params, 'running').name('Running').onChange((value: boolean) => setRunning(value));
    gui.add(params, 'Reset obstacles');
    gui.add(params, 'Exit full screen');
    if (window.innerWidth < 760 || window.innerHeight < 520) gui.close();
    return () => gui.destroy();
  }, [fullscreen, plansKey]);

  useLayoutEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext('2d')!;
    const isFs = document.fullscreenElement === wrap.current;
    const initW = isFs ? window.innerWidth : FLOW_WIDTH;
    const initH = isFs ? window.innerHeight : FLOW_HEIGHT;
    resizeCanvas(initW, initH);

    const lanes = plans.slice(0, MAX_FLOW_LANES).map((name) => planLane(name, budget, allocation));
    const numLanes = lanes.length;
    const palettes = lanes.map(makePalette);
    const lanePowers = lanes.map((lane) => lane.power.toFixed(2));
    const isLoadBearing = Boolean(OBSTACLE_BY_ID[obstacle]?.loadBearing);
    const sludgePx = packAbgr(78, 72, 54, 240);
    const closedNozzlePx = packAbgr(128, 128, 128, 115);

    const paintLaneHudDom = (lane: number, integrity: number, collapsed: number, quota: QuotaStatus) => {
      const mod = MODELS[lanes[lane].mix[0]?.index ?? 0];
      const isSessionCooldown = quota.state === 'session_cooldown';
      const isWeeklyCap = quota.state === 'weekly_cap';
      const sessionColor = isWeeklyCap ? '#dc2626' : isSessionCooldown ? '#d97706' : mod.color;
      const weekColor = isWeeklyCap ? '#dc2626' : mod.color;
      const statusColor = isWeeklyCap ? '#dc2626' : isSessionCooldown ? '#d97706' : mod.color;
      const metaEl = hudMetaRefs.current[lane];
      if (metaEl) {
        metaEl.textContent = isLoadBearing && collapsed > 0
          ? `${Math.round(lanes[lane].intel)} · ${lanePowers[lane]}× · intact ${integrity}% (${collapsed}% fell)`
          : `${Math.round(lanes[lane].intel)} · ${lanePowers[lane]}× · intact ${integrity}%`;
      }
      const sessionFillEl = hudSessionFillRefs.current[lane];
      if (sessionFillEl) {
        sessionFillEl.style.width = `${(quota.sessionFraction * 100).toFixed(1)}%`;
        sessionFillEl.style.background = sessionColor;
      }
      const weekFillEl = hudWeekFillRefs.current[lane];
      if (weekFillEl) {
        weekFillEl.style.width = `${(quota.weekFraction * 100).toFixed(1)}%`;
        weekFillEl.style.background = weekColor;
      }
      const statusEl = hudStatusRefs.current[lane];
      if (statusEl) {
        statusEl.style.color = statusColor;
        statusEl.textContent = quota.state === 'empty'
          ? 'OVER BUDGET · NO POUR'
          : quota.state === 'payg'
            ? 'PAYG · MONTHLY CAP'
            : quota.state === 'pouring'
              ? `POURING · S${quota.session} · 7d ${Math.round(quota.weekFraction * 100)}%`
              : isSessionCooldown
                ? `5h COOLDOWN ${quota.cooldownRemaining.toFixed(1)}s`
                : `WEEKLY CAP ${quota.cooldownRemaining.toFixed(1)}s`;
      }
    };

    const initialHuds = initialLaneHuds(lanes);
    for (let lane = 0; lane < numLanes; lane++) {
      paintLaneHudDom(lane, initialHuds[lane].integrity, 0, initialHuds[lane].quota);
    }

    let frame = 0, last = 0, lastHud = 0;
    let fpsFrames = 0, fpsSince = 0, simMs = 0;
    let paintedOnce = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let simulations: FlowSimulation[] = [];

    const draw = (now: number) => {
      if (simulations.length !== numLanes || stopped) return;
      const surface = surfaceRef.current;
      if (!surface) return;
      const v = values.current;
      const activeInView = v.fullscreen || (inViewportRef.current && v.viewportActive);
      if (!activeInView && paintedOnce) {
        last = 0;
        fpsFrames = 0;
        fpsSince = 0;
        frame = requestAnimationFrame(draw);
        return;
      }
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
      last = now;

      const { width: bufW, height: bufH, img, buf } = surface;
      buf.fill(0);

      const updateHud = !lastHud || now - lastHud >= 100;
      if (updateHud) lastHud = now;
      const ptr = pointerRef.current;
      const tSim0 = performance.now();

      for (let lane = 0; lane < numLanes; lane++) {
        const simulation = simulations[lane];
        if (v.running && activeInView) {
          if (ptr.active && (numLanes === 1 || v.mirrorBrush || ptr.lane === lane)) {
            simulation.applyBrush(v.brush, ptr.simX, ptr.simY, ptr.vx, ptr.vy);
          }
          simulation.step(dt, v.velocity);
        }
        const quota = simulation.getQuotaStatus();
        if (updateHud) {
          paintLaneHudDom(
            lane,
            Math.round(simulation.getCastleIntegrity() * 100),
            Math.round(simulation.getCollapsedShare() * 100),
            quota,
          );
        }

        const sim = simulation.handle!;
        const count = Module._pvfs_get_particle_count!(sim);
        const pos = new Float32Array(Module.HEAPF32!.buffer, Module._pvfs_get_particle_positions!(sim), count * 2);
        const mats = new Uint8Array(Module.HEAPU8!.buffer, Module._pvfs_get_particle_material_ids!(sim), count);
        const charges = new Float32Array(Module.HEAPF32!.buffer, Module._pvfs_get_particle_charges!(sim), count);
        const flash = new Uint8Array(Module.HEAPU8!.buffer, Module._pvfs_get_particle_reaction_flash!(sim), count);
        const kr = Module._pvfs_get_kernel_radius?.(sim) || 5.0;
        // Scale solid pixel footprint slightly on ultra-wide 1-lane fullscreen resets where kr > 10px.
        const solidLo = kr > 10 ? 3 : 2;
        const solidHi = kr > 10 ? 2 : 1;

        const xStart = Math.floor((lane * bufW) / numLanes);
        const xEnd = Math.floor(((lane + 1) * bufW) / numLanes);
        const laneW = xEnd - xStart;
        // 1:1 screen pixels centered in the lane (no stretching).
        const offsetX = xStart + Math.floor((laneW - simulation.width) / 2);
        const pal = palettes[lane];

        // Paint nozzle aperture directly into the ImageData buffer (no post-putImageData vector draws).
        paintNozzleLip(
          buf,
          bufW,
          bufH,
          xStart,
          xEnd,
          offsetX + Math.round(simulation.width / 2),
          quota.state === 'session_cooldown' || quota.state === 'weekly_cap',
          pal.activePx,
          closedNozzlePx,
        );

        // Pass 1: composite castle solids (soft sandstone, cut stone, hard iron-granite bones)
        for (let i = 0; i < count; i++) {
          const spec = SOLID_SPEC_BY_MAT[mats[i]];
          if (!spec) continue;
          const c = Math.max(0, Math.min(1, charges[i]));
          const f = flash[i] / 255;
          let r = mixChannel(spec.pittedRgb[0], spec.intactRgb[0], c);
          let g = mixChannel(spec.pittedRgb[1], spec.intactRgb[1], c);
          let b = mixChannel(spec.pittedRgb[2], spec.intactRgb[2], c);
          if (f > 0.02) {
            r = mixChannel(r, 232, f * 0.72);
            g = mixChannel(g, 248, f * 0.72);
            b = mixChannel(b, 186, f * 0.72);
          }
          paintBlock(buf, bufW, bufH, xStart, xEnd, offsetX + (pos[2 * i] | 0), pos[2 * i + 1] | 0, solidLo, solidHi, packAbgr(r, g, b, 255));
        }

        // Pass 2: active fluid, neutralized spent fluid, and heavy sludge (3x3 drops)
        for (let i = 0; i < count; i++) {
          const m = mats[i];
          if (SOLID_SPEC_BY_MAT[m] || m === FLOW_MAT_GAS) continue;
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

      if (v.running && activeInView) {
        const frameSimMs = performance.now() - tSim0;
        simMs = simMs ? simMs * 0.9 + frameSimMs * 0.1 : frameSimMs;
      }

      if (ptr.active) {
        ptr.vx *= 0.6;
        ptr.vy *= 0.6;
      }

      ctx.putImageData(img, 0, 0);
      paintedOnce = true;

      fpsFrames++;
      if (!fpsSince) fpsSince = now;
      if (now - fpsSince >= 500) {
        const fps = Math.round((fpsFrames * 1000) / (now - fpsSince));
        if (statsRef.current) {
          statsRef.current.textContent = `${fps} fps · ${simMs.toFixed(1)} ms sim`;
        }
        fpsFrames = 0;
        fpsSince = now;
      }

      frame = requestAnimationFrame(draw);
    };

    const start = () => {
      if (stopped) return;
      if (!Module._pvfs_new_sim) { timer = setTimeout(start, 30); return; }
      const cur = surfaceRef.current;
      const w = cur?.width ?? FLOW_WIDTH;
      const h = cur?.height ?? FLOW_HEIGHT;
      const laneW = Math.floor(w / numLanes);
      simulations = lanes.map((lane) => new FlowSimulation(lane.mix[0]?.index ?? 0, laneW, h, obstacle, composition, budget, 1, lane));
      simsRef.current = simulations;
      frame = requestAnimationFrame(draw);
    };
    start();
    return () => {
      stopped = true;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      for (const s of simulations) s.destroy();
      simsRef.current = [];
    };
  }, [plansKey, obstacle, composition, resetTick, budget, allocation, intelMode]);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void wrap.current?.requestFullscreen();
  };

  const activeObstacle = OBSTACLE_BY_ID[obstacle];
  const activeComposition = COMPOSITION_BY_ID[composition];
  const materialShares = obstacleMaterialShares(obstacle, composition);

  return (
    <Paper withBorder radius="md" p="sm" className="experiment-card">
      <div class="flow-wrap" ref={wrap}>
        <div class="flow-stage">
          <canvas
            ref={canvas}
            width={FLOW_WIDTH}
            height={FLOW_HEIGHT}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endPointer}
            onPointerCancel={endPointer}
            aria-label={`${laneCount} model ${laneCount === 1 ? 'stream' : 'streams'} pouring under usage quotas and corroding ${activeObstacle.label.toLowerCase()} ${laneCount === 1 ? 'obstacle' : 'obstacles'}. Drag to apply the ${brush} brush.`}
          />
          <div
            class="flow-lanes-overlay"
            style={{ '--flow-lanes': String(laneCount) } as Record<string, string>}
            aria-hidden="true"
          >
            {plans.map((provider, lane) => {
              const laneSpec = planLane(provider, budget, allocation);
              const mod = MODELS[laneSpec.mix[0]?.index ?? 0];
              const pwr = laneSpec.power;
              const statusText = 'POURING · S1 · 7d 100%';
              return (
                <div class="flow-lane-hud" key={`${lane}-${laneCount}`}>
                  <div class="flow-lane-card">
                  <div class="flow-lane-title" style={{ color: mod.color }}>{provider}</div>
                  <div class="flow-lane-plan">{laneSpec.plan}</div>
                  <div style={{ display: 'flex', height: 5, borderRadius: 2, overflow: 'hidden', margin: '3px 0' }} aria-hidden="true">
                    {laneSpec.mix.map((e) => (
                      <div key={e.index} style={{ width: `${laneSpec.totalTokens ? (e.tokens / laneSpec.totalTokens) * 100 : 0}%`, background: modelColor(MODELS[e.index]) }} />
                    ))}
                  </div>
                  <div class="flow-quota-bars">
                    <div class="flow-quota-row">
                      <span class="flow-quota-tag">intel</span>
                      <div class="flow-lane-meta" ref={(el) => { hudMetaRefs.current[lane] = el; }}>
                        {Math.round(laneSpec.intel)} · {pwr.toFixed(2)}× · intact 100%
                      </div>
                    </div>
                    {!(laneSpec.quota.payAsYouGo || laneSpec.quota.steady) && (
                    <div class="flow-quota-row">
                      <span class="flow-quota-tag">5h</span>
                      <div class="flow-quota-track">
                        <div
                          class="flow-quota-fill"
                          ref={(el) => { hudSessionFillRefs.current[lane] = el; }}
                          style={{ width: '100%', background: mod.color }}
                        />
                      </div>
                    </div>
                    )}
                    <div class="flow-quota-row">
                      <span class="flow-quota-tag">{laneSpec.quota.payAsYouGo || laneSpec.quota.steady ? 'mo' : '7d'}</span>
                      <div class="flow-quota-track">
                        <div
                          class="flow-quota-fill"
                          ref={(el) => { hudWeekFillRefs.current[lane] = el; }}
                          style={{ width: '100%', background: mod.color }}
                        />
                      </div>
                    </div>
                  </div>
                  <div
                    class="flow-lane-status"
                    ref={(el) => { hudStatusRefs.current[lane] = el; }}
                    style={{ color: mod.color }}
                  >
                    {statusText}
                  </div>
                  </div>
                  <div
                    class={`flow-brush-ring mode-${brush}`}
                    ref={(el) => { ringRefs.current[lane] = el; }}
                    style={{ display: 'none' }}
                  />
                </div>
              );
            })}
          </div>
        </div>
        <div class="gui-host" ref={guiHost} />

        <Paper withBorder radius="sm" p="sm" mt="sm" className="control-panel flow-controls">
          <Stack gap="xs">
            <Group justify="space-between" align="center" wrap="wrap" gap="xs">
              <Group gap="xs" align="center">
                <Text size="xs" fw={600} tt="uppercase" c="dimmed">
                  Lanes &amp; castle
                </Text>
                <Badge size="xs" variant="light" color="gray" className="num-cell">
                  <span ref={statsRef}>—</span>
                </Badge>
              </Group>
              <Group gap={6} wrap="wrap">
                {LANE_PRESETS.map((preset) => {
                  const active = preset.plans.length === plans.length
                    && preset.plans.every((m, i) => m === plans[i]);
                  return (
                    <Button
                      key={preset.label}
                      size="compact-xs"
                      variant={active ? 'light' : 'subtle'}
                      onClick={() => void setPlans([...preset.plans])}
                    >
                      {preset.label}
                    </Button>
                  );
                })}
                <Button
                  size="compact-xs"
                  variant="default"
                  disabled={laneCount >= MAX_FLOW_LANES}
                  onClick={addLane}
                >
                  + Add lane
                </Button>
              </Group>
            </Group>

            <SimpleGrid cols={{ base: Math.min(laneCount, 2), sm: Math.min(laneCount, 3) }} spacing="xs">
              {plans.map((provider, lane) => {
                const mod = MODELS[planLane(provider, budget, allocation).mix[0]?.index ?? 0];
                return (
                  <NativeSelect
                    key={lane}
                    size="xs"
                    label={
                      <Group justify="space-between" gap={6} wrap="nowrap" w="100%">
                        <Group gap={6} wrap="nowrap">
                          <span class="swatch-dot" style={{ background: modelColor(mod) }} />
                          <span>{laneCount === 1 ? 'Solo lane' : `Lane ${lane + 1}`}</span>
                        </Group>
                        {laneCount > MIN_FLOW_LANES && (
                          <CloseButton
                            size="xs"
                            aria-label={`Remove lane ${lane + 1}`}
                            onClick={(e: MouseEvent) => {
                              e.preventDefault();
                              removeLane(lane);
                            }}
                          />
                        )}
                      </Group>
                    }
                    styles={{ label: { width: '100%' } }}
                    value={provider}
                    data={planSelectData(budget, allocation)}
                    onChange={(e: { currentTarget: HTMLSelectElement }) =>
                      setLanePlan(lane, e.currentTarget.value)
                    }
                  />
                );
              })}
            </SimpleGrid>

            <div>
              <Group gap={6} wrap="nowrap" mb={4}>
                <Text size="xs" fw={500}>Obstacle shape</Text>
                <Text size="xs" c="dimmed">{activeObstacle.label}</Text>
                {activeObstacle.loadBearing && (
                  <Badge size="xs" variant="light" color="orange">Load-bearing</Badge>
                )}
              </Group>
              <Group gap={6} wrap="wrap" role="radiogroup" aria-label="Obstacle shape">
                {OBSTACLE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={obstacle === preset.id}
                    aria-label={preset.label}
                    title={`${preset.label} — ${preset.tagline}`}
                    class={obstacle === preset.id ? 'obstacle-thumb obstacle-thumb-active' : 'obstacle-thumb'}
                    onClick={() => void setObstacle(preset.id)}
                  >
                    <ObstacleThumb grid={preset.grid} />
                  </button>
                ))}
              </Group>
              <Group gap="sm" wrap="wrap" mt={6} aria-label="Obstacle materials legend">
                {OBSTACLE_MATERIALS.map((m) => {
                  const pct = Math.round((materialShares[m.id] ?? 0) * 100);
                  const wear = m.wearMultiplier >= 1 ? `${m.wearMultiplier}× wear` : `${m.wearMultiplier}× wear — nearly impervious`;
                  return (
                    <Group key={m.id} gap={5} wrap="nowrap">
                      <span class="swatch-square" style={{ background: m.swatchHex }} />
                      <Text size="xs" c="dimmed" className="num-cell">
                        {m.label} · {wear} · {pct}%
                      </Text>
                    </Group>
                  );
                })}
              </Group>
            </div>
            <NativeSelect
              size="xs"
              label="Material composition"
              title={activeComposition.description}
              value={composition}
              data={COMPOSITION_SELECT_DATA}
              onChange={(e: { currentTarget: HTMLSelectElement }) =>
                void setComposition(e.currentTarget.value as CompositionId)
              }
            />

            <Group justify="space-between" align="center" wrap="wrap" gap="xs">
              <Group gap="sm" align="center" wrap="wrap">
                <Text size="xs" fw={500} title={BRUSH_HINTS[brush]}>Prompt brush</Text>
                <SegmentedControl
                  size="xs"
                  value={brush}
                  data={BRUSH_OPTIONS}
                  onChange={(v: string) => void setBrush(v as FlowBrushMode)}
                />
              </Group>
              {laneCount > 1 && (
                <Switch
                  size="xs"
                  label="Mirror brush"
                  checked={mirrorBrush}
                  onChange={(e: { currentTarget: HTMLInputElement }) => setMirrorBrush(e.currentTarget.checked)}
                />
              )}
            </Group>
            <Group gap="sm" align="center" wrap="nowrap">
              <Text size="xs" fw={500} style={{ whiteSpace: 'nowrap' }}>Jet velocity</Text>
              <Slider
                style={{ flex: 1 }}
                size="sm"
                min={0.5}
                max={2}
                step={0.1}
                value={velocity}
                label={(v: number) => `${v.toFixed(1)}×`}
                onChange={(v: number) => void setVelocity(v)}
              />
              <Badge size="xs" variant="light" color="gray">{velocity.toFixed(1)}×</Badge>
            </Group>

            <Divider />

            <Group justify="flex-end" gap="xs" wrap="wrap">
                <Button variant="default" size="xs" onClick={() => setResetTick((t) => t + 1)}>
                  Reset
                </Button>
                <Button variant="default" size="xs" onClick={() => setRunning(!running)}>
                  {running ? 'Pause' : 'Play'}
                </Button>
                <Button variant="default" size="xs" onClick={toggleFullscreen}>
                  {fullscreen ? 'Exit full screen' : 'Full screen'}
                </Button>
            </Group>
          </Stack>
        </Paper>
      </div>
    </Paper>
  );
}