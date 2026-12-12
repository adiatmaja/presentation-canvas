# Component styling references for the interface

Fetched 2026-12-12, after the owner asked for more suggestions of component styling for the
interface and said to search the internet for references. The ground is settled (a plain light and
dark theme); these rows are about the controls only: shape, fills, edges, states and motion. Each
row is the published source of one styling drawn on the prototype board (`docs/design/prototype/`).

Searches run (WebSearch, standard): Material 3 Expressive button groups and shape morph; Apple
Liquid Glass controls and toolbars; Radix Themes button variants and radius; neobrutalism
definition; Vercel Geist components; UI trends 2026 tactile and skeuomorphic.

| URL | Fetched | HTTP | Quoted line(s) | Used for | Verdict |
|---|---|---|---|---|---|
| <https://developer.android.com/develop/ui/compose/components/button-group> | 2026-12-12 | 200 | "Connected button group: Groups toggle buttons to let users select"; "Applies shape morphing when buttons are pressed or selected."; "Connected button groups replace segmented buttons." | Styling G (expressive): the switches are connected groups whose chosen segment changes shape | SAYS IT |
| <https://developer.android.com/design/ui/wear/guides/get-started/design-language> | 2026-12-12 | 200 | "Material 3 Expressive (M3) was built to meet user demand for experiences that are modern, relevant, and distinct." | Styling G: that the family is a published design language, not a one-off | PARTLY (the page is the Wear guide; the component specifics are on the page above) |
| <https://developer.apple.com/documentation/technologyoverviews/liquid-glass.md> | 2026-12-12 | 200 | "a new dynamic material called Liquid Glass, which combines the optical properties of glass with a sense of fluidity"; "Standard components ... like controls and navigation elements pick up the appearance and behavior of this material automatically." | Styling H (capsule groups): controls carry the material, the ground does not | SAYS IT |
| <https://developer.apple.com/design/human-interface-guidelines/toolbars.md> | 2026-12-12 | 200 | "A toolbar consists of one or more sets of controls arranged horizontally along the top or bottom edge of the view, grouped into logical sections."; "If your app already has bright, colorful content in the content layer, prefer using the default monochromatic appearance of toolbars." | Styling H: the bar's controls sit in grouped capsules and stay monochrome beside coloured slides | SAYS IT |
| <https://www.radix-ui.com/themes/docs/components/button> | 2026-12-12 | 200 | "Use the variant prop to control the visual style of the button."; `radius` is "none" \| "small" \| "medium" \| "large" \| "full" | The vocabulary used to tell the stylings apart: fill variant (solid, soft, surface, outline, ghost) and radius step | SAYS IT |
| <https://www.radix-ui.com/themes/docs/components/theme> | 2026-12-12 | 200 | `panelBackground "solid" \| "translucent"`; `radius ... "medium"` (default) | Same vocabulary, at the level of the whole theme | SAYS IT |
| <https://www.nngroup.com/articles/neobrutalism/> | 2026-12-12 | 200 | "Neobrutalism (or neubrutalism), an evolution of traditional brutalism, is a visual-design trend defined by high contrast, blocky layouts, bold colors, thick borders, and 'unpolished' elements."; "thick borders, angular forms, and solid lines that create structure without relying on gradients or shadows" | Styling J (hard edge): thick ink borders, flat colour, hard offset edge on what can be pressed | SAYS IT for borders and colour; PARTLY for shadows (the article says both that the style avoids shadows and that it favours bold ones; the hard offset shadow comes from the trend write-ups below, not from this page) |
| <https://trends.daisyui.com/material-dimensional-ui/> | 2026-12-12 | 200 | "Depth, texture, translucency, and familiar physical cues define this group. Use these trends when surfaces and materials can explain hierarchy, interaction, or the world around a product." | Styling K (tactile keys): controls drawn as physical keys that sink when pressed | PARTLY (a vendor's trend catalogue, not a standard; it names the family, not its measurements) |
| <https://vercel.com/geist/button.md> and <https://vercel.com/design.md> | 2026-12-12 | 200, 200 | "Show one primary and at most one secondary action in any view, as pill-shaped buttons: 40px tall in the hero, 36px elsewhere."; "Hard reject decorative gradients, gradient text, glows, blobs, stripes, textures, grid backgrounds, glass effects" | Read as the restrained end of the range; NOT drawn, because the owner called the restrained first look bland | SAYS IT |

Found beside these and not fetched: `trends.daisyui.com/trend/neubrutalism/` (offset hard shadows,
thick outlines), `m3.material.io` component pages (script-rendered; the Android developer pages
above carry the same component text).
