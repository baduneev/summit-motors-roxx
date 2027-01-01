import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { SceneProps } from "../../lib/scene";
import { controls } from "./controls";
import { clamp, ease, frame, lerp } from "./lens";
import { contact, particles, softboxes } from "./studio";
import { prepare, disposeTree } from "./vehicle";

const targets = [
  new T.Vector3(0.659, 1.113, 2.1),
  new T.Vector3(0.92, 1.142, 0.252),
  new T.Vector3(0.966, 0.402, -1.425),
];
const technical = [
  new T.Vector3(-0.76, 1.899, -1.46),
  new T.Vector3(-0.93, 1.196, 1.845),
  new T.Vector3(-0.95, 0.402, -1.425),
];

export function mount(root: HTMLDivElement, read: () => SceneProps) {
  const canvas = root.querySelector("canvas")!;
  const spots = [...root.querySelectorAll("button")];
  const lines = [...root.querySelectorAll("polyline")];
  const signalController = new AbortController();
  const { signal } = signalController;
  const manager = new T.LoadingManager();
  const noMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: read().quality !== "performance",
    powerPreference: "default",
    preserveDrawingBuffer: false,
  });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene();
  const env = softboxes(renderer);
  scene.environment = env.texture;
  const camera = new T.PerspectiveCamera(28, 1, 0.023, 50);
  const mirrorCamera = new T.PerspectiveCamera();
  const floorTarget = new T.WebGLRenderTarget(1, 1);
  const ground = contact(floorTarget.texture);
  const dust = particles();
  const key = new T.DirectionalLight(0xfafcff, 1.5);
  const edge = new T.DirectionalLight(0xb6d6ff, 1.5);
  const fill = new T.HemisphereLight(0xe5efff, 0xad9891, 0.24);
  key.position.set(-3, 5, 5);
  edge.position.set(2, 3, -5);
  const wire = new T.MeshBasicMaterial({
    color: 0x92d7ff,
    wireframe: true,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  scene.add(ground, dust, key, edge, fill);
  const model = new T.Group();
  scene.add(model);
  const paint = new T.Color(read().color);
  const desired = new T.Color();
  const cool = new T.Color(0xfff6ed),
    gold = new T.Color(0xffc087);
  const location = new T.Vector3();
  let vehicle: ReturnType<typeof prepare> | undefined;
  let raf = 0,
    prev = 0,
    first = 0,
    active = true,
    loaded = false,
    broken = false;
  let doors = Number(read().config && read().doors),
    sun = Number(read().config && read().outdoor);
  let headlights = Number(!read().config || read().lights);
  let width = 0,
    height = 0,
    dpr = 0;
  let slow = 0,
    quality = read().quality,
    adaptive = 1;
  let previousProgress = 0;
  let lastSpotVisibility = false;
  let lastWire = 0;
  let settleTimer = 0;
  let interacting = false;
  function onScroll() {
    if (previousProgress === read().progress.current) return;
    previousProgress = read().progress.current;
    interacting = true;
    clearTimeout(settleTimer);
    settleTimer = window.setTimeout(() => {
      interacting = false;
      request();
    }, 260);
    request();
  }
  function request() {
    if (!raf && active && vehicle && !signal.aborted && !broken)
      raf = requestAnimationFrame(draw);
  }
  function fail(reason: unknown) {
    if (signal.aborted || broken) return;
    broken = true;
    console.warn("3D vehicle viewer unavailable", reason);
    read().onError();
  }
  const orbit = controls(canvas, request, signal);
  // Do not force layout reads after every scroll position update.
  let viewportW = root.clientWidth,
    viewportH = root.clientHeight;
  const resize = new ResizeObserver(([entry]) => {
    viewportW = Math.round(entry.contentRect.width);
    viewportH = Math.round(entry.contentRect.height);
    request();
  });
  resize.observe(root);
  const visible = new IntersectionObserver((records) => {
    active = records[0].isIntersecting;
    if (active) request();
  });
  visible.observe(root);
  window.addEventListener("roxx:scroll", onScroll, { signal });
  canvas.addEventListener("webglcontextlost", fail, { signal });
  noMotion.addEventListener("change", request, { signal });
  const loader = new GLTFLoader(manager);
  loader.setMeshoptDecoder(MeshoptDecoder);
  let version = 0;
  let wireReady = false;
  // Exercise the actual backbuffer shader variants (including output colour
  // space and MSAA) before revealing the scene. An offscreen target uses a
  // different shader cache key. The normal frame clears this draw immediately.
  function primeWireframe() {
    const probe = new T.PerspectiveCamera(60, 1, 0.1, 24);
    probe.position.set(0, 1, 9);
    probe.lookAt(0, 1, 0);
    ground.visible = dust.visible = false;
    scene.overrideMaterial = wire;
    try {
      renderer.setScissor(0, 0, 2, 2);
      renderer.setScissorTest(true);
      renderer.render(scene, probe);
    } finally {
      renderer.setScissorTest(false);
      scene.overrideMaterial = null;
    }
  }
  function selectModel(lite: boolean) {
    const token = ++version;
    const asset = lite ? "/model/roxx-lite.glb" : "/model/roxx.glb";
    function unavailable(err: unknown) {
      if (token !== version || signal.aborted) return;
      if (!vehicle && !lite) selectModel(true);
      else if (!vehicle) fail(err);
    }
    loader.load(
      asset,
      (file) => {
        if (signal.aborted || token !== version) {
          disposeTree(file.scene);
          return;
        }
        try {
          const next = prepare(file.scene);
          if (vehicle) {
            disposeTree(model);
            model.clear();
          }
          model.add(file.scene);
          vehicle = next;
          wireReady = false;
          if (!loaded) read().onLoad(96);
          request();
        } catch (err) {
          unavailable(err);
        }
      },
      (record) => {
        if (signal.aborted || token !== version || loaded) return;
        if (record.lengthComputable && record.total > 0)
          read().onLoad(Math.round((88 * record.loaded) / record.total));
      },
      unavailable,
    );
  }
  selectModel(quality !== "high");
  function draw(now: number) {
    raf = 0;
    if (!active || signal.aborted || !vehicle || broken) return;
    try {
      render(now, vehicle);
    } catch (err) {
      fail(err);
    }
  }
  function render(now: number, car: ReturnType<typeof prepare>) {
    const props = read(),
      w = viewportW,
      h = viewportH;
    if (!w || !h) return;
    const low = props.quality === "performance";
    const high = props.quality === "high";
    const mobile = innerWidth / innerHeight <= 1.2;
    const dt = clamp((now - prev) / 1000, 0.001, 0.083);
    if (quality !== props.quality) {
      if (high !== (quality === "high")) selectModel(!high);
      quality = props.quality;
      slow = 0;
      adaptive = 1;
    }
    // Ignore long gaps while the viewer sleeps. Only consecutive slow
    // animation frames reduce the resolution of a busy scene.
    if (
      prev &&
      (interacting || props.config) &&
      now - prev < 175 &&
      now - prev > 29
    )
      slow++;
    else slow = Math.max(0, slow - 0.4);
    if (slow >= 5 && adaptive > 0.82) {
      adaptive *= 0.85;
      slow = 0;
    }
    prev = now;
    const maxRatio = high
      ? 1.9
      : low
        ? mobile
          ? 1.25
          : 1
        : mobile
          ? 1.57
          : 1.35;
    const ratio =
      Math.min(
        devicePixelRatio || 1,
        maxRatio,
        Math.sqrt((high ? 3400000 : low ? 880000 : 1640000) / (w * h)),
      ) * (interacting || props.config ? adaptive : 1);
    // Keep the full-resolution text layer independent from the moving canvas.
    // Avoid reallocating the backing store at scroll start on 720p-class
    // screens. Only step down when the frame budget actually requires it.
    const motionRatio =
      interacting && !high && !mobile
        ? Math.min(ratio, Math.sqrt((low ? 520000 : 1060000) / (w * h)))
        : ratio;
    if (w !== width || h !== height || dpr !== motionRatio) {
      width = w;
      height = h;
      dpr = motionRatio;
      renderer.setDrawingBufferSize(w, h, dpr);
      floorTarget.setSize(Math.ceil(w * 0.3), Math.ceil(h * 0.3));
    }
    if (!first) first = now;
    const reduce = noMotion.matches;
    const reveal = reduce || props.config ? 1 : ease(now - first, 0, 860);
    const progress = props.config ? 0 : clamp(props.progress.current, 0, 6);
    const p = reduce ? Math.round(progress) : progress;
    const { view, moving } = orbit(props, mobile, now, dt, reduce);
    const wireAmount = ease(p, 2.366, 2.888) * (1 - ease(p, 3.133, 3.52));
    const exterior = props.config
      ? 0
      : ease(p, 0.663, 0.92) * (1 - ease(p, 1.137, 1.449));
    const inside = 1 - ease(view.radius, 0.953, 2.1);
    const travel = 0.415 * ease(p, 1.13, 2.055) + 3.856 * ease(p, 4.666, 5.884);
    // Track the moving car with a little lead room, allowing it to catch
    // up to the framing as it brakes at the viewpoint.
    const drive = ease(p, 4.666, 5.884);
    const tracking = Math.sin(drive * Math.PI);
    if (!reduce && tracking > 0) {
      view.cx += tracking * (drive - 0.675) * (mobile ? 0.075 : 0.126);
      view.tilt += Math.sin(travel * 4.2) * tracking * 0.008;
      view.bottom += tracking * Math.sin(travel * 5) * 0.003;
    }
    const doorTarget = props.config
      ? Number(props.doors)
      : ease(p, 3.288, 3.755) * (1 - ease(p, 4.405, 4.814)) * (1 - inside);
    const sky = props.config ? Number(props.outdoor) : ease(p, 4.2, 4.8);
    const lightTarget = Number(!props.config || props.lights);
    const smooth = reduce ? 1 : 1 - Math.exp(-dt * 8);
    doors = lerp(doors, doorTarget, props.config ? smooth : 1);
    sun = lerp(sun, sky, props.config ? smooth : 1);
    headlights = lerp(headlights, lightTarget, Math.min(smooth * 1.9, 1));
    desired.set(props.color);
    paint.lerp(desired, smooth);
    const intensity = headlights * (1 - wireAmount);
    model.position.z = travel;
    ground.position.z = travel;
    dust.position.z = travel;
    view.radius += 0.78 * (1 - reveal);
    view.yaw += 0.067 * (1 - reveal);
    frame(camera, w, h, view, travel, doors);
    car.adjust(
      paint,
      intensity,
      doors,
      props.wheels,
      travel,
      sun,
      wireAmount,
      inside,
      low,
      props.config,
    );
    car.beams(view.yaw, view.tilt, intensity * (1 - 0.58 * sun));

    if (!props.config && !wireReady) {
      for (const halo of car.halos) halo.visible = false;
      primeWireframe();
      wireReady = true;
      car.beams(view.yaw, view.tilt, intensity * (1 - 0.58 * sun));
    }
    const phase = p * 1.78 + (1 - reveal) * 2.7;
    key.position.set(lerp(-2 + Math.sin(phase) * 4, -5, sun), 5, travel + 4.73);
    edge.position.z = travel - 4.7;
    key.target.position.z = travel;
    edge.target.position.z = travel;
    key.target.updateMatrixWorld();
    edge.target.updateMatrixWorld();
    key.color
      .copy(cool)
      .lerp(gold, sun * (props.config ? 0.71 : 0.63 + 0.37 * ease(p, 4.82, 6)));
    key.intensity = reveal * (0.84 + sun * 2.62);
    edge.intensity = reveal * (1.73 - 0.92 * sun);
    fill.intensity = (0.17 + inside * 0.54 + 0.46 * sun) * reveal;
    scene.environmentIntensity =
      (0.64 + inside * 0.36 - 0.26 * sun) * (0.042 + 0.958 * reveal);
    scene.environmentRotation.y = 0.147 * Math.sin(phase) + 0.69 * (1 - reveal);
    renderer.toneMappingExposure = 0.946 - inside * 0.088;
    const u = ground.material.uniforms;
    u.headlights.value = intensity * (1 - sun);
    u.sun.value = sun;
    u.opacity.value = 1 - inside;
    u.reflection.value =
      low || (!high && (interacting || moving || reveal < 1))
        ? 0
        : (1 - sun) * (1 - inside) * (1 - wireAmount) * (high ? 1 : 0.69);
    const d = dust.material.uniforms;
    d.scale.value = h * dpr * 0.0041;
    d.travel.value = travel + reveal * 0.64;
    d.sky.value = sun;
    d.density.value =
      0.31 * (1 - sun) + 0.62 * ease(p, 4.73, 5.03) * (1 - ease(p, 5.52, 5.89));
    // A mirror camera preserves the asymmetric lens shift of the hero.
    if (u.reflection.value > 0.005) {
      mirrorCamera.copy(camera);
      mirrorCamera.position.y *= -1;
      mirrorCamera.lookAt(view.x, -view.y, view.z + travel);
      const offset = camera.view!;
      mirrorCamera.setViewOffset(w, h, offset.offsetX, -offset.offsetY, w, h);
      ground.visible = dust.visible = false;
      renderer.setRenderTarget(floorTarget);
      renderer.render(scene, mirrorCamera);
      renderer.setRenderTarget(null);
    }
    ground.visible = inside < 0.99;
    dust.visible =
      !reduce && !low && !mobile && d.density.value > 0.01 && inside < 0.1;
    renderer.render(scene, camera);
    if (wireAmount > 0.002) {
      ground.visible = dust.visible = false;
      for (const halo of car.halos) halo.visible = false;
      renderer.autoClear = false;
      wire.opacity = wireAmount * 0.425;
      scene.overrideMaterial = wire;
      renderer.render(scene, camera);
      scene.overrideMaterial = null;
      renderer.autoClear = true;
    }
    function project(point: T.Vector3) {
      location.copy(point);
      location.z += travel;
      location.project(camera);
      return [
        (location.x * 0.5 + 0.5) * width,
        (0.5 - location.y * 0.5) * height,
      ];
    }
    const showSpots = exterior >= 0.01;
    if (showSpots !== lastSpotVisibility) {
      lastSpotVisibility = showSpots;
      for (const spot of spots) {
        spot.hidden = !showSpots;
        spot.style.display = showSpots ? "block" : "none";
      }
    }
    if (showSpots)
      spots.forEach((spot, i) => {
        const [x, y] = project(targets[i]);
        spot.style.opacity = String(exterior);
        spot.style.transform =
          "translate(" +
          Math.round(clamp(x, 28, width - 28)) +
          "px," +
          Math.round(y) +
          "px) translate(-50%,-50%)";
      });
    if (wireAmount || lastWire)
      lines.forEach((line, i) => {
        line.style.opacity = String(wireAmount * 0.79);
        if (!wireAmount) return;
        const [x, y] = project(technical[i]);
        const size = wireAmount * Math.min(54, w * 0.048);
        const dx = (i === 1 ? 1 : -1) * size,
          dy = (i === 2 ? 1 : -1) * size;
        line.setAttribute(
          "points",
          [x, y, x + dx, y + dy, x + dx * 2.1, y + dy].join(" "),
        );
      });
    lastWire = wireAmount;
    if (!loaded) {
      loaded = true;
      props.onLoad(100);
    }
    const diff =
      Math.abs(doors - doorTarget) +
      Math.abs(sun - sky) +
      Math.abs(headlights - lightTarget) +
      Math.abs(paint.r - desired.r) +
      Math.abs(paint.g - desired.g) +
      Math.abs(paint.b - desired.b);
    if (moving || reveal < 1 || diff > 0.001) request();
  }
  return {
    request,
    dispose() {
      clearTimeout(settleTimer);
      signalController.abort();
      resize.disconnect();
      visible.disconnect();
      cancelAnimationFrame(raf);
      manager.abort();
      disposeTree(scene);
      floorTarget.dispose();
      env.dispose();
      wire.dispose();
      renderer.dispose();
    },
  };
}
