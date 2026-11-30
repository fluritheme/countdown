// Flip Countdown: a flip-clock countdown for any website. A bar, a corner card
// or an inline block counts down to New Year, a sale or a launch with real
// flipping digits, then celebrates with fireworks or confetti at zero.
import { createOverlay, rand, clamp } from "./overlay.js";

export interface CountdownOptions {
  root?: HTMLElement;
  /** When the countdown ends: an ISO date like "2027-01-01T00:00:00" or a Date / timestamp.
   *  Default: the next New Year's midnight. */
  target?: string | number | Date;
  /** IANA time zone for a target without an offset, e.g. "Europe/Berlin".
   *  Default: each visitor's own time zone (New Year arrives at their midnight). */
  timeZone?: string;
  /** "date" counts to `target`. "evergreen" gives every visitor their own
   *  timer of `minutes`, remembered on their device. Default "date". */
  mode?: "date" | "evergreen";
  /** Evergreen length in minutes. Default 30. */
  minutes?: number;
  /** "bar" across the page, "card" in a corner, or "inline" inside `into`. Default "bar". */
  layout?: "bar" | "card" | "inline";
  /** Bar edge. Default "top". */
  position?: "top" | "bottom" | "bottom-right" | "bottom-left";
  /** CSS selector of the element an inline countdown goes into. */
  into?: string;
  /** Text before the digits, e.g. "Sale ends in". Default "New Year in". */
  title?: string;
  /** Shown at zero. Default "Happy New Year!". */
  endMessage?: string;
  /** At zero: keep the message, hide the countdown, or go to `endUrl`. Default "message". */
  endAction?: "message" | "hide" | "redirect";
  endUrl?: string;
  /** "fireworks", "confetti" or "none" at zero. Default "fireworks". */
  celebrate?: "fireworks" | "confetti" | "none";
  /** "midnight", "festive", "light" or "brand". Default "midnight". */
  palette?: "midnight" | "festive" | "light" | "brand";
  brandColor?: string;
  /** Optional button next to the digits. */
  link?: string;
  linkText?: string;
  /** Show days even when there is less than one day left. Default false. */
  showZeroDays?: boolean;
  labels?: { days?: string; hours?: string; minutes?: string; seconds?: string };
  /** Visitors can close it (remembered for `rememberDays`). Default true. */
  dismissible?: boolean;
  rememberDays?: number;
  onEnd?: () => void;
  zIndex?: number;
}
export interface CountdownState {
  remaining: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  ended: boolean;
  visible: boolean;
  paused: boolean;
}

const PALETTES: Record<string, { bg: string; ink: string; tile: string; tileInk: string; accent: string; line: string }> = {
  midnight: { bg: "#10132b", ink: "#f4f2ff", tile: "#1f2547", tileInk: "#ffffff", accent: "#f6d365", line: "rgba(255,255,255,.08)" },
  festive: { bg: "#7f1d1d", ink: "#fff7ed", tile: "#fff7ed", tileInk: "#7f1d1d", accent: "#fcd34d", line: "rgba(0,0,0,.18)" },
  light: { bg: "#ffffff", ink: "#18181b", tile: "#18181b", tileInk: "#ffffff", accent: "#6e56cf", line: "rgba(255,255,255,.12)" },
};
const hex = (c: string) => {
  const m = c.replace("#", "").match(/^([\da-f]{6}|[\da-f]{3})$/i);
  if (!m) return [110, 86, 207];
  const s = m[1]!.length === 3 ? [...m[1]!].map((x) => x + x).join("") : m[1]!;
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
};
const mix = (a: string, b: string, t: number) => {
  const x = hex(a),
    y = hex(b);
  return "#" + x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, "0")).join("");
};
const COLORS = ["#ff4d6d", "#ffd23f", "#3ec1ff", "#7ae582", "#b388ff", "#ffffff", "#ff9f1c"];

