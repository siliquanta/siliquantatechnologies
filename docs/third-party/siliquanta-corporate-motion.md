# SiliQuanta corporate motion preview

This builds on the previous approved-logo preview rather than changing production or replacing the existing website. Public pages use white `#FFFFFF`, soft gray `#F1F5F9`, navy `#142D4E`, ocean `#007FA8`, accent `#82D9F3`, and border `#DBE4ED`.
 
All five components were opened on 21st.dev, their live demos were rendered, and the code was obtained from the authors' linked registries. The 21st.dev listings mark all five as MIT. Magic UI’s [MIT notice](magicui-license.txt) is retained. The four Aceternity sources are from the free registry, not Pro. Aceternity publishes [separate Pro licensing terms](https://ui.aceternity.com/licence); only the site-specific end-product adaptations are included here, not the original registry downloads. The original controls use Motion/Framer Motion and Tailwind styles. Card Spotlight's optional canvas adds Three.js. The adapted versions use the existing project's CSS and SVG instead, without adding dependencies.

| Effect | 21st.dev listing | Upstream install reference |
|---|---|---|
| Hero background paths | [Aceternity Background Beams](https://21st.dev/@manuarora700/components/background-beams) | `npx shadcn@latest add https://ui.aceternity.com/registry/background-beams.json` |
| Hero chip signals | [Magic UI Animated Beam](https://21st.dev/@dillionverma/components/animated-beam) | `npx shadcn@latest add @magicui/animated-beam` |
| Course cards | [Aceternity Card Spotlight](https://21st.dev/@manuarora700/components/card-spotlight) | `npx shadcn@latest add https://ui.aceternity.com/registry/card-spotlight.json` |
| RTL-to-GDSII stage progress | [Aceternity Tracing Beam](https://21st.dev/@manuarora700/components/tracing-beam) | `npx shadcn@latest add https://ui.aceternity.com/registry/tracing-beam.json` |
| Enquiry and admissions CTAs | [Aceternity Moving Border](https://21st.dev/@manuarora700/components/moving-border) | `npx shadcn@latest add https://ui.aceternity.com/registry/moving-border.json` |

The source was retrieved with GET from the four Aceternity registry URLs above and from Magic UI's `apps/www/registry/magicui/animated-beam.tsx` at `56da040f33c58a697d7c39bff9ea1d5eb50646d3`. The installation references identify the source; the CLI was not run because this site does not use Tailwind or shadcn. The local adaptations retain the respective curved paths with traveling gradients, paired chip paths with directional gradients, coordinate-following radial mask, traced SVG rail, and a radial border highlight on a rounded perimeter. The stage beam responds to the selected stage, not arbitrary page scroll. The optional WebGL decoration was omitted entirely.

Reduced motion and the hero Pause control stop continuous hero animation. Chip and background movement also suspend offscreen or with the tab hidden. Touch/keyboard users receive card styling without pointer tracking. Existing layout, course data, branding assets, backend and indexing settings were not changed. The prior preview and production deployment are unaffected.
