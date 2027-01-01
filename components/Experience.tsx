"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Box,
  Maximize,
  Minimize,
  X,
  SlidersHorizontal,
  Check,
} from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { type Lead } from "./Site";
import { type Vehicle } from "@/lib/catalog";
import type { SceneProps } from "@/lib/scene";
const Scene = dynamic(() => import("./Scene"), { ssr: false });
const captions = [
  "The reveal",
  "Exterior design",
  "Performance",
  "Engineering",
  "Interior",
  "Off road",
  "The summit",
];
const titles = [
  "Thar ROXX",
  "Designed to dominate.",
  "Power to explore.",
  "Engineered for the unknown.",
  "Adventure meets comfort.",
  "Built for Nepal.",
  "Your next adventure awaits.",
];
const details = [
  "",
  "Select a marker to explore the exterior.",
  "",
  "See the body contours and wheel geometry in wireframe.",
  "Step inside the right-hand-drive cabin.",
  "From the valley floor to the last bend before the pass.",
  "",
];
const hotspots = [
  [
    "LED headlamps",
    "Round lamps and a sharp light signature frame the grille.",
  ],
  [
    "Front doors",
    "Explore the five-door layout. Open both front doors in the configurator.",
  ],
  [
    "Alloy wheels",
    "Change the spoke design in the configurator for a closer look.",
  ],
];
type Quality = SceneProps["quality"];
function Fullscreen() {
  const [full, toggle] = useState(false);
  useEffect(() => {
    const changed = () => toggle(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", changed);
    return () => {
      document.removeEventListener("fullscreenchange", changed);
      document.body.classList.remove("immersive");
    };
  }, []);
  async function change() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      toggle(document.body.classList.toggle("immersive"));
    }
  }
  return (
    <button
      aria-label={full ? "Exit fullscreen" : "Fullscreen"}
      onClick={change}
    >
      {full ? <Minimize size={20} /> : <Maximize size={20} />}
    </button>
  );
}
function Sound({ progress }: { progress: React.MutableRefObject<number> }) {
  const [on, set] = useState(false);
  useEffect(() => {
    if (!on) return;
    const ctx = new AudioContext(),
      gain = ctx.createGain(),
      low = ctx.createBiquadFilter();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++)
      data[i] =
        (Math.random() * 2 - 1) *
        (0.6 +
          0.24 * Math.sin((2 * Math.PI * 29 * i) / ctx.sampleRate) +
          0.16 * Math.cos((2 * Math.PI * 53 * i) / ctx.sampleRate));
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    noise.connect(low).connect(gain).connect(ctx.destination);
    low.type = "lowpass";
    low.Q.value = 2;
    const sound = () => {
      low.frequency.setTargetAtTime(
        115 +
          Math.sin(progress.current * 1.6) * 22 +
          (progress.current > 4.5 ? 100 : 0),
        ctx.currentTime,
        0.25,
      );
      gain.gain.setTargetAtTime(
        document.hidden ? 0 : 0.33,
        ctx.currentTime,
        0.12,
      );
    };
    gain.gain.value = 0;
    sound();
    noise.start();
    void ctx.resume();
    window.addEventListener("roxx:scroll", sound);
    document.addEventListener("visibilitychange", sound);
    return () => {
      window.removeEventListener("roxx:scroll", sound);
      document.removeEventListener("visibilitychange", sound);
      void ctx.close();
    };
  }, [on, progress]);
  return (
    <button
      className={"sound " + (on ? "playing" : "")}
      onClick={() => set(!on)}
      aria-pressed={on}
      aria-label={"Sound " + (on ? "on" : "off")}
    >
      <span>
        {[5, 11, 17, 8, 14, 7, 4].map((h, i) => (
          <i key={i} style={{ height: h, animationDelay: -i * 0.3 + "s" }} />
        ))}
      </span>
      <b>Sound {on ? "on" : "off"}</b>
    </button>
  );
}
function Specs({ car }: { car: Vehicle }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      ref.current?.querySelectorAll("strong").forEach((el) => {
        const v = el.textContent || "",
          match = v.match(/^[\d.]+(?= )/);
        if (!match) return;
        const obj = { n: 0 };
        gsap.to(obj, {
          n: Number(match[0]),
          duration: 0.7,
          onUpdate: () => {
            el.innerText =
              obj.n.toFixed(match[0].includes(".") ? 1 : 0) +
              v.slice(match[0].length);
          },
        });
      });
    });
    return () => ctx.revert();
  }, []);
  return (
    <div className="specs" ref={ref}>
      {Object.entries(car.specs).map(([k, v]) => (
        <div key={k}>
          {k}
          <strong>{v}</strong>
        </div>
      ))}
      <small>2024 AX7L diesel AT • India</small>
    </div>
  );
}
export default function Experience({
  vehicles,
  config,
  lead,
  setCurrent,
  paused,
}: {
  vehicles: Vehicle[];
  config: boolean;
  lead: Lead;
  setCurrent: (s: string) => void;
  paused: boolean;
}) {
  const cars = [...vehicles].sort(
    (a, b) => Number(b.slug === "thar-roxx") - Number(a.slug === "thar-roxx"),
  );
  const [idx, select] = useState(0),
    [chapter, setChapter] = useState(0),
    [spot, setSpot] = useState(-1);
  const root = useRef<HTMLElement>(null),
    progress = useRef(0);
  const [load, setLoad] = useState(0),
    [bad, fallback] = useState(false),
    [skip, setSkip] = useState(false);
  const [quality, setQuality] = useState<Quality>(),
    [settings, settingsOpen] = useState(false);
  const v = cars[idx] || cars[0],
    other = idx !== 0;
  const ready = bad || load >= 100 || skip;
  const lenis = useRef<Lenis | null>(null);
  useEffect(() => {
    if (config) return;
    setQuality(initialQuality());
    gsap.registerPlugin(ScrollTrigger);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) {
      const scroll = (lenis.current = new Lenis({
        autoRaf: true,
        lerp: 0.093,
        smoothWheel: true,
      }));
      scroll.on("scroll", ScrollTrigger.update);
    }
    const el = root.current!;
    const mountain = el.querySelector<HTMLElement>(".mountain");
    const backdrop = new Image();
    backdrop.src = "/mountain.webp";
    void backdrop.decode().catch(() => {});
    const setOpacity = (node: HTMLElement | null, value: number) => {
      if (node && node.style.opacity !== String(value))
        node.style.opacity = String(value);
    };
    const scrollEvent = new Event("roxx:scroll");
    let lastChapter = -1;
    let started = false;
    const context = gsap.context(() => {
      const t = { p: 0 };
      gsap
        .timeline({
          scrollTrigger: {
            trigger: el,
            start: "top top",
            end: "bottom bottom",
            scrub: true,
            invalidateOnRefresh: true,
          },
        })
        .to(t, {
          p: 6,
          ease: "none",
          duration: 6,
          onUpdate: () => {
            const p = reduced ? Math.round(t.p) : t.p;
            progress.current = p;
            const next = Math.round(p);
            if (next !== lastChapter) {
              lastChapter = next;
              setChapter(next);
            }
            // Only update the opacity of the affected layers. Inherited properties
            // would invalidate styles throughout the sticky vehicle subtree.
            // Start compositing the backdrop before the cockpit transition.
            setOpacity(
              mountain,
              Math.min(1, Math.max(1 / 255, (p - 4.2) / 0.6)),
            );
            setOpacity(
              el.querySelector<HTMLElement>(".monument"),
              Math.max(0, 1 - p * 3),
            );
            setOpacity(
              el.querySelector<HTMLElement>(".copy"),
              1 - Math.max(0, Math.abs(next - p) - 0.24) * 2.4,
            );
            window.dispatchEvent(scrollEvent);
            if (p <= 0.01) started = false;
            else if (!started) {
              started = true;
              select(0);
              setCurrent("thar-roxx");
            }
          },
        });
    }, el);
    return () => {
      context.revert();
      lenis.current?.destroy();
      lenis.current = null;
    };
  }, [config, setCurrent]);
  useEffect(() => {
    if (paused) lenis.current?.stop();
    else lenis.current?.start();
  }, [paused]);
  useEffect(() => {
    setSpot(-1);
  }, [chapter]);
  function jump(n: number) {
    const y = ((root.current!.offsetHeight - innerHeight) * n) / 6;
    if (lenis.current)
      lenis.current.scrollTo(y, {
        duration: Math.abs(chapter - n) > 1 ? 1.6 : 1.05,
      });
    else window.scrollTo(0, y);
  }
  function cycle(d: number) {
    const i = (idx + d + cars.length) % cars.length;
    select(i);
    setCurrent(cars[i].slug);
  }
  return (
    <main ref={root} className="story">
      <div
        className={
          "stage c" +
          chapter +
          (ready ? " ready" : "") +
          (other ? " alternate" : "")
        }
      >
        <div className="studio" />
        <div className="mountain" />
        {!other && (
          <div className="monument" aria-hidden>
            THAR
          </div>
        )}
        {quality && !bad && (
          <Scene
            progress={progress}
            config={false}
            color="#dededa"
            lights
            doors={false}
            outdoor={false}
            quality={quality}
            camera={{ preset: "Front three-quarter", id: 0 }}
            wheels={0}
            onLoad={setLoad}
            onError={() => fallback(true)}
            onHotspot={(i) => setSpot(spot === i ? -1 : i)}
          />
        )}
        {(other || bad || (skip && load < 100)) && (
          <div className="poster" key={v.slug}>
            <img
              src={
                (chapter === 4
                  ? v.interior[0]
                  : chapter >= 5
                    ? v.images[1]
                    : v.images[0]) || v.images[0]
              }
              alt={v.name + " illustration"}
            />
          </div>
        )}
        <div className="shade" />
        {!ready && (
          <div className="loading">
            <div className="lamps" style={{ opacity: load / 100 }}>
              <i />
              <i />
            </div>
            <div
              role="progressbar"
              aria-label="Loading vehicle"
              aria-valuenow={load}
            >
              <b style={{ width: load + "%" }} />
            </div>
            <small>Loading vehicle　{load}%</small>
            <button onClick={() => setSkip(true)}>
              Skip <ArrowRight size={15} />
            </button>
          </div>
        )}
        <section
          key={v.slug + chapter}
          className={"copy " + (chapter ? "feature" : "hero-copy")}
        >
          <div className="eyebrow">
            {chapter ? captions[chapter] : other ? "Mahindra" : "The all-new"}
          </div>
          <h1>{chapter ? titles[chapter] : v.name}</h1>
          {!chapter ? (
            <div className="tagline">
              {other
                ? v.fuels.join(" / ") + "　•　" + v.seats + " seats"
                : "The world is your road."}
            </div>
          ) : chapter === 2 ? (
            <Specs car={cars[0]} />
          ) : (
            details[chapter] && <p>{details[chapter]}</p>
          )}
          {(!chapter || chapter === 6) && (
            <div className="buttons">
              <Link
                className="btn primary"
                onPointerMove={(e) => {
                  if (
                    e.pointerType !== "mouse" ||
                    matchMedia("(prefers-reduced-motion: reduce)").matches
                  )
                    return;
                  const r = e.currentTarget.getBoundingClientRect();
                  e.currentTarget.style.translate =
                    (e.clientX - r.left - r.width / 2) * 0.045 +
                    "px " +
                    (e.clientY - r.top - r.height / 2) * 0.09 +
                    "px";
                }}
                onPointerLeave={(e) => {
                  e.currentTarget.style.translate = "";
                }}
                href={other ? "/models/" + v.slug : "/configure"}
              >
                {!other && <Box size={19} />}
                {other
                  ? "View model"
                  : chapter
                    ? "Configure Your SUV"
                    : "Explore in 3D"}{" "}
                <ArrowUpRight size={18} />
              </Link>
              <button
                className="btn outline"
                onClick={() => lead("test-drive", v.slug)}
              >
                Book a Test Drive
              </button>
            </div>
          )}
          {chapter === 4 && (
            <Link className="inline" href="/configure">
              Explore in 3D <ArrowUpRight size={18} />
            </Link>
          )}
        </section>
        {chapter === 1 && spot >= 0 && (
          <aside className="popup">
            <button aria-label="Close detail" onClick={() => setSpot(-1)}>
              <X size={16} />
            </button>
            <b>{hotspots[spot][0]}</b>
            <p>{hotspots[spot][1]}</p>
          </aside>
        )}
        <div className="deck">
          <div className="pager">
            <button
              className="circle"
              aria-label={chapter ? "Previous chapter" : "Previous model"}
              onClick={() => (chapter ? jump(chapter - 1) : cycle(-1))}
            >
              <ArrowLeft />
            </button>
            <button
              className="circle"
              aria-label={chapter ? "Next chapter" : "Next model"}
              onClick={() => (chapter ? jump((chapter + 1) % 7) : cycle(1))}
            >
              <ArrowRight />
            </button>
            <strong>0{(chapter || idx) + 1}</strong>
            <span>
              <i
                style={{
                  width:
                    (100 * ((chapter || idx) + 1)) /
                      (chapter ? 7 : cars.length) +
                    "%",
                }}
              />
            </span>
            <small>{String(chapter ? 7 : cars.length).padStart(2, "0")}</small>
          </div>
          <button className="scroll" onClick={() => jump((chapter + 1) % 7)}>
            {chapter === 6 ? <ArrowUp size={18} /> : <span />}
            {chapter === 6 ? "Back to top" : "Scroll to explore"}
          </button>
          <div className="tools">
            <Sound progress={progress} />
            <button
              aria-label="Graphics settings"
              title="Graphics settings"
              onClick={() => settingsOpen(!settings)}
            >
              <SlidersHorizontal size={19} />
            </button>
            <Fullscreen />
          </div>
        </div>
        {settings && (
          <div className="options">
            <b>Graphics quality</b>
            {["high", "balanced", "performance"].map((q) => (
              <button
                key={q}
                onClick={() => {
                  setQuality(q as Quality);
                  settingsOpen(false);
                }}
              >
                {q}
                {quality === q && <Check size={15} />}
              </button>
            ))}
            <small>Illustrative SUV model. Independent preview.</small>
          </div>
        )}
        {bad && (
          <small className="static">Static preview • WebGL unavailable</small>
        )}
        {chapter > 0 && chapter < 6 && (
          <button
            className="btn mobile-book"
            onClick={() => lead("test-drive", v.slug)}
          >
            Book a Test Drive
          </button>
        )}
      </div>
    </main>
  );
}

import { initialQuality } from "@/lib/scene";
