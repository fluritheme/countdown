import { createCountdown } from "./countdown.js";
declare global { interface Window { FluriCountdown: { createCountdown: typeof createCountdown; instance?: ReturnType<typeof createCountdown> } } }
const api: Window["FluriCountdown"] = { createCountdown };
window.FluriCountdown = api;
// <script src=".../countdown.global.js" data-auto></script> starts it straight away.
const tag = document.currentScript as HTMLScriptElement | null;
if (tag && tag.hasAttribute("data-auto")) {
  const go = () => {
    let opts = {};
    try { opts = JSON.parse(tag.getAttribute("data-options") || "{}"); } catch {}
    api.instance = createCountdown(opts);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go, { once: true });
  else go();
}
