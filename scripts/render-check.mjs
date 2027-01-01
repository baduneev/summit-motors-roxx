import { chromium } from "playwright";
import fs from "node:fs";
const label = process.argv[2] || "current";
const browser = await chromium.launch({
  channel: "chromium",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
page.on("console", (msg) => {
  if (msg.type() === "error") console.log(msg.text().slice(-1500));
});
page.on("pageerror", (e) => console.log(e.message));
const folder = "output/playwright/";
await page.addInitScript(() => {
  Object.defineProperty(navigator, "deviceMemory", { value: 8 });
  Object.defineProperty(navigator, "hardwareConcurrency", { value: 12 });
});
try {
  await page.goto(process.env.URL || "http://127.0.0.1:3000", {
    timeout: 120000,
  });
  await page.locator(".stage.ready canvas").waitFor({ timeout: 90000 });
  await page.waitForTimeout(2200);
  const shot = async (n) =>
    page.screenshot({ path: folder + label + "-" + n + ".png" });
  await shot("studio");
  const report = await page.evaluate(async () => {
    const canvas = document.querySelector("canvas"),
      gl = canvas.getContext("webgl2"),
      gpu = gl.getParameter(
        gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
      );
    const times = [],
      pixels = new Set();
    const frame = () =>
      new Promise((resolve) => requestAnimationFrame(resolve));
    for (let pass = 0; pass < 2; pass++) {
      const start = await frame();
      let last = start;
      for (let i = 1; i <= 48; i++) {
        window.scrollTo(0, Math.round((innerHeight * i) / 24));
        const t = await frame();
        if (pass) times.push(t - last);
        last = t;
        pixels.add(canvas.width);
      }
      await new Promise((r) => setTimeout(r, 650));
      if (!pass) {
        window.scrollTo(0, 0);
        await new Promise((r) => setTimeout(r, 850));
      }
    }
    const a = times.toSorted((a, b) => a - b);
    return {
      gpu,
      pixels: [...pixels],
      median: a[24],
      p95: a[45],
      hz: 48000 / times.reduce((x, y) => x + y),
      times,
    };
  });
  console.log(JSON.stringify(report));
  fs.writeFileSync(
    folder + label + "-timing.json",
    JSON.stringify(report, null, 2),
  );
  await shot("wheel");
} finally {
  await browser.close();
}
