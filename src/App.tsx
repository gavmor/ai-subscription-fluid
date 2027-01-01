import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  Alert,
  Anchor,
  Badge,
  Button,
  Code,
  Accordion,
  Container,
  Divider,
  Group,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Switch,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { useOrientation } from '@mantine/hooks';
import GUI from 'lil-gui';
import { useQueryState } from 'nuqs';
import { useMotion } from 'react-use';
import {
  accelerometerToGravity,
  detectMotionPlatform,
  requestMotionPermission,
} from './accelerometer';
import {
  MODELS, PROVIDERS, defaultAllocation, initialDollars, monthlyTokens, planTerms, setGooglePool, setMetaPool, type GooglePool, type MetaPool,
  poolModels, scrubShares, shareFor, spigotRadius, type Allocation, type Budget, modelColor, intelP10P90, setIntelMode, type IntelMode } from './data';
import { FluidTank, TANK_HEIGHT, TANK_WIDTH, type FrameStats } from './fluid';
import {
  OBSTACLE_MATERIALS,
  SESSION_WINDOW_SECONDS,
  WEEK_WINDOW_SECONDS,
  modelCorrosionPower,
  modelQuota,
} from './flowSimulation';
import { creamRisesParser, modeParser } from './searchParams';
import { ContinuousFlow } from './ContinuousFlow';

const OBSERVER_THRESHOLDS = [0, 0.1, 0.25, 0.5, 0.75, 1];

