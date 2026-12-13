# The approved interface (styling F) Implementation Plan

> **For agentic workers:** the session that wrote this plan dispatches each task to its own agent in
> its own worktree and integrates the branches itself. A task's agent reads this whole file, the
> spec and the board before it writes anything.

**Goal:** Replace the kit's first interface (a camera board with a storyline panel and an inspector)
with the interface the owner approved as a prototype: Deck in two densities, Slide, the review and
check trays, Share, Present, the presenter window and Read, in styling F.

**Architecture:** `kit/canvas.js` keeps its engine (sections 1 to 6: contract, check, review store
and text, deck reading, outline) untouched and gets a new interface in place of `startCanvas`,
`renderTopBar`, `renderStoryline`, `renderInspector` and the look of `startPresenter`.
`kit/canvas.css` keeps section A (slides in the page, print) and gets the F control family in place
of the rest. The slides stay the page's own nodes, styled by the deck's stylesheet.

**Tech Stack:** Plain HTML, CSS and JavaScript. No framework, build step, dependency, test runner or
network request. One script file and one stylesheet, as every deck already links them.

**Spec:** `docs/superpowers/specs/2026-12-12-presentation-canvas-v1-design.md`, sections "The
canvas" (the approved design and the cases the board does not draw), "The go-ahead" (the owner's
rulings, quoted) and "The contract". **The design itself is the board**
`docs/design/prototype/index.html` with `docs/design/prototype/proto.css`: open it from a file,
press Play, walk the three paths, flip the theme. It is frozen (`docs/approved-surfaces.md`): read
it, measure it, copy its rules; never edit it.

## Global Constraints

- **Base commit: `e1139d1`** for everything called "the base" below.
- **Frozen, byte for byte:** every `data-pres-*` name; `presCanvas.version` until Task 5;
  `presCanvas.check()`, `presCanvas.review()` and `presCanvas.outline()` on `demo/index.html` and
  `demo/faults.html`; the review store's key and entry format (`pres-canvas:review:<path>`); the
  print rules (10 pages of 1440 x 810 points for the demo); the presenter window staying in step
  through the opener window; the link forms `#slide-id`, `#present:slide-id`, `#read`,
  `#read:slide-id`, `#presenter:slide-id`. `demo/` and `kit/starter.*` are not edited.
- **The frozen gate** (the session runs it on every merged tree; a builder runs it before its
  report): a script records, at the base and on the tree, the three calls on both decks (the
  review with a seeded store: a cut, a move, a comment, an approval, a new text), the PDF's pages
  and size, and page errors on every link form, then compares. Every line must read `same`.
  `node <S>/gate/frozen.mjs <PW> <tree dir> tree <out.json>`, then
  `node <S>/gate/frozen.mjs diff <S>/frozen/base.json <out.json>`.
- **The owner's ruling on scrolling:** "dont make the page able to be scrolled horizontally."
  Measured, not hidden: on every screen and state, `scrollWidth <= clientWidth` for the document
  and for every element that scrolls, at windows 1024 x 768, 1366 x 768, 1920 x 1080 and
  2560 x 1440 (Read and Present also at 360 x 740). `overflow: hidden` over content that sticks
  out does not pass. The filmstrip never scrolls sideways.
- **The control family is defined once:** one height (36 px), radius, padding, type size, icon
  size, focus ring, hover, pressed and disabled state for every pill and icon button, as on the
  board. No control gets a rule of its own for any of these.
- **Spacing minimums, measured with `getBoundingClientRect` in every state** (rest, open tray, open
  menu, a note being written, empty review): stacked elements 12 px; text to a control 16 px; a
  heading to its block 16 px; a control row to content 24 px; columns 24 px.
- **No layout shift:** a switch, a tab, a count, a status or the theme changes nothing but the
  content it names. Record every visible element's box, change each control through its values,
  compare; a move of 1 px or more outside the changed content is a defect.
- **An action is a button or an icon button** with a tooltip and an `aria-label`; never a bare or
  underlined word. Colour is never the only sign. Text holds 4.5:1 and a control's edge or glyph
  3:1 against its ground, in both themes, at rest, on hover and when pressed.
- **Keyboard and names follow the published patterns:** WAI-ARIA Authoring Practices for the menu
  button (Share), the switches and the trays; WCAG 2.2 SC 2.5.7 for the drag (the arrow keys on a
  focused grip). Check `docs/research/` first; add a row for each source read.
