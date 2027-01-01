import * as T from "three";

export const { clamp, lerp, smoothstep: ease } = T.MathUtils;
const radians = T.MathUtils.degToRad;

const standard = {
  yaw: radians(37),
  tilt: radians(1.4),
  radius: 6.94,
  x: 0,
  y: 0.95,
  z: 0,
  // framing is the fraction of the composition fitted to the car's hull.
  framing: 1,
  fov: 28,
  zoom: 1,
  cx: 0.638,
  cy: 0.53,
  bottom: 0.825,
  width: 0.618,
  height: 0.59,
};
export type View = typeof standard;
export const cabin: View = {
  ...standard,
  x: -0.225,
  y: 1.265,
  z: 0.54,
  radius: 0.715,
  tilt: 0.38,
  yaw: -Math.PI + 0.296,
  framing: 0,
  cx: 0.5,
  cy: 0.51,
  fov: 87,
};
export function interpolate(a: View, b: View, t: number): View {
  const c = { ...a };
  for (const key of Object.keys(c) as (keyof View)[])
    c[key] = lerp(a[key], b[key], t);
  return c;
}
export function preset(name: string): View {
  const anchor = {
    ...standard,
    cx: 0.5,
    cy: 0.5,
    bottom: 0,
    width: 0.85,
    height: 0.7,
  };
  switch (name) {
    case "Front":
      return { ...anchor, yaw: 0 };
    case "Rear":
      return { ...anchor, yaw: Math.PI };
    case "Side":
      return { ...anchor, yaw: Math.PI / 2 };
    case "Rear three-quarter":
      return { ...anchor, yaw: Math.PI * 0.72, tilt: 0.13 };
    case "Interior":
      return {
        ...cabin,
        bottom: 0,
        width: anchor.width,
        height: anchor.height,
      };
    case "Top":
      return { ...anchor, yaw: Math.PI / 2, tilt: Math.PI / 2 - 0.001 };
    default:
      return anchor;
  }
}
export function story(p: number, mobile: boolean): View {
  const hero = mobile
    ? { ...standard, width: 0.964, height: 0.387, cx: 0.5, bottom: 0.704 }
    : { ...standard };
  const side = {
    ...hero,
    yaw: mobile ? 1.198 : 1.36,
    tilt: 0.097,
    radius: 9,
    width: mobile ? 0.864 : hero.width,
  };
  const grille = {
    ...hero,
    yaw: 0.39,
    tilt: 0.025,
    radius: 4.7,
    z: 0.88,
    zoom: 1.3,
    bottom: 0.84,
  };
  const wheel = {
    ...hero,
    yaw: 1.285,
    tilt: 0.07,
    radius: 2.3,
    x: 0.76,
    y: 0.502,
    z: 1.373,
    framing: 0,
    fov: mobile ? 51 : 33,
    cy: mobile ? 0.567 : 0.533,
    cx: mobile ? 0.5 : 0.602,
  };
  const blueprint = {
    ...hero,
    radius: 8.2,
    yaw: -0.83,
    tilt: 0.36,
    bottom: mobile ? 0.738 : 0.81,
  };
  const door = {
    ...hero,
    radius: 2.48,
    yaw: -1.8,
    tilt: 0.141,
    x: -0.81,
    y: 1.205,
    z: 0.33,
    framing: 0,
    fov: mobile ? 59 : 45,
    cy: 0.53,
  };
  const driver = {
    ...cabin,
    cx: mobile ? 0.5 : 0.593,
    cy: mobile ? 0.582 : 0.51,
    fov: mobile ? 107 : 87,
  };
  const trail = {
    ...hero,
    radius: 7.61,
    yaw: -1.104,
    tilt: 0.12,
    bottom: mobile ? 0.736 : 0.819,
    width: hero.width * 0.91,
    height: hero.height * 0.92,
  };
  const summit = {
    ...hero,
    yaw: -0.562,
    tilt: 0.053,
    radius: 8.94,
    width: hero.width * 0.848,
    height: hero.height * 0.86,
    bottom: mobile ? 0.728 : 0.817,
  };
  const frames: [number, View][] = [
    [0, hero],
    [0.332, grille],
    [0.941, side],
    [1.09, side],
    [1.91, wheel],
    [2.08, wheel],
    [2.956, blueprint],
    [3.09, blueprint],
    [3.613, door],
    [3.948, driver],
    [4.093, driver],
    [4.445, door],
    [4.91, trail],
    [5.16, trail],
    [6, summit],
  ];
  for (let i = 1; i < frames.length; i++) {
    const [stop, b] = frames[i];
    const [start, a] = frames[i - 1];
    if (p <= stop) return interpolate(a, b, ease(p, start, stop));
  }
  return summit;
}

