# Volumes as fluid

Ten AI models rendered as immiscible fluids in a tank.

- **Particle count = volume**: each model's share of 22,000 particles is
  proportional to its hypothetical exclusive-use tokens per fee dollar
  (3:1 uncached input/output ruler, best plan per model, Wokey median
  quota measurements, December 2026).
- **Density = intelligence**: material mass is `0.25 * 6^((intel-38)/24)`
  on Artificial Analysis Intelligence Index v5.1 scores, so smarter models
  sink and DeepSeek V4.1 Flash (Intel 38, pay-as-you-go via compute.cheap)
  floats on top. The **Cream rises** Mantine Switch inverts density
  (`0.25 * 6^((62-intel)/24)`), so smarter models float and DeepSeek sinks.
- Colour is provider; opacity also encodes intelligence. Drag to stir;

Caveats: Claude Fable is capped at half of Claude Ultra's weekly pool;
GPT-6.3 Astra uses pre-3x-allowance plan averages; Gemini Helium is omitted
(quota weight unmeasured). Volumes are summed exclusive-use maxima — models
sharing one subscription pool cannot all realise their maxima at once.
Data: `treemap_deepseek.csv`.

## Solver

[kotsoft/liquid-layers-wasm](https://github.com/kotsoft/liquid-layers-wasm)
(pvfs2d, MIT, by Grant Kot), compiled with Emscripten as a single-file
build (`pvfs_single.js`, wasm inlined) and embedded in `index.html`.
`build_fluid_widget.py` regenerates the widget fragment from
`pvfs_single.js` plus the Mantine Switch bundle (`entry.jsx` bundled with
esbuild to `switch.bundle.js`, React + @mantine/core, with
`mantine-switch.css`); `index.html` wraps that fragment in a standalone page.

Live: https://www.gavmor.com/ai-subscription-fluid/