export function App() {
  const [mode] = useQueryState('mode', modeParser);
  const ratiosRef = useRef({ tank: 1, flow: 0 });
  const [activeExperiment, setActiveExperiment] = useState<'tank' | 'flow' | null>('tank');
  const [budget, setBudget] = useState<Budget>(20);
  const [intelMode, setIntelModeState] = useState<IntelMode>('metalog');
  const [googlePool, setPool] = useState<GooglePool>('third-party');
  setGooglePool(googlePool);
  const [metaPool, setMetaPoolState] = useState<MetaPool>('third-party');
  setMetaPool(metaPool);
  const [allocation, setAllocation] = useState<Allocation>(() => defaultAllocation());
  const [scenarioOpen, setScenarioOpen] = useState(true);

  const syncActiveExperiment = useCallback(() => {
    const { tank, flow } = ratiosRef.current;
    const next: 'tank' | 'flow' | null = tank <= 0 && flow <= 0
      ? null
      : flow > tank
        ? 'flow'
        : 'tank';
    setActiveExperiment((prev) => (prev === next ? prev : next));
  }, []);

  const onTankRatio = useCallback((ratio: number) => {
    ratiosRef.current.tank = ratio;
    syncActiveExperiment();
  }, [syncActiveExperiment]);

  const onFlowRatio = useCallback((ratio: number) => {
    ratiosRef.current.flow = ratio;
    syncActiveExperiment();
  }, [syncActiveExperiment]);

  // Keep old ?mode=flow deep links working by scrolling to Experiment II on load.
  useEffect(() => {
    if (mode === 'flow') {
      document.getElementById('quotas')?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [mode]);

  return (
    <Container size={860} py="xl" px="md" className="article-shell">
      <Stack gap="xl">
        <header class="article-header">
          <Group gap="xs" mb="sm" wrap="wrap">
            <Badge variant="light" color="blue" size="sm">Interactive Note</Badge>
            <Badge variant="light" color="gray" size="sm">December 2026 Dataset</Badge>
            <Badge variant="light" color="gray" size="sm">pvfs2d · WebAssembly</Badge>
          </Group>
          <Title order={1} className="article-title">
            Fluids, Quotas, and Castle Bones: What a Month of AI Actually Buys
          </Title>
          <Text size="md" c="dimmed" mt="sm" className="article-dek">
            API pricing tables flatten AI plans into dollars per million tokens, hiding two
            structural realities: how much raw volume a flat subscription actually buys per fee
            dollar, and what happens when high-intelligence models hit a rolling quota wall.
            Below are two live particle-fluid experiments built on the same December 2026 quota
            measurements—first a static density column, then a side-by-side quota and corrosion rig.
          </Text>
          <Group gap="sm" mt="md" wrap="wrap" className="article-toc">
            <Anchor href="#tank" size="sm" fw={500}>I. Stratification tank</Anchor>
            <Text size="sm" c="dimmed">·</Text>
            <Anchor href="#quotas" size="sm" fw={500}>II. Quotas &amp; castle bones</Anchor>
            <Text size="sm" c="dimmed">·</Text>
            <Anchor href="#methodology" size="sm" fw={500}>III. Methodology &amp; data</Anchor>
            <Text size="sm" c="dimmed">·</Text>
            <Anchor href="#results" size="sm" fw={500}>IV. Takeaways</Anchor>
          </Group>
        </header>

        <Divider />

        <div className="sticky-shares scenario-topbar">
          <Group justify="space-between" align="center" wrap="nowrap" gap="xs">
            <Text size="xs" fw={600} tt="uppercase" c="dimmed">
              ${budget}/mo · {intelMode === 'metalog' ? 'Metalog' : 'Mean'}
            </Text>
            <MiniShares budget={budget} allocation={allocation} />
            <button
              type="button"
              className="topbar-toggle"
              aria-expanded={scenarioOpen}
              onClick={() => setScenarioOpen((open) => !open)}
            >
              {scenarioOpen ? 'Collapse ▴' : 'Expand ▾'}
            </button>
          </Group>
          {scenarioOpen && (
            <Stack gap="sm" mt="xs">
              <Group justify="space-between" align="center" wrap="wrap" gap="xs">
                <SegmentedControl
                  size="xs"
                  value={String(budget)}
                  onChange={(v: string) => setBudget(Number(v) as Budget)}
                  data={[
                    { label: '$20/mo', value: '20' },
                    { label: '$200/mo', value: '200' },
                  ]}
                  aria-label="Monthly budget per provider"
                />
                <SegmentedControl
                  size="xs"
                  value={intelMode}
                  onChange={(v: string) => { setIntelMode(v as IntelMode); setIntelModeState(v as IntelMode); }}
                  data={[
                    { label: 'Intelligence: Metalog', value: 'metalog' },
                    { label: 'Mean', value: 'mean' },
                  ]}
                  aria-label="Intelligence representation"
                />
                <Switch
                  size="xs"
                  label="Google: third-party-apps pool"
                  description={budget === 200 ? 'Off = Antigravity pool, ~15–50× larger' : 'Ultra only ($200/mo)'}
                  disabled={budget !== 200}
                  checked={googlePool === 'third-party'}
                  onChange={(e: { currentTarget: HTMLInputElement }) => setPool(e.currentTarget.checked ? 'third-party' : 'antigravity')}
                />
                <Switch
                  size="xs"
                  label="Meta: 3rd-party allowance (0)"
                  description="Off = Meta Model API list prices"
                  checked={metaPool === 'third-party'}
                  onChange={(e: { currentTarget: HTMLInputElement }) => setMetaPoolState(e.currentTarget.checked ? 'third-party' : 'api')}
                />
              </Group>
              <Divider />
              <AllocationSliders allocation={allocation} budget={budget} onChange={setAllocation} />
            </Stack>
          )}
        </div>

        <section id="tank" class="article-section">
          <Stack gap="md">
            <div>
              <Text size="xs" fw={700} tt="uppercase" c="dimmed" mb={4}>
                Experiment I · Static Volume &amp; Stratification
              </Text>
              <Title order={2}>Pouring ${budget} a Month into One Tank</Title>
            </div>

            <Accordion variant="separated" multiple defaultValue={['budget']}>
            <Accordion.Item value="budget"><Accordion.Control>The premise: one equal budget per provider</Accordion.Control><Accordion.Panel>
            <Text className="prose">
              Suppose every model gets the same <strong>monthly budget</strong> — $20 or $200,
              toggle in the Scenario panel — poured into one glass tank, each on the best plan that fits it and
              pay-as-you-go providers spending it literally. Equal commitment for everyone, so
              subscription and pay-as-you-go volumes are commensurate; the toggle exists because
              several models change price tier between the two budgets (Fable is not in Claude
              Pro at all — usage credits only, extra beyond the fee — and joins the pool at $200
              capped at half of Claude Ultra; Carbon is in Antigravity&apos;s shared Gemini pool
              on paid Pro and Ultra alike). No model gets the whole
              budget by default: each provider&apos;s budget is split across its models with the
              two-scrubber sliders in the Scenario panel — drag a divider and the other two shares keep
              their ratio. Particle count is proportional to allocated monthly tokens on a 3:1
              uncached input/output ruler.
            </Text>
            </Accordion.Panel></Accordion.Item>
            <Accordion.Item value="physics"><Accordion.Control>Density, buoyancy and how to play</Accordion.Control><Accordion.Panel>
            <Text className="prose">
              Particle mass—and therefore buoyancy—rises exponentially with{' '}
              <strong>Artificial Analysis Intelligence Index v5.1.1</strong> across a 6× span
              (<Code>0.25 × 6^((intel − 38) / 24)</Code>). Smarter models are denser and settle
              into thin, heavy strata along the floor; cheaper, faster models float on top. Drag
              through the tank to stir the column and watch gravity re-sort it, or flip{' '}
              <strong>Cream rises</strong> to invert density. Enter full screen to pour additional
              months from model spigots whose nozzle widths scale inversely with raw API price,
              or tilt your phone/tablet to steer gravity with the accelerometer.
            </Text>
            </Accordion.Panel></Accordion.Item>
            </Accordion>


            <TankExperiment
              googlePool={googlePool}
              metaPool={metaPool}
              viewportActive={activeExperiment === 'tank'}
              onVisibilityRatio={onTankRatio}
              budget={budget}
              allocation={allocation}
              intelMode={intelMode}
            />

            <Text size="sm" c="dimmed" className="prose-caption">
              <strong>Observation:</strong> {budget === 20
                ? 'At $20/month with equal splits, Haiku is the tank: a third of Claude Pro at Haiku prices is 1.48B tokens/month, dwarfing DeepSeek\u2019s literal $20 (122M), Luna\u2019s quarter of Plus (742M) and Sonnet (74M). Cheap-model volume is what a shared pool mostly is; drag Anthropic\u2019s scrubbers to see the frontier models emerge.'
                : 'At $200/month with equal splits, Haiku still dominates: a quarter of Claude Ultra at Haiku prices is 10.7B tokens/month, against DeepSeek\u2019s literal $200 (1.22B) and Luna\u2019s quarter of Pro 200 (4.98B). Fable\u2019s quarter, under its 50% cap, is 67M.'}
            </Text>
          </Stack>
        </section>

        <Divider />

        <section id="quotas" class="article-section">
          <Stack gap="md">
            <div>
              <Text size="xs" fw={700} tt="uppercase" c="dimmed" mb={4}>
                Experiment II · Dynamic Flow, Cooldowns &amp; Structural Resistance
              </Text>
              <Title order={2}>Usage Quotas and Composite Castle Bones</Title>
            </div>

            <Accordion variant="separated" multiple defaultValue={['quotas']}>
            <Accordion.Item value="quotas"><Accordion.Control>Two-tier quotas: 5-hour sessions inside a 7-day pool</Accordion.Control><Accordion.Panel>
            <Text className="prose">
              A static tank shows how much fluid you own, not how it behaves under real workload
              throttling. Modern AI subscriptions enforce <strong>two-tier quotas</strong>: a{' '}
              <strong>5-hour rolling session burst cap</strong> (Tier 1) nested inside a{' '}
              <strong>7-day weekly pool</strong> (Tier 2). You can burst at full throughput inside
              one session until the 5-hour bar empties, cool down until the next session opens, and
              repeat—until consecutive heavy sessions drain the 7-day weekly pool and lock the
              nozzle out until the week resets. Pay-as-you-go lanes cap monthly only, matching
              the pay schedule: the whole month's dollar-equivalent volume at the same emit
              rate, no session or weekly wall — no lane wins by pouring faster.
            </Text>
            </Accordion.Panel></Accordion.Item>
            <Accordion.Item value="obstacles"><Accordion.Control>Composite obstacles and structures</Accordion.Control><Accordion.Panel>
            <Text className="prose">
              To watch volume, two-tier lockouts, and capability interact across different kinds of
              work, the rig below pits configurable model lanes side-by-side over{' '}
              <strong>composite obstacles</strong> made of up to three spring-welded materials in{' '}
              <Code>pvfs2d</Code>: soft <strong>sandstone</strong> (<Code>5.5× wear</Code>, melts
              like chalk), medium <strong>cut stone</strong> (<Code>1.0× wear</Code>), and
              near-impervious <strong>iron-granite bones</strong> (<Code>0.015× wear</Code>—nearly
              370× tougher than sandstone, neutralizing weak acid on contact). Pick from eight
              architectures—including six anchored silhouettes (composite castle, <em>armored vault</em>,
              <em>cascade baffles</em>, <em>truss arch bridge</em>, <em>concentric geode</em>, and{' '}
              <em>porous sandstone reef</em>) plus two <strong>load-bearing collapsing structures</strong>:
              a <em>dependency tree</em> (three heavy sandstone modules hung from locked ceiling pins
              by narrow cut-stone necks) and a <em>keystone arch</em> (an unlocked arch span and
              citadel braced between stone piers by a central keystone).
            </Text>
            </Accordion.Panel></Accordion.Item>
            <Accordion.Item value="corrosion"><Accordion.Control>Corrosion power, the clock and the Prompt brush</Accordion.Control><Accordion.Panel>
            <Text className="prose">
              Each fluid&apos;s chemical corrosion power rises exponentially with intelligence on
              the exact same 6× curve (<Code>0.35 × 6^((intel − 38) / 24)</Code>): every drop of
              Astra (<Code>1.97×</Code>) carries over five times the bite of DeepSeek (<Code>0.35×</Code>).
              Every simulated week runs for <strong>{WEEK_WINDOW_SECONDS} seconds</strong> (six{' '}
              {SESSION_WINDOW_SECONDS}-second 5-hour sessions) at 1:1 calibrated physics speed. Under
              that clock, Astra&apos;s small weekly pool drains in about three short bursts and then
              sits in <strong>7-day weekly lockout</strong> while Hydrogen pours across four heavy
              sessions and DeepSeek, capped at the same dollar rate, bursts and cools down on the same clock. Drag directly on the canvas with the{' '}
              <strong>Prompt brush</strong> to steer streams onto a load-bearing joint (
              <strong>Focus</strong>), stir pooled acid (<strong>Stir</strong>), or vacuum away
              spent sludge clogging a cavity (<strong>Compact /clear</strong>)—mirrored across all
              active lanes for a controlled side-by-side comparison.
            </Text>
            </Accordion.Panel></Accordion.Item>
            </Accordion>

            <ContinuousFlow
              viewportActive={activeExperiment === 'flow'}
              onVisibilityRatio={onFlowRatio}
              budget={budget}
              allocation={allocation}
              intelMode={intelMode}
            />

            <Text size="sm" c="dimmed" className="prose-caption">
              <strong>Observation:</strong> Watch the dual <strong>5h</strong> and <strong>7d</strong>{' '}
              bars above each nozzle: Astra&apos;s 7d bar drains by a third each session, then
              flips red into weekly lockout. Try switching to the{' '}
              <em>Dependency tree (collapsing)</em> or <em>Keystone arch (collapsing)</em> and
              dragging the <strong>Focus</strong> brush onto a narrow cut-stone hanger neck—severing
              one load-bearing joint drops an entire suspended block before your session bar runs dry.
            </Text>
          </Stack>
        </section>

        <Divider />

        <section id="methodology" class="article-section">
          <Stack gap="md">
            <div>
              <Text size="xs" fw={700} tt="uppercase" c="dimmed" mb={4}>
                Section III · Data, Solver &amp; Parameters
              </Text>
              <Title order={2}>Methodology &amp; Model Table</Title>
            </div>

            <Text className="prose">
              Token volumes come from <Code>treemap_deepseek.csv</Code> (Wokey median quota
              measurements, December 2026), normalized to exclusive-use millions of tokens per fee
              dollar on a 3:1 uncached input/output ruler using the best consumer plan per model,
              paired with Artificial Analysis Intelligence Index v5.1.1 scores.
            </Text>

            <Text className="prose">
              Both experiments run in-browser on{' '}
              <Anchor href="https://github.com/gavmor/liquid-layers-wasm" target="_blank" rel="noreferrer">
                gavmor/liquid-layers-wasm
              </Anchor>
              , our fork of Grant Kot&apos;s particle-based <Code>pvfs2d</Code> solver extended
              with Clavet viscoelastic springs, per-particle chemical charge, stoichiometric acid
              neutralization (so acid spends itself against hard bones instead of dissolving
              infinitely), heavy sludge phase transitions, and buoyant fizz gas that pops at the
              free surface. Off-screen simulations automatically idle via{' '}
              <Code>IntersectionObserver</Code> so scrolling between experiments never runs both
              WASM loops simultaneously.
            </Text>

            <Paper withBorder radius="md" p="xs">
              <Table.ScrollContainer minWidth={660}>
                <Table striped highlightOnHover horizontalSpacing="sm" verticalSpacing="xs">
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Model</Table.Th>
                      <Table.Th>Plan</Table.Th>
                      <Table.Th ta="right">API $/1M</Table.Th>
                      <Table.Th ta="right">M tok/$</Table.Th>
                      <Table.Th ta="right">Share · M tok/mo</Table.Th>
                      <Table.Th ta="right">Intel v5.1.1</Table.Th>
                      <Table.Th ta="right">Corrosion</Table.Th>
                      <Table.Th ta="right">{WEEK_WINDOW_SECONDS}s Week (5h · 7d)</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {[...MODELS].sort((a, b) => planTerms(b, budget).tokensPerDollar - planTerms(a, budget).tokensPerDollar).map((m) => {
                      const pwr = modelCorrosionPower(m.intelligence);
                      const q = modelQuota(m, budget, shareFor(MODELS.indexOf(m), budget, allocation));
                      return (
                        <Table.Tr key={m.name}>
                          <Table.Td>
                            <Group gap={8} wrap="nowrap">
                              <span class="swatch-dot" style={{ background: modelColor(m) }} />
                              <div>
                                <Text size="sm" fw={600} lh={1.2}>{m.name}</Text>
                                <Text size="xs" c="dimmed" lh={1.2}>{m.provider}</Text>
                              </div>
                            </Group>
                          </Table.Td>
                          <Table.Td>
                            <Text size="xs">{planTerms(m, budget).plan}</Text>
                          </Table.Td>
                          <Table.Td ta="right" className="num-cell">
                            ${m.blendedPrice < 1 ? m.blendedPrice.toFixed(4) : m.blendedPrice.toFixed(2)}
                          </Table.Td>
                          <Table.Td ta="right" className="num-cell">
                            {planTerms(m, budget).tokensPerDollar.toFixed(2)}
                          </Table.Td>
                          <Table.Td ta="right" className="num-cell">
                            {Math.round(shareFor(MODELS.indexOf(m), budget, allocation) * 100)}% · {Math.round(monthlyTokens(m, budget) * shareFor(MODELS.indexOf(m), budget, allocation))}
                          </Table.Td>
                          <Table.Td ta="right" className="num-cell">
                            <div>{m.intelligence} ({Math.round(intelP10P90(m)[0])}–{Math.round(intelP10P90(m)[1])})</div>
                            <IntelSparkline model={m} />
                          </Table.Td>
                          <Table.Td ta="right" className="num-cell">
                            {pwr.toFixed(2)}×
                          </Table.Td>
                          <Table.Td ta="right" className="num-cell">
                            {q.weekParticles === 0
                              ? `over budget · no pour`
                              : q.steady
                                ? `time-capped · paced across the month`
                                : q.payAsYouGo
                                  ? `monthly cap only · paced across the month`
                                  : `${q.sessionBurstDuration.toFixed(1)}s/5h · ${q.weeklyLockoutDuration.toFixed(1)}s 7d cap`}
                            <PacingStrip quota={q} color={m.color} />
                          </Table.Td>
                        </Table.Tr>
                      );
                    })}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
            </Paper>

            <Accordion variant="separated">
            <Accordion.Item value="caveats"><Accordion.Control>Scope &amp; caveats</Accordion.Control><Accordion.Panel>
            <Alert variant="light" color="gray" radius="md">
              <Text size="xs" lh={1.6}>
                Google AI Ultra&apos;s third-party-apps pool (Hermes, OpenCode, …) is unpublished;
                at $200 Google defaults to the user-reported ~$183.5 of list-price usage a month,
                split by model price (an assumption), with a switch back to Antigravity&apos;s pool.
                Equal monthly budget per provider ($20 or $200 toggle), split across its models
                by the allocation scrubbers; at $20 Fable is not
                included on Claude Pro, so its budget buys usage credits at list price, and at
                $200 it is capped at half of Claude Ultra&apos;s weekly pool; GPT-6.3 Astra reflects
                pre-3×-allowance plan averages; Gemini Helium&apos;s quota weight is
                unmeasured and modelled at Hydrogen&apos;s. Local RTX 3090: used card
                ~$1,690 amortized over three years ($47/mo capital alone, so nothing at
                the $20 budget) plus 450W at $0.30/kWh running Qwen4 35B at a measured
                226 tok/s around the clock — full utilization, like every subscription
                here, and time-capped with $56 of the $200 budget unspent; its lane paces evenly at hardware rate with no session or weekly wall, and its intelligence spread is assumed, not fitted from the eight sources the other models use. Volumes are allocated shares of one pool per provider, so they
                sum to a purchasable bundle at the chosen split. The 6×
                intelligence-to-density/corrosion mapping, three-tier castle hardness (
                {OBSTACLE_MATERIALS.map((m) => `${m.label.toLowerCase()} ${m.wearMultiplier}×`).join(', ')}
                ), and two-tier {WEEK_WINDOW_SECONDS}-second week (six {SESSION_WINDOW_SECONDS}s
                sessions) are illustrative physical models designed to build intuition, not measured
                task benchmarks.
              </Text>
            </Alert>
            </Accordion.Panel></Accordion.Item>
            </Accordion>
          </Stack>
        </section>

        <Divider />

        <section id="results" class="article-section">
          <Stack gap="md">
            <div>
              <Text size="xs" fw={700} tt="uppercase" c="dimmed" mb={4}>
                Section IV · Qualitative Results
              </Text>
              <Title order={2}>Three Takeaways from Watching the Fluids</Title>
            </div>

            <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
              <Paper withBorder radius="md" p="md">
                <Text size="xs" fw={700} tt="uppercase" c="dimmed" mb={6}>01 · Volume vs. Caps</Text>
                <Title order={4} mb="xs">Abundant weekly pools dominate soft work</Title>
                <Text size="sm" c="dimmed" lh={1.55}>
                  Over a full simulated week, Hydrogen (four long sessions) and Terra strip far more
                  sandstone cladding and cut stone than Astra (three short bursts before weekly
                  lockout). When work is volume-bound rather than hardness-bound, weekly cap
                  lockouts dominate total output.
                </Text>
              </Paper>

              <Paper withBorder radius="md" p="md">
                <Text size="xs" fw={700} tt="uppercase" c="dimmed" mb={6}>02 · Uptime vs. Bite</Text>
                <Title order={4} mb="xs">Dollar-capped pay-as-you-go deflects off bones</Title>
                <Text size="sm" c="dimmed" lh={1.55}>
                  DeepSeek&apos;s monthly-capped stream competes on volume alone on soft
                  cladding—yet its 0.35× potency
                  neutralizes rapidly once it hits the 0.015×-wear iron-granite skeleton.
                </Text>
              </Paper>

              <Paper withBorder radius="md" p="md">
                <Text size="xs" fw={700} tt="uppercase" c="dimmed" mb={6}>03 · Portfolio Routing</Text>
                <Title order={4} mb="xs">Reserve scarce frontier sessions for structural bones</Title>
                <Text size="sm" c="dimmed" lh={1.55}>
                  Spending both of a frontier plan&apos;s weekly bursts on soft sandstone triggers a
                  multi-day lockout for work a workhorse tier could already strip. The physical
                  analogy points toward routing cheap volume at cladding and saving scarce frontier
                  sessions for load-bearing bones.
                </Text>
              </Paper>
            </SimpleGrid>
          </Stack>
        </section>

        <Divider />

        <footer class="article-footer">
          <Text size="xs" c="dimmed" lh={1.6}>
            Fluid solver:{' '}
            <Anchor href="https://github.com/gavmor/liquid-layers-wasm" target="_blank" rel="noreferrer">
              gavmor/liquid-layers-wasm
            </Anchor>{' '}
            (fork of{' '}
            <Anchor href="https://github.com/kotsoft/liquid-layers-wasm" target="_blank" rel="noreferrer">
              kotsoft/liquid-layers-wasm
            </Anchor>
            , pvfs2d, MIT, by Grant Kot), compiled to WebAssembly. Source &amp; data:{' '}
            <Anchor href="https://github.com/gavmor/ai-subscription-fluid" target="_blank" rel="noreferrer">
              github.com/gavmor/ai-subscription-fluid
            </Anchor>
            .
          </Text>
        </footer>
      </Stack>
    </Container>
  );
}

function TankFullscreenAccelerometer({
  tankRef,
  invert,
}: {
  tankRef: { current: FluidTank | null };
  invert: boolean;
}) {
  const motion = useMotion();
  const { angle } = useOrientation({ getInitialValueInEffect: false });
  const platform = useMemo(() => detectMotionPlatform(), []);

  useEffect(() => {
    const g = accelerometerToGravity(motion.accelerationIncludingGravity, angle, platform, invert);
    if (g) tankRef.current?.setGravity(g[0], g[1]);
  }, [
    motion.accelerationIncludingGravity.x,
    motion.accelerationIncludingGravity.y,
    motion.accelerationIncludingGravity.z,
    angle,
    platform,
    invert,
  ]);

  useEffect(() => () => {
    tankRef.current?.resetGravity();
  }, []);

  return null;
}

function TankExperiment({
  viewportActive,
  onVisibilityRatio,
  budget,
  allocation,
  googlePool,
  metaPool,
  intelMode,
}: {
  viewportActive: boolean;
  onVisibilityRatio: (ratio: number) => void;
  budget: Budget;
  allocation: Allocation;
  googlePool: GooglePool;
  metaPool: MetaPool;
  intelMode: IntelMode;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const guiRef = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [accelEnabled, setAccelEnabled] = useState(true);
  const [invertAccel, setInvertAccel] = useState(false);
  const [motionGranted, setMotionGranted] = useState(
    () => typeof DeviceMotionEvent === 'undefined'
      || typeof (DeviceMotionEvent as unknown as { requestPermission?: unknown }).requestPermission !== 'function',
  );
  const tankRef = useRef<FluidTank | null>(null);
  const [creamRises, setCreamRises] = useQueryState('cream', creamRisesParser);
  const [running, setRunning] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [stats, setStats] = useState<FrameStats | null>(null);
  // Extra dollars poured via fullscreen spigots, beyond the initial month per model.
  const [spent, setSpent] = useState(0);
  const [lastPour, setLastPour] = useState<number | null>(null);
  const dollars = initialDollars(budget) + spent;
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
    tankRef.current?.refreshIntelMode();
  }, [intelMode]);

  useEffect(() => {
    tankRef.current?.setBudget(budget);
    setSpent(0);
    setLastPour(null);
  }, [budget]);

  useEffect(() => {
    tankRef.current?.refreshPool();
    setSpent(0);
  }, [googlePool, metaPool]);

  useEffect(() => {
    tankRef.current?.setAllocation(allocation);
    setSpent(0);
  }, [allocation]);

  useEffect(() => {
    tankRef.current?.setVisible(viewportActive || fullscreen);
  }, [viewportActive, fullscreen]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        onVisibilityRatio(entry?.isIntersecting ? entry.intersectionRatio : 0);
      },
      { threshold: OBSERVER_THRESHOLDS },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [onVisibilityRatio]);

  useEffect(() => {
    const onChange = () => {
      const fs = document.fullscreenElement === wrapRef.current;
      setFullscreen(fs);
      const tank = tankRef.current;
      if (!tank) return;
      if (fs) {
        tank.setVisible(true);
        tank.resize(window.innerWidth, window.innerHeight);
      } else {
        tank.resetGravity();
        tank.resize(TANK_WIDTH, TANK_HEIGHT);
      }
    };
    const onWindowResize = () => {
      if (document.fullscreenElement === wrapRef.current) {
        tankRef.current?.resize(window.innerWidth, window.innerHeight);
      }
    };
    document.addEventListener('fullscreenchange', onChange);
    window.addEventListener('resize', onWindowResize);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      window.removeEventListener('resize', onWindowResize);
    };
  }, []);

  useEffect(() => {
    if (!fullscreen || !guiRef.current) return;
    const gui = new GUI({ title: 'Monthly spigots', container: guiRef.current });
    const params = {
      spent,
      particles: 0,
      creamRises,
      running,
      accelEnabled,
      invertAccel,
    };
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
    tank
      .add(params, 'accelEnabled')
      .name('Accelerometer')
      .onChange((value: boolean) => {
        setAccelEnabled(value);
        if (!value) {
          tankRef.current?.resetGravity();
        } else if (!motionGranted) {
          void requestMotionPermission().then((ok) => {
            if (ok) setMotionGranted(true);
          });
        }
      });
    tank
      .add(params, 'invertAccel')
      .name('Invert tilt')
      .onChange((value: boolean) => setInvertAccel(value));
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
        const tok = monthlyTokens(model, budget) * shareFor(i, budget, allocation);
        const label = `$${Math.round(budget * shareFor(i, budget, allocation))}/mo ${model.name} · ${tok >= 1000 ? `${(tok / 1000).toFixed(2)}B` : `${Math.round(tok)}M`} tok`;
        const actions = {
          [label]: () => {
            tankRef.current?.pourMonth(i);
            setLastPour(i);
            params.spent += budget * shareFor(i, budget, allocation);
            setSpent((value) => value + budget * shareFor(i, budget, allocation));
          },
        };
        const controller = folder.add(actions, label);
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
  }, [fullscreen, budget, allocation]);

  useEffect(() => {
    document.title = `Fluids, Quotas & Castle Bones — ${headline}`;
  }, [headline]);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      if (!motionGranted) {
        void requestMotionPermission().then((ok) => {
          if (ok) setMotionGranted(true);
        });
      }
      void wrapRef.current?.requestFullscreen();
    }
  };

  return (
    <Paper withBorder radius="md" p="sm" className="experiment-card">
      <div class="tank-wrap" ref={wrapRef}>
        <canvas
          ref={canvasRef}
          width={TANK_WIDTH}
          height={TANK_HEIGHT}
          aria-label="Immiscible fluid tank showing a month of AI inference stratified by intelligence"
        />
        {fullscreen && accelEnabled && motionGranted && (
          <TankFullscreenAccelerometer tankRef={tankRef} invert={invertAccel} />
        )}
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

        <Paper withBorder radius="sm" p="sm" mt="sm" className="control-panel controls">
          <Stack gap="xs" w="100%">
            <Group justify="space-between" align="center" wrap="wrap" gap="xs">
              <Group gap="xs" wrap="wrap">
                <Text size="xs" fw={600} tt="uppercase" c="dimmed">
                  Tank Controls
                </Text>
                <Badge size="xs" variant="light" color="blue">
                  ${Math.round(dollars)} in tank
                </Badge>
                {stats && (
                  <Text size="xs" c="dimmed" className="num-cell">
                    {stats.fps} fps · {stats.substeps} {stats.substeps > 1 ? 'steps' : 'step'} · {stats.simMs.toFixed(1)} ms
                  </Text>
                )}
              </Group>
              <Group gap="sm" wrap="wrap">
                {PROVIDERS.map((p) => (
                  <Group key={p.name} gap={5} wrap="nowrap">
                    <span class="swatch-square" style={{ background: p.color }} />
                    <Text size="xs" c="dimmed">{p.name}</Text>
                  </Group>
                ))}
              </Group>
            </Group>

            <Divider />

            <Group justify="space-between" align="center" wrap="wrap" gap="xs">
              <Switch
                size="xs"
                label="Cream rises (tank only: invert buoyancy, smarter models float)"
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
            </Group>
            <Divider />
            <Group justify="flex-end" gap="xs" wrap="wrap">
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
            </Group>
          </Stack>
        </Paper>
      </div>
    </Paper>
  );
}

