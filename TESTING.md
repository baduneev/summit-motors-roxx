# Browser and performance report

## Cockpit, tread and body detail pass

Chromium used Intel Iris Xe with the Balanced preset on a 16 GB Windows machine. The browser reported 8 GB and 12 logical processors to select the laptop settings. This tests WebGL submissions during 216 scroll steps per pass. Display presentation and physical 8 GB memory pressure were outside the test.

| Viewport and trace | WebGL submissions/s | p95 interval (ms) | Intervals over 25 ms | Mean draws per frame |
|---|---|---|---|---|
| [1366 × 768](output/playwright/refined-profile.json) | 59.77 / 59.77 / 59.77 | 16.8 / 16.8 / 17 | 0 / 0 / 0 | 68 / 68 / 68 |
| [1920 × 1080](output/playwright/refined1080-profile.json) | 59.77 / 59.77 / 59.77 | 16.9 / 16.9 / 16.9 | 0 / 0 / 0 | 68 / 68 / 68 |

The updated Balanced model has 121,568 Sport triangles before culling. Static brake calipers share opaque batches with the body. The instrument texture is uploaded once. See the [cockpit](output/playwright/refined-cockpit.png), [wheel](output/playwright/refined-wheel.png) and [studio](output/playwright/refined-hero.png).

## Previous material refinement

After the clearcoat, glass, headlamp and studio lighting adjustments, Chromium on Intel Iris Xe reported 59.22, 59.77 and 59.77 WebGL submissions per second at 1366 × 768. The first pass had two intervals above 25 ms. Both repeats had zero. The 95th percentile was 16.9 ms for all three passes and draw calls averaged 68. These measurements used the browser settings described below. The 1080p results below predate the final material adjustments. [Final trace](output/playwright/polish-profile.json) and [studio screenshot](output/playwright/polish-hero.png). The configurator lighting check reported no page or console errors.

## Full-route GPU test before the material refinement

The production build used Chromium on Intel Iris Xe via ANGLE Direct3D 11. Browser hints were set to 8 GB RAM and 12 logical processors, selecting Balanced. The test machine reports 16 GB installed. These runs do not reproduce a physical 8 GB memory limit or guarantee displayed frames under other workloads.

The [profiler](scripts/profile.mjs) moved through all seven chapters over 216 animation callbacks in each direction. It counted intervals containing WebGL draw calls and divided by elapsed time, including the first interval before the first draw. This approximates submitted frames per second. It also recorded the 95th percentile callback interval and intervals above 25 ms. A first pass is the first scroll after the hero settles. Repeat passes run backward, then forward.

| Build and viewport | First / reverse / forward submissions per second | First / reverse / forward p95 in ms | Intervals over 25 ms | Average draw calls |
|---|---|---|---|---|
| Previous 1366 × 768 | 57.63 / 59.78 / 59.77 | 16.9 / 16.8 / 16.8 | 6 / 0 / 0 | 154 |
| Updated 1366 × 768 | 58.95 / 59.77 / 59.77 | 16.9 / 16.8 / 16.9 | 3 / 0 / 0 | 68 |
| Updated 1920 × 1080 | 58.16 / 59.77 / 59.77 | 17.1 / 16.8 / 16.9 | 5 / 0 / 0 | 68 |

The peak fell from 272 to 114 draw calls. The new renderer shares wheel geometry, batches fixed opaque surfaces, warms up the wireframe on the same output buffer and preloads the environment. The moving Balanced canvas stays at native 1366 × 768 on this test and scales on larger screens. The shader finishes, both GLBs, geometry density and resting resolution were preserved. The remaining first-pass outliers mean a locked 60 FPS has not been demonstrated.

[Previous](output/playwright/baseline-profile.json), [updated](output/playwright/tuned-profile.json) and [1080p](output/playwright/fullhd-profile.json) traces include individual progress, frame time, draw count and drawing-buffer width samples. The separate optimized-profile file is an intermediate build. [Visual comparison](output/playwright/visual-check.json) covers five matched views at rest. The largest mean absolute RGB error was 0.141 on a 0–255 scale in the wireframe scene. The hero measured 0.067 and the wheel close-up measured 0.004. Check the tuned screenshots in output/playwright. Run node scripts/profile.mjs tuned followed by node scripts/compare-render.mjs tuned to repeat.

The earlier tests below document development history. Their shorter scroll paths and timing methods differ.


## What ran

