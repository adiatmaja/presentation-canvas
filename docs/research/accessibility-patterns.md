# Keyboard and pointer patterns for the interface

Fetched 2026-12-13 for the interface build in styling F: the switches (Deck / Slide, the review or
the file, the density), and moving a slide by drag. Found with WebSearch (standard), read with curl.

| URL | Fetched | HTTP | Quoted line(s) | Used for | Verdict |
|---|---|---|---|---|---|
| <https://www.w3.org/WAI/ARIA/apg/patterns/tabs/> | 2026-12-13 | 200, 41.884 B | "Left Arrow: moves focus to the previous tab. If focus is on the first tab, moves focus to the last tab. Optionally, activates the newly focused tab"; "Tab: When focus moves into the tab list, places focus on the active tab element."; "Each element with role tab has the property aria-controls referring to its associated tabpanel element." | The board draws each switch as a tab list: one tab in the tab order, the arrows and Home / End move and choose, the chosen tab carries `aria-selected`, each tab names the area it changes | SAYS IT |
| <https://www.w3.org/WAI/ARIA/apg/patterns/switch/> | 2026-12-13 | 200, 38.083 B | "A switch is an input widget that allows users to choose one of two values: on or off." | Read to rule it out: the review or file choice names two views, not an on and an off, so it stays a tab list as the board draws it | SAYS IT |
| <https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html> | 2026-12-13 | 200, 49.007 B | "All functionality that uses a dragging movement for operation can be achieved by a single pointer without dragging"; "achieving keyboard equivalence for a dragging operation does not automatically meet this success criterion, unless that equivalent keyboard operation also provides controls that can be clicked or tapped with a pointer." | The grip: drag to move, the arrow keys while it has focus, and a press without a drag opens Move earlier / Move later, so a single click or tap also moves a slide | SAYS IT |

Found beside these and not fetched: the APG "Tabs with automatic activation" example, the WCAG
technique G219 and the failure F108 (both linked from the Understanding page).
