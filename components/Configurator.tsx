"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createStore, useStore } from "zustand";
import {
  ArrowLeft,
  ArrowUpRight,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  DoorOpen,
  Lightbulb,
  Maximize,
  Minimize,
  Minus,
  Mountain,
  Plus,
  RotateCcw,
  Settings2,
  Share2,
  Warehouse,
} from "lucide-react";
import { money, palette, type Vehicle } from "@/lib/catalog";
import type { SceneProps } from "@/lib/scene";
import type { Lead } from "./Site";
import Scene from "./Scene";
import "./configurator.css";

const views = [
  "Front three-quarter",
  "Front",
  "Rear",
  "Side",
  "Rear three-quarter",
  "Top",
  "Interior",
];
const alloys = ["Sport", "Trail"];
const options = [
  { id: "mats", label: "All-weather mats", price: 12000 },
  { id: "liner", label: "Cargo liner", price: 8500 },
];
type Build = {
  variant: number;
  paint: string;
  wheels: number;
  extras: string[];
  lights: boolean;
  doors: boolean;
  outdoor: boolean;
  quality: SceneProps["quality"];
};

function parseLink(v: Vehicle): Build {
  const q = new URLSearchParams(window.location.search);
  return {
    variant: Math.max(
      0,
      v.variants.findIndex((item) => item.name === q.get("variant")),
    ),
    paint:
      v.colors.find((name) => name === q.get("color")) ||
      v.colors[0] ||
      "Everest White",
    wheels: q.get("wheels") === "Trail" ? 1 : 0,
    extras: options
      .filter((item) => q.getAll("extra").includes(item.id))
      .map((item) => item.id),
    lights: q.get("lights") !== "off",
    doors: q.get("doors") === "open",
    outdoor: q.get("scene") === "outdoor",
    quality: initialQuality(),
  };
}

function Rim({ trail }: { trail: boolean }) {
  const n = trail ? 8 : 5;
  return (
    <svg width="36" height="36" viewBox="-20 -20 40 40" fill="none" aria-hidden>
      <circle r="18" stroke="#96999e" strokeWidth="1.5" fill="#080808" />
      {Array.from({ length: n }, (_, i) => (
        <path
          key={i}
          transform={`rotate(${(i * 360) / n})`}
          d={
            trail
              ? "M-2 -3 L-3 -17 L3 -17 L2 -3Z"
              : "M-6 -16 L-1 -3 L1 -3 L6 -16 L4 -17 L0 -8 L-4 -17Z"
          }
          fill={trail ? "#80848a" : "#dbdde1"}
        />
      ))}
      <circle r="4" fill="#151519" stroke="#939498" />
    </svg>
  );
}

