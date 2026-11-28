# PEPE RUN design system

Source of truth: `src/styles.css` (tokens in `:root`, all component styles), `src/index.html` (structure), canvas art in `src/skins.ts` and `src/world.ts`. This file describes the final implemented source.

## Overview

A premium black arcade site with neon green and gold. The game is the product, so it sits on the first screen at every width: a short hero pair (slogan headline and one plain line), then the 16:9 game stage, then the touch pads on phones. Everything below is supporting reference in one column, separated by hairlines rather than heavy panels: skins, local progress, the not-live contest, the token and the FAQ. Pixel art lives only inside canvases, scaled by whole pixels. The interface around it uses the system sans face so text stays crisp and readable. Density is moderate. Green means "act" (primary buttons, selection, links) and gold means "score and Royal".

## Colors (`src/styles.css` `:root`, hex)

| Token | Value | Use |
| --- | --- | --- |
| `--color-bg` | `#07080a` | Page background, input fields |
| `--color-surface` | `#101318` | Boxes, skin cards, FAQ items, sheets, ghost buttons, tab track |
| `--color-surface-2` | `#171b22` | Hover/selected surface, hairline separators, tag pills |
| `--color-border` | `#2a313c` | Borders of ghost buttons, inputs, pads, sheet outline |
| `--color-text` | `#f2f5ef` | Primary text |
| `--color-text-muted` | `#aeb6a9` | Secondary text, leads, notes |
| `--color-accent` | `#39ff6a` | Neon green: primary buttons, links, selected skin outline, unlocked achievement mark |
| `--color-accent-hover` | `#6dff92` | Primary button and link hover |
| `--color-on-accent` | `#04110a` | Text on green |
| `--color-gold` | `#f5c542` | Final score, Royal card outline and button (`.btn-gold`, text `#1a1200`), wallet balance, world toast |
| `--color-danger` | `#ff7a7a` | Field errors (`.field-note[data-tone="error"]`) |
| `--color-focus` | `#f2f5ef` | 2px focus ring, offset 2px |

Canvas palettes (not CSS tokens): worlds in `src/world.ts` `WORLDS` (Swamp Sprint green, Neon City violet-black with green and gold windows, Gold Vault brown-gold), skins in `src/skins.ts` `SKINS`. The taste@1 probe measured text contrast on its resolved backgrounds and reported no failure. Individual ratios were not recorded.

## Typography

- Families: `--font-sans` (system-ui stack) for all interface text; `--font-mono` (ui-monospace stack) only for numbers and data (`.num`, `code`, ranking markers) with `font-variant-numeric: tabular-nums`. No web fonts are loaded.
- Weights: 400 body, 700 labels/buttons/h3, 800 h1/h2/brand.
- Scale (five sizes): `--fs-sm` 0.875rem (notes, tags, HUD side), `--fs-base` 1rem (body, buttons), `--fs-md` 1.25rem (h3, brand, large buttons, pads), `--fs-lg` 1.75rem (h2, HUD distance, final unit), `--fs-xl` clamp(2.25rem, 7vw, 4rem) (h1 and final score number).
- h1: line-height 1, letter-spacing -0.03em. h2: -0.01em. Body line-height 1.5. Headings use `text-wrap: balance`, paragraphs `pretty`. Leads cap at 68ch, FAQ answers at 72ch.
- The slogan "RUN. SURVIVE. WIN." is typed in capitals because the brief gives it that way. Other content uses sentence case, and the brand "PEPE RUN" is the product name.

## Layout

- Page column: `--page` 1040px max, side gutter `--gutter` clamp(16px, 4vw, 32px). Sections (`.section`) stack with `--space-6` (40px) vertical padding and a 1px `--color-surface-2` top rule.
- Spacing scale: `--space-1..7` = 4, 8, 12, 16, 24, 40, 64px.
- Header (`.top`): sticky; brand at the left edge; nav links; utilities (sound, Connect) pushed to the right edge with `margin-inline-start: auto`.
- Grids: `.skin-grid` auto-fill minmax(150px, 1fr); `.cols` auto-fit minmax(260px, 1fr); `.notlive` auto-fit minmax(220px, 1fr).
- Breakpoints, chosen where content stops fitting: `max-width: 720px` hides nav links and shows the touch pads; `pointer: coarse` always shows pads; `max-width: 480px` tightens the stage, HUD and game-over panel; `max-width: 639px` turns sheets into bottom sheets with safe-area padding.
- The game stage keeps `aspect-ratio: 16/9` at full column width. The canvas backing store is 320x180 times a whole-number scale (`resize()` in `src/main.ts`), shown with `image-rendering: pixelated`.
- Observed: no horizontal scroll at 320, 390 or 1440 (probe and e2e). At 390x844 the Start button's bottom edge sits at 283px.

