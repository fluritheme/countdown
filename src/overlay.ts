// Shared canvas overlay for Fluri's in-house themes. Never intercepts clicks.
export interface OverlayOptions {
  root?: HTMLElement | undefined;
  zIndex?: number | undefined;
  maxFPS?: number | undefined;
}
export interface Overlay {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** CSS pixel size of the drawing area. */
  width: number;
  height: number;
  /** Area origin in viewport coordinates (for converting client points). */
  origin(): { x: number; y: number };
  start(frame: (dt: number, t: number) => void): void;
  pause(): void;
  resume(): void;
  destroy(): void;
  reduced: boolean;
}
export function createOverlay(o: OverlayOptions = {}): Overlay {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.dataset.fluri = "overlay";
  Object.assign(canvas.style, {
    position: o.root ? "absolute" : "fixed",
    inset: "0",
    width: "100%",
    height: "100%",
    pointerEvents: "none",
    zIndex: String(o.zIndex ?? 2147483000),
    contain: "strict",
  } as Partial<CSSStyleDeclaration>);
  const host = o.root ?? document.body;
  if (o.root && getComputedStyle(o.root).position === "static")
    o.root.style.position = "relative";
  host.append(canvas);
  const ctx = canvas.getContext("2d")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let raf = 0,
    last = 0,
    paused = false,
    destroyed = false,
    frame: ((dt: number, t: number) => void) | null = null;
  const minStep = 1000 / (o.maxFPS ?? 60) - 1;
  const overlay: Overlay = {
    canvas,
    ctx,
    width: 0,
    height: 0,
    reduced,
    origin() {
      if (!o.root) return { x: 0, y: 0 };
      const r = o.root.getBoundingClientRect();
      return { x: r.left, y: r.top };
    },
    start(f) {
      frame = f;
      loop(performance.now());
    },
    pause() {
      paused = true;
      cancelAnimationFrame(raf);
    },
    resume() {
      if (destroyed || !paused) return;
      paused = false;
      last = performance.now();
      loop(last);
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      removeEventListener("resize", size);
      document.removeEventListener("visibilitychange", vis);
      canvas.remove();
    },
  };
  function size() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = o.root ? o.root.clientWidth : innerWidth;
    const h = o.root ? o.root.clientHeight : innerHeight;
    overlay.width = w;
    overlay.height = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function loop(t: number) {
    if (paused || destroyed) return;
    raf = requestAnimationFrame(loop);
    if (t - last < minStep) return;
    const dt = Math.min(0.05, (t - (last || t)) / 1000);
    last = t;
    frame?.(dt, t / 1000);
  }
  function vis() {
    if (document.hidden) cancelAnimationFrame(raf);
    else if (!paused && !destroyed) {
      last = performance.now();
      loop(last);
    }
  }
  const ro = new ResizeObserver(size);
  ro.observe(o.root ?? document.documentElement);
  addEventListener("resize", size);
  document.addEventListener("visibilitychange", vis);
  size();
  return overlay;
}
export function surfacesIn(selector: string, root?: HTMLElement, limit = 8) {
  let list: HTMLElement[] = [];
  try {
    list = [...(root ?? document).querySelectorAll<HTMLElement>(selector)];
  } catch {
    list = [];
  }
  return list
    .filter((el) => !el.closest("[data-fluri-ignore]") && el.offsetWidth > 40)
    .slice(0, limit);
}
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const clamp = (v: number, a: number, b: number) =>
  Math.max(a, Math.min(b, v));
