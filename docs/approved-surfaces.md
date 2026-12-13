# Owner-approved surfaces: frozen

The owner looked at each surface below and called it correct. It is the reference the build copies,
never a target to tidy. `~/.claude/hooks/approved-surfaces.py` reads this table: it refuses a
subagent's edit to a listed file and asks the owner before the main session makes one.

- An audit reports only a visible change from the reference render, never a measurement.
- A fix list or brief includes a listed surface only when the owner named the defect, quoted.
- When the owner calls another surface correct, add its row in the same turn.

| Surface | How to reach it | Owner's words | Reference | Files | Selectors |
|---|---|---|---|---|---|
| The interface prototype in styling F: Deck in Slides and Titles, Share, the review tray, the check, Slide, the note on one element, Present, the presenter window, Read | Open `docs/design/prototype/index.html` from a file and press Play | "approved. dont make the page able to be scrolled horizontally. in the current state it can be scrolled horizontally while there are no more component on the right side" (2026-12-13); the sideways scroll was removed in the reference commit | `e1139d1` | `docs/design/prototype/index.html`, `docs/design/prototype/proto.css` | none |
| The Titles proposal: the chosen slide and its details beside the list on a wide window (1920 and 2560), the list alone at 1366, and its Slide frame | Open `docs/design/prototype/titles-detail.html` from a file and press Play | "approved" (2026-12-13), to the prototype of his own idea: "what about when clicking an entry, it will open the slide in the right side? so it opens the entry details." | `6befb81` | `docs/design/prototype/titles-detail.html`, `docs/design/prototype/titles-detail.css` | none |
