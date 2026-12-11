# Brand and motion
The two MIT-licensed Magic UI components were selected from 21st.dev and taken from the author’s source at Magic UI commit `56da040f33c58a697d7c39bff9ea1d5eb50646d3`. License: [Magic UI](magicui-license.txt).

| Component | 21st.dev listing | Author’s install command |
| --- | --- | --- |
| Animated Grid Pattern | https://21st.dev/@dillionverma/components/animated-grid-pattern | `npx shadcn@latest add @magicui/animated-grid-pattern` |
| Blur Fade | https://21st.dev/@dillionverma/components/blur-fade | `npx shadcn@latest add @magicui/blur-fade` |

The project does not use Tailwind or shadcn. These commands are the upstream references; the source was vendored and adapted directly, with the shared `motion` dependency. Animated Grid Pattern keeps the upstream SVG geometry and cell relocation algorithm, using CSS opacity animation in place of the runtime SVG animation. It mounts only in view above 720px and stops with the hero pause control, reduced motion, or a hidden document. Blur Fade runs once for the homepage About callout, not the whole page. The headline remains server-rendered and the RTL-to-GDSII interactions remain unchanged.

Public navigation and footer use the uploaded horizontal variant with the outer white margin cropped. Compact placements and the favicon use the mark cropped from the square variant. Social sharing uses a 1200×630 derivative of the uploaded horizontal artwork. The original high-resolution archive stays unchanged in Library. Neither the public skeleton nor the student loading view used an old logo.

The baseline is `e226362b5507dbac62d4808bfdbf3b3744f890aa`. This is a preview-only change, with no database migration, production environment edit or production deployment. To discard the work before merging, leave main unchanged. If later merged and released, revert the branding commit via a reviewed PR or use Vercel’s existing rollback controls.