- A deck opens from a `file://` URL, offline: no ES module, no fetch, no font from the network.
  The kit ships `kit/AlbertSans.woff2` and its licence text (copied from
  `docs/design/prototype/fonts/`); without the file the interface falls back to the system face.
- The kit never styles the inside of a slide and never changes the file. A second picture of a
  slide shown at the same time as the slide itself (the filmstrip, the presenter's next slide) must
  be invisible to the check, the review, the outline, the print and the deck's own CSS counters.
- English for public readers. No project's, client's or person's name. No em dash as clause glue.
  Code comments say why, in two lines at most; no dates, no history.
- No test runner and no test of the interface. Evidence is the frozen gate, `check()` reading `[]`
  on the demo and 21 faults on the faults deck, and each task's own drive in a browser, looked at.
- Commits: Conventional Commits, subject 72 characters or fewer, imperative, what only; why in the
  body; staged by explicit path, never `git add .`; small commits.
- **No agy and no Gemini anywhere in this build** (the owner's word for this session). Reviews run
  on Fable. A builder takes no second opinion from another model.
- A builder never waits on, polls or `Monitor`s another agent, and never removes a worktree.

**Read-only locations on the build machine (never committed, never edited):**

| Name | Path | Use |
|---|---|---|
| `<PW>` | a Playwright install on the machine, given in each brief | The browser driver, imported by file URL from a scratch `.mjs` written with the Write tool |
| `<S>` | the session's scratchpad, given in each brief | Gate scripts, screenshots, probe scripts |
| `<REF>` | the owner's design reference, given in each brief | `components/tab-bar`, `components/tooltip-group`, `components/dock-menu`: where F's motion came from |

## Review Focus

Cases the board does not draw and no gate exercises; each is driven by the task that owns it.

1. A deck of 60 slides in 8 sections: Deck stays usable, the filmstrip shows a window around the
   current slide, nothing scrolls sideways (Tasks 1 and 3).
2. A title of 30 words and a deck name of 120 characters: rows wrap, the bar holds one row (Task 1).
3. A review whose slide changed in the file after the note was written (the store's "old" entries):
   shown as held back, never applied silently (Tasks 1 and 2).
4. A page with the kit's font file missing, and a page with no slide or no section: the interface
   still opens and says what the check found (Task 1).
5. Present started from Deck with a cut slide, with the presenter window open: both skip the cut
   slide and name the same next slide (Task 4).

---

### Task 1: The shell, the F control family, the bar and Deck

**Agent:** `impl-opus-high` (everything after it stands on its seams). **Files:** `kit/canvas.js`,
`kit/canvas.css`, `kit/AlbertSans.woff2`, `kit/AlbertSans-OFL.txt`.

**Consumes:** the engine as it is: `readDeck`, `deckView(deck, withReview)`, `reviewStore`,
`checked`, `statusMark`, `copyOut`, `prefs`.

**Produces, named in its report for Tasks 2 to 4:** the function that switches screens and the
names of the screens; how a screen is registered and where its code and its CSS go (one banner
comment per screen in each file, so that three later tasks edit three separate regions); how a
slide is shown at a size in a place (the large slide, a picture in a grid, a row or the
filmstrip); the control family's class names; the tooltip group, the switch and the tray shell as
reusable parts; the event a screen listens to when the review or the check changes.

- [ ] Read the spec, the board and its two files, and the base `kit/canvas.js` from `startCanvas` down.
- [ ] Decide how slides are shown (the live nodes placed and scaled; a second picture where one is
      needed at once) and prove it on the demo: the check reads `[]`, the counters and the print
      are untouched. State the decision and its proof in the report.
- [ ] Port the F family from `proto.css` into `kit/canvas.css` once: tokens for both themes, pills,
      icon buttons, the switch with its sliding pill and ring, the tooltip group (kept inside its
      area: left at the right edge, downward under the top edge), status marks, the tray shell.
- [ ] Build the bar: name and file (ellipsis, full name in a tooltip), Deck / Slide, the check's
      state from `checked`, Review with its count in a slot of fixed width, Share, theme, Present.
- [ ] Build Deck: Slides and Titles; "with your review" and "as the file is"; numbers from
      `deckView`; cut, drag by pointer and by arrow keys, Undo the cut, Undo the move; held-back
      notes; the density, the switch and the theme remembered through `prefs`.
- [ ] Keep Present, the presenter window, Read, Save as PDF and every link form working (their look
      is Task 4's). Remove the camera, the storyline panel and the inspector; list in the report
      what Tasks 2 and 3 must rebuild from the base (`git show e1139d1:kit/canvas.js`).
- [ ] Drive it: every Deck action at the four window sizes in both themes; the five Review Focus
      cases that are this task's; the scroll, spacing, shift and contrast measures; the frozen gate.
- [ ] Commit in small commits; report in 200 words or fewer plus the seam list and the cases the
      board did not settle.

### Task 2: The review tray, the check tray and Share

**Agent:** `impl-opus-medium`, after Task 1. **Files:** its regions of `kit/canvas.js` and
`kit/canvas.css`.

- [ ] The review tray beside the deck: every note of the review in the review's order and words
      (cut, move, comment, new text, removal, approval), each with its own undo; Copy review (the
      text of `presCanvas.review()`, with the copied notice in place of the hint); Clear review
      with Undo in its place; the empty review; held-back notes named as such.
- [ ] The check tray: every fault from `checked` in the check's own words, grouped by slide in the
      deck's order, deck faults first, errors and warnings marked by shape and word; the arrow on
      a group opens that slide; "No faults" on a clean deck.
- [ ] Share as a menu button: Read, Copy the link to Read, Save as PDF (with the line about
      browsers other than Chrome and Edge), Copy outline; closes on Escape, a click outside and
      Share again; focus returns to Share.
- [ ] Drive each action and each state at the four sizes in both themes with the measures of the
      Global Constraints; run the frozen gate; commit; report.

### Task 3: Slide and the note on one element

**Agent:** `impl-opus-medium`, after Task 1. **Files:** its regions of `kit/canvas.js` and
`kit/canvas.css`.

- [ ] Slide: the slide as large as the window allows; the column with notes, source line, open
      question, the check's faults on this slide and this slide's review notes with undo; the
      position ("The plan, slide 8 of 9"); previous and next by button and arrow key through every
      slide in the review's order, cut ones included; the filmstrip with sections as gaps, a
      window around the current slide on a long deck, never a sideways scroll.
- [ ] The two fixed rows under the slide: Approve and Note on an element; the comment for the
      agent with Add, pressable once there is text. Nothing moves when a row's content changes.
- [ ] Note on an element: pick the element under the pointer (and by keyboard), ring it, name it,
      offer comment, new text, remove and move among its siblings; new text shown in place inside
      the dashed edge; Add to review and Cancel. The picking, the selectors and the previews are
      the base's (`pick`, `selectorFor`, `showPreviews`), kept in behaviour.
- [ ] Drive each action and state at the four sizes in both themes with the measures; run the
      frozen gate with a review made through this screen as well; commit; report.

### Task 4: Present, the presenter window and Read

**Agent:** `impl-opus-medium`, after Task 1. **Files:** its regions of `kit/canvas.js` and
`kit/canvas.css`.

- [ ] Present: black ground, the strip that shows on pointer movement and goes after two seconds
      still, each control with its key; every key of the spec unchanged. Started from Deck or
      Slide it follows the review's order and skips cut slides; from Read or a link, the file.
- [ ] The presenter window in F, always dark: current slide, next slide in the same order as
      Present, notes in the wider column, clock, time elapsed with pause; opened alone, the line
      and the one button. Still open: Enter on a focused button must not leave typed digits behind.
- [ ] Read in F: the bar with the theme button, Save as PDF and Present; slides numbered, section
      by section, up to the board's width; usable at 360 px wide.
- [ ] Drive each at the four sizes (Read and Present also at 360 x 740) in both themes where a
      theme applies, two windows for the presenter; the measures; the frozen gate; commit; report.

### Task 5: The rules, the readme and the version

**Agent:** the session, inline, after Tasks 2 to 4 are merged.

- [ ] `kit/README.md`: the interface's screens, keys and links as built; the font file in the list
      of the kit's files; nothing about a canvas, a storyline panel or an inspector left.
- [ ] `README.md` and `docs/demo.png`: the picture taken again from the built Deck.
- [ ] `CHANGELOG.md` and the version `0.2.0` in `kit/canvas.js`, `kit/canvas.css` and the readme:
      the new interface; `#slide-id` now opens Slide. No tag.

## Execution schedule

| Step | State |
|---|---|
| Task 1 | merged |
| Tasks 2, 3, 4 in parallel, each rebased on main and gated on the merged tree before it lands | merged |
| Task 5 | done |
| One Fable review of the whole diff from `e1139d1`; the session's own critical drive of every screen at the three sizes of the owner's matrix; fixes | done: one critical, one high, three medium and four low findings fixed; two tabs of one deck overwriting each other's notes stands as it did in 0.1.0 |
| Push `main` | done |
