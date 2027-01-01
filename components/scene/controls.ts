import type { SceneProps } from "../../lib/scene";
import {
  clamp,
  ease,
  interpolate,
  lerp,
  preset,
  story,
  type View,
} from "./lens";

export function controls(
  canvas: HTMLCanvasElement,
  changed: () => void,
  signal: AbortSignal,
) {
  let config = false,
    lastId = -1,
    interior = false,
    since = 0;
  let goal = preset("Front three-quarter"),
    current = goal,
    start = goal;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let horizontal = 0,
    vertical = 0,
    yaw = 0,
    tilt = 0;
  const pointers = new Map<number, [number, number]>();
  function distance() {
    const [[x, y], [a, b]] = [...pointers.values()];
    return Math.max(2, Math.hypot(a - x, b - y));
  }
  function to(view: View, duration: number) {
    start = { ...current };
    goal = view;
    goal.yaw =
      start.yaw +
      Math.atan2(
        Math.sin(goal.yaw - start.yaw),
        Math.cos(goal.yaw - start.yaw),
      );
    since = performance.now();
    ms = duration;
    changed();
  }
  let ms = 0;
  function zoom(factor: number, duration = 182) {
    to(
      {
        ...goal,
        zoom: clamp(
          goal.zoom * factor,
          interior ? 0.85 : 0.7,
          interior ? 1.76 : 2.5,
        ),
      },
      duration,
    );
  }
  function turn(dx: number, dy: number) {
    const next = { ...goal };
    if (interior) {
      // Keep the driver's eye fixed and pan the look target around it.
      const x = goal.x + goal.radius * Math.sin(goal.yaw) * Math.cos(goal.tilt);
      const y = goal.y + goal.radius * Math.sin(goal.tilt);
      const z = goal.z + goal.radius * Math.cos(goal.yaw) * Math.cos(goal.tilt);
      next.yaw -= dx;
      next.tilt = clamp(goal.tilt - dy, -0.53, 0.95);
      next.x = x - goal.radius * Math.sin(next.yaw) * Math.cos(next.tilt);
      next.y = y - goal.radius * Math.sin(next.tilt);
      next.z = z - goal.radius * Math.cos(next.yaw) * Math.cos(next.tilt);
    } else {
      next.yaw -= dx;
      next.tilt = clamp(goal.tilt + dy, -0.069, 1.568);
    }
    to(next, 93);
  }
  canvas.addEventListener(
    "pointerdown",
    (event) => {
      if (!config || event.button !== 0) return;
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = "grabbing";
      pointers.set(event.pointerId, [event.clientX, event.clientY]);
    },
    { signal },
  );
  window.addEventListener(
    "pointermove",
    (event) => {
      if (!config) {
        if (event.pointerType !== "mouse" || reducedMotion.matches) return;
        horizontal = (event.clientX / innerWidth - 0.5) * 0.097;
        vertical = (event.clientY / innerHeight - 0.5) * 0.045;
        changed();
        return;
      }
      const old = pointers.get(event.pointerId);
      if (!old) return;
      const before = pointers.size === 2 ? distance() : 0;
      pointers.set(event.pointerId, [event.clientX, event.clientY]);
      if (before) zoom(distance() / before, 82);
      else
        turn(
          ((event.clientX - old[0]) * 4.73) / canvas.clientWidth,
          ((event.clientY - old[1]) * 2.75) / canvas.clientHeight,
        );
    },
    { signal },
  );
  function release(event: PointerEvent) {
    pointers.delete(event.pointerId);
    canvas.style.cursor = config ? "grab" : "default";
  }
  canvas.addEventListener("lostpointercapture", release, { signal });
  canvas.addEventListener(
    "wheel",
    (event) => {
      if (!config || event.ctrlKey) return;
      event.preventDefault();
      event.stopPropagation();
      zoom(Math.exp(-event.deltaY * 0.0016));
    },
    { signal, passive: false },
  );
  canvas.addEventListener(
    "keydown",
    (event) => {
      if (!config) return;
      switch (event.key) {
        case "ArrowLeft":
          turn(-0.232, 0);
          break;
        case "ArrowRight":
          turn(0.232, 0);
          break;
        case "ArrowUp":
          turn(0, 0.155);
          break;
        case "ArrowDown":
          turn(0, -0.155);
          break;
        case "+":
        case "=":
          zoom(1.16);
          break;
        case "-":
          zoom(1 / 1.16);
          break;
        default:
          return;
      }
      event.preventDefault();
    },
    { signal },
  );
  return (
    props: SceneProps,
    mobile: boolean,
    now: number,
    delta: number,
    reduced: boolean,
  ) => {
    const p = props.progress.current;
    if (!props.config) {
      config = false;
      const view = story(reduced ? Math.round(p) : p, mobile);
      const strength = (1 - ease(p, 0.033, 0.93)) * (mobile || reduced ? 0 : 1);
      const k = 1 - Math.exp(-delta * 5.2);
      yaw = lerp(yaw, horizontal * strength, k);
      tilt = lerp(tilt, vertical * strength, k);
      if (!strength) yaw = tilt = 0;
      view.yaw += yaw;
      view.tilt += tilt;
      return {
        view,
        moving:
          Math.abs(yaw - horizontal * strength) +
            Math.abs(tilt - vertical * strength) >
          0.00042,
      };
    }
    const { preset: selection, id } = props.camera;
    if (!config || id !== lastId) {
      const first = !config;
      config = true;
      lastId = id;
      if (!first && selection.startsWith("Zoom")) {
        zoom(selection === "Zoom in" ? 1.21 : 1 / 1.21);
      } else {
        const cabin = selection === "Interior";
        to(preset(selection), first ? 0 : cabin !== interior ? 710 : 572);
        interior = cabin;
      }
    }
    const t = reduced || !ms ? 1 : ease(now - since, 0, ms);
    // Repeated input may land more often than a display refresh. Damping
    // short gestures per-frame keeps dragging responsive during input.
    current =
      ms < 250 && t < 1
        ? interpolate(current, goal, 1 - Math.exp(-delta * 27))
        : interpolate(start, goal, t);
    return { view: current, moving: t < 1 };
  };
}
