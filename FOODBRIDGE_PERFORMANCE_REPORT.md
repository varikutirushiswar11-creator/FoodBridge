# FOODBRIDGE — Performance Report

## Measured Metrics (Local QA Sandbox Preview)
- **Production Bundle (`vite build --mode qa`):**
  - `dist/index.html`: `1.39 kB` (`gzip: 0.59 kB`)
  - `dist/assets/index-*.css`: `49.21 kB` (`gzip: 13.31 kB`)
  - `dist/assets/index-*.js`: `2,278.44 kB` (`gzip: 628.63 kB`) — includes TensorFlow.js + MobileNet v2 for on-device PWA food recognition; cached via `vite-plugin-pwa` (`dist/sw.js`).
- **100-Agent Playwright Execution (`10` concurrent contexts):**
  - **Baseline (`89/100`):** `5919 ms` average agent duration.
  - **Final (`100/100`):** `4574 ms` average agent duration across Desktop (`1280x800`, `1440x900`), Tablet (`768x1024`), Mobile (`375x812`, `390x844`, `320x568`), and `slow-3g` throttled sessions.
- **Bottleneck Note:** The main JS chunk exceeds `500 kB` because `@tensorflow/tfjs` and `@tensorflow-models/mobilenet` are bundled eagerly; lazy-loading `pwaFoodAi.ts` via dynamic `import()` when the Donor/Admin AI screen opens is recommended as a follow-up optimization to shrink initial load size.
