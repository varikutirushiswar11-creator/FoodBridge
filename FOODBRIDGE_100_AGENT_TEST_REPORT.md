# FOODBRIDGE — 100-Agent Playwright Simulation Test Report

**Execution Mode:** Isolated Local QA Sandbox (`http://127.0.0.1:4173/FoodBridge`, zero production database writes)  
**Test Runner:** [tests/e2e/run_100_agents.mjs](tests/e2e/run_100_agents.mjs) (Playwright 1.66.1, Chromium/Edge, 10x concurrency)  
**Raw Telemetry:** [public/qa-agent-results.json](public/qa-agent-results.json) (rendered live in `/admin/qa-dashboard`)

> **Attribution Notice:** All metrics below are from **automated Playwright simulated agents** and **automated Node unit tests**. They do not represent real human user feedback.

## Agent Distribution & Final Pass Rates
| Agent Group | Count | Passed | Failed | Avg Latency |
|---|---:|---:|---:|---:|
| Donors (`DONOR-01..20`) | 20 | 20 | 0 | ~4.6s |
| NGOs / Receivers (`NGO-01..20`) | 20 | 20 | 0 | ~4.6s |
| Volunteers (`VOL-01..20`) | 20 | 20 | 0 | ~4.6s |
| Administrators (`ADMIN-01..15`) | 15 | 15 | 0 | ~4.5s |
| First-time Users (`FIRST-01..10`) | 10 | 10 | 0 | ~4.5s |
| Low-network & A11y (`A11Y-01..10`) | 10 | 10 | 0 | ~4.8s |
| Adversarial (`ADV-01..05`) | 5 | 5 | 0 | ~4.3s |
| **Total** | **100** | **100** | **0** | **4574 ms** |

## Progression Across Runs
- **Baseline Run 1:** `89/100` passed (`11` failed — uncovered missing NGO categories `Biryani`/`Curries`/`Snacks`, missing phone pattern validation, missing Telugu language toggle, plus test selector & slow-3G timeout issues).
- **Retest Run 2 (after P0–P2 fixes):** `93/100` passed (`7` failed — uncovered `320px` horizontal overflow on `A11Y-04` and `Register as DONOR` button text).
- **Final Validation Run 3:** **`100/100` passed**, `0` failed, average execution time `4574 ms`.
