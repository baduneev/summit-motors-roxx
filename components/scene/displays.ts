import * as T from "three";

// One mipmapped atlas shared by the two displays. No animation-frame uploads.
export function dashboardAtlas() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  const white = "#eaf5ff",
    cyan = "#39cdff";
  function panel(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    r = 0,
  ) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }
  function path(color: string, width: number, ...points: number[]) {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    for (let i = 0; i < points.length; i += 2)
      ctx.lineTo(points[i], points[i + 1]);
    ctx.stroke();
  }
  function label(
    text: string,
    x: number,
    y: number,
    size: number,
    color = white,
  ) {
    ctx.font = "600 " + size + "px Arial";
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.fillText(text, x, y);
  }
  panel(0, 0, 1024, 1024, "#050b15");
  ctx.save();
  ctx.beginPath();
  ctx.rect(102, 60, 916, 448);
  ctx.clip();
  panel(102, 60, 916, 448, "#172637");
  path("#183d3b", 125, 70, 310, 270, 375, 502, 530);
  path("#173e5f", 48, 490, 550, 410, 315, 448, 170, 420, 40);
  for (let i = -6; i < 20; i++) {
    const x = i * 83;
    path("#304355", 5, x, 40, x + 68, 225, x + 210, 530);
    path("#304355", 5, 80, x + 76, 600, x - 110, 950, x - 140, 1100, x - 200);
  }
  for (const road of [
    [58, 478, 415, 290, 540, 245, 802, 215, 1050, 124],
    [577, 26, 625, 182, 752, 321, 816, 509],
    [86, 246, 326, 184, 504, 100, 782, 95, 946, 12],
  ]) {
    path("#101e2d", 23, ...road);
    path("#647487", 12, ...road);
  }
  const route = [581, 428, 516, 253, 660, 232, 803, 215, 761, 99];
  path("#0952a2", 27, ...route);
  path(cyan, 13, ...route);
  label("PATAN", 318, 386, 20, "#91a2b3");
  label("KATHMANDU", 887, 299, 20, "#91a2b3");
  panel(731, 78, 60, 60, "#ff5348", 30);
  panel(749, 96, 24, 24, white, 12);
  ctx.translate(580, 420);
  ctx.rotate(-0.35);
  path(white, 12, -29, 35, 0, -42, 29, 35, 0, 20, -29, 35);
  ctx.fillStyle = "#1286f9";
  ctx.fill();
  ctx.restore();
  panel(126, 86, 291, 123, "#061628", 16);
  path(cyan, 11, 176, 179, 176, 132, 218, 132, 197, 111, 218, 132, 197, 153);
  label("850 m", 311, 143, 43);
  label("Ring Road", 311, 178, 24, "#a5c6dc");
  panel(734, 409, 263, 78, "#081929", 15);
  label("24 min", 812, 458, 32, cyan);
  label("12 km", 928, 457, 26);
  label("10:42", 61, 43, 31);
  label("NAVIGATION", 239, 42, 26, cyan);
  label("22°      4G      24°C", 861, 42, 26);
  panel(11, 159, 81, 80, "#126598", 18);
  path(white, 6, 24, 113, 51, 88, 78, 113, 71, 113, 71, 132, 31, 132, 31, 113);
  path(white, 6, 30, 217, 51, 174, 72, 217, 51, 205, 30, 217);
  path(white, 6, 35, 312, 35, 270, 70, 262, 70, 302);
  for (const x of [35, 70])
    panel(x - 15, 299 + (x === 35 ? 10 : 0), 18, 14, white, 7);
  for (const x of [27, 56])
    for (const y of [365, 394]) panel(x, y, 19, 19, white, 4);
  // Cluster coordinates compensate for the wider physical binnacle.
  ctx.translate(0, 512);
  ctx.scale(1, 512 / 430);
  for (const x of [209, 815]) {
    ctx.save();
    ctx.translate(x, 222);
    for (let i = 0; i <= 40; i++) {
      const angle = 2.35 + (i * 4.72) / 40;
      const a = Math.cos(angle),
        b = Math.sin(angle);
      const color = x === 209 && i > 31 ? "#ff5839" : cyan;
      const r = i % 5 ? 156 : 134;
      path(
        color,
        8,
        179 * a,
        179 * b,
        186 * Math.cos(angle + 0.049),
        186 * Math.sin(angle + 0.049),
      );
      path(white, i % 5 ? 2 : 5, r * a, r * b, 166 * a, 166 * b);
      if (i % 5 === 0)
        label(String(i * (x === 209 ? 0.2 : 5)), 109 * a, 109 * b + 9, 24);
    }
    path("#ff633c", 7, 0, 0, -115, 94);
    panel(-17, -17, 34, 34, "#8294aa", 17);
    label(x === 209 ? "RPM × 1000" : "km/h", 0, 95, 20);
    ctx.restore();
  }
  label("P", 455, 74, 42, cyan);
  label("10:42", 567, 72, 27);
  label("0", 512, 197, 122);
  label("km/h", 512, 239, 28);
  path(cyan, 4, 405, 357, 461, 269, 563, 269, 619, 357);
  panel(467, 286, 90, 58, "#92aabc", 14);
  panel(477, 294, 70, 23, "#12202e", 6);
  for (const x of [471, 534]) panel(x, 320, 19, 10, "#ff4439", 4);
  label("00428 km", 512, 396, 25);
  const atlas = new T.CanvasTexture(canvas);
  atlas.colorSpace = T.SRGBColorSpace;
  atlas.flipY = false;
  atlas.anisotropy = 2;
  return atlas;
}