/** Teensy read-only echo of the allocation sliders, visible even when the topbar is collapsed. */
function MiniShares({ budget, allocation }: { budget: Budget; allocation: Allocation }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: '0 1 120px', minWidth: 48 }} aria-hidden="true">
      {PROVIDERS.filter((p) => poolModels(p.name, budget).length > 1).map((p) => p.name).map((provider) => (
        <div key={provider} style={{ display: 'flex', height: 5, borderRadius: 2, overflow: 'hidden' }}>
          {poolModels(provider, budget).map((i) => (
            <div
              key={MODELS[i].name}
              style={{
                width: `${shareFor(i, budget, allocation) * 100}%`,
                background: modelColor(MODELS[i]),
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Teensy density sparkline of a model's intelligence Metalog, shared 20-70 axis, tick = AA point. */
function IntelSparkline({ model }: { model: (typeof MODELS)[number] }) {
  const [a1, a2, a3] = model.intelMetalog;
  const quantile = (u: number) => {
    const logit = Math.log(u / (1 - u));
    return a1 + a2 * logit + a3 * (u - 0.5) * logit;
  };
  const pts: [number, number][] = [];
  let max = 0;
  for (let i = 1; i < 60; i++) {
    const u = i / 60;
    const density = 1 / ((quantile(u + 0.001) - quantile(u - 0.001)) / 0.002);
    pts.push([quantile(u), density]);
    if (density > max) max = density;
  }
  const x = (v: number) => ((v - 20) / 50) * 90;
  const path = pts.map(([v, d], i) => `${i ? 'L' : 'M'}${x(v).toFixed(1)} ${(15 - (d / max) * 14).toFixed(1)}`).join(' ');
  return (
    <svg width="90" height="16" viewBox="0 0 90 16" aria-hidden="true" style={{ display: 'block', marginLeft: 'auto' }}>
      <path d={`${path} L${x(pts[58][0]).toFixed(1)} 16 L${x(pts[0][0]).toFixed(1)} 16 Z`} fill={model.color} opacity="0.35" />
      <path d={path} fill="none" stroke={model.color} strokeWidth="1.4" />
      <line x1={x(model.intelligence)} y1="2" x2={x(model.intelligence)} y2="16" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

/** Teensy quota-pacing strip: one simulated month, filled = pouring, faded = cooldown/lockout. */
function PacingStrip({ quota, color }: { quota: ReturnType<typeof modelQuota>; color: string }) {
  const cells: { on: boolean; opacity: number }[] = [];
  for (let t = 0; t < 130; t++) {
    if (quota.weekParticles === 0) cells.push({ on: false, opacity: 0.08 });
    else if (quota.payAsYouGo || quota.steady) cells.push({ on: true, opacity: Math.max(0.15, Math.min(1, quota.emitRate / 80)) });
    else {
      const weekT = t % WEEK_WINDOW_SECONDS;
      const sessionT = weekT % 5;
      const locked = weekT >= WEEK_WINDOW_SECONDS - quota.weeklyLockoutDuration && quota.weeklyLockoutDuration > 0;
      cells.push({ on: !locked && sessionT < quota.sessionBurstDuration, opacity: 1 });
    }
  }
  return (
    <svg width="90" height="8" viewBox="0 0 130 8" preserveAspectRatio="none" aria-hidden="true" style={{ display: 'block', marginLeft: 'auto', marginTop: 2 }}>
      {cells.map((c, i) => (
        <rect key={i} x={i} y="0" width="1" height="8" fill={color} opacity={c.on ? c.opacity : 0.15} />
      ))}
    </svg>
  );
}

/**
 * Two-scrubber ratio-preserving split of each multi-model provider's
 * budget: two dividers on a stacked bar; dragging one rescales the
 * other two shares keeping their ratio.
 */
function AllocationSliders({
  allocation,
  budget,
  onChange,
}: {
  allocation: Allocation;
  budget: Budget;
  onChange: (allocation: Allocation) => void;
}) {
  const dragRef = useRef<{ provider: string; divider: number; el: HTMLDivElement } | null>(null);

  const applyDrag = (clientX: number) => {
    const drag = dragRef.current;
    if (!drag) return;
    const rect = drag.el.getBoundingClientRect();
    const pos = (clientX - rect.left) / rect.width;
    onChange({
      ...allocation,
      [budget]: {
        ...allocation[budget],
        [drag.provider]: scrubShares(allocation[budget][drag.provider], drag.divider, pos),
      },
    });
  };

  return (
    <Stack gap={6}>
      <Text size="xs" fw={600} tt="uppercase" c="dimmed">
        Budget split per provider (drag dividers; other shares keep their ratio)
      </Text>
      {PROVIDERS.filter((p) => poolModels(p.name, budget).length > 1).map((p) => {
        const shares = allocation[budget][p.name];
        const models = poolModels(p.name, budget).map((i) => MODELS[i]);
        const cumulative = shares.slice(0, -1).map((_, k) => shares.slice(0, k + 1).reduce((a, b) => a + b, 0));
        return (
          <Group key={p.name} gap="xs" wrap="nowrap" align="center">
            <Text size="xs" c="dimmed" w={64} ta="right">{p.name}</Text>
            <div
              class="alloc-bar"
              ref={(el: HTMLDivElement | null) => {
                if (dragRef.current?.provider === p.name && el) dragRef.current.el = el;
              }}
              onPointerDown={(e: PointerEvent) => {
                // Grab anywhere on the bar: nearest divider wins, so a
                // finger never has to land on the 12px handle itself.
                const el = e.currentTarget as HTMLDivElement;
                const rect = el.getBoundingClientRect();
                const pos = (e.clientX - rect.left) / rect.width;
                let divider = 0;
                let best = Infinity;
                cumulative.forEach((c, k) => {
                  const d = Math.abs(c - pos);
                  if (d < best) { best = d; divider = k; }
                });
                dragRef.current = { provider: p.name, divider, el };
                el.setPointerCapture?.(e.pointerId);
                applyDrag(e.clientX);
              }}
              onPointerMove={(e: PointerEvent) => applyDrag(e.clientX)}
              onPointerUp={() => { dragRef.current = null; }}
              onPointerCancel={() => { dragRef.current = null; }}
            >
              {models.map((m, i) => (
                <div
                  key={m.name}
                  class="alloc-segment"
                  style={{ width: `${shares[i] * 100}%`, background: modelColor(m) }}
                >
                  <span>{m.name} {Math.round(shares[i] * 100)}%</span>
                </div>
              ))}
              {cumulative.map((pos, divider) => (
                <div
                  key={divider}
                  class="alloc-scrubber"
                  style={{ left: `${pos * 100}%` }}
                  role="slider"
                  aria-label={`${p.name} divider ${divider + 1}`}
                  aria-valuenow={Math.round(pos * 100)}
                />
              ))}
            </div>
          </Group>
        );
      })}
    </Stack>
  );
}
