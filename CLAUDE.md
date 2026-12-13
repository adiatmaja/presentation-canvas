# CLAUDE.md: presentation-canvas

> `AGENTS.md` is a symlink to this file. Edit `CLAUDE.md` only.

A reusable review and presenting page for HTML slide decks. Plain HTML/CSS/JS: no framework, no build
step, no dependency, no network request (a deck must open offline from a file).

- **This repository holds the tool only.** No project's slides, names, data or screenshots are
  committed here; decks live in the project that owns them.
- **A deck hands its data to the kit**; the kit holds nothing that belongs to one project. The kit
  never styles the inside of a slide and never changes the deck's file.
- **Attribute names are the contract** (`data-pres-slide`, `data-pres-title`, `data-pres-section`, …).
  Renaming one breaks every deck that uses the kit: a rename is a versioned, announced change.
  The contract is written in `kit/README.md`, and `CHANGELOG.md` gets a line for every change to it.
- **Files**: `kit/canvas.js` and `kit/canvas.css` are the tool (with `kit/AlbertSans.woff2`, the typeface of
  its own interface, and its licence), `kit/starter.html` and
  `kit/starter.css` the blank deck, `demo/` the demo deck and `demo/faults.html`.
- **The repository takes no dependency and no test runner.**
- UI owes no test. Evidence is the deck, opened from a file in a browser and looked at: read
  `presCanvas.check()` on `demo/index.html` (it must list no fault) and on `demo/faults.html` (it
  must list every fault).
