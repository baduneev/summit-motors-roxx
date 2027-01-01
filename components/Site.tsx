"use client";
import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  X,
  ArrowRight,
  Menu,
  CalendarDays,
  Phone,
  MessageCircle,
  MapPin,
  Clock3,
  Check,
  Calculator,
} from "lucide-react";
import { dealer, fromPrice, money, type Vehicle } from "@/lib/catalog";
import { Showroom, Detail, Compare } from "./Showroom";
import Experience from "./Experience";
import dynamic from "next/dynamic";
const Configurator = dynamic(() => import("./Configurator"), { ssr: false });

export type Action = "quote" | "test-drive" | "callback" | "enquiry";
export type Lead = (type: Action, slug?: string, message?: string) => void;
const links = [
  ["/", "Overview"],
  ["/models", "Models"],
  ["/configure", "Configurator"],
  ["/finance", "Finance"],
  ["/contact", "Contact"],
];
export function Brand() {
  return (
    <Link className="brand" href="/" aria-label={dealer.name + " home"}>
      <svg viewBox="0 0 70 44" fill="currentColor" aria-hidden="true">
        <path d="M0 40 25 1l9 14-6 9-3-6L12 40zm18 0L41 3l26 37H54L41 20 29 40z" />
        <path d="m35 40 6-10 7 10z" />
      </svg>
      <span>
        {dealer.name === "Summit Motors" ? (
          <>
            SUMMIT<small>MOTORS NEPAL</small>
          </>
        ) : (
          dealer.name
        )}
      </span>
    </Link>
  );
}
export function Site({
  page,
  vehicles,
  slug,
}: {
  page: string;
  vehicles: Vehicle[];
  slug: string;
}) {
  const hero = page === "home",
    config = page === "configure";
  const [menu, setMenu] = useState(false),
    [models, setModels] = useState(false);
  const [dialog, setDialog] = useState<{
    type: Action;
    slug: string;
    message: string;
  } | null>(null);
  const lead: Lead = (
    type,
    car = slug || vehicles[0]?.slug || "",
    message = "",
  ) => {
    setMenu(false);
    setModels(false);
    setDialog({ type, slug: car, message });
  };
  const [current, setCurrent] = useState("thar-roxx");
  useEffect(() => {
    setModels(false);
    setMenu(false);
    setDialog(null);
  }, [page, slug]);
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenu(false);
        setModels(false);
      }
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, []);
  useEffect(() => {
    document.body.style.overflow = dialog || menu ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [dialog, menu]);
  const props = { vehicles, slug, lead };
  return (
    <div className={"site " + page}>
      {!config && (
        <header className={"nav " + (hero ? "overlay" : "")}>
          <Brand />
          <nav aria-label="Main">
            {links.map(([href, label]) =>
              href === "/models" ? (
                <div
                  key={href}
                  className="model-link"
                  onMouseLeave={() => setModels(false)}
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget))
                      setModels(false);
                  }}
                >
                  <button
                    aria-expanded={models}
                    className={page === "models" ? "active" : ""}
                    onClick={() => setModels(!models)}
                  >
                    Models <ChevronDown size={14} />
                  </button>
                  {models && (
                    <div className="dropdown">
                      <Link href="/models">
                        All models <ArrowRight size={16} />
                      </Link>
                      {vehicles.map((v) => (
                        <Link key={v.slug} href={"/models/" + v.slug}>
                          {v.name}
                        </Link>
                      ))}
                      <Link href="/compare">Compare SUVs</Link>
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  key={href}
                  className={
                    page === href.slice(1) || (href === "/" && hero)
                      ? "active"
                      : ""
                  }
                  href={href}
                >
                  {label}
                </Link>
              ),
            )}
          </nav>
          <div className="actions">
            <button
              className="btn outline"
              onClick={() => lead("test-drive", hero ? current : undefined)}
            >
              Book a Test Drive <ArrowUpRight size={17} />
            </button>
            <button
              className="hamb"
              aria-label="Open menu"
              onClick={() => setMenu(true)}
            >
              <span />
              <span />
            </button>
          </div>
        </header>
      )}
      {menu && (
        <dialog
          className="sheet menu"
          ref={(n) => {
            if (n && !n.open) n.showModal();
          }}
          onCancel={() => setMenu(false)}
          data-lenis-prevent
        >
          <button
            className="circle close"
            onClick={() => setMenu(false)}
            aria-label="Close menu"
          >
            <X />
          </button>
          <Brand />
          {[...links, ["/compare", "Compare SUVs"]].map(([href, name]) => (
            <Link key={name} href={href} onClick={() => setMenu(false)}>
              {name}
              <ArrowUpRight />
            </Link>
          ))}
          <button
            className="btn"
            onClick={() => lead("test-drive", hero ? current : undefined)}
          >
            Book a Test Drive
          </button>
        </dialog>
      )}
      {config ? (
        <Configurator
          v={vehicles.find((v) => v.slug === "thar-roxx")!}
          lead={lead}
        />
      ) : hero ? (
        <Experience
          key={page}
          vehicles={vehicles}
          lead={lead}
          config={config}
          setCurrent={setCurrent}
          paused={!!dialog || menu}
        />
      ) : page === "finance" ? (
        <Finance {...props} />
      ) : page === "contact" ? (
        <Contact lead={lead} />
      ) : page === "compare" ? (
        <Compare {...props} />
      ) : slug ? (
        <Detail {...props} />
      ) : (
        <Showroom {...props} />
      )}
      {!config && !hero && (
        <footer>
          <Brand />
          <div>
            Independent dealership preview in Nepal. Illustrative vehicles and
            demo pricing.
            <br />
            No manufacturer affiliation. Confirm specifications and availability
            before purchase.
          </div>
          <Link href="/contact">
            Contact us <ArrowUpRight size={16} />
          </Link>
        </footer>
      )}
      {dialog && (
        <LeadForm
          {...dialog}
          vehicles={vehicles}
          close={() => setDialog(null)}
        />
      )}
    </div>
  );
}
const titles = {
  quote: "Request a quotation",
  "test-drive": "Book a test drive",
  callback: "Request a callback",
  enquiry: "Send an enquiry",
};
function LeadForm({
  type,
  slug,
  message,
  vehicles,
  close,
}: {
  type: Action;
  slug: string;
  message: string;
  vehicles: Vehicle[];
  close: () => void;
}) {
  const test = type === "test-drive",
    callback = type === "callback";
  const [status, set] = useState(""),
    [error, fail] = useState("");
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    modal.current?.showModal();
  }, []);
  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    set("busy");
    fail("");
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, type }),
      });
      const body = await res.json();
      if (!res.ok)
        throw new Error(body.error || "Check the details and try again.");
      set("done");
    } catch (err) {
      set("");
      fail(err instanceof Error ? err.message : "Please try again.");
    }
  }
  return (
    <dialog
      className="sheet"
      ref={modal}
      onCancel={close}
      onClick={(e) => {
        if (
          e.target === modal.current &&
          e.clientX < modal.current.getBoundingClientRect().left
        )
          close();
      }}
      data-lenis-prevent
      aria-labelledby="form-title"
    >
      <button className="circle close" aria-label="Close form" onClick={close}>
        <X size={20} />
      </button>
      <div className="eyebrow">{dealer.name}</div>
      {status === "done" ? (
        <>
          <h2 id="form-title">Request received.</h2>
          <p role="status">
            Your request has been saved.
            {test ? " The time and showroom still need confirmation." : ""}
          </p>
          <button className="btn" onClick={close}>
            Done <Check size={18} />
          </button>
        </>
      ) : (
        <>
          <h2 id="form-title">{titles[type]}</h2>
          <form method="post" onSubmit={send}>
            <label>
              Full name
              <input name="name" autoComplete="name" required maxLength={120} />
            </label>
            <label>
              Phone number
              <input
                type="tel"
                name="phone"
                autoComplete="tel"
                required
                minLength={7}
                maxLength={32}
                placeholder="+977"
              />
            </label>
            {!callback && (
              <label className="wide">
                Email address{!test && " (optional)"}
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required={test}
                />
              </label>
            )}
            {!callback && vehicles.length > 0 && (
              <label className="wide">
                Preferred vehicle
                <select name="vehicle" defaultValue={slug} required={test}>
                  {vehicles.map((v) => (
                    <option key={v.slug} value={v.slug}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {test && (
              <>
                <label className="wide">
                  Preferred showroom
                  <select name="showroom" required>
                    {dealer.showrooms.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Preferred date
                  <input
                    type="date"
                    name="date"
                    min={new Date(Date.now() + 20700000)
                      .toISOString()
                      .slice(0, 10)}
                    required
                  />
                </label>
                <label>
                  Time in Nepal
                  <input type="time" name="time" required />
                </label>
              </>
            )}
            <label className="wide">
              Message (optional)
              <textarea
                rows={message ? 4 : 2}
                maxLength={3000}
                name="message"
                defaultValue={message}
              />
            </label>
            <small className="wide">
              Demo site. Use test information only. Requests are stored for
              dealership review{test ? " and are subject to confirmation" : ""}.
            </small>
            {error && (
              <div className="wide error" role="alert">
                {error}
              </div>
            )}
            <button className="btn wide" disabled={status === "busy"}>
              {status === "busy"
                ? "Saving…"
                : test
                  ? "Request test drive"
                  : titles[type]}{" "}
              <ArrowRight size={18} />
            </button>
          </form>
        </>
      )}
    </dialog>
  );
}
function Contact({ lead }: { lead: Lead }) {
  return (
    <main className="util contact-page">
      <section>
        <div className="eyebrow">{dealer.name} • Nepal</div>
        <h1>Contact us</h1>
        <p>
          Ask about a model, arrange a visit or request a call from the
          showroom.
        </p>
        <div className="buttons">
          <button className="btn" onClick={() => lead("enquiry")}>
            Send an enquiry <ArrowUpRight />
          </button>
          <button className="btn outline" onClick={() => lead("callback")}>
            Request a callback
          </button>
        </div>
        {dealer.phone && (
          <a href={"tel:" + dealer.phone}>
            <Phone />
            {dealer.phone}
          </a>
        )}
        {dealer.whatsapp && (
          <a href={"https://wa.me/" + dealer.whatsapp.replace(/\D/g, "")}>
            <MessageCircle /> WhatsApp
          </a>
        )}
        {dealer.address && (
          <a
            href={
              "https://www.google.com/maps/search/?api=1&query=" +
              encodeURIComponent(dealer.address)
            }
          >
            <MapPin />
            {dealer.address} ↗
          </a>
        )}
        {dealer.hours && (
          <p>
            <Clock3 /> {dealer.hours}
          </p>
        )}
        {!dealer.address && (
          <p>Showroom location and hours are pending dealer confirmation.</p>
        )}
      </section>
      {dealer.address ? (
        <iframe
          title="Showroom location"
          src={
            "https://maps.google.com/maps?q=" +
            encodeURIComponent(dealer.address) +
            "&output=embed"
          }
        />
      ) : (
        <img
          src="/cars/thar-roxx-1.webp"
          alt="Illustration of the Thar ROXX at sunset"
        />
      )}
    </main>
  );
}
function Finance({ vehicles, lead }: { vehicles: Vehicle[]; lead: Lead }) {
  const [vehicle, choose] = useState(vehicles[0]?.slug || "");
  const [numbers, change] = useState([
    vehicles.length ? fromPrice(vehicles[0]) : 0,
    2000000,
    9,
    60,
  ]);
  const [price, deposit, rate, months] = numbers,
    principal = price - deposit,
    r = rate / 1200;
  const ok =
    principal >= 0 &&
    deposit >= 0 &&
    price > 0 &&
    rate >= 0 &&
    rate <= 100 &&
    months > 0 &&
    months <= 480 &&
    Number.isInteger(months) &&
    numbers.every(Number.isFinite);
  const emi = r
    ? (principal * r) / -Math.expm1(-months * Math.log1p(r))
    : principal / months;
  const update = (i: number, n: number) =>
    change((old) => old.map((x, j) => (i === j ? n : x)));
  return (
    <main className="util">
      <section>
        <div className="eyebrow">Vehicle finance</div>
        <h1>EMI calculator</h1>
        <div className="formgrid">
          <label className="wide">
            Use a demo starting price
            <select
              value={vehicle}
              onChange={(e) => {
                choose(e.target.value);
                const v = vehicles.find((x) => x.slug === e.target.value);
                if (v) update(0, fromPrice(v));
              }}
            >
              <option value="">Custom price</option>
              {vehicles.map((v) => (
                <option key={v.slug} value={v.slug}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
          {[
            "Vehicle price (NPR)",
            "Down payment (NPR)",
            "Annual interest (%)",
            "Loan duration (months)",
          ].map((s, i) => (
            <label key={s}>
              {s}
              <input
                type="number"
                min={i === 3 ? 1 : 0}
                step={i === 2 ? "any" : 1}
                value={Number.isFinite(numbers[i]) ? numbers[i] : ""}
                onChange={(e) => {
                  if (!i) choose("");
                  update(i, e.target.valueAsNumber);
                }}
              />
            </label>
          ))}
        </div>
      </section>
      <section className="loan" aria-live="polite">
        <Calculator />
        <p>Estimated monthly EMI</p>
        <h2>{ok ? money(emi) : "—"}</h2>
        {ok ? (
          <>
            {[
              ["Loan principal", principal],
              ["Total interest", emi * months - principal],
              ["Total loan payable", emi * months],
              ["Including down payment", emi * months + deposit],
            ].map(([k, v]) => (
              <div key={k}>
                {k}
                <strong>{money(Number(v))}</strong>
              </div>
            ))}
            <p>
              Reducing balance estimate. Excludes insurance, taxes and fees.
            </p>
            <button
              className="btn"
              onClick={() =>
                lead(
                  "enquiry",
                  vehicle,
                  "Finance enquiry for " +
                    money(principal) +
                    " over " +
                    months +
                    " months at " +
                    rate +
                    "%",
                )
              }
            >
              Enquire about finance <ArrowRight />
            </button>
          </>
        ) : (
          <p>
            Check the amounts. Use a down payment within the price, a rate of
            0–100% and a term of 1–480 whole months.
          </p>
        )}
      </section>
    </main>
  );
}
