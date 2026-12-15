# HaloHome — Design System

> **Evening at home.** A quiet, dark-and-warm storefront where the light comes from the devices themselves.

**Direction:** A, "Evening at home" (chosen December 2026).
**Reference:** Eight Sleep's design system (via uxkin). We borrow its *structure*: the dark/light page rhythm, light-weight display type, pill buttons, radius ladder, hairlines, and a single accent. We do not borrow its brand, logo, copy, font or blue accent.
**Sample:** `design/directions.html`, tab A.

The site has two layers that must feel like one place:

1. **The storefront:** pages, product details, bag and checkout. It is built with the tokens below.
2. **The loft:** the existing 3D experience. It keeps its own matte glass HUD styles (`--matte-*` in `globals.css`), restyled only where it touches shopping (the device card and the bag).

---

## 1. Principles

1. **The loft is the hero.** Every page leads to trying a device in the loft, and the loft leads back to buying it.
2. **Light comes from the devices.** The interface stays nearly colorless. Amber appears where something is *on*, *selected* or *clickable*, like a lamp in a dark room.
3. **Whisper, don't shout.** Big headlines in a regular weight with tight tracking, no bold display type, no gradients on text, no sale banners screaming.
4. **Dark to arrive, light to decide.** Dark sections inspire, and cream sections explain. Bag and checkout are always light, because forms and prices read best there.
5. **Fast first.** The 3D loft loads only on `/loft` or when the user asks for it. Every other page uses still renders.

---

## 2. Color

### Palette

| Name | Value | Token | Role |
|---|---|---|---|
| Charcoal | `#111318` | `--color-charcoal` | Dark section background, footer, the loft. Matches the 3D scene. Never pure black. |
| Ink | `#0d0e11` | `--color-ink` | Primary text on light surfaces, primary pill buttons on light surfaces. |
| Panel | `#1a1c22` | `--color-panel` | Raised surfaces on dark: announcement bar, dark cards, loft device card. |
| Steel | `#2a2b30` | `--color-steel` | Hairline borders and dividers on dark surfaces. |
| Cream | `#f9f8f7` | `--color-cream` | Default light section background. Replaces clinical white. |
| Paper | `#ffffff` | `--color-paper` | Cards on cream, bag and checkout panels, inputs. |
| Mist | `#f1f0ed` | `--color-mist` | Product image wells, input fills, selected list rows. |
| Fog | `#ececec` | `--color-fog` | Hairline borders and dividers on light surfaces. |
| Graphite | `#696765` | `--color-graphite` | Secondary text on light surfaces (5.3:1 on cream). |
| Stone | `#8e8d92` | `--color-stone` | Secondary text on dark surfaces only (5.6:1 on charcoal). Fails on cream, so never use it there for text. |
| Amber | `#ffaa62` | `--color-amber` | **The accent.** Labels, links, focus rings, "on" toggles, device beacons, selected states, on **dark** surfaces (9.9:1 on charcoal). |
| Amber Deep | `#a2561a` | `--color-amber-deep` | The accent on **light** surfaces: labels, links, selected states (5.1:1 on cream). |
| Amber Glow | `rgba(255,170,98,.22)` | `--color-amber-glow` | Soft radial light behind devices and in dark hero renders. Decorative only. |

### Status (storefront only, used sparingly)

| Name | Value | Token | Role |
|---|---|---|---|
| Moss | `#3f7a4f` | `--color-success` | "Added to bag", "Order placed", in-stock dot. |
| Clay | `#b4432f` | `--color-error` | Form errors, payment declined. Always paired with text, never color alone. |

### Rules

- **Amber covers 5% of a screen or less.** Never use it as a section background, a large fill, or the fill of a primary button.
- **Primary buttons are neutral:** a white pill on dark sections, an ink pill on light ones. Amber is for state, not for "buy".
- Body text contrast is at least 4.5:1, and large text (24px+) at least 3:1.
- No gradients except the soft amber glow behind renders and devices.

---

## 3. Typography

**Families**

- **Host Grotesk** (`font-brand`, loaded by `next/font`) for everything on the storefront: headlines, text, labels, prices and readouts. A free Swiss-style grotesk, chosen (Dec 2026) as the closest free match to Neue Haas Grotesk, which real hardware stores such as Shopify and Elektron use.
- **Numbers** (prices, specs, order numbers, readouts such as `21°`, `2700K`, `80%`) use Host Grotesk's normal digits (its even-width digits draw a footed "1" that looks like a typewriter font). **No monospace font on the storefront.**
- The 3D loft HUD keeps its own fonts (system font, plus JetBrains Mono as `font-mono`).

