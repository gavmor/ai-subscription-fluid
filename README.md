# Volumes as fluid

Seventeen AI models rendered as immiscible fluids in a tank.

- **Particle count = volume**: each model's share of 22,000 particles is
  proportional to the hypothetical exclusive-use tokens an equal
  $20/month budget buys (tokens per fee dollar x $20; best plan that
  fits the budget, pay-as-you-go spending $20 literally, so every pour
  is the same commitment and volumes are commensurate). 3:1 uncached
  input/output ruler, best plan per model, Wokey median quota
  measurements, December 2026.
- **Density = intelligence**: material mass is `0.25 * 6^((intel-38)/24)`
  on Artificial Analysis Intelligence Index v5.1 scores, so smarter models
  sink and DeepSeek V4.1 Flash (Intel 38, pay-as-you-go via compute.cheap)
  floats on top. The **Cream rises** Mantine Switch inverts density
  (`0.25 * 6^((62-intel)/24)`), so smarter models float and DeepSeek sinks.
- Both interactive experiments live together on **one long-form article page**
  with Mantine control panels, live model-parameter table, methodology, and
  qualitative takeaways (`nuqs` persists `cream`, `models`, `obstacle`,
  `composition`, `rate`, and `velocity` in URL query parameters, and
  `?mode=flow` scrolls directly to Experiment II). Off-screen simulations
  auto-pause via `IntersectionObserver` so only visible WASM loops run.
- **Experiment II (Quotas & composite obstacles)** compares three model streams
  side-by-side at 1:1 screen pixels (in full screen, the canvas expands to the
  full viewport without stretching, anchoring obstacles at the bottom and
  pouring from the top). Six varied obstacle shapes (`castle`, `vault`,
  `baffles`, `bridge`, `geode`, `reef`) can be paired with five material
  compositions (`native`, `soft`, `stone`, `armored`, `inverted`) built from
  three locked, spring-welded obstacle materials in `pvfs2d` — soft sandstone
  (`5.5×` wear), cut stone (`1.0×`), and near-impervious iron-granite bones
  (`0.015×` wear). Subscription lanes burst their per-dollar token
  quota (`treemap_deepseek.csv`) at equal peak rate and then enter cooldown
  until the next quota window while pay-as-you-go (`DeepSeek`) pours steadily
  with no cap, and each model's corrosion power rises exponentially with its
  intelligence index on the same 6× span as tank density
  (`0.35 * 6^((intel-38)/24)`), with stoichiometric neutralization, heavy
  sludge runoff, and rising fizz bubbles that pop at the free surface. The
  Mantine control deck provides comparison presets, lane pickers, obstacle
  shape and composition selectors, and shared speed/velocity sliders; it is an
  illustrative model, not a measured benchmark.
- Colour is provider; opacity also encodes intelligence. Drag to stir.
- The initial tank is **$160 of commitment**: an equal monthly budget
  for each of eight providers, with a **$20/mo / $200/mo toggle** and
  **two-scrubber ratio-preserving sliders** splitting each multi-model
  provider's budget across its pool models (equal splits by default;
  drag a divider and the other shares keep their ratios), so no pool is
  counted once per model
  (best plan that fits the budget: at $20 Google AI Pro / ChatGPT Plus /
  Claude Pro with Fable on usage credits at list; at $200 Ultra 20x /
  ChatGPT Pro 200 / Claude Ultra with Fable capped at half its pool;
  pay-as-you-go spends the budget literally). In full screen, each model's spigot pours
  another budget month in a universal 1.2 seconds; the nozzle disc's
  size shows the brush radius, set by blended API price (area proportional
  to tokens per API dollar). The headline counts the dollars poured.
  Full screen hides the page controls — Cream rises, Running, Accelerometer,
  Invert tilt, Stir, Reset, and Exit live in the lil-gui menu's Tank folder,
  above the spigots (tilting a phone or tablet in full screen steers tank
  gravity via `react-use`'s `useMotion` + `@mantine/hooks`'s `useOrientation`).
  The menu starts closed on phone-sized screens.

Caveats: Google Ultra's third-party-apps pool (Hermes, OpenCode, …; the default, switchable to Antigravity's Ultra 20x pool) is unpublished and user-reported at roughly $183.5 of list-price usage a month, modelled by splitting that dollar amount by model price — an assumption; it replaces Google's $200 terms only. Equal monthly budget per provider ($20 or $200 toggle); Fable is not in Claude Pro's pool at $20 (usage credits only, extra beyond the fee) and joins at $200 capped at half of Claude Ultra's weekly pool; Carbon is in Antigravity's shared Gemini pool on paid Pro and Ultra; Haiku is in every Claude pool;
GPT-6.3 Astra uses pre-3x-allowance plan averages; Gemini Helium is omitted
(quota weight unmeasured). Added 2026-12-28, one representative model each:
Mistral 5 Flash (Intel 37) at API pay-as-you-go 1.0x on $0.21/$0.60;
Kimi K3.2 Flash (Intel 43) via OpenRouter at list $0.30/$1.20 plus the
5.5% credit-purchase fee; Kimi K3.1 Pro (Intel 43) on Ollama Cloud at the
3.0x credit multiple ($60/$300 credits for $20/$100) on $2/$10, monthly
credits with no session caps. Volumes are summed exclusive-use maxima — models
sharing one subscription pool cannot all realise their maxima at once.
Data: `treemap_deepseek.csv`.

## Stack

Vite + pnpm + Preact + TypeScript. Mantine (`@mantine/core`) provides the
Cream rises Switch and buttons, running on Preact via `react` ->
`preact/compat` aliases in `vite.config.ts`; the full Mantine stylesheet is
imported (per-component CSS omits the default CSS variables the components
paint with). lil-gui provides the full-screen spigot menu. `src/fluid.ts`
owns the sim, render loop, and pointer stirring; `src/data.ts` is the model
table; `src/App.tsx` owns the page, headline, and menu.

```sh
pnpm install
pnpm dev      # local dev server
pnpm build    # tsc --noEmit && vite build -> dist/
```

Deployed to GitHub Pages by `.github/workflows/pages.yml` on push to main.

## Solver

[gavmor/liquid-layers-wasm](https://github.com/gavmor/liquid-layers-wasm)
(fork of [kotsoft/liquid-layers-wasm](https://github.com/kotsoft/liquid-layers-wasm),
pvfs2d, MIT, by Grant Kot), installed via `package.json` as an ES module
with inlined WASM (`dist/pvfs2d.js`) and generated TypeScript definitions
(`dist/pvfs2d.d.ts`).

Live: https://www.gavmor.com/ai-subscription-fluid/

Corrosion rig commensurability: subscriptions cap at a uniform session share (0.25 of the weekly dollar slice; Fable 0.5 and Ollama credits 1 are real caps) while pay-as-you-go caps monthly only, matching the pay schedule, at the dollar equivalent and the same universal emit rate, so delivery speed never encodes quota size; reaction rate scales with budget so corrosion per token is invariant across the $20/$200 toggle.