/** Milliseconds offset of `tz` from UTC at the given instant. */
function zoneOffset(tz: string, at: number) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).formatToParts(new Date(at));
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
    const asUTC = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
    return asUTC - Math.floor(at / 1000) * 1000;
  } catch {
    return -new Date(at).getTimezoneOffset() * 60000;
  }
}
/** Resolves a target to an epoch time. Naive ISO strings use `tz` or local time. */
export function resolveTarget(target: CountdownOptions["target"], tz?: string, now = Date.now()) {
  if (target instanceof Date) return target.getTime();
  if (typeof target === "number") return target;
  if (typeof target === "string" && target.trim()) {
    const s = target.trim();
    if (/[zZ]$|[+-]\d\d:?\d\d$/.test(s)) {
      const t = Date.parse(s);
      if (!Number.isNaN(t)) return t;
    }
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/);
    if (m) {
      const [, y, mo, d, h = "0", mi = "0", se = "0"] = m;
      if (tz) {
        const guess = Date.UTC(+y!, +mo! - 1, +d!, +h, +mi, +se);
        const first = guess - zoneOffset(tz, guess);
        return guess - zoneOffset(tz, first);
      }
      return new Date(+y!, +mo! - 1, +d!, +h, +mi, +se).getTime();
    }
  }
  const n = new Date(now);
  return new Date(n.getFullYear() + 1, 0, 1, 0, 0, 0).getTime();
}
export function split(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return {
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
  };
}

const CSS = `
:host{all:initial}
*{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}
.cd{pointer-events:auto;display:flex;align-items:center;justify-content:center;gap:14px 22px;flex-wrap:wrap;color:var(--ink);background:var(--bg);transition:transform .5s cubic-bezier(.2,1,.3,1),opacity .4s}
.cd.bar{position:absolute;left:0;right:0;padding:10px 52px;box-shadow:0 1px 0 var(--line),0 10px 30px -18px rgba(0,0,0,.45)}
.cd.bar.top{top:0}.cd.bar.bottom{bottom:0}
.cd.bar.top.out{transform:translateY(-110%)}.cd.bar.bottom.out{transform:translateY(110%)}
.cd.card{position:absolute;bottom:18px;flex-direction:column;gap:12px;padding:18px 20px 16px;border-radius:20px;max-width:calc(100% - 24px);box-shadow:0 24px 60px -20px rgba(0,0,0,.55)}
.cd.card.right{right:18px}.cd.card.left{left:18px}
.cd.card.out{opacity:0;transform:translateY(20px) scale(.96);pointer-events:none}
.cd.inline{position:relative;padding:22px 24px;border-radius:20px;flex-direction:column;gap:14px}
.title{font-size:15px;font-weight:700;letter-spacing:-.01em;text-align:center}
.card .title,.inline .title{font-size:16px}
.digits{display:flex;align-items:flex-start;gap:8px}
.unit{display:flex;flex-direction:column;align-items:center;gap:5px}
.pair{display:flex;gap:3px}
.lab{font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;opacity:.7}
.colon{align-self:flex-start;padding-top:calc(var(--h) * .18);font-size:calc(var(--h) * .5);font-weight:800;line-height:1;opacity:.55}
.flip{position:relative;width:calc(var(--h) * .72);height:var(--h);perspective:300px;font:800 calc(var(--h) * .7)/1 ui-monospace,"SF Mono",Menlo,monospace;color:var(--tile-ink);font-variant-numeric:tabular-nums}
.half{position:absolute;left:0;right:0;height:50%;overflow:hidden;background:var(--tile);display:flex;justify-content:center;backface-visibility:hidden;-webkit-backface-visibility:hidden}
.half span{display:block;height:var(--h);line-height:var(--h)}
.ht{top:0;border-radius:7px 7px 0 0;align-items:flex-start;box-shadow:inset 0 -1px 0 var(--line)}
.hb{bottom:0;border-radius:0 0 7px 7px;align-items:flex-end}
.ht::after{content:"";position:absolute;inset:0;background:linear-gradient(rgba(255,255,255,.07),transparent)}
.flap-top{transform-origin:50% 100%;z-index:2}
.flap-bot{transform-origin:50% 0;z-index:2;transform:rotateX(90deg)}
.flipping .flap-top{animation:cd-top .3s ease-in forwards}
.flipping .flap-bot{animation:cd-bot .3s .3s ease-out forwards}
@keyframes cd-top{to{transform:rotateX(-90deg)}}
@keyframes cd-bot{to{transform:rotateX(0deg)}}
.bar .flip{--h:38px}.card .flip{--h:48px}.inline .flip{--h:var(--ih,64px)}
.bar .colon{--h:38px}.card .colon{--h:48px}.inline .colon{--h:var(--ih,64px)}
.go{display:inline-flex;align-items:center;height:36px;padding:0 16px;border-radius:10px;background:var(--accent);color:var(--accent-ink);font:700 14px system-ui,sans-serif;text-decoration:none;white-space:nowrap}
.go:hover{filter:brightness(1.07)}
.end{display:none;font-size:20px;font-weight:800;letter-spacing:-.02em;text-align:center}
.ended .digits,.ended .title{display:none}
.ended .end{display:block;animation:cd-in .6s cubic-bezier(.2,1.3,.3,1)}
@keyframes cd-in{from{opacity:0;transform:scale(.8)}}
.x{position:absolute;top:50%;right:10px;width:32px;height:32px;margin-top:-16px;border:0;border-radius:9px;background:transparent;color:inherit;opacity:.6;font-size:20px;line-height:1;cursor:pointer}
.card .x{top:8px;right:8px;margin:0}
.x:hover{opacity:1;background:rgba(127,127,127,.15)}
.go:focus-visible,.x:focus-visible{outline:2px solid #5b8cff;outline-offset:2px}
@media (max-width:560px){.cd.bar{padding:8px 44px 8px 12px;gap:8px 12px}.bar .flip,.bar .colon{--h:30px}.bar .title{font-size:13px}.bar .lab{display:none}.card .flip,.card .colon{--h:40px}}
@media (prefers-reduced-motion:reduce){.flipping .flap-top,.flipping .flap-bot{animation:none}.cd{transition:none}.ended .end{animation:none}}
`;

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  c: string;
  life: number;
  max: number;
  s: number;
  kind: "spark" | "rocket" | "bit";
  r?: number;
  vr?: number;
  burstAt?: number;
}

