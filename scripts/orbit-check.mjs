import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chromium" });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(-550));
});
const btn = (name) => p.getByRole("button", { name, exact: true }).first();
const shot = async (name) => {
  await p.waitForTimeout(1100);
  await p.screenshot({ path: "output/playwright/orbit-" + name + ".png" });
};
try {
  const base = process.env.URL || "http://127.0.0.1:3000";
  await p.goto(base + "/configure");
  await p.locator(".cfg canvas").waitFor({ timeout: 60000 });
  await p.locator(".cfg-progress").waitFor({ state: "hidden", timeout: 60000 });
  await shot("default");
  await btn("Trail").click();
  await btn("Front doors").click();
  await btn("Tango Red").click();
  await shot("trail");
  await p.getByLabel("Camera preset").selectOption("Rear three-quarter");
  await shot("spare");
  await p.getByLabel("Graphics quality").selectOption("high");
  await p.waitForTimeout(2000);
  await btn("Sport").click();
  await btn("Front doors").click();
  await btn("Switch to outdoors").click();
  await shot("sport");
  await p.getByLabel("Graphics quality").selectOption("performance");
  await p.getByLabel("Camera preset").selectOption("Side");
  await shot("side");
  await p.goto(base);
  await p.locator(".stage.ready canvas").waitFor({ timeout: 60000 });
  await p.getByText("Scroll to explore", { exact: true }).click();
  await p.locator(".stage.c1").waitFor();
  await p.waitForTimeout(1250);
  for (const name of ["LED headlamps", "Front doors", "Alloy wheels"]) {
    await btn(name).click();
    await btn("Close detail").click();
  }
  await p.mouse.wheel(0, -900);
  await p.locator(".stage.c0").waitFor();
  await shot("reversed");
  assert.deepEqual(errors, []);
  console.log("Orbit and story checks passed");
} finally {
  await b.close();
}
