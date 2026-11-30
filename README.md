# Flip Countdown by Fluri

Count down to midnight. Then celebrate. Flip clock countdown timer for any website.

**[Live demo →](https://fluri.xyz/flip-countdown/)** · **[Free countdown generator →](https://fluri.xyz/tools/countdown-timer-generator/)** · [npm](https://www.npmjs.com/package/@fluritheme/countdown)

![Flip Countdown by Fluri on a website](https://fluri.xyz/previews/npm/v2/countdown.png)

- Zero dependencies, about 16 KB minified
- Real flip-clock digits (top and bottom halves fold over), tabular numbers, no layout jumps
- Bar, corner card or inline block; a top bar pushes the page down instead of covering your header
- Correct time zones: count to each visitor's own midnight, or to one moment for everyone with `timeZone`
- Evergreen mode gives every visitor their own timer, remembered on their device
- Fireworks or confetti at zero, then a message, hide or redirect; fires a `fluri-countdown-end` event
- Accessible: `role="timer"` with a readable label, and no flipping for `prefers-reduced-motion`
- Works with plain HTML, React, Vue, Svelte, Astro, Next.js and anything else
- TypeScript types included

## Quick start: one line of HTML

Paste this before `</body>`:

```html
<script src="https://cdn.jsdelivr.net/npm/@fluritheme/countdown@1/dist/countdown.global.js" data-auto></script>
```

Pass options as JSON:

```html
<script src="https://cdn.jsdelivr.net/npm/@fluritheme/countdown@1/dist/countdown.global.js" data-auto data-options='{"target":"2027-01-01T00:00:00","title":"New Year in"}'></script>
```

The running effect is available as `window.FluriCountdown.instance`. Prefer clicking to typing? Use the [free generator](https://fluri.xyz/tools/countdown-timer-generator/).

## Put it inside your page

```html
<div class="hero"></div>
<script src="https://cdn.jsdelivr.net/npm/@fluritheme/countdown@1/dist/countdown.global.js" data-auto data-options='{"layout":"inline","into":".hero","title":"Doors open in","target":"2027-03-01T18:00:00","timeZone":"Europe/Vienna","celebrate":"confetti"}'></script>
```

## Install with npm

```sh
npm install @fluritheme/countdown
```

```ts
import { createCountdown } from "@fluritheme/countdown";

const countdown = createCountdown({
  target: "2027-01-01T00:00:00",   // no offset = each visitor's own midnight
  title: "New Year in",
  endMessage: "Happy New Year!",
  layout: "bar",                   // "card" | "inline" (with into: ".hero")
  celebrate: "fireworks",          // "confetti" | "none"
  link: "https://example.com/sale",
  linkText: "Shop the sale",
  onEnd: () => console.log("done"),
});

countdown.setTarget(Date.now() + 10_000);   // change the deadline any time

// When leaving the page or unmounting a component:
countdown.destroy();
```

## Options

| Option | What it does | Default |
| --- | --- | --- |
| `target` | End time: ISO date, Date or timestamp | next New Year |
| `timeZone` | IANA zone for a target without an offset, e.g. "Europe/Berlin" | visitor's own |
| `mode` | "date" (one deadline) or "evergreen" (each visitor gets their own timer) | `"date"` |
| `minutes` | Evergreen length in minutes | `30` |
| `layout` | "bar", "card" or "inline" | `"bar"` |
| `position` | "top" / "bottom" for the bar, "bottom-right" / "bottom-left" for the card | `"top"` |
| `into` | CSS selector for the inline countdown | — |
| `title` | Text before the digits | `"New Year in"` |
| `endMessage` | Shown at zero | `"Happy New Year!"` |
| `endAction` | "message", "hide" or "redirect" at zero | `"message"` |
| `endUrl` | Where "redirect" goes (https) | — |
| `celebrate` | "fireworks", "confetti" or "none" | `"fireworks"` |
| `palette` | "midnight", "festive", "light" or "brand" | `"midnight"` |
| `brandColor` | Your colour for "brand" | `"#6e56cf"` |
| `link / linkText` | Button next to the digits (https) | — |
| `labels` | Unit labels, e.g. { days: "Tage" } | days, hours, min, sec |
| `showZeroDays` | Keep the days column under one day | `false` |
| `dismissible` | Visitors can close it (remembered) | `true` |
| `rememberDays` | Days a closed countdown stays closed | `1` |
| `onEnd` | Callback at zero | — |
| `root` | Limit the effect to one element | document |
| `zIndex` | Stacking order | `2147482000` |

## Methods

`setTarget(date)`, `celebrate()`, `show()`, `hide(remember?)`, `update(options)`, `getState()`, `pause()`, `resume()`, `destroy()`

## Develop

The source is in `src/` (TypeScript, no dependencies). The npm package ships ESM, CommonJS and a browser global build in `dist/`.

## No code? Use Fluri

[Fluri](https://fluri.xyz/flip-countdown/) installs Flip Countdown and 26 other animated themes on WordPress, Shopify, Webflow, Wix, Squarespace and Framer with one snippet, with live settings and a dashboard.

## License

MIT © František Gejdoš · [fluri.xyz](https://fluri.xyz)
