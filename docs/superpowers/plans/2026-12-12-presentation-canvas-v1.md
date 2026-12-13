# presentation-canvas v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A kit that turns one HTML page of slides into a storyline canvas with a self-check, a review copied out as text, Present with a presenter window, a reading view and a PDF.

**Architecture:** A sibling of prototype-canvas. `kit/canvas.js` starts as a copy of prototype-canvas's `kit/canvas.js`: the parts that are not about prototypes are kept (camera, shadow-root top bar and panels, theme, review store with pins and previews, faults list, copy-out), everything about flow is removed, and the deck's parts are added. The deck page holds only slides; the kit builds the interface around them.

**Tech Stack:** Plain HTML, CSS and JavaScript. No framework, build step, dependency, test runner or network request.

**Spec:** `docs/superpowers/specs/2026-12-12-presentation-canvas-v1-design.md`. Every task's implementer reads it in full first: the contract, the check's rules and the review text are there and are not repeated here.

## Global Constraints

- A deck opens from a `file://` URL, offline. Nothing is fetched, installed or generated. No ES modules (they do not load from a file).
- The contract is the spec's, exactly: attributes `data-pres-section`, `data-pres-slide`, `data-pres-status` (`draft`, `approved`), `data-pres-notes` (on a `<template>`), `data-pres-title`, `data-pres-exhibit`, `data-pres-source`, `data-pres-question`; `data-pres-theme` on `<html>` is written by the kit. `window.presCanvas` has `version`, `check()`, `review()`, `outline()` and nothing else.
- A slide is a fixed 1920 x 1080 box. `kit/canvas.css` sizes the slide box; a deck's stylesheet never does.
- The kit's interface lives in a shadow root and takes its look, controls, spacing and motion from prototype-canvas's `kit/canvas.css`, both themes. A new control joins an existing family (same height, border, radius, type, focus ring) or the family changes together.
- The kit never styles the inside of a slide and never changes the file. Inside a slide it sets only what a review preview needs, and puts the same nodes back.
- Review notes are kept in `localStorage` under a key that starts `pres-canvas:` and carries the deck's path (pages opened from files share one storage, and prototype-canvas boards live in it too).
- First line of `kit/canvas.js` and `kit/canvas.css`: a comment `presentation-canvas 0.1.0`. `presCanvas.version` is `'0.1.0'`. No tag is cut.
- English, written for public readers. No project's, client's or person's name, figure or screenshot. No em dash as clause glue.
- No test runner and no test of the interface. The evidence is `demo/index.html` listing no fault, `demo/faults.html` listing one of every fault, and each task's own drive in a browser, looked at.
- Commits: Conventional Commits, subject 72 characters or fewer, imperative; staged by explicit path, never `git add .`.

**Read-only locations on the build machine (never committed, never edited):**

| Name | Path | Use |
|---|---|---|
| `<PROTO>` | `a checkout of prototype-canvas on this machine` | The engine to port (`kit/canvas.js`, `kit/canvas.css`), its `kit/README.md`, its demo |
| `<PLAYWRIGHT>` | `a Playwright install on this machine (its node_modules/playwright folder)` | `import(pathToFileURL('<PLAYWRIGHT>/index.mjs'))` from a scratch script; `chromium`, `firefox`, `webkit` are installed |
| `<DESIGN>` | `the owner's design reference on this machine` | `guide/slides.md`, `guide/anti-ai-design.md`, `guide/ux-theory.md`, `guide/visualisation.md`; component entries the prototype-canvas spec names |