**Weights:** 400 for headlines (44px and up) with tight negative tracking, 400 for body, 500 for titles, buttons and nav, 600 for labels and the wordmark. Never 700+ on headlines.

### Scale

| Role | Size / line height | Tracking | Weight | Token |
|---|---|---|---|---|
| label | 11 / 14 | +0.14em, uppercase | 600 | `--text-label` |
| caption | 12 / 16 | 0 | 400 | `--text-caption` |
| body-sm | 14 / 22 | 0 | 400 | `--text-body-sm` |
| body | 16 / 24 | 0 | 400 | `--text-body` |
| body-lg | 18 / 28 | 0 | 400 | `--text-body-lg` |
| title | 22 / 28 | -0.01em | 500 | `--text-title` |
| subheading | 28 / 36 | -0.02em | 400 | `--text-subheading` |
| heading-sm | 44 / 48 | -0.03em | 400 | `--text-heading-sm` |
| heading | 56 / 56 | -0.035em | 400 | `--text-heading` |
| display | 104 / 102 | -0.045em | 400 | `--text-display` |

- Mobile: display scales to 56px and heading to 40px (use `clamp()`).
- Body lines are 60–75 characters at most (`max-width: 34rem` for lede paragraphs).
- Sentence case everywhere except labels.

---

## 4. Spacing and layout

- **Base unit:** 4px. Scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 104, 128.
- **Content width:** 1280px max, with 40px side padding (20px on mobile).
- **Section padding:** 104px top and bottom on desktop, 64px on mobile.
- **Grids:** 12 columns with 20px gutters. Common patterns:
  - 4 room tiles;
  - 3 product cards;
  - a split of 1.15fr / 1fr (render / text).
- **Section rhythm:** dark hero → cream → white → dark loft band → cream → dark footer. Never two dark sections in a row.

---

## 5. Shape and depth

| Element | Radius |
|---|---|
| Buttons, toggles, chips | `9999px` (pill) |
| Large render containers | `20px` |
| Cards, drawers, modals | `12px` |
| Images, inputs | `8px` |
| Tags, small elements | `4px` |

- **Borders:** 1px hairlines only (`--color-fog` on light, `--color-steel` or `rgba(255,255,255,.12)` on dark).
- **Shadows:** one soft shadow, `--shadow-soft: 0 2px 12px rgba(0,0,0,.05)`, for modals and card hover. Drawers use `--shadow-lift: 0 8px 32px rgba(0,0,0,.08)`.
- **Glass blur** only on overlays that sit on top of the 3D scene or a render: the device card and the loft HUD. Never on flat page sections.

---

## 6. Components

### Announcement bar
Panel background, 40px high, label style, white at 80% opacity, centered. One amber link on the right, such as "Walk the loft →".

### Navigation
- **Layout:** 68px high. Wordmark on the left (ring mark + "HaloHome", 600). Links: Shop, Rooms, The Loft, Support (14px, 500). On the right: Bag (count) and a small "Walk the loft" pill.
- **Over dark heroes:** transparent with white text.
- **After scrolling:** cream background with a fog hairline underneath.
- **Mobile:** links move into a full-screen sheet.

### Buttons
| Variant | On dark | On light |
|---|---|---|
| Primary pill | White fill, ink text | Ink fill, white text |
| Secondary pill | 1px white/30% border, white text | 1px ink/20% border, ink text |
| Text link | White, underline, → arrow | Ink, underline, → arrow |

- **Size:** padding 14px 28px (small: 10px 18px), 15px / 500.
- **Hover:** lifts 1px over 200ms.
- **Focus:** a 2px amber ring with a 2px offset (amber deep on light).
- **Disabled:** 40% opacity, no hover.
- **Labels:** start with a verb, for example "Add to bag", "Walk the loft", "Try in loft".

### Label (eyebrow)
11px, uppercase, +0.14em tracking. Amber on dark, amber deep on light. Placed above section headings.

### Room tile
4:5 render of a loft room, 12px radius, room name in white at the bottom left, with one pulsing amber beacon. Hover zooms the image 1.03× over 400ms. Click goes to `/rooms/[room]`.

### Product card
- **Image well:** mist background, 8px radius, square, with a device render inside.
- **Text:** name (17px, 500), one-line benefit (14px, graphite).
- **Price row:** price (14px, tabular figures) on the left, "Try in loft →" text link on the right.
- **No border.** Soft shadow on hover only.

