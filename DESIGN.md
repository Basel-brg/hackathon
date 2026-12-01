# SLAYY — Visual Identity & Motion Design (`DESIGN.md`)

## 1. Aesthetic Direction
Minimalist editorial fashion studio ("Try the Look — Shoppable Lookbook"). Clean high-contrast typography, generous negative space, crisp hairline borders, and tactile swipe stages rather than generic e-commerce card grids.

## 2. Color Tokens
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--color-canvas` | `#F8F7F4` | Global studio ivory canvas |
| `--color-card` | `#FFFFFF` | Elevated cards, drawers, bottom sheets, modals |
| `--color-ink` | `#171717` | Primary typography, active borders, primary CTAs |
| `--color-muted` | `#737373` | Secondary labels, subtitles, inactive tabs, metadata |
| `--color-border` | `#E5E3DE` | Hairline dividers, card borders, input outlines |

## 3. Product Image Blending (`.cutout-blend`)
- Product shots (hanging garments and floating sneakers) use `.cutout-blend` (`mix-blend-mode: multiply`) over `#F8F7F4` (and `#FFFFFF` neutral surfaces) so studio white backgrounds dissolve cleanly without hard rectangular boxes.
- Keep garment/sneaker containers free of opaque drop-box backgrounds when displayed on stage.

## 4. Motion & Interactive Stage Rules
- **Breakpoints:** Design mobile-first for `360px`, `768px`, and `1280px`. Keep `overflow-x` strictly scoped to swipe stage tracks.

### `TryTheLookHero` (Pins + Mobile Bottom Sheet)
- **Desktop (`>= 1024px`):** Horizontal lookbook strip with centered active look at full scale and adjacent looks scaled down with subtle opacity, accompanied by an index indicator (`01 .. 06`) and a persistent right-hand `In this look` panel with `Complete the look (Save 10%)`.
- **Mobile (`< 1024px`):** Horizontal swipe via `scroll-snap-type: x mandatory`. Tapping a pulsing circular `+` pin on the model image or the bottom trigger bar opens a smooth **Bottom Sheet** to pick per-item sizes and add single pieces or the full bundled look.
- **Pins:** Pulsing high-contrast circular `+` markers positioned by `(pinX%, pinY%)` over the look photo; active pin clearly highlights its corresponding item in the `In this look` list.

### `HangingRailStage` (`Hoodies` · `T-Shirts` · `Pants`)
- Shared reusable horizontal rail stage with a continuous top rail line and each garment suspended from a hanger.
- **Navigation:** Smooth horizontal swipe (`scroll-snap-type: x mandatory`, trackpad/touch/drag friendly) on both mobile and desktop.
- **Pendulum Sway:** When a garment settles in the center snap position, apply subtle CSS `pendulumSway` (`±4deg` rotation) anchored at `transform-origin: top center` so motion feels physically attached to the hanger.

### `FloatingSneakerStage` (`Sneakers`)
- Centered floating sneaker silhouette paired with a soft elliptical ground shadow that subtly expands and contracts in sync with the float cycle.
- **Navigation:** Direct horizontal swipe (`scroll-snap-type: x mandatory`) with a gentle tilted entry transition and a bottom thumbnail strip reflecting the active sneaker.
- **Stage ↔ Grid Toggle:** `/shop` provides a clear one-click switch (`?view=stage | grid`) between the interactive stage and a clean studio grid for fast browsing.
