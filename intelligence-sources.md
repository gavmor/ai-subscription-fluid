# Intelligence/capability scores by source — late Dec 2026

Gathered 2026-12-29 for building per-model intelligence distributions.
Best/max effort setting unless noted. Blank = source does not cover the model.
Scores are **not comparable across sources or index versions**; within-source
gaps/ranks only. Variant traps are flagged per source — DeepSeek scores are
mostly the **1214** checkpoint, Mistral 5 Flash is a **Preview** on some
boards, and Claude Opus/Sonnet **5.6** are different models from the 5.5s.

## Coverage matrix

| Model | AA v5.1.1 | LMArena Text | Epoch ECI | Vals v2.3 | BenchGecko | ModelCap | MathArena | Agent/WebDev | Synopticon SCI |
|---|---|---|---|---|---|---|---|---|---|
| Gemini 4 Hydrogen | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |  | ✓ | ✓ |
| Gemini 4 Neon | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Gemini 4 Carbon | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Gemini Helium | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |  | ✓ | ✓ |
| GPT-6 Luna | ✓ | ✓ | ✓ |  | ✓ | ✓ |  | ✓ | ✓ |
| GPT-6.1 Terra | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |  | ✓ | ✓ |
| GPT-6.2 Sol | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| GPT-6.3 Astra | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Claude Haiku 5.5 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |  | ✓ | ✓ |
| Claude Sonnet 5.5 | ✓ | ✓ | ✓ | ✓ | ✓ | archive |  | ✓ | ✓ |
| Claude Opus 5.5 | ✓ | ✓ | ✓ | ✓ | ✓ | archive | ✓ | ✓ | ✓ |
| Claude Fable 5.2 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| DeepSeek V4.1 Flash | ✓ |  | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Mistral 5 Flash | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Kimi K3.2 Flash | ✓ | ✓ |  |  |  | ✓ |  | ✓ |  |
| Kimi K3.1 Pro | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| **Covered** | 16/16 | 15/16 | 15/16 | 14/16 | 15/16 | 16/16 | 9/16 | 16/16 | 15/16 |

## 1. Artificial Analysis Intelligence Index v5.1.1

Current version since 23 Dec 2026 (supersedes v5.1 of 18 Dec, v5.0.2 before;
not comparable across versions). Whole-point display score, underlying decimal
in parentheses. Date read: 29 Dec 2026.

| Model | Score | Setting | Source URL |
|---|---|---|---|
| Gemini 4 Hydrogen | 51 (50.9) | xhigh | https://nerdleveltech.com/gemini-helium-benchmarks-price-token-cost |
| Gemini 4 Neon | 59 (59.4) | xhigh | https://nerdleveltech.com/gemini-helium-benchmarks-price-token-cost |
| Gemini 4 Carbon | 55 (55.3) | high (its max; no xhigh) | https://nerdleveltech.com/gemini-helium-benchmarks-price-token-cost |
| Gemini Helium | 55 (55.3) | xhigh | https://nerdleveltech.com/gemini-helium-benchmarks-price-token-cost |
| GPT-6 Luna | 24 (24.4) | max | https://www.easyapi.com/en/leaderboards/overall |
| GPT-6.1 Terra | 47 (47.1) | max | https://www.easyapi.com/en/leaderboards/overall |
| GPT-6.2 Sol | 54 (53.8) | max | https://renovateqr.com/leaderboard |
| GPT-6.3 Astra | 61 (61.5) | max | https://artificialanalysis.ai/models/gpt-6-3-astra |
| Claude Haiku 5.5 | 34 (34.2) | max | https://www.easyapi.com/en/leaderboards/overall |
| Claude Sonnet 5.5 | 52 (52.2) | max | https://renovateqr.com/leaderboard |
| Claude Opus 5.5 | 55 (55.1) | max | https://renovateqr.com/leaderboard |
| Claude Fable 5.2 | 62 (61.9) | max | https://artificialanalysis.ai/models |
| DeepSeek V4.1 Flash | 40 (39.6) | max, 1214 snapshot | https://artificialanalysis.ai/models/open-source |
| Mistral 5 Flash | 37 (36.7) | max | https://artificialanalysis.ai/models/mistral-5-0-flash |
| Kimi K3.2 Flash | 44 (43.7) | max | https://ifai.io/en/models/intelligence |
| Kimi K3.1 Pro | 43 (43.2) | max | https://artificialanalysis.ai/models/open-source |