### Device card (in the loft and on renders)
- **Style:** panel color at 78% with a 12px blur, 1px white/12% border, 12px radius, 240px wide.
- **Content:**
  - amber label (room · fixture);
  - device name (15px, 500);
  - a live state readout in stone, tabular figures (`On · 2700K · 80%`);
  - a price row with a white "Add to bag" small pill.
- **Placement:** this is the shopping version of the existing loft hover card. It keeps the existing beacons and close-up cameras.

### Scene card
Dark panel with the scene name (Morning, Work, Cinema, Hosting, Goodnight, Away), device count, a short summary, and an amber toggle. It is used to sell bundles ("Get the Cinema scene").

### Feature card
Paper background on cream, 1px fog border, 12px radius, 28px padding. Step number in amber deep, title (22px, 500), body (16px, graphite).

### Input
- **Style:** paper background, 1px fog border, 8px radius, 48px high, 16px text.
- **Label:** always visible above the field, never a placeholder alone.
- **Focus:** amber-deep ring.
- **Error:** clay border plus an error line below. Validate when the user leaves a field, and clear the error as soon as they fix it.

### Tag
Mist background, graphite 12px / 500 text, 4px radius, padding 4px 10px. Used for "New", "In the loft" and "Works with Halo Hub".

### Bag drawer
- **Panel:** slides from the right, 440px wide, paper background, 12px radius on the left corners, with the lift shadow.
- **Lines:** each has a thumbnail, name, price and a quantity stepper.
- **Bottom of the panel:** a "My setup" suggestion ("You tried 3 more devices in the loft"), the subtotal, and a full-width ink "Checkout" pill.

### Find-your-setup quiz
50/50 split: a loft render on the left, a cream panel on the right. Amber deep label, a 44px / 400 question, and four option rows (mist fill, 8px radius, selected = 1px amber deep border plus a check). The result is a recommended room kit.

### Footer
Charcoal background. Wordmark plus a one-line promise, then three link columns (Shop, Rooms, Help) in stone. Steel hairlines. A newsletter input with a white-on-transparent style.

---

## 7. Imagery and icons

- **Loft renders are our photography.** All hero, room and lifestyle images are still renders captured from the 3D loft, in the three existing moods: **Daylight**, **Golden Hour** and **Midnight**. Golden Hour and Midnight are used for dark sections, Daylight for light ones.
- **Device renders:** each product is shown on a mist well. The device is lit, the background is not, so it looks *on*.
- **Beacons:** the pulsing amber dot from the loft marks "you can try this" anywhere on the site.
- **No** stock photos of people, no illustrations, no emoji.
- **Icons:** lucide-react (already installed), 1.5px stroke, 20px, current text color.

---

## 8. Motion

| Use | Duration | Easing |
|---|---|---|
| Hover, press, toggle | 150–200ms | `ease-out` |
| Section reveal on scroll (fade + 12px rise, once) | 400ms | `cubic-bezier(.2,.7,.2,1)` |
| Drawer and modal in / out | 300ms / 200ms | `cubic-bezier(.2,.7,.2,1)` |
| Site ↔ loft handoff (crossfade from a still render into live 3D) | 600ms | `ease-in-out` |
| Beacon pulse | 2s loop | `ease-out` |

- Animate only `opacity` and `transform`.
- `prefers-reduced-motion`: reveals and pulses are turned off, and the handoff becomes an instant cut.
- **No** parallax, scroll-jacking, auto-playing carousels or text gradients.
- The loft keeps its own camera motion and performance limits: one shadow-casting light, no per-frame environment lighting updates, 60 FPS.

---

## 9. Pages and user flow

### Sitemap

| Route | Page | Background rhythm |
|---|---|---|
| `/` | Home | dark hero → cream rooms → white products → dark loft band → cream "how it works" → footer |
| `/shop` | All devices, filterable by room, category or scene | cream |
| `/shop/[device]` | Product page | dark hero render → white details → cream "in the room" |
| `/rooms/[room]` | Living Studio, Kitchen Bar, Mezzanine, Entry, Bathroom | dark render → cream device list |
| `/scenes/[scene]` | Morning, Work, Cinema, Hosting, Goodnight, Away bundles | dark |
| `/loft` | The current 3D experience, plus shopping overlays | charcoal (3D) |
| `/checkout` | 3 steps: details → delivery → payment | light only |
| `/order/[id]` | Confirmation with "Set up your home" | cream |

