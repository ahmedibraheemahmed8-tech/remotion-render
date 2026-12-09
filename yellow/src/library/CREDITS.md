# Icon library — sources and licenses

This library ships **746 SVG icons** as data (`icons.json`), generated from three open-licensed sets.
Nothing is downloaded at render time; the app works offline.

| Source | License | Icons used | Attribution |
| --- | --- | --- | --- |
| game-icons.net | CC BY 3.0 | 504 | Icons made by game-icons.net contributors (Lorc, Delapouite and others), https://game-icons.net — CC BY 3.0 |
| Tabler Icons | MIT | 129 | https://tabler.io/icons — MIT |
| Lucide | ISC | 113 | https://lucide.dev — ISC |

Each icon keeps its source prefix in its id (`gi-…`, `tb-…`, `lu-…`) so the origin of every drawing stays traceable.

## How they are used

- Every icon is drawn through the same pipeline (`src/components/LibraryIcon.tsx`): amber gradient,
  glow filter, halo, spring scale-in and slow float, at the same 380 px size. That is what makes
  746 icons from three sources read as one family.
- Icons are grouped by Arabic concept (192 concepts: مسجد، كعبة، مصحف، ميزان، جناح، قبر، نخل، نمل، نحل …)
  with Arabic and English keywords. The planner picks a concept from the sentence, and
  `pickIcon()` in `src/library/index.ts` falls back to keyword matching on the scene's own text.
- The 14 hand-drawn scenes (`src/components/Illustration.tsx`) are still there and take priority
  when a scene names one of them (e.g. `wing` = the balance with a wing outweighing the world).

## Attribution requirement

CC BY 3.0 requires credit. The generated videos do not need an on-screen credit, but any public
distribution of the app itself must keep this file, and any page listing the app's assets must
credit game-icons.net, Tabler Icons and Lucide as above.