Flags: three previously-known values were v5.1 and are superseded —
Hydrogen 50→**51**, DeepSeek 38→**40**, Kimi K3.2 Flash 43→**44**.
v5.0.2 figures still circulating (Fable 65, Astra 64, Neon 62, Mistral 40,
Kimi K3.1 Pro 47, Terra 51, Luna 28) must not be mixed in. Opus 5.6 = 65 and
Sonnet 5.6 = 59 are different models. Full decimal leaderboard:
https://shawnhack.com/benchmarks/tests/aa-v5 · changelog:
https://artificialanalysis.ai/changelog

## 2. LMArena Text Arena (style-controlled)

24 Dec 2026 publication (434 entries) with 95% CIs; 28 Dec snapshot values
where retrieved (differ by ≤3 Elo). **Raw/plain board values run ~10 Elo
higher** (Carbon 1539 plain vs 1529 style-controlled) — do not mix series.

| Model | Setting | Elo 24 Dec | 95% CI | Elo 28 Dec | Source URL |
|---|---|---|---|---|---|
| Gemini 4 Hydrogen | xHigh | 1495.45 | 1489.20–1501.71 | 1498.3 | https://undominated.ai/rankings/arena-text-style-control/ |
| Gemini 4 Neon | xHigh | 1517.84 | 1511.54–1524.14 | 1518.5 | https://undominated.ai/rankings/arena-text-style-control/ |
| Gemini 4 Carbon | High | 1528.60 | 1522.27–1534.94 | 1530.8 | https://undominated.ai/rankings/arena-text-style-control/ |
| Gemini Helium | xHigh | 1496.70 | 1487.13–1506.27 | 1496.2 | https://undominated.ai/rankings/arena-text-style-control/ |
| GPT-6 Luna | Max | 1440.64 | 1437.18–1444.11 | 1441 | https://undominated.ai/rankings/arena-text-style-control/ |
| GPT-6.1 Terra | Max | 1474.44 | 1467.92–1480.97 | 1474.2 | https://undominated.ai/rankings/arena-text-style-control/ |
| GPT-6.2 Sol | Max | 1465.06 | 1459.38–1470.74 |  | https://undominated.ai/rankings/arena-text-style-control/ |
| GPT-6.3 Astra | Max | 1551.56 | 1541.62–1561.51 | 1550.8 | https://undominated.ai/rankings/arena-text-style-control/ |
| Claude Haiku 5.5 | High | 1423.60 | 1418.48–1428.72 | 1423 | https://undominated.ai/rankings/arena-text-style-control/ |
| Claude Sonnet 5.5 | xHigh | 1473.03 | 1467.82–1478.23 | 1472 | https://undominated.ai/rankings/arena-text-style-control/ |
| Claude Opus 5.5 | High | 1502.79 | 1497.59–1508.00 | 1503.1 | https://undominated.ai/rankings/arena-text-style-control/ |
| Claude Fable 5.2 | Max | 1505.29 | 1498.34–1512.23 | 1503.8 | https://undominated.ai/rankings/arena-text-style-control/ |
| DeepSeek V4.1 Flash |  |  |  |  | not covered — see flag |
| Mistral 5 Flash | max | 1443.22 | 1433.08–1453.36 | 1441 | https://undominated.ai/rankings/arena-text-style-control/ |
| Kimi K3.2 Flash | Max | 1461.42 | 1448.21–1474.62 | 1460 | https://undominated.ai/rankings/arena-text-style-control/ |
| Kimi K3.1 Pro | Max | 1480.45 | 1474.17–1486.74 | 1481.1 | https://undominated.ai/rankings/arena-text-style-control/ |