- Next.js production compilation, static route generation and TypeScript validation passed. Tested on Windows with Playwright Chromium. The local API used PGlite. Hosted PostgreSQL and a public deployment were not exercised.
- Captured [screenshots](output/playwright) for 1920 × 1080, 1440 × 900, 1366 × 768, 1024 × 768, 768 × 1024, 390 × 844 and 360 × 800. The document width matched each viewport. Rechecked narrow mobile and tablet after adjusting the model counter and upper clearance. These are viewport simulations.
- Exercised the seven camera states, model change, graphics menu, sound switch, fullscreen and return navigation. An initial run had marker click timeouts. Removed the copy layer from hit testing and retested all three markers with reduced motion. An additional normal-motion run showed instability in the projected wheel marker, so markers now track whole CSS pixels without transition lag.
- Production browser automation selected a different variant, red paint and Trail wheels, toggled doors, lights and the mountain environment, selected each view and verified the colour reached the quotation form. The standalone renderer also exercised orbit and zoom. Tested mobile navigation, electric filtering, comparing three vehicles and restoring a shared colour without WebGL.
- Submitted a synthetic test-drive request. The API smoke test covered session enforcement, inventory changes, request status and schedule changes, stale update rejection, CSV, image conversion and sign-out. A PDF vehicle guide returned successfully. A development sign-in before hydration previously sent a temporary credential to a local URL. The password was rotated, the log removed and the forms hardened.
- EMI checks used NPR 1,200,000 with NPR 200,000 down for ten months. Verified NPR 100,000 monthly at zero interest and NPR 105,582 rounded at 12% annual interest. The formula uses monthly rate r, principal P and payment count n, with payment P × r / (1 − (1+r)^−n). Total interest uses unrounded payments.

## Performance

The first local 1440 × 900 headless development run under concurrent browser and build load recorded a median animation callback interval of 34.1 ms, 95th percentile 299.6 ms and effective 11.4 callbacks per second. [Raw initial trace](output/playwright/scene-check.json) includes the early interaction failures. This measures browser callback timing under load, not displayed GPU frames. The target of 30–60 FPS remains unverified. Profile on representative integrated graphics and phones before launch.

All public assets total 4,265,178 bytes. Full and performance Meshopt vehicle files are 1,291,804 and 683,100 bytes. The scene caps pixel ratio, downshifts under load, pauses outside the viewport and renders on demand. No bitmap vehicle textures require KTX2. Glass, floor reflections, ambient noise and contact shadows are approximations. The Himalayan scene uses a generated background and level travel with dust, without terrain collision or suspension simulation. The static fallback keeps quotation choices but cannot display live paint or camera changes.

## Repeat

Use an isolated local preview at http://127.0.0.1:3000. Install Chromium with `npx playwright install chromium` if necessary.

```sh
node scripts/capture.mjs
npm run qa
node scripts/mobile.mjs
node scripts/motion.mjs
node --env-file=.env.local lib/server/test-api.mjs
```

The browser tests support a URL environment variable. Set TEST_WRITES=1 to also submit a sample booking in the QA run. The API script accepts --write to exercise mutations on a disposable local database. Avoid concurrent servers on one embedded database. Check call, WhatsApp and map destinations after real dealer values are configured. Real phones, Safari, Firefox, customer notifications and every possible admin edit have not been verified.


The final production rebuild passed. scripts/motion.mjs successfully clicked and closed all three markers with normal motion enabled. The read-only API smoke suite passed again after credential rotation.


## Revised lighting and laptop profile

Chromium reported an Intel Iris Xe via ANGLE Direct3D 11 on the Windows host with 16 GB installed. The benchmark sets deviceMemory to 8 and hardwareConcurrency to 12, so the previous default was High and the revised default is Balanced. This emulates the choice of quality, not memory pressure on a physical 8 GB machine. The script scrolls from the hero to the wheel in two 48-step passes at 1366 × 768 and measures the second pass. These are requestAnimationFrame callbacks. They do not establish a sustained GPU frame rate.

| Run | Callbacks/s | Median interval (ms) | 95th percentile (ms) |
|---|---:|---:|---:|
| Original, before | 60.1 | 16.7 | 16.7 |
| New materials, after | 21.5 | 33.2 | 99.9 |
| New materials, repeat | 44.3 | 17.0 | 34.5 |
| Final, first run | 34.3 | 16.8 | 83.5 |
| Final, second run | 50.5 | 16.7 | 33.4 |

These short runs varied with system load. The revised renderer recovered some of the initial material-related slowdown. The original baseline was faster in this test. A speedup over the original and a stable 30 or 60 FPS on an 8 GB machine have not been demonstrated. The raw timing files are in output/playwright. For comparison see before-studio.png, final-studio.png and final-wheel.png.

The previous default geometry used 96,144 Sport triangles before culling compared with the original high-quality mesh at 201,136. The moving scene omits the mirror pass on Balanced. Desktop resolution during scroll is capped and can step down again on repeated slow callbacks. Full resting resolution returns after 260 ms without input. The HTML controls stay at native resolution. Switching to Performance lowers the pixel budget further.