**The drive every task runs** (a scratch `.mjs` in the task's scratch folder, written with the Write tool, never committed): open the page's `file:///` URL in Chromium at 1366 x 768, 1920 x 1080 and 2560 x 1440 with `deviceScaleFactor: 2`; collect `console` errors and `pageerror` (must be none); call `presCanvas.check()`; perform each thing the task adds; screenshot the state each action lands in; Read the PNGs, zoomed crops included. A defect seen in any screenshot is fixed before the task reports.

## Review Focus

1. **A slide measured while it is scaled.** The canvas shows slides at 10 to 100 percent. The check must measure in the slide's own 1920 x 1080 pixels, or a sound slide lists a false "cut off" and a broken one passes. Pinned in Task 1, step 6.
2. **A check that runs before fonts and images are in.** Text measured in a fallback face gives wrong boxes. The check measures after `load` and `document.fonts.ready`, and again when an image loads late. Pinned in Task 1, step 6.
3. **A PDF that shows a review's previews.** With Markers on, removed and moved slides are previewed. The PDF is handed to other people and must be the file as written. Pinned in Task 3, step 5.
4. **The presenter window opened, closed, blocked or opened alone.** Closing it, a blocked popup, and `#presenter:` opened with no opener must each leave the main window working and say what happened. Pinned in Task 3, step 3.
5. **Decks at the edges.** One slide; a section of thirteen slides (wraps after six); an empty section; a slide with no notes. None may throw or lay out off the board. Pinned in Task 1, step 7.

---

### Task 1: The kit: canvas, storyline, check, review, outline

**Agent:** `impl-opus-high` (opus, high) - the one task every other rests on, and interface work: a port of a 2.563-line engine where a silent error in the check or the review text misleads every agent that later uses the kit
**Worktree:** own - `t1-kit`, base = main at dispatch (`isolation: "worktree"`)
**Review:** plan-level
**Parallel:** wave 1 - alongside Task 2

**Files:**
- Create: `kit/canvas.js` (from a copy of `<PROTO>/kit/canvas.js`), `kit/canvas.css` (from a copy of `<PROTO>/kit/canvas.css`)
- Create: `demo/faults.html` (the deck that holds one of every fault, with its own small inline `<style>`)

**Interfaces:**
- Consumes: the spec's contract.
- Produces: `window.presCanvas = { version, check(), review(), outline() }`. `check()` returns `[{ level: 'error' | 'warning', slide: <id or null>, message }]`. The modes are named `canvas`, `present`, `read` in the code and in the top bar's switch; this task builds `canvas` and a minimal `present`, and leaves `read` out of the switch for Task 3. The hash routes `#<slide-id>` and `#present:<slide-id>` work.

What is kept, changed and dropped from `<PROTO>/kit/canvas.js` (symbols from `python ~/.claude/hooks/outline.py <PROTO>/kit/canvas.js`; line numbers are claims):

| Symbol | Here |
|---|---|
| `prefs`, `sel`, `attr`, `clamp`, `make`, `popover`, `copyOut`, `statusMark` | Kept. `statusMark` has two statuses: an open ring for `draft`, a ring with a tick for `approved` |
| `fingerprint`, `takePrints`, `collapse`, `onlyText`, `fileText`, `asFile`, `quoteOf`, `selectorFor`, `pinTarget`, `keptPins`, `finalOrder`, `shapeOf`, `placedBy`, `movedTo`, `reviewStore`, `changedMark` | Kept: the review of one element (comment, new text, remove, move among siblings), its previews, held-back notes. Storage key prefix `pres-canvas:` |
| `reviewText` | Kept and extended: a slide may carry `remove`, or `move before:` / `move after:` naming another slide as `<id> "<title>"` (see the spec's example) |
| `readBoard` | Becomes the deck reader: sections, slides, titles, notes, exhibits, sources, questions |
| `check` | Rewritten: the spec's errors and warnings |
| `specText` | Becomes the outline: headings as the spec states |
| `parseSize`, `parseDestinations`, `behaviour`, arrow routing, lanes, play paths, the phone body, states, options, tabs, scroll markers, shots and hotspots | Dropped |
| `startCanvas`, `renderTopBar`, `renderLayers`, `renderInspector`, `start` | Kept and reshaped: `renderLayers` becomes the storyline panel |

Decisions the spec leaves open, made here:

- **Board layout**: one row per section, slides in document order at 1920 x 1080 with the section's name at the row's head; a row wraps after six slides. Above each slide: its number in the deck and its title, cut to the slide's width, shown in full when the slide is pointed at or selected.
- **Storyline panel**: per section its name, then one line per slide: number, title, status mark. A fault count mark on a slide that lists faults. Click selects the slide and brings it into view.
- **Slide-level review**: the inspector of a selected slide has, in one family with the element pins' controls, "Remove this slide" and "Move" (earlier, later; a move may cross into the neighbouring section). While Markers is on, a removed slide leaves the board and stays in the storyline struck through, where selecting it offers "Restore"; a moved slide stands at its new place on the board and in the storyline, marked as moved; numbers follow the shown order. Selectors, quotes, faults and the outline are always read with the file's own order in place. A removed slide cannot be approved. A slide line reads `approved` only when approved; `change` when it has a comment, an element line, a `remove` or a `move`.
- **Check, measured**: all boxes in the slide's own pixels (divide by the scale in force, or measure offsets), after `window` `load` and `document.fonts.ready`; run again when an image inside a slide loads or fails later.
  - Cut off (error): an element that has its own text, or is `img`, `svg`, `video`, `canvas`, `table` or `[data-pres-exhibit]`, whose box reaches more than 1 px past the slide's box; or one that an ancestor inside the slide clips; or one whose own content is taller or wider than its box by more than 1 px while its overflow is hidden. The message names the element as the review does (tag, quote, selector).
  - Image that did not load (error): `complete` with `naturalWidth` 0.
  - Title words: split the title's text on whitespace; more than 15 warns. "and": `/\band\b/i` when `<html lang>` starts with `en`, `/\bdan\b/i` when it starts with `id`, and `&` in any language. Em dash: the character `—`.
  - Small text (warning, one per slide, with the count and the first element): an element with its own non-blank text whose computed `font-size` is under 22 px; `sup` and `sub` are skipped.
  - Prose (warning): more than 40 words in the slide outside its title, exhibit, source and notes.
  - Typefaces (warning, `slide: null`): more than two distinct first families among the computed `font-family` of text-bearing elements in all slides; the message names them.
  - A title that moved (warning): among slides that hold an exhibit, the title's left and top, rounded; the most common place is the norm; a slide more than 2 px off it is named with both places.
  - The rest as the spec lists them.
- **Inspector with no slide selected**: the deck's name, slides by status, the deck-level faults, "Copy outline".
- **Minimal Present**: one slide scaled to the window on a dark ground; arrow keys, Space, Home, End; Escape returns to the canvas; `#present:<id>` opens it. Task 3 adds the rest.

- [ ] **Step 1:** Read the spec, `<PROTO>/kit/README.md`, `<PROTO>/kit/canvas.js` and `<PROTO>/kit/canvas.css` in full (by range), and `~/.claude/rules/ui-ux.md`. Load the `impeccable` skill.
- [ ] **Step 2:** Copy the two kit files in. Rename the prefix and the public object, drop the flow parts in the table, and get a three-slide page to open on the canvas with no console error. Commit.
- [ ] **Step 3:** The deck reader, the board layout, the storyline panel, the inspector. Drive it. Commit.
- [ ] **Step 4:** The check, the faults list in the top bar and per slide. Write `demo/faults.html`: one slide (or one deck-level condition) per fault in the spec's list, each slide's notes naming the fault it holds. Commit.
- [ ] **Step 5:** The review: element pins carried over, slide-level remove and move with their previews, `review()`, "Copy review", "Clear review", held-back notes; the outline and "Copy outline". Commit.
- [ ] **Step 6 (Review Focus 1 and 2):** In the drive, at zoom 25 percent and 100 percent, `presCanvas.check()` on `demo/faults.html` returns the same list, with exactly one fault per rule in the spec; a second page of three sound slides returns `[]` at both zooms and at all three window sizes. Print the list in the report.
- [ ] **Step 7 (Review Focus 5):** Drive three scratch decks: one slide; one section of thirteen slides; an empty section beside a slide with no notes. No console error, nothing laid out off the board, the storyline numbers run 1 to n.
- [ ] **Step 8:** Drive every control this task adds in both themes at the three window sizes; Read the screenshots and their zoomed crops as a critic (alignment within each row, one family per control kind, nothing shifting when a value changes, focus visible from the keyboard). Fix what is wrong. Commit.

**Done looks like:** `demo/faults.html` opened from a file lists every fault of the spec and no other; a sound deck lists none; a review made on the board (one approval, one comment, one new text, one slide removed, one moved) copies out in the spec's form and survives a reload; no console error in Chromium, Firefox or WebKit.

---

### Task 2: The starter deck and the demo deck

**Agent:** `impl-opus-high` (opus, high) - interface work where design quality is the point: the demo is what a public reader and the owner judge the tool by, and its slides must pass the owner's slide rules without looking generated
**Worktree:** own - `t2-demo`, base = main at dispatch (`isolation: "worktree"`)
**Review:** plan-level
**Parallel:** wave 1 - alongside Task 1 (it needs only the spec's contract, not Task 1's code)

**Files:**
- Create: `kit/starter.html`, `kit/starter.css`
- Create: `demo/index.html`, `demo/deck.css`

**Interfaces:**
- Consumes: the spec's contract. `kit/canvas.css` and `kit/canvas.js` do not exist in this worktree; the pages link them at their final paths (`kit/canvas.css`, `kit/canvas.js` from `kit/starter.html`'s point of view as the spec's example shows; `../kit/...` from `demo/`).
- Produces: `kit/starter.css`, a stylesheet a deck copies and owns. Custom properties on `[data-pres-slide]`: `--pres-title` 64px, `--pres-sub` 30px, `--pres-body` 28px, `--pres-label` 22px, `--pres-fig` 132px, `--pres-pad` 96px (the owner's slide guide's sizes), plus the ground, ink and one accent. Layouts, chosen by a class on the slide: `cover`, the default slide (title at a fixed place, one exhibit area, the source line at the foot), `divider`, `closing`. A slide number from a CSS counter. Every selector is scoped under `[data-pres-slide]`. It never sets the slide box's width, height, position or transform.

Decisions:

- **`kit/starter.html`**: one section, a cover and one default slide with a placeholder exhibit, source line and notes; two links at its top to correct. It must list no fault.
- **The demo**: the invented neighbourhood tool library of `<PROTO>/demo/index.html` (read it for the names and the tone) asking its committee for a second branch. Ten slides in three sections ("Why now", "The plan", "The ask" or better). Exhibits, one per slide: a bar chart and a line or dot chart drawn as inline SVG, a table, a diagram, and one drawn screen of the member's phone app. Every title states its slide's conclusion in 15 words or fewer, with no "and", no "&", no em dash; the titles read in order tell the story. Notes on every slide, written as what the speaker says. Statuses: six `approved`, four `draft`. One `data-pres-question` on a figure of a `draft` slide. Invented figures only, each with a source line naming an invented internal source.
- **`demo/deck.css`**: a copy of `kit/starter.css` with the demo's own look on top. Two typefaces at most, from system font stacks (nothing is fetched and no font file is added). Nothing under 22 px. The look is drawn from `<DESIGN>/guide/slides.md` and `<DESIGN>/guide/anti-ai-design.md`: no cards as a default, no icon rows, no gradient decoration; say in the report which entries were used.
- **The demo must list no fault** under the spec's check: nothing cut off, 40 words or fewer outside title, exhibit and source, one exhibit with a source line, titles at one place on every exhibit slide.

- [ ] **Step 1:** Read the spec, `<DESIGN>/guide/slides.md`, `anti-ai-design.md`, `visualisation.md`, `ux-theory.md`, `~/.claude/rules/ui-ux.md` and `~/.claude/rules/slides.md`. Load the `impeccable` skill.
- [ ] **Step 2:** Write the ten titles first, as a list, and read them as a story. Put the list in the report.
- [ ] **Step 3:** `kit/starter.css` and `kit/starter.html`. Commit.
- [ ] **Step 4:** `demo/deck.css` and `demo/index.html`. Commit.
- [ ] **Step 5:** Verify without the kit. A scratch script opens each page with one injected rule, `[data-pres-slide]{display:block;position:relative;width:1920px;height:1080px;overflow:hidden}`, at a 1920-wide window, screenshots every slide by element, and measures per slide: any text-bearing element, image, svg or table reaching past the slide box (must be none); the smallest computed font size (22 or more); the word count outside title, exhibit and source (40 or fewer); the title's left and top on exhibit slides (one place); the distinct first font families (two or fewer). Print the table in the report.
- [ ] **Step 6:** Read every slide's PNG as a critic and against `anti-ai-design.md`: does the exhibit prove the title, does the slide survive as a still, is anything decoration. Fix and commit.

**Done looks like:** ten slides that pass step 5's measurements, read as one argument from their titles, and that the implementer would show a board.

---

### Task 3: Present, the presenter window, Read and Save as PDF

**Agent:** `impl-opus-medium` (opus, medium) - interface work on new views, inside an engine Task 1 has already shaped
**Worktree:** own - `t3-present`, base = main at dispatch (`isolation: "worktree"`)
**Review:** plan-level
**Parallel:** wave 2 - after Tasks 1 and 2 are merged (needs their OUTPUT: `kit/canvas.js` with the `canvas` and `present` modes, and `demo/index.html` to drive)

**Files:**
- Modify: `kit/canvas.js`, `kit/canvas.css`

**Interfaces:**
- Consumes: Task 1's mode switch and minimal Present, its hash routing, its review previews (how Markers shows a removed or moved slide).
- Produces: the hash routes `#read`, `#read:<slide-id>`, `#presenter:<slide-id>`; nothing new on `window.presCanvas`.

Decisions:

- **Present**: adds to Task 1's: PageUp and PageDown; digits then Enter jump to that slide number (a small readout of the digits typed); `B` blanks the screen to black and any key returns; `F` toggles full screen on the stage; `P` opens the presenter window. A control strip (previous, next, "4 / 12", presenter, full screen, exit) appears when the pointer moves and fades after two seconds; it is the canvas's control family. A click on the slide does not advance, so a link or a live page in a slide stays usable.
- **Presenter window**: `window.open(<same file> + '#presenter:<id>', 'pres-presenter', 'popup,width=1100,height=700')`. In that role the page shows the current slide, the next slide smaller, the notes in large type with two buttons to size them, a clock and the time elapsed with a reset. Arrow keys there move both windows. The two stay in step by `postMessage` through the opener and the opened window, both ways (probed in three engines; shared storage and `BroadcastChannel` fail in WebKit). A blocked popup shows a line in the main window; a closed presenter window is opened afresh by `P`; `#presenter:` opened with no opener says it is not connected and still shows slides and notes.
- **Read**: the third entry of the mode switch. Every slide down one page, in the shown order, each scaled to the window's width less the margins and never above 100 percent, the section's name before its first slide. No panels, no markers, no review tools; the top bar keeps the deck's name, the mode switch, the theme switch and "Save as PDF". `#read:<id>` scrolls to that slide.
- **Save as PDF**: a button in the top bar that calls `window.print()`. `@media print` rules in `kit/canvas.css`: `@page { size: 1920px 1080px; margin: 0 }`; the kit's interface is not printed; every slide is in normal flow at full size with no transform, `break-after: page` (none after the last), `print-color-adjust: exact` with the `-webkit-` form. `beforeprint` puts the file's own order and nodes in place (no review preview is printed) and `afterprint` restores the view; so Ctrl+P gives the same PDF. In a browser that is not Chromium-based the button's tooltip says the page size is reliable in Chrome and Edge. When a review holds a removed or moved slide, a line beside the button's popover says the PDF shows the file as written.

- [ ] **Step 1:** Read the spec and `kit/canvas.js`, `kit/canvas.css` as Task 1 left them, and `~/.claude/rules/ui-ux.md`. Load the `impeccable` skill.
- [ ] **Step 2:** Present's keys and control strip. Drive each key on `demo/index.html`. Commit.
- [ ] **Step 3 (Review Focus 4):** The presenter window. Drive: open it, move from each window and read the other's slide id; close it and press `P` again; open `#presenter:<id>` alone; open with popups blocked (launch the context so `window.open` returns null, or stub it). No console error in any case, and the main window keeps moving. Run the two-window case in Chromium, Firefox and WebKit. Commit.
- [ ] **Step 4:** Read. Drive at the three window sizes; `#read:<id>` lands on the slide. Commit.
- [ ] **Step 5 (Review Focus 3):** Save as PDF. In the drive, mark one slide removed and one moved with Markers on, then `page.pdf({ preferCSSPageSize: true })` from Chromium on `demo/index.html`: the PDF has ten pages, each `MediaBox` `0 0 1440 810`; with `page.emulateMedia({ media: 'print' })` every slide's box is 1920 x 1080, in the file's order, and the kit's interface has no box. After print the canvas shows the previews again. Commit.
- [ ] **Step 6:** Drive every control this task adds in both themes at the three window sizes; Read the screenshots and zoomed crops as a critic. Fix what is wrong. Commit.

**Done looks like:** the demo presented from a file with the presenter window in step in three engines; a link `#read` that shows a client the deck and no tool; a ten-page PDF at the slide's size that matches the file.

---

### Task 4: The rules for the agent, the readme and the repository's own files

**Agent:** `impl-sonnet-medium` (sonnet, medium) - documents whose every fact is fixed by the spec, the built kit and prototype-canvas's own documents as the model
**Worktree:** own - `t4-docs`, base = main at dispatch (`isolation: "worktree"`)
**Review:** plan-level
**Parallel:** wave 3 - after Task 3 is merged (needs the OUTPUT of Tasks 1 to 3: the fault messages, the keys and the views as built)

**Files:**
- Create: `kit/README.md`, `README.md`, `CHANGELOG.md`, `CLAUDE.md`, `AGENTS.md` (a symlink to `CLAUDE.md`), `LICENSE`

Decisions:

- **`kit/README.md`**: the model is `<PROTO>/kit/README.md`, section for section: what a deck is, how to start, a complete deck, the contract (the spec's tables), the slides' own stylesheet (the spec's rules, and that a deck copies `starter.css` and owns it), check the deck (the two levels, every error and warning the built `check()` can return, taken from running it on `demo/faults.html`), when the owner pastes a review (the same rules as prototype-canvas, plus a slide's `remove` and `move` lines), the outline's headings, links, what the kit does not do. First line `<!-- presentation-canvas 0.1.0 -->`. Written for a coding agent that has only the kit folder.
- **`README.md`**: the shape of `<PROTO>/README.md`: one-line description, the picture `docs/demo.png` (the session adds the file), the facts table, what it does, the workflow as an ASCII diagram, quick start, what a deck looks like, project structure, similar tools (five rows from `docs/research/similar-tools.md`, open-slide first, with what this does instead and what it does not do), limits (PDF page size in Chrome and Edge only; one document; no editable PowerPoint file; the review lives in the browser until copied), licence. No live-demo link: the repository is not public.
- **`CHANGELOG.md`**: one entry, `0.1.0`, the first version.
- **`CLAUDE.md`**: the shape and length of `<PROTO>/CLAUDE.md`, for this repository. `AGENTS.md`: `MSYS=winsymlinks:nativestrict ln -s CLAUDE.md AGENTS.md`; `git ls-files -s AGENTS.md` must show mode `120000`.
- **`LICENSE`**: MIT, the same holder line as `<PROTO>/LICENSE`.

- [ ] **Step 1:** Read the spec, the four `<PROTO>` documents named above, and `~/.claude/rules/documentation.md`.
- [ ] **Step 2:** Run a scratch drive that prints `presCanvas.check()` for `demo/faults.html` and `presCanvas.review()` and `presCanvas.outline()` for `demo/index.html`; write `kit/README.md` from the spec and from that output. Commit.
- [ ] **Step 3:** `README.md`, `CHANGELOG.md`, `CLAUDE.md`, `AGENTS.md`, `LICENSE`. Commit.
- [ ] **Step 4:** Check every attribute, key, link form and heading named in the two readmes against the code with `grep -n`; list each as found or not found in the report. Fix the documents, never the code.

**Done looks like:** an agent given only `kit/` could write a deck that lists no fault and apply a pasted review; nothing in the documents names something the code does not do.

---

## Execution schedule

| Wave | Tasks | Agents | Worktrees | Waits for |
|---|---|---|---|---|
| 1 | Task 1, Task 2 | `impl-opus-high`, `impl-opus-high` | `t1-kit`, `t2-demo` | nothing |
| 2 | Task 3 | `impl-opus-medium` | `t3-present` | Tasks 1 and 2 merged |
| 3 | Task 4 | `impl-sonnet-medium` | `t4-docs` | Task 3 merged |
| 4 | Review | the session in a browser, then one independent review of the design and the whole diff on Fable (`planner-fable`, read-only). No agy: the owner's word for this build, 2026-12-12 ("dont use agy for this session. just use fable to review") | none | Task 4 merged |

Integration, one branch at a time: rebase the task's branch on main; on the merged tree open `demo/index.html` and `demo/faults.html` from a file and read `presCanvas.check()` (none, and every fault); fast-forward main; reclaim the worktree with `python ~/.claude/bin/reclaim-worktree.py <path>`. After wave 1 the session opens the demo on the kit for the first time: a fault the demo lists there is fixed in whichever of the two is wrong before wave 2 starts. Wave 4 ends with `docs/demo.png` taken from the demo and the result shown to the owner. Main is pushed to the owner's GitHub on their word of 2026-12-12; nothing is tagged.