// Support points on the roof, bumpers, tyres and spare are sufficient to
// frame the vehicle from any direction without traversing the mesh each frame.
const hull: T.Vector3[] = [];
for (const sign of [-1, 1]) {
  for (const [x, y, z] of [
    [0.89, 0.44, 2.11],
    [0.893, 1.12, 2.04],
    [0.78, 1.338, 1.92],
    [0.785, 1.905, 0.31],
    [0.789, 1.902, -1.986],
    [0.908, 1.446, -2.049],
    [0.932, 0.48, -2.113],
    [0.383, 1.29, -2.377],
    [0.379, 0.73, -2.377],
    [1.078, 1.28, 0.739],
    [0.937, 0, 1.426],
    [0.937, 0, -1.426],
    [0.94, 0.151, 1.732],
    [0.94, 0.151, -1.732],
  ])
    hull.push(new T.Vector3(x * sign, y, z));
}
const q = new T.Vector3();
const openDoors = [new T.Vector3(), new T.Vector3()];
const supports = [...hull, ...openDoors];
export function frame(
  camera: T.PerspectiveCamera,
  width: number,
  height: number,
  view: View,
  offset: number,
  doors: number,
) {
  const { x, y, z, radius, yaw, tilt, cx, cy, bottom, framing } = view;
  camera.position.set(
    x + radius * Math.cos(tilt) * Math.sin(yaw),
    y + radius * Math.sin(tilt),
    z + radius * Math.cos(tilt) * Math.cos(yaw),
  );
  camera.lookAt(x, y, z);
  camera.updateMatrixWorld();
  let l = Infinity,
    r = -Infinity,
    b = Infinity,
    t = -Infinity;
  if (framing > 0) {
    openDoors[0].set(
      0.927 + Math.sin(doors * 1.1),
      1.134,
      0.789 - Math.cos(doors * 1.1),
    );
    openDoors[1].copy(openDoors[0]).x *= -1;
    for (const point of supports) {
      q.copy(point).applyMatrix4(camera.matrixWorldInverse);
      const u = q.x / Math.max(-q.z, 0.35),
        v = q.y / Math.max(-q.z, 0.35);
      l = Math.min(l, u);
      r = Math.max(r, u);
      b = Math.min(b, v);
      t = Math.max(t, v);
    }
  } else l = r = b = t = 0;
  const fit = Math.max(
    ((r - l) * height) / (width * view.width),
    (t - b) / view.height,
  );
  const field =
    lerp(2 * Math.tan(radians(view.fov) / 2), fit, framing) / view.zoom;
  const anchor = bottom ? lerp(cy, bottom, framing) : cy;
  const dy = bottom ? b : (t + b) * 0.5;
  const ox = (0.5 - cx) * width + (((l + r) * 0.5 * height) / field) * framing;
  const oy = (0.5 - anchor) * height - ((dy * height) / field) * framing;
  camera.position.z += offset;
  camera.fov = T.MathUtils.radToDeg(2 * Math.atan(field / 2));
  camera.setViewOffset(width, height, ox, oy, width, height);
  camera.updateMatrixWorld();
}