export default function Configurator({ v, lead }: { v: Vehicle; lead: Lead }) {
  const [store] = useState(() =>
    createStore<Build>(() => ({
      variant: 0,
      paint: v.colors[0] || "Everest White",
      wheels: 0,
      extras: [],
      lights: true,
      doors: false,
      outdoor: false,
      quality: "balanced",
    })),
  );
  const state = useStore(store);
  const update = store.setState;
  const { variant, paint, wheels, extras, lights, doors, outdoor, quality } =
    state;
  const [ready, start] = useState(false);
  const [loaded, load] = useState(0);
  const [fallback, fail] = useState(false);
  const [camera, move] = useState({ preset: views[0], id: 0 });
  const [view, setView] = useState(views[0]);
  const [review, show] = useState(false);
  const [shared, copied] = useState(false);
  const [url, setUrl] = useState("");
  const [full, expand] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const progress = useRef(0);
  const trim = v.variants[variant] ?? v.variants[0];
  const included = options.filter((x) => extras.includes(x.id));
  const total = trim.price + included.reduce((n, x) => n + x.price, 0);
  const details = [
    ["Model", v.name],
    ["Variant", trim.name],
    ["Paint", paint],
    ["Alloy wheels", alloys[wheels]],
    ["Accessories", included.map((x) => x.label).join(", ") || "None"],
  ];
  const message = details
    .map(([label, value]) => label + " – " + value)
    .concat("Demo estimate – " + money(total))
    .join("\n");
  useEffect(() => {
    update(parseLink(v));
    start(true);
    const sync = () => expand(document.fullscreenElement === stage.current);
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") expand(false);
    };
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("keydown", escape);
    };
  }, [update, v]);
  useEffect(() => {
    copied(false);
    setUrl("");
  }, [state]);
  useEffect(() => {
    if (!shared) return;
    const t = setTimeout(() => copied(false), 2600);
    return () => clearTimeout(t);
  }, [shared]);
  function aim(preset: string) {
    if (!preset.startsWith("Zoom")) setView(preset);
    move((prev) => ({ preset, id: prev.id + 1 }));
  }
  async function fullscreen() {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (full) expand(false);
    else
      try {
        await stage.current!.requestFullscreen();
      } catch {
        expand(true);
      }
  }
  async function share() {
    const link = new URL("/configure", window.location.origin);
    const q = link.searchParams;
    q.set("variant", trim.name);
    q.set("color", paint);
    q.set("wheels", alloys[wheels]);
    extras.forEach((id) => q.append("extra", id));
    if (!lights) q.set("lights", "off");
    if (doors) q.set("doors", "open");
    if (outdoor) q.set("scene", "outdoor");
    try {
      await navigator.clipboard.writeText(link.href);
      copied(true);
    } catch {
      setUrl(link.href);
    }
  }
  const icon = (
    label: string,
    content: React.ReactNode,
    action: () => void,
    pressed?: boolean,
  ) => (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={action}
      aria-pressed={pressed}
    >
      {content}
    </button>
  );
  return (
    <main className="cfg" data-lenis-prevent>
      <div ref={stage} className={"cfg-stage" + (full ? " cfg-full" : "")}>
        <div className="cfg-land" style={{ opacity: outdoor ? 1 : 0 }} />
        {fallback ? (
          <div
            className="cfg-photo"
            style={{ backgroundImage: `url("${v.images[0]}")` }}
          />
        ) : (
          ready && (
            <Scene
              config
              progress={progress}
              color={palette[paint] || "#dededa"}
              {...{ lights, doors, outdoor, quality, camera, wheels }}
              onLoad={load}
              onError={() => fail(true)}
              onHotspot={() => {}}
            />
          )
        )}
        {!fallback && loaded < 100 && (
          <div className="cfg-progress" role="status">
            Loading 3D · {loaded}%
          </div>
        )}
        <div className="cfg-top">
          {!full && (
            <Link href="/">
              <ArrowLeft size={18} /> <span>Exit</span>
            </Link>
          )}
          <div className="cfg-tools">
            {!fallback && (
              <>
                {icon(
                  outdoor ? "Switch to studio" : "Switch to outdoors",
                  outdoor ? <Warehouse /> : <Mountain />,
                  () => update({ outdoor: !outdoor }),
                  outdoor,
                )}
                <label title="Graphics quality">
                  <Settings2 />
                  <select
                    aria-label="Graphics quality"
                    value={quality}
                    onChange={(e) =>
                      update({ quality: e.target.value as Build["quality"] })
                    }
                  >
                    <option value="high">High</option>
                    <option value="balanced">Balanced</option>
                    <option value="performance">Performance</option>
                  </select>
                </label>
              </>
            )}
            {icon(
              full ? "Exit fullscreen" : "Fullscreen",
              full ? <Minimize /> : <Maximize />,
              fullscreen,
            )}
          </div>
        </div>
        {fallback ? (
          <div className="cfg-static">
            Static preview · Selections apply to your quotation.
          </div>
        ) : (
          <div className="cfg-bottom">
            <span className="cfg-hint">
              {view === "Interior" ? "Drag to look around" : "Drag to rotate"} ·{" "}
              {view === "Interior" ? "Cockpit" : "360°"}
            </span>
            <div className="cfg-tools">
              <label className="cfg-camera">
                <Camera />
                <span>{view.replace("three-quarter", "¾")}</span>
                <ChevronDown />
                <select
                  aria-label="Camera preset"
                  onChange={(e) => aim(e.target.value)}
                  value={view}
                >
                  {views.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              {icon("Zoom out", <Minus />, () => aim("Zoom out"))}
              {icon("Zoom in", <Plus />, () => aim("Zoom in"))}
              {icon("Reset camera", <RotateCcw />, () => aim(views[0]))}
              {icon(
                "Headlights",
                <Lightbulb />,
                () => update({ lights: !lights }),
                lights,
              )}
              {icon(
                "Front doors",
                <DoorOpen />,
                () => update({ doors: !doors }),
                doors,
              )}
            </div>
          </div>
        )}
      </div>
      <aside className="cfg-panel" aria-label="Vehicle options">
        <div className="cfg-scroll" ref={panel}>
          <div className="cfg-head">
            <h1>{v.name}</h1>
            <button
              type="button"
              className="cfg-share"
              aria-label="Share configuration"
              title="Copy configuration link"
              onClick={share}
            >
              {shared ? (
                <>
                  <Check size={17} /> Link copied
                </>
              ) : (
                <>
                  <Share2 size={17} /> Share
                </>
              )}
            </button>
          </div>
          {url && (
            <input
              aria-label="Configuration link"
              className="cfg-url"
              value={url}
              readOnly
              onFocus={(e) => e.target.select()}
              ref={(n) => {
                n?.select();
              }}
            />
          )}
          {review ? (
            <section className="cfg-summary">
              <h2>Configuration summary</h2>
              {details.map(([key, value]) => (
                <div key={key}>
                  <span>{key}</span>
                  <strong>{value}</strong>
                </div>
              ))}
              <div>
                <span>Base price</span>
                <strong>{money(trim.price)}</strong>
              </div>
              {included.map((x) => (
                <div key={x.id}>
                  <span>{x.label}</span>
                  <strong>{money(x.price)}</strong>
                </div>
              ))}
            </section>
          ) : (
            <>
              <label className="cfg-row cfg-select">
                Variant
                <select
                  value={variant}
                  onChange={(e) => update({ variant: Number(e.target.value) })}
                  aria-label="Variant"
                >
                  {v.variants.map((x, i) => (
                    <option key={i} value={i}>
                      {x.name}
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} />
              </label>
              <section className="cfg-row">
                <h2>
                  Exterior colour <span>{paint}</span>
                </h2>
                <div className="cfg-swatches">
                  {v.colors.map((name) => (
                    <button
                      key={name}
                      title={name}
                      aria-label={name}
                      aria-pressed={paint === name}
                      onClick={() => update({ paint: name })}
                      style={{ backgroundColor: palette[name] || "#dededa" }}
                    />
                  ))}
                </div>
              </section>
              <section className="cfg-row">
                <h2>Alloy wheels</h2>
                <div className="cfg-alloys">
                  {alloys.map((name, index) => (
                    <button
                      key={name}
                      aria-pressed={index === wheels}
                      onClick={() => update({ wheels: index })}
                    >
                      <Rim trail={index === 1} />
                      {name}
                    </button>
                  ))}
                </div>
              </section>
              <section className="cfg-row">
                <h2>Accessories</h2>
                {options.map((x) => (
                  <label className="cfg-extra" key={x.id}>
                    <input
                      type="checkbox"
                      checked={extras.includes(x.id)}
                      onChange={(e) =>
                        update({
                          extras: e.target.checked
                            ? [...extras, x.id]
                            : extras.filter((y) => y !== x.id),
                        })
                      }
                    />
                    {x.label}
                    <span>+ {money(x.price)}</span>
                  </label>
                ))}
              </section>
            </>
          )}
          <p className="cfg-note">
            Illustrative 3D model and finishes. Confirm options and availability
            with the showroom.
          </p>
        </div>
        <div className="cfg-total">
          <div>
            <div aria-live="polite">
              <small>Demo estimate</small>
              <strong>{money(total)}</strong>
            </div>
            <button
              onClick={() => {
                show(!review);
                panel.current?.scrollTo(0, 0);
              }}
              aria-expanded={review}
            >
              {review ? "Edit build" : "Summary"}
              {review ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
            </button>
          </div>
          <button
            className="btn"
            onClick={() => lead("quote", v.slug, message)}
          >
            Request a quotation <ArrowUpRight size={18} />
          </button>
        </div>
      </aside>
    </main>
  );
}

import { initialQuality } from "@/lib/scene";