## Elevation and depth

Flat. Surfaces step from `--color-bg` to `--color-surface` to `--color-surface-2`. There are no shadows. Outlines mark state: selected skin 2px green, Royal 1px or 2px gold, stage 1px `--color-surface-2`, sheet 1px border. Overlays: game-over panel `rgb(7 8 10 / 0.72)`, sheet backdrop `rgb(0 0 0 / 0.6)`, sticky header `rgb(7 8 10 / 0.92)`. No surface has both a border and a shadow, and no card sits inside another card.

## Shapes

`--radius-sm` 6px (inputs, tabs, hint, nav hover), `--radius` 10px (buttons, boxes, skin cards, FAQ items, sheet rows), `--radius-lg` 16px (stage, sheets), 999px for `.tag` pills. Achievement marks are 14px squares with a 3px radius.

## Components

- **Buttons** (`.btn` + variant): `.btn-primary` (green, the main action), `.btn-ghost` (surface plus border, secondary), `.btn-gold` (Royal only), `.btn-icon` (44px square), `.btn-lg` (Start run), `.btn-pad` (56px touch pads, `data-held="true"` while Duck is held). Minimum height 44px. Hover is gated to non-disabled states. Pressed moves down 1px. Disabled sits at 60% opacity. Transitions name exact properties, 150ms `--ease`.
- **Game stage** (`.stage`, `#game`): canvas, `.hud` (distance left; speed and best right; hidden under the game-over panel via `.stage[data-mode="over"]`), `.panel` (start, game over), `.world-toast`. A live region (`#announce`) reports run start and end.
- **Skin card** (`.skin` in `.skin-grid`): 64x64 canvas preview shown at 96px, name, blurb, price or ownership line, action button with `aria-pressed`. `data-selected` and `data-tier` drive outlines. Previews animate at 30 fps only while the grid is in view, and not under reduced motion.
- **Tabs** (`.tabs`, role tablist): Shop and Inventory with roving tabindex and arrow keys.
- **Box** (`.box`): the one card surface for rankings, profile, achievements, not-live items and token panels. `.tag` marks "Local".
- **Field** (`.profile`): label, 44px input, `.field-note` described-by text that turns into the error message (`aria-invalid`) beside the field.
- **Sheet** (`.sheet-bg` > `.sheet`): wallet picker and score card. Escape, the backdrop and the × close it. Focus is trapped and returned to the opener. Rows are `.wrow`, 48px with a 28px icon, and show `· opening…` while pending. A rejection leaves a one-line note.
- **FAQ** (`details`/`summary`), **key-value list** (`.kv`, `.stats`), **ranking list** (`.ranks`), **achievements** (`.achv`).

## Do's and don'ts

- Do start a new page from `.section` with an h2 and a `.lead`, and put content in `.box` or the existing grids.
- Do use `.btn-primary` for one main action per view, `.btn-ghost` for the rest, and gold only for Royal or score moments.
- Do keep every new size on the five `--fs-*` steps and every number in `.num`.
- Do label any feature that depends on a contract as not live, with its reason, until a verified contract exists. Never show invented amounts, players or countdowns.
- Don't add small capitalized labels above headings, shadows, gradient text or `transition: all`.
- Don't scale obstacle sprites or offset character frames: frames anchor at (32,60), and obstacles draw 1:1 on their collision rectangle.
- Recipe for one more section: `<section class="section" id="x" aria-labelledby="x-title"><h2 id="x-title">…</h2><p class="lead">…</p><div class="cols"><div class="box">…</div></div></section>`, then add a nav link in `.nav` if it is a primary destination.