Flags: DeepSeek's only style-controlled Text score (1474, CI 1468–1481) is
the **20260910 snapshot dated 22 Nov 2026** — stale, superseded variant; the
current 20261214 variant is unranked on Text as of 28 Dec
(https://isitsota.com/m/deepseek-v4-1-flash). Kimi K3.2 Flash, Mistral 5
Flash and Helium have wide CIs (±13/±10/±10, few votes, recent listings).
28 Dec corroboration: https://bestllmmodels.com/llm-leaderboard and
https://www.benchleader.com/benchmarks/lmarena_text

### LMArena Agent Arena (IPS) + Code Arena/WebDev (Elo), 23 Dec 2026

Agent IPS is a composite score (not Elo, not %); arena.ai's separate Agent
Index (~800–1450 scale) must not be mixed with it. Settings differ across
boards for some models (noted).

| Model | Agent IPS (setting) | WebDev Elo (setting) |
|---|---|---|
| Gemini 4 Hydrogen | 0.165 (xHigh) | 1696.67 (xHigh) |
| Gemini 4 Neon | 0.236 (xHigh) | 1761.69 (xHigh) |
| Gemini 4 Carbon | 0.215 (High) | 1758.41 (High) |
| Gemini Helium | 0.183 (xHigh) | 1755.93 (xHigh) |
| GPT-6 Luna | −0.008 (Max) | 1580.69 (Max) |
| GPT-6.1 Terra | 0.136 (Max) | 1693.89 (Max) |
| GPT-6.2 Sol | 0.122 (Max) | 1755.63 (Max) |
| GPT-6.3 Astra | 0.295 (Max) | 1938.40 (Max) |
| Claude Haiku 5.5 | 0.011 (High) | 1594.84 (High) |
| Claude Sonnet 5.5 | 0.190 (Max) | 1770.91 (xHigh) |
| Claude Opus 5.5 | 0.288 (Max) | 1819.51 (Max) |
| Claude Fable 5.2 | 0.349 (Max) | 1815.09 (xHigh) |
| DeepSeek V4.1 Flash | 0.054 (20261214, Max) | 1700.85 (20261214, Max) |
| Mistral 5 Flash | 0.052 (max) | 1656.69 (max) |
| Kimi K3.2 Flash | 0.121 (Max) | 1779.79 (Max) |
| Kimi K3.1 Pro | 0.056 (Max) | 1681.56 (Max) |

Sources: https://undominated.ai/rankings/arena-agent/ ·
https://undominated.ai/rankings/arena-webdev/

## 3. Epoch AI Capabilities Index (ECI)

29 Dec 2026 refit (291 models); intervals are 90% credible intervals.
Composite across benchmarks — no single effort setting published.

| Model | ECI | 90% interval | Source URL |
|---|---|---|---|
| Gemini 4 Hydrogen | 165.6 | 163.0–168.5 | https://ai-news.ikangai.com/models/ |
| Gemini 4 Neon | 170.9 | 167.8–174.4 | https://ai-news.ikangai.com/models/ |
| Gemini 4 Carbon | 169.6 | 166.6–173.0 | https://ai-news.ikangai.com/models/ |
| Gemini Helium | 166.7 | 163.7–170.1 | https://ai-news.ikangai.com/models/ |
| GPT-6 Luna | 156.8 | 155.0–158.8 | https://ai-news.ikangai.com/models/ |
| GPT-6.1 Terra | 167.5 | 164.7–170.7 | https://ai-news.ikangai.com/models/ |
| GPT-6.2 Sol | 169.4 | 166.3–172.8 | https://ai-news.ikangai.com/models/ |
| GPT-6.3 Astra | 174.8 | 170.8–179.4 | https://ai-news.ikangai.com/models/ |
| Claude Haiku 5.5 | 160.0 | 157.9–162.3 | https://ai-news.ikangai.com/models/ |
| Claude Sonnet 5.5 | 165.9 | 163.3–168.8 | https://ai-news.ikangai.com/models/ |
| Claude Opus 5.5 | 168.3 | 165.4–171.4 | https://ai-news.ikangai.com/models/ |
| Claude Fable 5.2 | 172.1 | 168.8–175.8 | https://ai-news.ikangai.com/models/ |
| DeepSeek V4.1 Flash | 156.6 | 154.7–158.7 | https://ai-news.ikangai.com/models/ |
| Mistral 5 Flash | 160.1 | 157.7–162.7 | https://ai-news.ikangai.com/models/ |
| Kimi K3.2 Flash |  |  | not covered: https://llmbenchmark.ai/models/kimi-k3-2-flash |
| Kimi K3.1 Pro | 161.0 | 158.9–163.5 | https://ai-news.ikangai.com/models/ |

Flags: DeepSeek entry is the base/Sep model — the **1017 snapshot scores
158.8 (156.6–161.1)** separately; no 1214 entry. Mistral entry is "Mistral 5
Flash **Preview**". ECI refit 28→29 Dec; don't mix interval quotes across
days. Cross-check: https://ai.info/tracker/benchmarks/eci

## 4. Vals Index v2.3

Released 9 Dec 2026; leaderboard dated 22 Dec 2026. % accuracy, GDP-weighted
(finance/coding/legal/tax). Luna and Kimi K3.2 Flash not covered (Luna's
50.33% is superseded v2.2).

| Model | Score | Setting run | Source URL |
|---|---|---|---|
| Gemini 4 Hydrogen | 67.30% | xhigh | https://www.vals.ai/benchmarks/vals_index |
| Gemini 4 Neon | 69.76% | xhigh | https://www.vals.ai/benchmarks/vals_index |
| Gemini 4 Carbon | 69.27% | high (its max) | https://www.vals.ai/benchmarks/vals_index |
| Gemini Helium | 63.55% | high ⚠️ not xhigh | https://usefulai.com/benchmarks/vals-index |
| GPT-6 Luna |  |  | not covered |
| GPT-6.1 Terra | 59.84% | max | https://www.benchmarkalmanac.com/benchmarks/vals-index/ |
| GPT-6.2 Sol | 65.00% | max | https://www.vals.ai/benchmarks/vals_index |
| GPT-6.3 Astra | 71.74% | max | https://www.vals.ai/benchmarks/vals_index |
| Claude Haiku 5.5 | 57.18% | max | https://www.benchmarkalmanac.com/benchmarks/vals-index/ |
| Claude Sonnet 5.5 | 69.67% | max | https://www.vals.ai/benchmarks/vals_index |
| Claude Opus 5.5 | 68.60% | max | https://www.vals.ai/benchmarks/vals_index |
| Claude Fable 5.2 | 70.35% | high ⚠️ not max | https://usefulai.com/benchmarks/vals-index |
| DeepSeek V4.1 Flash | 61.46% | max, 1214 snapshot | https://www.benchmarkalmanac.com/benchmarks/vals-index/ |
| Mistral 5 Flash | 60.25% | max | https://www.benchmarkalmanac.com/benchmarks/vals-index/ |
| Kimi K3.2 Flash |  |  | not covered |
| Kimi K3.1 Pro | 61.15% | max | https://www.benchmarkalmanac.com/benchmarks/vals-index/ |

Flags: Helium and Fable were run below their top setting. v2.2 figures
(Fable 70.06%, Neon 69.23%, Carbon 68.83%…) are superseded. Opus 5.6
70.03% / Sonnet 5.6 68.28% are different models; Kimi K3 51.15% ≠ K3.1 Pro.

## 5. BenchGecko composite (0–100)

Rescales each public benchmark 0–100 and averages; ranked only with ≥5
benchmarks. Settings mixed (aggregates whatever public results exist).
Snapshot 29 Dec 2026 unless noted. Kimi K3.2 Flash unranked (results exist,
no composite yet).

| Model | Score | Rank | Source URL |
|---|---|---|---|
| Gemini 4 Hydrogen | 75.7 | #20 | https://benchgecko.ai/models |
| Gemini 4 Neon | 87.1 | #5 | https://benchgecko.ai/models |
| Gemini 4 Carbon | 83.8 | #8 | https://benchgecko.ai/models |
| Gemini Helium | 83.5 | #9 | https://benchgecko.ai/models |
| GPT-6 Luna | 45.7 | ~#120 | https://benchgecko.ai/model/gpt-6-luna |
| GPT-6.1 Terra | 70.7 | #25 | https://benchgecko.ai/models |
| GPT-6.2 Sol | 78.8 | #16 | https://benchgecko.ai/models |
| GPT-6.3 Astra | 95.2 | #1 | https://benchgecko.ai/models |
| Claude Haiku 5.5 | 56.6 | #77 | https://benchgecko.ai/model/claude-haiku-5-5 |
| Claude Sonnet 5.5 | 75.0 | #22 | https://benchgecko.ai/models |
| Claude Opus 5.5 | 82.7 | #11 | https://benchgecko.ai/models |
| Claude Fable 5.2 | 88.4 | #3 | https://benchgecko.ai/models |
| DeepSeek V4.1 Flash | 65.1 | #38 | https://benchgecko.ai/models |
| Mistral 5 Flash | 63.2 | #45 | https://benchgecko.ai/models |
| Kimi K3.2 Flash |  |  | not covered (unranked) |
| Kimi K3.1 Pro | 61.8 | #52 | https://benchgecko.ai/compare/kimi-k3-1-pro-vs-kimi-k3-2-flash |

Flags: DeepSeek entry is the **1214 checkpoint**. Scores drift daily as
results are ingested (27–28 Dec pages show Neon 86.4, Carbon 83.0 — stale).

## 6. ModelCap Index (0–100 + rank)

472 ranked models, 29 Dec 2026; recomputes ~every 6 hours (intraday drift
observed). Best tested setting per board. Sonnet/Opus 5.5 are **archive-only**
(replaced by 5.6 on the current board) — their ranks are all-versions, not
comparable to current-board ranks.

| Model | Score | Rank | Setting | Source URL |
|---|---|---|---|---|
| Gemini 4 Hydrogen | 80.6 | #11 | X-High | https://modelcap.ai/model/google-gemini-4-hydrogen |
| Gemini 4 Neon | 85.7 | #4 | over all settings | https://modelcap.ai/ |
| Gemini 4 Carbon | 85.9 | #3 | over all settings | https://modelcap.ai/ |
| Gemini Helium | 81.2 | #8 | over all settings | https://modelcap.ai/ |
| GPT-6 Luna | 62.6 | #83 | Max (mostly) | https://modelcap.ai/model/openai-gpt-6-luna |
| GPT-6.1 Terra | 76.2 | #19 | Max | https://modelcap.ai/model/openai-gpt-6-1-terra |
| GPT-6.2 Sol | 74.4 | #27 | Max | https://modelcap.ai/model/openai-gpt-6-2-sol |
| GPT-6.3 Astra | 88.7 | #1 | over all settings | https://modelcap.ai/ |
| Claude Haiku 5.5 | 60.1 | #90 | High/Max | https://modelcap.ai/model/anthropic-claude-haiku-5-5 |
| Claude Sonnet 5.5 | 75.1 | #42 archive | X-High | https://modelcap.ai/launches/anthropic-claude-sonnet-5-5 |
| Claude Opus 5.5 | 83.0 | #6 archive | High/Max | https://modelcap.ai/launches/anthropic-claude-opus-5-5 |
| Claude Fable 5.2 | 83.4 | #5 | over all settings | https://modelcap.ai/ |
| DeepSeek V4.1 Flash | 69.8 | #48 | Max, 1214 checkpoint | https://modelcap.ai/compare/deepseek-deepseek-v4-1-flash-1214-vs-google-gemini-4-hydrogen |
| Mistral 5 Flash | 66.9 | #63 | Max | https://modelcap.ai/model/mistralai-mistral-5-flash |
| Kimi K3.2 Flash | 72.3 | #35 | Max | https://modelcap.ai/model/moonshotai-kimi-k3-2-flash |
| Kimi K3.1 Pro | 76.7 | #18 | Max | https://modelcap.ai/model/google-gemini-4-hydrogen |

Flags: only 133/472 ModelCap scores rest on independent test results (rest:
model-card/previous-version/base-model evidence). DeepSeek original is
explicitly unranked; 1214 shown. Pin snapshot time when reusing.

## 7. MathArena (overall Expected Performance)

Current models page crawled 29 Dec 2026. **Previously-known Neon 92.3% /
Carbon 85.4% are the stale 7 Dec snapshot** — after new problem sets landed
(~10 Dec) they fell to 84.8% / 80.0%. Secondary pages mixing 92.3/85.4 with
Astra's 97.7% mix snapshots.

| Model | Expected Performance | Setting | Source URL |
|---|---|---|---|
| Gemini 4 Hydrogen |  |  | not covered |
| Gemini 4 Neon | 84.8% ±5.1% | high | https://matharena.ai/models |
| Gemini 4 Carbon | 80.0% ±4.0% | high | https://matharena.ai/models |
| Gemini Helium |  |  | not covered |
| GPT-6 Luna |  |  | not covered |
| GPT-6.1 Terra |  |  | not covered |
| GPT-6.2 Sol | 83.4% ±2.4% | max | https://matharena.ai/models |
| GPT-6.3 Astra | 97.7% ±2.8% | max | https://matharena.ai/models |
| Claude Haiku 5.5 |  |  | not covered |
| Claude Sonnet 5.5 |  |  | not covered |
| Claude Opus 5.5 | 68.7% ±3.5% | high | https://matharena.ai/models |
| Claude Fable 5.2 | 74.1% ±4.2% | max | https://matharena.ai/models |
| DeepSeek V4.1 Flash | 34.6% ±4.0% | max (undated/base) | https://matharena.ai/models |
| Mistral 5 Flash | 51.5% ±7.0% | max, Preview | https://matharena.ai/models |
| Kimi K3.2 Flash |  |  | not covered |
| Kimi K3.1 Pro | 47.5% ±4.8% | max | https://matharena.ai/models |

Flags: Opus 5.5 also has a (max) 55.6% ±36.9% entry — sparse partial run,
do not use. DeepSeek dated snapshots score higher (1017: 40.2%, 1214:
41.5%) than the undated base entry above; pick explicitly.

## 8. Synopticon Capability Index (SCI)

Independent IRT-style fit over 600+ benchmarks, ECI-anchored scale
(Claude 3.5 Sonnet = 130), snapshot 28 Dec 2026, 371 ranked models. Best
configuration with ≥10 hard-benchmark results; lab-reported numbers at
one-third weight. "Evidence" = hard-benchmark results behind the score.

| Model | SCI | Rank | Evidence | Source URL |
|---|---|---|---|---|
| Gemini 4 Hydrogen | 162.9 | #22 | 123 | https://www.synopticonresearch.com/leaderboard/ |
| Gemini 4 Neon | 167.7 | #3 | 16 | https://www.synopticonresearch.com/leaderboard/ |
| Gemini 4 Carbon | 165.0 | #10 | 149 | https://www.synopticonresearch.com/leaderboard/ |
| Gemini Helium | 164.0 | #15 | 6 ⚠️ thin | https://www.synopticonresearch.com/leaderboard/ |
| GPT-6 Luna | 157.4 | #69 | 249 | https://www.synopticonresearch.com/leaderboard/ |
| GPT-6.1 Terra | 164.1 | #13 | 148 | https://www.synopticonresearch.com/leaderboard/ |
| GPT-6.2 Sol | 165.4 | #9 | 132 | https://www.synopticonresearch.com/leaderboard/ |
| GPT-6.3 Astra | 169.9 | #1 | 118 | https://www.synopticonresearch.com/leaderboard/ |
| Claude Haiku 5.5 | 159.6 | #43 | 211 | https://www.synopticonresearch.com/leaderboard/ |
| Claude Sonnet 5.5 | 163.7 | #17 | 304 | https://www.synopticonresearch.com/leaderboard/ |
| Claude Opus 5.5 | 164.3 | #12 | 356 | https://www.synopticonresearch.com/leaderboard/ |
| Claude Fable 5.2 | 166.0 | #7 | 206 | https://www.synopticonresearch.com/leaderboard/ |
| DeepSeek V4.1 Flash | 157.9 | #64 | 209 | https://www.synopticonresearch.com/leaderboard/ |
| Mistral 5 Flash | 160.0 | #38 | 79 | https://www.synopticonresearch.com/leaderboard/ |
| Kimi K3.2 Flash |  |  |  | not in published top 100 |
| Kimi K3.1 Pro | 161.3 | #29 | 160 | https://www.synopticonresearch.com/leaderboard/ |

Flags: DeepSeek SCI is the September base model (1017 separately 157.8;
no 1214 row) — opposite variant choice from BenchGecko/ModelCap/AA.
Helium's SCI rests on 6 results; treat as provisional.

## Cross-source caveats for distribution-building

- **Variant mismatch is the biggest trap.** DeepSeek: AA/Vals/BenchGecko/
  ModelCap score the 1214 checkpoint; ECI/SCI score the Sep base (ECI 1017
  separate); LMArena Text has only a stale Nov score for 20260910.
  Mistral 5 Flash is "Preview" on ECI/MathArena.
- **Effort settings differ** across (and sometimes within) sources: Carbon
  caps at high where Neon/Helium/Hydrogen run xhigh; Vals ran Helium/Fable
  below top setting; LMArena boards use different settings per model.
  All composites reward best-setting results, not default effort.
- **Kimi K3.2 Flash is the thinnest-covered model** (AA, LMArena, ModelCap,
  Agent/WebDev only; missing ECI, Vals, BenchGecko, MathArena, SCI).
- **Scales are incommensurable** (AA ~24–62, Elo ~1420–1550, ECI/SCI
  ~155–175, Vals/BenchGecko/ModelCap 0–100-ish, MathArena %). Any common
  intelligence distribution needs per-source normalization (e.g. z-scores
  or rank percentiles within each board) before combining — and sources
  are correlated (ModelCap/BenchGecko/SCI ingest AA and Arena results),
  so they are not independent measurements.
- **Snapshot pinning matters**: AA v5.1.1 (23 Dec), Vals v2.3 (22 Dec),
  LMArena 24/28 Dec, ECI refit 29 Dec, BenchGecko/ModelCap drift intraday.