### Main flow

```
Home ──► Room or Product ──► "Try in loft" ──► Loft (focused on the device)
  │                                              │
  └──────► "Walk the loft" ─────────────────────►│
                                                 ▼
                                Device card: "Add to bag"
                                                 │
                     tried devices collect into "My setup"
                                                 ▼
                       Bag drawer ──► Checkout (3 steps) ──► Confirmation
```

- **Try in loft:** opens `/loft?device=<id>` straight into that device's existing close-up camera.
- **"My setup":** remembers every device the user switched on in the loft (localStorage) and offers it as a kit in the bag and on the confirmation page.
- **Leaving the loft:** always one click back to where the user came from ("← Back to Halo Arc Soundbar").
- **Bag:** visible everywhere, including on top of the loft.

### Product page layout
1. **Hero:** dark band with a device render (left) and a buy box (right): label, name in 56px / 400, one-line benefit, price, variant chips, "Add to bag" primary pill, "Try in loft" secondary pill.
2. **What it does:** 3 feature cards.
3. **In the room:** a render from the loft with the device card on top.
4. **Specs:** a two-column table, labels in graphite, values in tabular figures.
5. **Works with:** scene cards that include this device.

---

## 10. Do and don't

**Do**
- Use weight 400 with tight tracking for every headline of 44px and up.
- Alternate dark and light sections, starting dark.
- Keep amber for state, labels, links and focus, at 5% of the screen or less.
- Prices and readouts use Host Grotesk's normal digits; never `tabular-nums` or a monospace font on the storefront.
- Show devices switched on, in a room.
- Use cream for light sections and paper for cards on them.

**Don't**
- Don't fill buttons with amber or add a second accent color.
- Don't use pure `#000` or pure `#fff` as a page background.
- Don't use bold display type, gradient text, glassmorphism on flat sections, or three identical cards as filler.
- Don't load the 3D scene outside `/loft` or an explicit "Walk in".
- Don't use stone text on cream (it fails contrast).
- Don't use borders thicker than 1px or shadows heavier than `--shadow-lift`.

---

## 11. Tokens (live in `src/app/globals.css`)

The values above are in the `@theme` block of `src/app/globals.css`. Pages use the token names, never raw values:

| Kind | Tailwind classes |
|---|---|
| Color | `bg-charcoal`, `bg-cream`, `bg-paper`, `bg-mist`, `text-ink`, `text-graphite`, `text-stone`, `text-amber`, `text-amber-deep`, `border-fog`, `border-steel`, `text-success`, `text-error` |
| Font | `font-brand` (Host Grotesk, the storefront font); `font-mono` (JetBrains Mono) is for the loft HUD only |
| Type | `text-label`, `text-caption`, `text-body-sm`, `text-body`, `text-body-lg`, `text-title`, `text-subheading`, `text-heading-sm`, `text-heading`, `text-display` (each sets size, line height and, where listed, tracking and weight) |
| Radius | `rounded-tag` 4px, `rounded-image` 8px, `rounded-card` 12px, `rounded-stage` 20px, `rounded-full` for pills |
| Shadow | `shadow-soft`, `shadow-lift` |
| Width | `max-w-page` (1280px) |
| Easing | `ease-out-soft` |

Notes on how the tokens were applied:

- **New names only.** Tailwind's default font, radius and shadow scales are not overridden, so the 3D loft HUD renders exactly as before.
- **The loft HUD uses the system font** (Segoe UI on Windows), because `font-sans` was never pointed at a brand font. The storefront uses `font-brand`. Switching the HUD to Host Grotesk as well is a separate, optional change.
- **JetBrains Mono** is loaded in `layout.tsx` as `--font-jetbrains-mono`. `font-mono` points at it, in the HUD too, unchanged.
- **Display and heading sizes** use `clamp()`, so they shrink on mobile on their own.

Contrast was checked for every text pairing: amber on charcoal is 9.9:1, amber deep on cream 5.1:1, graphite on cream 5.3:1, stone on charcoal 5.6:1, success and error on white 5.1:1 and 5.6:1. Stone on cream is 3.1:1, so it is not used for text.

---

## 12. Open decisions

- **Checkout payments:** real (for example Stripe) or a demo flow for now. Decide before building `/checkout`.
- **Prices and product copy:** placeholders until real ones are provided.
- **Domain and wordmark:** the ring mark + "HaloHome" wordmark is a placeholder for a real logo.