export function createCountdown(options: CountdownOptions = {}) {
  const o = {
    mode: "date" as NonNullable<CountdownOptions["mode"]>,
    minutes: 30,
    layout: "bar" as NonNullable<CountdownOptions["layout"]>,
    position: "top" as NonNullable<CountdownOptions["position"]>,
    into: "",
    title: "New Year in",
    endMessage: "Happy New Year!",
    endAction: "message" as NonNullable<CountdownOptions["endAction"]>,
    endUrl: "",
    celebrate: "fireworks" as NonNullable<CountdownOptions["celebrate"]>,
    palette: "midnight" as NonNullable<CountdownOptions["palette"]>,
    brandColor: "#6e56cf",
    link: "",
    linkText: "Shop now",
    showZeroDays: false,
    dismissible: true,
    rememberDays: 1,
    ...options,
    labels: { days: "days", hours: "hours", minutes: "min", seconds: "sec", ...options.labels },
  };
  const host = o.root ?? document.body;
  const fixed = !o.root;
  const z = o.zIndex ?? 2147482000;
  const overlay = createOverlay({ root: o.root, zIndex: z + 2, maxFPS: 60 });
  const { ctx } = overlay;
  let end = 0,
    ended = false,
    visible = true,
    paused = false,
    destroyed = false,
    timer = 0,
    shown = { days: -1, hours: -1, minutes: -1, seconds: -1 };

  const storeKey = () => "fluri-countdown:" + (o.mode === "evergreen" ? "evergreen:" + o.minutes : String(end));
  function computeEnd() {
    if (o.mode === "evergreen") {
      const key = "fluri-countdown-start:" + o.minutes;
      let start = Date.now();
      try {
        const saved = Number(localStorage.getItem(key));
        if (saved && Date.now() - saved < clamp(o.minutes, 1, 10080) * 60000 + 864e5) start = saved;
        else localStorage.setItem(key, String(start));
      } catch {
        /* private mode */
      }
      end = start + clamp(o.minutes, 1, 10080) * 60000;
    } else end = resolveTarget(o.target, o.timeZone || undefined);
  }
  const dismissed = () => {
    if (!o.dismissible || o.root) return false;
    try {
      const t = Number(localStorage.getItem(storeKey()));
      return Boolean(t) && Date.now() - t < clamp(o.rememberDays, 0.1, 365) * 864e5;
    } catch {
      return false;
    }
  };

  /* ------------------------------------------------------ celebration */
  let sparks: Spark[] = [];
  function rocket() {
    const W = overlay.width,
      H = overlay.height;
    sparks.push({ x: rand(W * 0.15, W * 0.85), y: H + 10, vx: rand(-40, 40), vy: -rand(H * 0.9, H * 1.25), c: COLORS[Math.floor(rand(0, COLORS.length))]!, life: 0, max: 4, s: 2.4, kind: "rocket", burstAt: rand(0.75, 1.05) });
  }
  function explode(x: number, y: number, c: string) {
    const n = overlay.reduced ? 24 : 70;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand(-0.05, 0.05),
        sp = rand(120, 320);
      sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c: Math.random() < 0.2 ? "#ffffff" : c, life: 0, max: rand(1, 1.7), s: rand(1.6, 2.6), kind: "spark" });
    }
  }
  function confetti() {
    const W = overlay.width;
    const n = overlay.reduced ? 40 : 180;
    for (let i = 0; i < n; i++)
      sparks.push({ x: rand(0, W), y: rand(-80, -10), vx: rand(-60, 60), vy: rand(60, 240), c: COLORS[i % COLORS.length]!, life: 0, max: rand(3, 5), s: rand(6, 10), kind: "bit", r: rand(0, 6.3), vr: rand(-8, 8) });
  }
  let show = 0;
  function celebrate() {
    if (o.celebrate === "none") return;
    if (o.celebrate === "confetti") {
      confetti();
      return;
    }
    show = overlay.reduced ? 3 : 14;
  }
  let nextRocket = 0;
  overlay.start((dt) => {
    ctx.clearRect(0, 0, overlay.width, overlay.height);
    if (show > 0) {
      nextRocket -= dt;
      if (nextRocket <= 0) {
        rocket();
        show--;
        nextRocket = rand(0.18, 0.5);
      }
    }
    if (!sparks.length) return;
    const keep: Spark[] = [];
    ctx.globalCompositeOperation = "lighter";
    for (const p of sparks) {
      p.life += dt;
      if (p.kind === "rocket") {
        p.vy += 520 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.vy > -60 || p.life > (p.burstAt ?? 1)) {
          explode(p.x, p.y, p.c);
          continue;
        }
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = "#fff6d5";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.2, 0, 7);
        ctx.fill();
        keep.push(p);
        continue;
      }
      if (p.life > p.max) continue;
      if (p.kind === "spark") {
        p.vx -= p.vx * 1.6 * dt;
        p.vy -= p.vy * 1.6 * dt;
        p.vy += 70 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        ctx.globalAlpha = Math.max(0, 1 - p.life / p.max);
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.s, 0, 7);
        ctx.fill();
      } else {
        ctx.globalCompositeOperation = "source-over";
        p.vy += 40 * dt;
        p.x += (p.vx + Math.sin(p.life * 3 + p.s) * 30) * dt;
        p.y += p.vy * dt;
        p.r! += p.vr! * dt;
        ctx.save();
        ctx.globalAlpha = Math.min(1, (p.max - p.life) * 2);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r!);
        ctx.scale(Math.cos(p.life * 7 + p.s), 1);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.s / 2, -p.s * 0.3, p.s, p.s * 0.6);
        ctx.restore();
        ctx.globalCompositeOperation = "lighter";
      }
      keep.push(p);
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    sparks = keep;
  });

  /* --------------------------------------------------------------- UI */
  const uiHost = document.createElement("div");
  uiHost.dataset.fluri = "countdown";
  let mountedInline = false;
  function placeHost() {
    const inlineTarget = o.layout === "inline" ? findInto() : null;
    mountedInline = Boolean(inlineTarget);
    if (inlineTarget) {
      uiHost.removeAttribute("style");
      Object.assign(uiHost.style, { display: "block", position: "relative", margin: "16px 0" } as Partial<CSSStyleDeclaration>);
      inlineTarget.appendChild(uiHost);
    } else {
      uiHost.removeAttribute("style");
      Object.assign(uiHost.style, { position: fixed ? "fixed" : "absolute", inset: "0", pointerEvents: "none", zIndex: String(z + 1) } as Partial<CSSStyleDeclaration>);
      host.appendChild(uiHost);
    }
  }
  function findInto(): HTMLElement | null {
    if (o.root) {
      const sel = o.into || "[data-countdown-slot]";
      try {
        return o.root.querySelector<HTMLElement>(sel) ?? o.root;
      } catch {
        return o.root;
      }
    }
    if (!o.into) return null;
    try {
      return document.querySelector<HTMLElement>(o.into);
    } catch {
      return null;
    }
  }
  const ui = uiHost.attachShadow({ mode: "open" });
  let els: { box: HTMLElement; flips: Record<string, HTMLElement[]>; units: Record<string, HTMLElement> } | null = null;

  function colors() {
    if (o.palette === "brand") {
      const b = o.brandColor;
      return { bg: mix(b, "#000000", 0.55), ink: "#ffffff", tile: "#ffffff", tileInk: mix(b, "#000000", 0.3), accent: b, line: "rgba(0,0,0,.15)" };
    }
    return PALETTES[o.palette] ?? PALETTES.midnight!;
  }
  const inkOf = (c: string) => {
    const [r, g, b] = hex(c);
    return 0.299 * r! + 0.587 * g! + 0.114 * b! > 160 ? "#18181b" : "#ffffff";
  };
  function flipEl() {
    const f = document.createElement("div");
    f.className = "flip";
    f.innerHTML = '<div class="half ht"><span>0</span></div><div class="half hb"><span>0</span></div><div class="half ht flap-top"><span>0</span></div><div class="half hb flap-bot"><span>0</span></div>';
    return f;
  }
  function build() {
    const c = colors();
    const layout = o.layout === "inline" && !mountedInline ? "card" : o.layout;
    const side = o.position === "bottom-left" ? "left" : "right";
    const edge = o.position === "bottom" ? "bottom" : "top";
    ui.innerHTML = `<style>${CSS}:host{--bg:${c.bg};--ink:${c.ink};--tile:${c.tile};--tile-ink:${c.tileInk};--accent:${c.accent};--accent-ink:${inkOf(c.accent)};--line:${c.line}}</style>`;
    const box = document.createElement("div");
    box.className = `cd ${layout} ${layout === "bar" ? edge : layout === "card" ? side : ""}`;
    box.setAttribute("role", "timer");
    box.setAttribute("aria-live", "off");
    const title = document.createElement("div");
    title.className = "title";
    title.textContent = o.title;
    const digits = document.createElement("div");
    digits.className = "digits";
    const flips: Record<string, HTMLElement[]> = {};
    const units: Record<string, HTMLElement> = {};
    (["days", "hours", "minutes", "seconds"] as const).forEach((k, i) => {
      if (i) {
        const colon = document.createElement("div");
        colon.className = "colon";
        colon.textContent = ":";
        colon.dataset.after = k;
        digits.append(colon);
      }
      const unit = document.createElement("div");
      unit.className = "unit";
      const pair = document.createElement("div");
      pair.className = "pair";
      flips[k] = [flipEl(), flipEl()];
      pair.append(...flips[k]!);
      const lab = document.createElement("div");
      lab.className = "lab";
      lab.textContent = o.labels[k] ?? k;
      unit.append(pair, lab);
      units[k] = unit;
      digits.append(unit);
    });
    const endEl = document.createElement("div");
    endEl.className = "end";
    endEl.setAttribute("role", "status");
    endEl.textContent = o.endMessage;
    box.append(title, digits, endEl);
    if (o.link && /^https?:\/\//i.test(o.link)) {
      const a = document.createElement("a");
      a.className = "go";
      a.href = o.link;
      a.textContent = o.linkText || "Shop now";
      box.append(a);
    }
    if (o.dismissible && layout !== "inline") {
      const x = document.createElement("button");
      x.className = "x";
      x.type = "button";
      x.setAttribute("aria-label", "Close countdown");
      x.textContent = "×";
      x.onclick = () => api.hide(true);
      box.append(x);
    }
    ui.append(box);
    els = { box, flips, units };
    shown = { days: -1, hours: -1, minutes: -1, seconds: -1 };
    if (ended) box.classList.add("ended");
    if (!visible) box.classList.add("out");
    if (layout === "bar" && fixed) pushPage(box, edge);
  }
  /** Keeps a fixed top bar from covering the page header. */
  let pushed: { el: HTMLElement; prop: "paddingTop" | "paddingBottom"; was: string } | null = null;
  function pushPage(box: HTMLElement, edge: "top" | "bottom") {
    unpush();
    requestAnimationFrame(() => {
      if (!visible || destroyed) return;
      const h = box.offsetHeight;
      const el = document.body;
      const prop = edge === "top" ? "paddingTop" : "paddingBottom";
      pushed = { el, prop, was: el.style[prop] };
      el.style[prop] = `${(parseFloat(getComputedStyle(el)[prop]) || 0) + h}px`;
    });
  }
  function unpush() {
    if (pushed) pushed.el.style[pushed.prop] = pushed.was;
    pushed = null;
  }
  function setFlip(f: HTMLElement, digit: string, animate: boolean) {
    const spans = f.querySelectorAll("span");
    const old = spans[0]!.textContent ?? "0";
    if (old === digit && !animate) return;
    if (!animate || overlay.reduced || paused) {
      spans.forEach((s) => (s.textContent = digit));
      return;
    }
    // top (new) / bottom (old) static, flaps carry old top and new bottom.
    spans[0]!.textContent = digit;
    spans[1]!.textContent = old;
    spans[2]!.textContent = old;
    spans[3]!.textContent = digit;
    f.classList.remove("flipping");
    void f.offsetWidth;
    f.classList.add("flipping");
    clearTimeout(Number(f.dataset.t));
    f.dataset.t = String(
      setTimeout(() => {
        spans.forEach((x) => (x.textContent = digit));
        f.classList.remove("flipping");
      }, 620),
    );
  }
  function render(first = false) {
    if (!els) return;
    const left = end - Date.now();
    const p = split(left);
    const showDays = p.days > 0 || o.showZeroDays;
    els.units.days!.style.display = showDays ? "" : "none";
    const daysColon = els.box.querySelector<HTMLElement>('.colon[data-after="hours"]');
    if (daysColon) daysColon.style.display = showDays ? "" : "none";
    for (const k of ["days", "hours", "minutes", "seconds"] as const) {
      if (shown[k] === p[k]) continue;
      const str = String(Math.min(p[k], 99)).padStart(2, "0");
      els.flips[k]!.forEach((f, i) => setFlip(f, str[i]!, !first && shown[k] >= 0));
      shown[k] = p[k];
    }
    els.box.setAttribute("aria-label", `${o.title} ${p.days} ${o.labels.days}, ${p.hours} ${o.labels.hours}, ${p.minutes} ${o.labels.minutes}, ${p.seconds} ${o.labels.seconds}`);
    if (left <= 0 && !ended) finish();
  }
  function finish() {
    ended = true;
    els?.box.classList.add("ended");
    celebrate();
    o.onEnd?.();
    host.dispatchEvent(new CustomEvent("fluri-countdown-end", { bubbles: true }));
    if (o.endAction === "hide") setTimeout(() => api.hide(false), 6000);
    if (o.endAction === "redirect" && !o.root && /^https?:\/\//i.test(o.endUrl)) setTimeout(() => location.assign(o.endUrl), 2500);
  }
  function tick() {
    if (destroyed) return;
    render();
    clearTimeout(timer);
    timer = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
  }
  function start() {
    computeEnd();
    ended = end - Date.now() <= 0 && !o.root;
    visible = !dismissed() && !(ended && o.endAction === "hide");
    placeHost();
    build();
    render(true);
    tick();
  }
  start();

  const api = {
    /** Shows the countdown again after it was closed. */
    show() {
      visible = true;
      els?.box.classList.remove("out");
      if (els && o.layout === "bar" && fixed) pushPage(els.box, o.position === "bottom" ? "bottom" : "top");
    },
    /** Hides it. `remember` keeps it closed for `rememberDays`. */
    hide(remember = false) {
      visible = false;
      els?.box.classList.add("out");
      unpush();
      if (remember && !o.root)
        try {
          localStorage.setItem(storeKey(), String(Date.now()));
        } catch {
          /* private mode */
        }
    },
    /** Sets a new end time and starts counting again. */
    setTarget(target: string | number | Date) {
      o.target = target;
      o.mode = "date";
      ended = false;
      computeEnd();
      build();
      render(true);
    },
    /** Plays the celebration without waiting for zero. */
    celebrate() {
      celebrate();
    },
    update(next: Partial<CountdownOptions>) {
      Object.assign(o, next, next.labels ? { labels: { ...o.labels, ...next.labels } } : {});
      ended = false;
      computeEnd();
      placeHost();
      build();
      render(true);
    },
    pause() {
      paused = true;
      overlay.pause();
    },
    resume() {
      paused = false;
      overlay.resume();
      render();
    },
    destroy() {
      destroyed = true;
      clearTimeout(timer);
      unpush();
      uiHost.remove();
      overlay.destroy();
    },
    getState: (): CountdownState => ({ remaining: Math.max(0, end - Date.now()), ...split(end - Date.now()), ended, visible, paused }),
  };
  return api;
}
