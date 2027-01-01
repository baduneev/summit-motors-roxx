// Chromium, production server. Compare identical scroll steps and actual WebGL submissions.
import { chromium } from "playwright";
import fs from "node:fs";
const id = process.argv[2] || "optimized";
const browser = await chromium.launch({ channel: "chromium" });
const page = await browser.newPage({
  viewport: {
    width: Number(process.env.WIDTH || 1366),
    height: Number(process.env.HEIGHT || 768),
  },
});
page.on("pageerror", (e) => console.log(e.message));
page.on("console", (m) => {
  if (m.type() === "error") console.log(m.text().slice(-1000));
});
await page.addInitScript(() => {
  Object.defineProperty(navigator, "deviceMemory", { value: 8 });
  Object.defineProperty(navigator, "hardwareConcurrency", { value: 12 });
  const stats = (window.perf = { calls: 0, batches: 0, resizes: 0 });
  const proto = WebGL2RenderingContext.prototype;
  for (const k of [
    "drawElements",
    "drawArrays",
    "drawElementsInstanced",
    "drawArraysInstanced",
  ]) {
    const orig = proto[k];
    proto[k] = function (...args) {
      stats.calls++;
      return orig.apply(this, args);
    };
  }
  new MutationObserver((rs) => (stats.resizes += rs.length)).observe(document, {
    attributes: true,
    subtree: true,
    attributeFilter: ["width", "height"],
  });
});
try {
  await page.goto(process.env.URL || "http://127.0.0.1:3000/", {
    timeout: 120000,
  });
  await page.locator(".stage.ready canvas").waitFor({ timeout: 90000 });
  await page.waitForTimeout(2000);
  const folder = "output/playwright/";
  const result = await page.evaluate(async () => {
    const gl = document.querySelector("canvas").getContext("webgl2");
    const gpu = gl.getParameter(
      gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
    );
    const frame = () =>
      new Promise((resolve) => requestAnimationFrame(resolve));
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const rows = [];
    for (let pass = 0; pass < 3; pass++) {
      let prev = await frame(),
        calls = window.perf.calls,
        sizes = window.perf.resizes;
      const data = [];
      for (let i = 1; i <= 216; i++) {
        const progress = pass === 1 ? 6 - i / 36 : i / 36;
        window.scrollTo(0, Math.round(progress * innerHeight));
        let now = await frame();
        data.push([
          +progress.toFixed(3),
          +(now - prev).toFixed(2),
          window.perf.calls - calls,
          gl.drawingBufferWidth,
        ]);
        calls = window.perf.calls;
        prev = now;
      }
      const rendered = data.filter((r) => r[2] > 0),
        ms = data.reduce((sum, r) => sum + r[1], 0);
      const times = data.map((r) => r[1]).sort((a, b) => a - b);
      rows.push({
        renderHz: +((rendered.length * 1000) / ms).toFixed(2),
        rafHz: +(216000 / ms).toFixed(2),
        p95: times[205],
        longFrames: times.filter((v) => v > 25).length,
        drawsPerFrame: Math.round(
          rendered.reduce((s, r) => s + r[2], 0) / rendered.length,
        ),
        sizes: window.perf.resizes - sizes,
        data,
      });
      await wait(750);
    }
    return { gpu, viewport: [innerWidth, innerHeight], rows };
  });
  fs.writeFileSync(folder + id + "-profile.json", JSON.stringify(result));
  console.log(
    result.gpu,
    result.rows.map(({ data, ...row }) => row),
  );
  for (const [name, y] of [
    ["hero", 0],
    ["wheel", 2],
    ["wire", 3],
    ["cockpit", 4],
    ["sunset", 6],
  ]) {
    await page.evaluate((i) => window.scrollTo(0, innerHeight * i), y);
    await page.waitForTimeout(1250);
    await page.screenshot({ path: folder + id + "-" + name + ".png" });
  }
} finally {
  await browser.close();
}
