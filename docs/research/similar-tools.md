# Similar tools: who already lets a coding agent write an HTML deck

Fetched 2026-12-12, before the design was written.

- **Answer**: many. Agent-written HTML decks are a crowded field in 2026: `frontend-slides` (34.342
  stars), `open-slide` (10.362) and `html-ppt-skill` (9.414) lead it, and at least six smaller tools
  add comments that go back to the agent.
- **The closest, open-slide**, has most of the parts: a fixed 1920 x 1080 slide, comments on an
  element that the agent applies, a presenter view with the next slide, notes and a timer, a visual
  editor, and export to static HTML, PDF and PPTX. It is a React and Vite project started with
  `npx` and run with `npm run dev`.
- **What none of them does** (as far as their READMEs say): keep the deck as ONE plain HTML page that
  a kit folder reads, with nothing installed, and have the page check itself against the rules of a
  good deck (a title that states the conclusion, one exhibit, a source line, nothing cut off) and
  list the faults for the agent to read. The single-file tools (`frontend-slides`, `html-slides`)
  put the engine inside each deck and have no check and no review; the tools with a review
  (`open-slide`, `deckmark`) need Node and a server; the tools with checks (`slide-creator`,
  `frontend-harness-slides`) run them in a Python or Node step outside the deck.
- **Deciding test**: does the deck open from a plain file with nothing installed, does it list its
  own faults where an agent can read them, and does the owner's review go back as text? Only a kit
  that reads attributes from one page passes all three.
- **What would change the pick**: wanting to drag and resize on the slide, or needing a `.pptx` the
  recipient can edit. Then open-slide is the first tool to trial; it does both.
- **Thin**: nothing was run; every verdict is read from a README. `Deckary Canvas`, `Decks (sb)`,
  `CanvasDeck-AI`, `CanvaSlide` and `HTML Review Kit` were seen in search results or by description
  only. reveal.js, Slidev and impress.js were not fetched again: their features are recorded in the
  owner's earlier deck research (reveal.js scroll view, speaker view, fragments). The search was in
  English, on GitHub and the open web.

How it was searched: GitHub repository search by name and keyword (`gh search repos`), and four web
searches ("HTML slide deck tool for coding agents", "agent-written HTML presentation review
comments", and close variants). Each candidate's README was then read from
`api.github.com/repos/<owner>/<repo>/readme`.

| URL | Fetched | HTTP | Quoted line(s) | Used for | Verdict |
|---|---|---|---|---|---|
| https://github.com/open-slide/open-slide (README, repository facts) | 2026-12-12 | 200, 3.407 B | MIT, 10.362 stars, created 2026-04-26 · "The slide framework built for agents. Describe a deck, and your coding agent writes it as React." · "Every page is a React component rendered on a fixed 1920 × 1080 canvas." · `npx @open-slide/cli init my-deck`, `npm run dev` · "Press `C`, click an element or drag across a region, and leave a note. Notes are saved as `@slide-comment` markers in the source, and the agent applies them all in one pass." · "a presenter view with the next slide, speaker notes, and a timer" · "Export to static HTML, PDF, and PPTX" | Closest tool: comments, presenter view, export; how it runs | SAYS IT (not run) |
| https://github.com/zarazhangrui/frontend-slides (README) | 2026-12-12 | 200, 35.554 B | MIT, 34.342 stars, created 2026-01-28 · "**Zero Dependencies** — Single HTML files with inline CSS/JS. No npm, no build tools, no frameworks." · "Dependencies are debt. A single HTML file will work in 10 years." · `bash scripts/export-pdf.sh ./my-deck/index.html` | The most used skill: one file per deck with its engine inside; its README names no check and no review | SAYS IT (not run; silence on check and review is the finding) |
| https://github.com/lewislulu/html-ppt-skill (README) | 2026-12-12 | 200, 15.221 B | MIT, 9.414 stars, created 2026-04-15 · "a **true presenter mode** with pixel-perfect previews + speaker script + timer — all pure static HTML/CSS/JS, no build step" · "Press `S` on any deck to pop open a dedicated presenter window" | Themes and a presenter window with no build step | SAYS IT (not run) |
| https://github.com/bluedusk/html-slides (README) | 2026-12-12 | 200, 10.948 B | "Every generated presentation produces a single file" · "Speaker notes are embedded inside each slide as hidden JSON." · PDF export: "Screenshots each slide and combines into a PDF. Uses Playwright (auto-installs)." | A single-file skill whose PDF is a set of screenshots | SAYS IT (not run) |
| https://github.com/sowenzhang/deckmark (README) | 2026-12-12 | 200, 12.503 B | MIT, 2 stars, created 2026-05-24 · "In-browser annotation for AI-generated presentations. Close the feedback loop without screenshots" · "Launch the local annotation server at `http://127.0.0.1:<port>`. Press `A`, click slide elements, and leave comments." · "Each annotation captures the slide index, CSS selector, DOM path, bounding box, element text, the user's comment" · "Single Node 22+ package" | Comments on an element handed to the agent over MCP; names the element by selector and text, as prototype-canvas does | SAYS IT (not run) |
| https://github.com/kaisersong/slide-creator (README) | 2026-12-12 | 200, 49.463 B | 64 stars, created 2026-03-07 · "Titles need their own source review. A short headline can contradict a correct body by dropping a condition or changing the counted entity." · "The delivered HTML runs in a browser without Python or a JavaScript build step" · "The generator itself requires Python 3.10+" | Checks on a deck (required numbers, strict HTML, geometry) run by a Python generator, outside the deck | SAYS IT (not run) |
| https://github.com/patrick-fu/frontend-harness-slides (README) | 2026-12-12 | 200, 75.827 B | MIT, 47 stars, created 2026-06-28 · "a fixed-ratio stage, so slide content stays inside the canvas" · "meaningful tests and smoke checks, so missing content, overflow, runtime…" · "For a tiny one-off static slide, a single HTML file is usually enough." | A deck as a tested project; shows overflow is the fault other tools check for | SAYS IT (not run) |
| https://github.com/archlizheng/frontend-slides-editable (README) | 2026-12-12 | 200, 75.534 B | MIT, 579 stars, created 2026-04-04 · "native template titles, body copy, metrics, and images are edited in place through `data-edit-slot`" · "Single-file HTML with inline CSS/JS, no npm/build/framework" | Editing on the slide in a single file | SAYS IT (not run) |
| https://github.com/atharva9167j/dom-to-pptx (README) | 2026-12-12 | 200, 34.473 B | MIT, 402 stars, created 2025-11-30 · "It is a **Coordinate Scraper & Style Engine** that traverses your DOM, calculates the exact computed styles of every element… and mathematically maps them to native PowerPoin…" · "`npm install dom-to-pptx`" · pseudo-elements "via `html2canvas` capture" | The open library that turns HTML into a `.pptx` with editable text and shapes; what an editable export would depend on | SAYS IT (not run) |
| GitHub repository search (`gh search repos`), by name | 2026-12-12 | 200 | `presentation-canvas`: seven repositories, none above 0 stars except an unrelated Obsidian plugin (90) · `norhtecmbarnes-dot/presentation-canvas`, 0 stars: "Privacy-first AI slide builder for government proposals" · `igorinosa/CanvasDeck-AI`, 1 star: "The Open-Source Infinite Canvas for AI-Generated Slide Decks" · `hwantage/CanvaSlide`, 19 stars: "Infinite canvas with presentation frames" | Whether the name is taken; neighbours by description | PARTLY (descriptions only, READMEs not read) |
