import sharp from "sharp";
import fs from "node:fs";
const folder = "output/playwright/";
const list = ["hero", "wheel", "wire", "cockpit", "sunset"];
const results = {};
for (const name of list) {
  const load = (label) =>
    sharp(folder + label + "-" + name + ".png")
      .removeAlpha()
      .raw()
      .toBuffer();
  const a = await load("baseline"),
    b = await load(process.argv[2] || "optimized");
  let sum = 0,
    changes = 0;
  if (a.length !== b.length) throw Error("Image sizes differ");
  for (let i = 0; i < a.length; i += 3) {
    const diff =
      Math.abs(a[i] - b[i]) +
      Math.abs(a[i + 1] - b[i + 1]) +
      Math.abs(a[i + 2] - b[i + 2]);
    sum += diff;
    if (diff > 30) changes++;
  }
  results[name] = {
    meanAbsoluteChannelError: +(sum / a.length).toFixed(3),
    percentOfPixelsWithMeanChannelErrorAbove10: +(
      (changes * 300) /
      a.length
    ).toFixed(3),
  };
}
console.log(results);
fs.writeFileSync(
  folder + "visual-check.json",
  JSON.stringify(results, null, 2),
);
