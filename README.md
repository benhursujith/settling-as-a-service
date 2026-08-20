# BorderPlus SeAAS — Settling-as-a-Service landing page

A drop-in landing page for the BorderPlus Settling-as-a-Service offer. Static
HTML5 + CSS3 + jQuery 3.7.1. **No build step, no framework, no package manager.**

Open `index.html` in a browser and it runs.

---

## What's in this folder

```
index.html                    the page
css/
  borderplus-tokens.css       brand tokens (colour, type, spacing, radii, motion) + @font-face
  seaas.css                   page styles
js/
  jquery-3.7.1.min.js         vendored — delete if the host site already loads jQuery 3.x
  seaas.js                    all page behaviour, ~230 lines
fonts/
  Outfit-{Light,Regular,Medium,SemiBold}.ttf   the BorderPlus display face
img/
  borderplus-logo.png         the wordmark — never redraw or recolour
  borderplus-mark.png         the burst mark
  favicon.png
  hero-germany.{avif,jpg}     the hero photograph, AVIF served first with JPEG fallback
  dolphin.png                 the mascot
  *.svg                       Ionicons for the UI (checkmarks, chevrons, etc)
```

Nothing loads from a CDN. Every reference is relative, so this folder can sit
at any depth on your site.

---

## Dropping it into an existing site

1. **Copy the folder** — or merge `css/`, `js/`, `img/`, `fonts/` into your existing
   ones. No filenames here are generic enough to clash except `README.md`, which
   isn't served.
2. **jQuery** — if your site already loads jQuery 3.x, delete
   `js/jquery-3.7.1.min.js` and its `<script>` tag. `seaas.js` is wrapped in
   `(function($){…})(jQuery)` so it doesn't care where jQuery comes from, as
   long as it loads first.
3. **Tokens** — `borderplus-tokens.css` only defines CSS custom properties and
   `@font-face`. If the host site already ships the BorderPlus tokens, delete
   the file and its `<link>`.
4. **Fonts** — paths inside `borderplus-tokens.css` are relative to that file
   (`../fonts/…`). If you move the CSS, fix those four URLs. Converting the
   `.ttf` files to `.woff2` will cut roughly half their weight; only the four
   `@font-face` blocks need to change.
5. **Take the markup only** — if you'd rather keep your own header and footer,
   lift everything between `<main id="main">` and `</main>`, plus the modal and
   the sticky bar at the bottom.

---

## The two integrations that must be wired

### 1. The form endpoint

`js/seaas.js`, near the top:

```js
var FORM_ENDPOINT = '';
```

Right now every submission logs the payload to the browser console and shows
the success state — the page is fully demoable, but no lead is captured. Point
this at a real endpoint (webhook, serverless function, CRM form handler,
whatever you use) and it switches to a real `POST` with a working error state.
No other code change needed.

The payload shape:

```json
{
  "name":    "Full name",
  "phone":   "+49 …",
  "email":   "…@…",
  "where":   "Not yet in Germany | Arriving in the next 3 months | Already in Germany",
  "need":    "Full settlement support | Documents and authorities | Housing | Family reunification | Not sure yet",
  "channel": "WhatsApp | Phone call | Email",
  "flavour": "plan | question",
  "consent": true
}
```

The `flavour` reflects which CTA opened the modal — `plan` (Start my settlement
plan) or `question` (Ask us anything). Both use the same form.

### 2. Analytics

`bpTrack()` in `seaas.js` is a stub that pushes to `window.dataLayer` and logs
to console. Replace the body with your own call — GA4, GTM, PostHog, whatever
the host site uses.

Events fired:

| Event | Fired when | Props |
|---|---|---|
| `cta_click` | any CTA is clicked | `location`, `flavour` |
| `form_open` | the modal opens | `location`, `flavour` |
| `form_submit` | the form is successfully submitted | `where`, `need`, `channel`, `flavour` |
| `form_error` | the endpoint call fails | `status` |
| `family_toggle` | the "Include my family" switch flips | `on` |
| `accordion_open` | any FAQ item opens | `text` (the question) |
| `scroll_depth` | at 25 / 50 / 75 / 100 % scroll | `depth` |

> **Do not add name, phone or email to any analytics call.** `form_submit` is
> deliberately restricted to the four non-identifying answers because this page
> collects personal data under GDPR.

---

## Placeholders to replace before launch

Every one is marked `data-placeholder="true"` in `index.html` — search that
attribute to find them all.

- **Hero trust bar:** `1,000+ nurses` — update the number when you have a firmer figure.
- **Language list** in the final CTA fine print: `[English, German, Hindi, Malayalam, Tagalog, Portuguese]` — confirm what the team actually covers.
- **Footer contacts:** `[support@borderplus.com]`, `[Impressum]`, `[Privacy notice]`, and the employer band's `[Talk to us about your team]` mailto.
- **Partner strip** in the "Where the line sits" section — replace the four dashed placeholder chips with real partner names and logos once agreements are signed.

**An Impressum and a privacy notice are legally required** for a German-market
page that collects personal data via the form.

---

## Things that are deliberate — please don't "fix" them

- **No phone number and no WhatsApp link are published anywhere.** The visitor
  picks their preferred channel in the form and someone from your team contacts
  them. Three pieces of page copy depend on this — reintroducing an outbound
  number would break the funnel.
- **No prices.** Every plan reads "Price on a call". That is the commercial
  decision, not an omission.
- **No testimonials or press logos.** The proof section is intentionally
  commented out in `index.html` until real consented quotes and real coverage
  exist. A fabricated testimonial reads worse than none — do not fill it with
  invented content.
- **The logo is never recoloured, redrawn or replaced with text.** The white
  header logo uses a CSS filter over the hero image only, and reverts on
  scroll.
- **"With a licensed partner" chips** mark work that legally cannot be done by
  BorderPlus in Germany (immigration advice, tax filing, insurance placement).
  Do not soften or remove them.
- **Section order is a funnel.** Moving pricing above the timeline will cost
  conversions.
- **Some CSS rules live at the bottom of `seaas.css` intentionally.** Mobile
  master/detail overrides are placed last so they win over desktop section-shell
  rules at equal specificity. There is a comment marking them — adding new
  rules after that block will break the mobile accordion.

---

## Accessibility (already solved — keep it that way)

- Skip link, one `<h1>`, `<main>` landmark, visible focus rings on all
  interactive elements.
- The modal traps Tab, closes on Esc, restores focus, and locks background
  scroll when open.
- Every FAQ item is a native `<details>` so the page is fully readable with
  JavaScript off.
- The master/detail lists are `role="tablist"` — arrow keys move between rows,
  hover and focus both activate the panel.
- The family lane and all `.reveal` content fall back to visible when JS is
  unavailable.
- `prefers-reduced-motion` disables the hero drift, the reveal animations, and
  the scroll-driven highlight sweep.
- Tap targets are ≥44px throughout. Text contrast is ≥4.5:1 throughout.

---

## Browser support

Evergreen Chrome, Edge, Firefox and Safari, plus iOS/Android. Uses CSS custom
properties, grid, `clamp()`, `IntersectionObserver` and `backdrop-filter` — all
baseline for years. IE11 is not supported.
