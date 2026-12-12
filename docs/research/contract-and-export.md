# The contract, the export and the shared engine

Fetched 2026-12-12, before the design was written. The decisions that prototype-canvas already
researched (a prefix on every attribute, Semantic Versioning, copying the kit folder, naming an
element by selector and quote, the words `remove` and `move`) are carried over; their sources are in
that repository's `docs/research/contract-and-versioning.md`.

- **Attribute prefix**: `data-pres-`. It had the fewest public uses of the candidates, and it does
  not depend on the repository's name. `data-deck-` reads better but is already in wide use.
- **The handover file is a PDF, made by the browser's own print**: the kit's stylesheet sets the
  page to the slide's size and breaks after each slide. It needs nothing installed. It is reliable
  in Chrome and Edge only: Firefox and Safari do not save the page size given.
- **Proven in practice**: the owner's most recent client deck is one HTML page with exactly these
  two print rules, and its PDF was handed over. reveal.js exports its PDF the same way and states
  the same browser limit.
- **A `.pptx` the recipient can edit** needs a library (dom-to-pptx, on PptxGenJS, with html2canvas
  for part of the page) and a served page or a Node step. It is left out of the kit; see the design.
- **The engine is copied from prototype-canvas, not shared**: this is the second canvas. Both
  sources say a shared part is extracted at the third use, when the two real uses show where the
  seam is.
- **Its own repository, beside prototype-canvas, not one repository for every canvas**: the two
  kits share no file, each is copied into a project as its own folder, and each has its own version
  and contract changelog. GitHub's guidance gives one repository its gain when parts share code and
  change together in one commit; neither holds here until a shared engine exists. That is the third
  canvas: the layout is decided again then, with the engine's extraction.
- **Thin**: the print path was not re-measured here; it rests on the owner's deck and on reveal.js.
  The prefix counts are GitHub's approximate totals, not a survey. No source was sought on how
  presenter windows are kept in step for a page opened from a file.

| URL | Fetched | HTTP | Quoted line(s) | Used for | Verdict |
|---|---|---|---|---|---|
| GitHub code search (`api.github.com/search/code`), one quoted attribute per query | 2026-12-12 | 200 | total counts: `data-deck-slide` 2.376 · `data-slide-title` 1.836 · `data-deck-title` 745 · `data-deck-notes` 87 · `data-deck-section` 60 · `data-pres-slide` 21 | Choosing the prefix with the fewest existing uses | PARTLY (approximate counts; the uses were not read) |
| https://developer.mozilla.org/en-US/docs/Web/CSS/@page/size | 2026-12-12 | 200, 330.899 B | "The size CSS at-rule descriptor, used with the @page at-rule, defines the size and orientation of the box which is used to represent a page." · "Baseline 2024" | Setting the printed page to the slide's size | SAYS IT |
| https://github.com/mdn/browser-compat-data/issues/22946 | 2026-12-12 | 200, 5.996 B | "Tested myself in Chrome, Firefox, and Safari. Firefox shows it correctly in the PDF preview, but the PDF it saves does not have the correct page size. Safari neither previews nor saves a PDF with the correct size." (opened 2024-04-26, closed as completed 2026-01-12) | The browser limit of the print path | PARTLY (one person's test from 2024; whether Firefox and Safari have since changed was not measured) |
| https://revealjs.com/pdf-export/ | 2026-12-12 | 200, 25.670 B | "Note: This feature has only been confirmed to work in Google Chrome and Chromium." · "Change the Destination setting to Save as PDF." | What the most used HTML deck framework does for a PDF, and its stated limit | SAYS IT |
| The owner's client deck of 2026-12 (one HTML page, in another project of the owner) | 2026-12-12 | local file | `@page { size: 1920px 1080px; margin: 0; }` · `.slide { … break-after: page; break-inside: avoid; }`, with the exported PDF beside it | The print path, proven on a deck that was handed to a client | SAYS IT |
| https://lists.w3.org/Archives/Public/public-css-archive/2021Feb/0597.html (CSS WG on csswg-drafts issue 5970) | 2026-12-12 | 200, 12.343 B | "RESOLVED: The stuff inside @page or @margin rule are descriptors but act like properties for behavior and cascade" | `!important` on the kit's `@page` size and margin, so a deck's own `@page` (even `@page :first`) cannot win; measured in Chromium: an A4 deck prints 1440 x 810 pt pages | SAYS IT |
| https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction | 2026-12-12 | 200, 106.516 B | "duplication is far cheaper than the wrong abstraction" · "prefer duplication over the wrong abstraction" | Copying the engine for the second canvas instead of extracting a shared part now | SAYS IT |
| https://en.wikipedia.org/wiki/Rule_of_three_(computer_programming) (read through the API; the page itself answered 429) | 2026-12-12 | 200, 1.501 B | "It states that two instances of similar code do not require refactoring, but when similar code is used three times, it should be extracted into a new procedure." · "The rule was popularised by Martin Fowler in Refactoring and attributed to Don Roberts." · "Attempting premature refactoring risks selecting a wrong abstraction" | When the shared part is extracted: at the third canvas | SAYS IT |
| https://github.com/atharva9167j/dom-to-pptx (README) | 2026-12-12 | 200, 34.473 B | "`npm install dom-to-pptx`" · pseudo-elements rendered "via `html2canvas` capture" | What an editable `.pptx` export would add to the kit | SAYS IT (not run) |
| https://raw.githubusercontent.com/github/github-well-architected/main/content/library/architecture/recommendations/scaling-git-repositories/repository-architecture-strategy.md (the source of wellarchitected.github.com's "Exploring repository architecture strategy"; the site itself is drawn by a script and returned 3.548 B of shell) | 2026-12-12 | 200, 21.329 B | Monorepo advantages: "**Simplified Dependency Management**: Shared libraries and dependencies are easier to manage and update." · "**Atomic Changes**: Changes affecting multiple parts of the system can be made in a single commit" · Polyrepo advantages: "**Clear Separation of Concerns**: Each repository is dedicated to a specific component" · "**Polyrepo**: Adopt a versioning strategy (e.g., Semantic Versioning)" | One repository per kit, until the kits share an engine | SAYS IT (it lists the trade-offs; it names no rule for two small kits, so the choice is this project's reading) |
