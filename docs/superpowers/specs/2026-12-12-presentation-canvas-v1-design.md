# presentation-canvas: design of the first version

Status: the owner said "build the presentation-canvas" on 2026-12-12. The first build's interface was
rejected and designed again as a prototype, which the owner approved on 2026-12-13 ("The go-ahead").
"The canvas" below describes that approved design. The open question below was not answered, so
this document's own answer stands until it is. What the re-check against paid tools changed is in
"What people pay for". Plans: `docs/superpowers/plans/2026-12-12-presentation-canvas-v1.md` (the
first build) and `docs/superpowers/plans/2026-12-13-interface-f.md` (the approved interface).

## Intent

The owner asked for "another canvas just like prototype-canvas but for presentation", able to
stand in for PowerPoint and friendly to a coding agent, and said presentations are a problem they
usually meet. **What follows was inferred** from the commit histories of the owner's decks. Asked on
2026-12-13 whether it is the real problem, the owner chose "Partly" from a list the session wrote,
and marked three parts as the hard ones: making a deck look good, writing the story, and giving the
agent feedback. Handing the deck over was not marked. Where the kit stands on each is under "Open
for the owner".

The owner's recent decks were written by a coding agent as HTML. Three engines exist for them, in
three projects, and none is a tool: one keeps its slides in a JavaScript array, one is a single
hand-written page, one is tied to a client. Their histories show the same kinds of work on each
deck: a storyline cut from 22 slides to 12 (one deck's recorded verdict was "too much text"), a
cover headline moved three times, callout pins anchored to a screenshot again and again, copy
rewritten after a second read, and the PDF exported again after a change.

presentation-canvas is the sibling of prototype-canvas for that work.

**The position**: the file the agent writes is the file you present. A deck is one HTML page; each
slide is a real section; the canvas lays the storyline out, presents it, prints it to PDF, and
reports where the deck breaks the rules of a good deck. Nothing is installed and nothing is
generated.

**What the canvas is for**: on a prototype board the arrows are the map. On a deck the map is the
storyline: every slide at once, in its section, with the titles readable in order. The owner's own
slide rule is "reading only the titles tells the story"; the canvas is where that is read, and where
a slide is cut, moved or sent back.

## Goals

1. A deck is one HTML file plus the kit folder. It opens from a plain file, offline.
2. **Agent-friendly**: an agent that has only the kit folder can write a deck, check it and correct
   it. The rules travel with the kit, and the check reads the rendered page, so the agent learns of
   a cut-off line or an oversized title without looking at the screen.
3. The slide rules the owner already works by are checked by the deck itself, not remembered.
4. The owner reviews on the canvas (a slide, or one element of it) and hands the result back to the
   agent as text, in the same form prototype-canvas uses.
5. The deck is presented from the same page: full screen, with a presenter window; and it is sent
   as a link that opens a reading view, not the owner's review canvas.
6. The handover file is a PDF, one slide per page, made by the browser's print.
7. Nothing has to be kept in step by hand: sections, titles, notes and slide numbers are read from
   the markup.
8. The canvas's own interface has the light and dark theme of prototype-canvas.

## Non-goals for this version

- Editing on the canvas (dragging, resizing, typing into a slide). The agent changes the file.
- A `.pptx` export. See "Open for the owner".
- Help with callout pins on a screenshot, or with a live page inside a slide. Both were much of
  the work on the owner's earlier decks, and both stay plain markup in the slide for now (a
  positioned label, an `<iframe>`): the check catches a pin that lands outside the slide, and
  nothing more. They are the first candidates for the next version, once the demo shows what a pin
  needs from the kit.
- Builds and transitions (an element that appears on a key press). A slide must survive as a still;
  a reserved attribute can be added later without breaking a deck.
- A slide size other than 1920 x 1080.
- A theme library. The kit never styles a slide: the look comes from the deck's own stylesheet,
  which starts as a copy of the kit's starter stylesheet (see "What the repository holds").
- Knowing who opened a deck and which slides they read. It needs a server that records visits.
- Notes pages in the PDF, a recording, a remote control, following along on the audience's devices.
- A command-line checker, a server, tools an agent calls over a protocol.

## Anti-goals

- A deck that needs anything installed, generated or fetched before it opens.
- A second place (a slide list, a manifest, a JavaScript array) that repeats what the markup says.
- The kit's interface restyled by a deck's stylesheet, or a slide restyled by the kit.
- A check so noisy that its warnings are ignored: every rule is one the owner already applies.
- Any project's name, slide, figure or screenshot in this repository.

## Constraints

- Plain HTML, CSS and JavaScript. No framework, build step, dependency or network request.
- The smallest thing that meets the goals. No test for the interface; the evidence is the demo
  deck, opened from a file at 1366 x 768 and 2560 x 1440, driven and looked at critically, and a
  faults deck that must list one of every fault.
- Everything committed is written for public readers.
- The repository becomes public, and a live demo is switched on, only on the owner's word.

## Approaches

| Approach | What it is | Verdict |
|---|---|---|
| **A. Port prototype-canvas's engine into a sibling kit** | Copy the parts that are not about prototypes (the camera, the top bar and panels in their shadow root, the theme, the review with its pins and previews, the faults list, the copy-out). Replace the contract and everything about flow: no arrows, states, options or play paths; add the slide check, present, the presenter window and print | **Chosen.** The parts tuned on real boards are kept, and the contract can fit a deck instead of bending a prototype's |
| B. Extract a shared core now, and build both kits on it | One engine file used by both kits | Rejected for now. This is the second use; the shared part is extracted at the third canvas, when two real kits show where the seam is. "Duplication is far cheaper than the wrong abstraction" (Metz); "two instances of similar code do not require refactoring" (the rule of three). Cost of waiting, as a fact: a fix to the review or the camera is made twice until then |
| C. Add a deck mode to prototype-canvas | One kit, two kinds of board | Rejected: a released contract would grow by attributes half its boards never use, and its rules page would teach an agent both |
| D. Adopt an open tool | open-slide, frontend-slides and others (`docs/research/similar-tools.md`) | Rejected: open-slide is React, Vite and npm with a dev server; the single-file skills have no check and no review |
| E. Extend the owner's existing deck engine | Slides as entries of a JavaScript array, drawn by builders | Rejected: the array is the second place the anti-goals forbid, and its PPTX export loads two libraries from a network |

What the family shares is the part that is costly to change later, the contract's shape: the same
review text, the same fault list, the same three calls on `window`. The code under it can be merged
later without breaking a deck or a board. By the same rule, the first task of a third canvas is to
extract the shared engine from these two.

## What a deck looks like

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>A second branch for the Tool Library</title>
  <link rel="stylesheet" href="kit/canvas.css">
  <link rel="stylesheet" href="deck.css">          <!-- the slides' own look -->
  <script src="kit/canvas.js" defer></script>
</head>
<body>
  <div data-pres-section="Why now">
    <section id="waiting" data-pres-slide data-pres-status="approved">
      <h2 data-pres-title>One member in three now waits more than a week for a drill</h2>
      <figure data-pres-exhibit><!-- a chart, a table, a diagram or a screen --></figure>
      <p data-pres-source>Source: loan register, January to October</p>
      <template data-pres-notes>Say where the count comes from before the chart.</template>
    </section>
  </div>
</body>
</html>
```

The page still reads as a plain document if the script does not run: the slides follow each other
down the page, which is also the reading view for someone who was sent the link.

## The contract

These names are the public interface. Renaming one is a breaking change with a new version and a
line in `CHANGELOG.md`. Anything else that starts with `data-pres-` is reported as a typing mistake.

**Outside the slides**

| Markup | Meaning |
|---|---|
| `<title>` | The deck's name in the top bar |
| `<html lang>` | The deck's language; the check reads it for the word "and". Two languages are covered: English ("and") and Indonesian ("dan"). In any other language that one rule is skipped |
| `<div data-pres-section="Name">` | A section: a group of slides in Deck and a chapter of the storyline. Every slide sits inside one |

**On a slide**

| Attribute | Meaning |
|---|---|
| `data-pres-slide` | Marks the slide: a fixed 1920 x 1080 box that the kit scales |
| `id` | The slide's id: unique, used in links and in reviews |
| `data-pres-status="draft"` or `"approved"` | Where the slide stands. Missing means `draft` |
| `<template data-pres-notes>` as a child | The speaker notes: shown when the slide is selected and in the presenter window. Text, lists and links |

**Inside a slide**

| Attribute | Meaning |
|---|---|
| `data-pres-title` | The element that holds the slide's title. Every slide has exactly one; it is the slide's name on the canvas and its line in the storyline |
| `data-pres-exhibit` | The exhibit: the one chart, table, diagram or screen that proves the title |
| `data-pres-source` | The source line of the exhibit |
| `data-pres-question="..."` | An open question, for example a figure the agent could not confirm: a marker on the element and a line in the notes. Also allowed on the slide |
| `data-pres-bleed` | A bleed: the element is cut on purpose (a photo cropped by its frame, a large numeral running off the slide), so the check does not list it as cut off. It takes no value and changes nothing on screen |

**Written by the kit**: `data-pres-theme="light"` or `"dark"` on `<html>`, the theme of the canvas's
own interface. The kit sets nothing inside a slide except the previews of a review.

**In the page's script**: `window.presCanvas` has `version`, `check()` (the list of faults, each
with its level, slide id and message), `review()` (the review as text) and `outline()` (the outline
as text). Nothing else is public.

**Rules for the slides' own stylesheet**, stated in the kit's rules: a slide is always 1920 x 1080,
so sizes are plain pixels of that canvas; never `vh`, `vw` or `@media`. Selectors are scoped under
`[data-pres-slide]`. Slide numbers come from a CSS counter, never typed by hand. No font comes
from the network: font files beside the deck, or a stack of fonts already on the machine (the
starter and the demo use one), which may differ between machines. The print rules belong to the kit.

What prototype-canvas has and this drops, because a deck has no flow: destinations and arrows,
states, options and waiting buttons, tabs, play paths, side screens, the `built` status and the
build spec.

## The canvas

Built by the kit around the deck's slides; the deck page holds none of it. **The approved design is
the prototype board** `docs/design/prototype/index.html` (frozen, `docs/approved-surfaces.md`): where
this section and the board differ on what a screen looks like, the board wins. This section adds
what a still board cannot show.

**The look** is styling F on a plain ground: the light and dark theme of prototype-canvas with no
drawn background; borderless pills and round icon buttons 36 px high in Albert Sans; a chosen pill
that slides inside its switch, with a thin ring; one tooltip per group of icon buttons that hops to
its neighbour; neutral grey fills one step off the ground; orange for the Review count, an open
question, a cut and the focus ring; green only for Approved; Present as the one inverted pill. The
bar is docked to the top edge. The kit ships one font file, `AlbertSans.woff2` (SIL Open Font
License), beside `canvas.css`; without it the interface falls back to the system face. Present and
the presenter window are always dark.

**The screens**

- **The bar**, on every owner screen: the deck's name and file; the switch Deck / Slide; the check
  ("No faults", or its counts); Review with the number of notes; Share; the theme button; Present.
- **Deck**, where the owner starts: every slide, section by section, in two densities. *Slides*: a
  grid of slide pictures large enough to judge, each with its number, title, status and two tools.
  *Titles*: the titles in order, set to read as sentences, each with its status and a small picture;
  this is the storyline. A second switch shows the deck *with your review* or *as the file is*.
- **Slide**: one slide as large as the window allows; beside it its notes, source line, open
  question and what the check found on it; under it Approve, Note on an element and a comment for
  the agent; a filmstrip of the deck with the sections as gaps.
- **A note on one element**: with the tool on, a click on the slide picks the element under the
  pointer and rings it; the row under the slide names it and offers the four kinds of note the
  review knows (a comment, new text, remove, move among its siblings). New text shows at once on
  the slide, in place, inside a dashed orange edge.
- **The review tray**, beside the deck: what the review holds, each note with its own undo, then
  Copy review and Clear review. Clear review empties it and offers Undo in its place.
- **The check tray**, beside the deck: every fault in the check's own words, grouped by slide in
  the deck's order, faults of the whole deck first. The arrow on a group opens its slide.
- **Share**: a menu with the ways the deck leaves the owner's hands: Read, Copy the link to Read,
  Save as PDF, Copy outline. Copy review is not here: it goes to the agent.
- **Present**: the slide and nothing else, on black. A strip at the foot shows when the pointer
  moves and goes after two seconds still; each control shows its key. Arrow keys, Space, Home and
  End move; a number and Enter jumps to that slide; `B` blanks the screen; `F` is full screen; `P`
  opens the presenter window; Escape ends.
- **The presenter window**: the slide on the screen, the next slide, the notes large enough to read
  at arm's length with two buttons for their size, a clock and the time elapsed with pause, kept in
  step with Present. Opened by
  its address with no Present behind it, it says so and offers one button, Open the deck.
- **Read**: every slide down one page, numbered, section by section, each as large as the window
  can show whole, with Save as PDF and Present and none of the owner's tools. It shows
  the file as written. reveal.js calls the same view "the format best suited for consumption".
- **Save as PDF**: the browser's print with the page set to the slide's size, one slide per page,
  the interface left out, the file as written. Reliable in Chrome and Edge only
  (`docs/research/contract-and-export.md`); the kit says so beside the action in other browsers.

**The owner's ruling on scrolling, 2026-12-13**: "dont make the page able to be scrolled
horizontally." No screen and no area inside one scrolls sideways. In the kit this is measured, not
hidden: on every screen `scrollWidth` is no larger than `clientWidth` for the page and for each
scroll area, at window widths 1024, 1366, 1920 and 2560 (Read and Present also at 360). The
owner's screens are designed for windows 1024 px wide and up.

**What the board does not draw; the session's calls**

| Case | What the kit does |
|---|---|
| Slide numbers | With the review, a cut slide carries no number and the slides after it close up (the rule the review text already uses). The cut slide stays in its place, struck through, with Undo the cut |
| Drag to move | The grip moves a slide by pointer drag, within a section or into another, in both densities; with the grip focused the arrow keys move it one place. A move is a review note, shown at once with Undo the move |
| Cut | The scissors make a review note; the slide is struck in place and its tools give way to Undo the cut |
| A tool used while the deck shows "as the file is" | The note is added and the switch goes to "with your review", so its result shows |
| Approve | Toggles the owner's approval of the slide in the review; the slide reads "Approved by you" until the agent sets the status in the file |
| Previous and next in Slide | Step through every slide in the review's order, cut ones included, so a cut can be looked at and undone. Present skips cut slides |
| Present, which order | Started from Deck or Slide: the deck as the review leaves it. Started from Read, or opened by a link: the file as written. The presenter window's next slide follows the same order |
| An empty review | Review shows no number, in a slot that keeps its width; the tray says the review is empty and how a note is made; Copy review and Clear review cannot be pressed |
| A long deck | Deck and the trays scroll down. The filmstrip in Slide shows the slides that fit around the current one and is moved by the arrows and keys, never by a sideways scroll |
| A long title or deck name | A title wraps; the deck's name in the bar is cut with an ellipsis and read in full from its tooltip |
| A tooltip near an edge | Stays inside its area: moved left at the right edge, opened downward under the top edge |
| Share while open | Escape, a click outside or Share again closes it |

**Links**: `deck.html` opens Deck; `deck.html#slide-id` opens Slide on that slide;
`deck.html#present:slide-id` opens Present on it; `deck.html#read` opens Read, and
`deck.html#read:slide-id` opens it at that slide. The density, the review or file switch and the
theme are remembered in the browser, not in the link.

## The check

The deck checks itself each time it opens, on the rendered page. The badge shows the count; the same
list is what `presCanvas.check()` returns and what the console prints. Each rule below is one of the
owner's slide rules or a fault the decks' histories show.

Errors (a deck is not done while it lists one):

- content that is cut off or reaches past the slide's edge
- an image that did not load
- a slide with no title, or with two
- two slides with one id; a slide with no id; a slide outside every section
- a status that is not in the contract; an attribute that starts with `data-pres-` and is not in
  the contract

Warnings (correct it, or be sure it is meant):

- a title longer than 15 words; a title with "and" in it (two messages); a title with an em dash
- more than one exhibit on a slide; an exhibit with no source line
- text smaller than 22 px on the slide
- more than 40 words on a slide outside its title, exhibit and source (the explanation belongs in
  the notes)
- more than two typefaces in the deck
- a title that stands at a different place than on the other slides
- an `approved` slide that still holds an open question
- content in the page that is outside every slide (it is not shown)

`demo/faults.html` is a deck that holds one of every fault; opened, it must list each one, and the
demo deck must list none.

## The review

As in prototype-canvas, with the same text, so an agent learns one form. On a slide: a comment for
the agent, Approve, and Note on an element (a comment, a new text, remove, or move among its
siblings, each shown on the slide at once). New here: a slide itself can be marked `remove`, or
`move before` or `move after` a slide the review leaves in place (`move into section` when the
section it goes to has none), and Deck shows the deck in that order under "with your review". That
is how a deck is cut from 22 slides to 12 before the agent touches the file.

```text
Review of "A second branch for the Tool Library" (deck.html)
- waiting "One member in three now waits more than a week for a drill": approved
- cost "The second branch costs less than one year of late fees": change. Lead with the fee figure.
  - p "Source: treasurer's estimate" at `#cost > p:nth-of-type(2)`
    new text: Source: treasurer's ledger, 2025
- team "Who we are": change
  remove
- ask "We ask the committee for the room and two Saturdays": change
  move before: cost "The second branch costs less than one year of late fees"
```

The agent applies it under the rules prototype-canvas already states: only what the review names,
never an approval the review did not give, nothing changed when a selector and its quote do not
find the element, the check run again at the end. A note written before its slide changed is held
back until the owner confirms it. What is typed stays in the browser until it is copied.

## The outline

"Copy outline", or `presCanvas.outline()`: the deck as Markdown, in slide order, each slide with its
section, id, title, status, the text on it, its source line and its notes. It is what is handed to a
second reader for the copy (the owner's decks get one before they ship) and what the speaker reads
from. It says only what the file says. Its headings are part of the contract:
`# Outline: "<deck>" (<file>)`, one `## <section>`, one `### <number>. <id> "<title>"` per slide.

## What the repository holds

The same shape as prototype-canvas.

| Path | Holds |
|---|---|
| `kit/canvas.js`, `kit/canvas.css` | The canvas. The first line of each carries the version |
| `kit/README.md` | The rules: every attribute, a worked example, the stylesheet rules, how to read the check, what to do with a pasted review. Written for an agent first |
| `kit/starter.html`, `kit/starter.css` | A blank deck to copy, and the stylesheet it starts with: a cover, a slide with a title, an exhibit and a source line, a divider and a closing slide, with the type sizes and margins as custom properties. A deck copies both and owns its copy; the kit never reads the stylesheet |
| `demo/` | The demo deck and its stylesheet, and `faults.html` |
| `README.md`, `CHANGELOG.md`, `LICENSE` | As in prototype-canvas; MIT |
| `docs/research/`, `docs/superpowers/` | The research behind each decision; this design and the plan |

A project takes it by copying the `kit/` folder at a tag. A project that uses both canvases gives
each kit its own folder name. Versions follow Semantic Versioning from `0.1.0`; `1.0.0` after one
real deck of the owner's has moved to the kit.

## The demo deck

The invented neighbourhood tool library of prototype-canvas's demo, asking its committee for a
second branch: about ten slides in three sections, with a chart, a table, a diagram and a drawn
screen as exhibits, all three statuses of a review in play, one open question, and notes on every
slide. Its look draws on the owner's design reference (the slides guide and the guide on avoiding
generic design); the values are copied into `demo/deck.css`, nothing is linked.

## What people pay for, and where this stands

Read from the paid tools' own plan pages (`docs/research/why-people-pay.md`). Making, presenting and
exporting a deck is free almost everywhere; payment is for what surrounds the slides.

| What is paid for | Here | How |
|---|---|---|
| The deck written for them (AI) | Yes | The owner's coding agent writes the page; the rules and the check make that reliable |
| Own brand, no vendor mark | Yes | The slides are the deck's own stylesheet and fonts; the kit adds nothing to a slide or to the PDF |
| Slides that lay themselves out | Partly | The check is the guardrail; the starter stylesheet gives the base layouts. Added after the re-check |
| Offline, opens anywhere | Yes | One page opened from a file |
| A link to send | Yes | The reading view. Added after the re-check |
| An editable PowerPoint file | No | See "Open for the owner" |
| Knowing who read it | No | Needs a server |
| Live editing together, a shared library | No | The review as text and the project's version history stand in for it |
| Animation and transitions | No | The owner's rule is that a slide survives as a still |

## Calls made here; the owner has not decided these

| Call | Reason |
|---|---|
| Prefix `data-pres-`, script object `presCanvas` | The fewest public uses of the candidates; `data-deck-` is in wide use (`docs/research/contract-and-export.md`) |
| Two statuses, `draft` and `approved` | A slide has no "built" stage |
| A slide can be removed or moved in the review | It is the deck's counterpart of the prototype's arrows: the canvas earns its place by letting the storyline be reshaped before the file is touched |
| The outline replaces the build spec | A deck is handed to a reader and a speaker, not to a builder |
| A reading view, a starter stylesheet, a jump key and a blank key | Added after the re-check against paid tools: a link to send, base layouts, and two keys presenters expect |
| Sections are required | They are the groups of Deck and the chapters of the storyline |
| 40 words and 22 px as the limits | 22 px is the owner's own floor; 40 words is a starting figure, to be tried on the demo and on one real deck before `1.0.0` |
| No builds, one slide size, no notes pages in the PDF | Each can be added later without breaking a deck |

## Open for the owner

The hand-over is settled: the owner chose PDF only on 2026-12-13, so no `.pptx` is made.

What is open comes from the owner's answer on the problem (see "Intent"). Of the three hard parts
the owner marked, the kit serves one:

| The hard part | What the kit does for it | What it lacks |
|---|---|---|
| Giving the agent feedback | The review: a comment, new text, a cut or a move on a slide or on one element, copied out as text the agent applies | Nothing known |
| Writing the story | Titles and the outline show the storyline once slides exist, and a slide can be cut or moved in the review | Nothing before the first slide exists: no way to settle the story as titles alone and review it |
| Making a deck look good | Nothing, on purpose: the kit never styles the inside of a slide. `kit/starter.css` is a blank, and the check catches small text, crowding and cut-off parts | Designed looks or layouts a deck can start from |

Neither gap is designed or scheduled. Each is a new piece of work that starts with the owner's
word and a prototype.

## Probed before the plan

Two goals rested on things that had not been measured. Each was probed on 2026-12-12 with a page
opened from a file in headless browsers.

| Goal | The probe | Result |
|---|---|---|
| Save as PDF | Three slides inside a canvas scaled to 30 percent, one dark; print rules that undo the scale, set the page to the slide's size and break after each slide; printed to PDF from Chromium | Three pages, each 1440 x 810 points, which is 1920 x 1080 pixels. The dark slide kept its ground with `print-color-adjust: exact`, with "background graphics" off. Not tried: the print dialog of a browser a person uses, and a real deck's fonts |
| The presenter window | One page opening a second window of itself; messages sent both ways by three means | Through the opener window (`postMessage`): both ways in Chromium, Firefox and WebKit. Shared storage and `BroadcastChannel` fail in WebKit. The kit uses the opener window |

## Left to the builder

- Every name not in the contract, and how the screens are put together inside `kit/canvas.js`.
- How "cut off" and "a different place" are measured, and the wording of each fault.
- Anything a screen needs that neither the board nor "The canvas" settles: the builder takes the
  nearest thing the board draws, and lists the case in its report.
- The demo's slides and copy.

## The go-ahead

The owner said to build. The first build made no prototype board: it took prototype-canvas's
interface as already approved and ported it. The owner saw the result on 2026-12-12 and rejected
that: "seems like its just re using whats in the prototype canvas including the design. you can
make your own, adjusted to the requirement. protoype for an app is different with a presentation."

So the interface is designed again from what a deck needs, as a prototype the owner approves before
it is built. What that changes and what it leaves:

- **Kept, and frozen while the interface changes**: the contract (every `data-pres-*` name), the
  check, the review text, the outline, the print rules, the presenter window's sync and the links.
- **Open again**: the views and how the owner moves between them, the layout, the controls and
  the look. "The canvas" above was rewritten from the prototype once the owner approved it.

The first prototype board (`docs/design/prototype/`) drew the Deck screen in three looks: a light
table, a projection booth and a running order. The owner saw them on 2026-12-12 and rejected the
look of all three: "the design is too bland. what reference are you using? did you use
design-reference?" Its brief had named only the guides of the owner's design reference and one
template contract, none of its page worlds, palettes or animated components, and had told the
builder that the interface must recede. Those three looks do not come back. The next looks are
each built on a named page world, palette and animated component of the design reference, and the
interface is allowed colour and character of its own on every pixel that is not a slide. The
structure of the screens (Deck, Slide, the check, the review, Share, Present, the presenter window,
Read) was not what the owner rejected and stays until they say otherwise.

The second round drew the Deck screen in three looks built on those entries (D cobalt print, E
letterpress, F dusk dot screen). The owner's answer, 2026-12-12: "what i mean the design is the
component styling, not the background itself. the background should be just simple dark / light
theme, just like in prototype-canvas. i'd prefer F. make the top bar not floating." Then: "before
that, i want you to suggest more". So:

- **The ground is plain**: the light and dark theme of prototype-canvas, with no drawn or painted
  background (no dot screen, no coloured sheet, no paper grain, no giant display type as scenery).
- **The design is the component styling**: the shape, type, fills, states and motion of the
  controls. F's controls are the owner's preference so far.
- **The top bar is docked** to the top edge, full width, not a floating panel.
- More component stylings are drawn on that plain ground for the owner to compare with F before
  one is picked. The backgrounds of D, E and F do not come back.

Five stylings were drawn on the plain ground (F soft pills, G expressive, H capsule groups, J hard
edge, K tactile keys; sources in `docs/research/component-styling.md`). The owner's pick,
2026-12-13: "still f." So **the interface's controls are styling F**: borderless pills and round
icon buttons, Albert Sans, a chosen pill that slides, one tooltip shared by neighbours, orange for
the count, the cut and the focus ring, green only for Approved. G, H, J and K do not come back.
Every other screen of the prototype was then redrawn in F (ten screens, three play paths). The
owner's answer, 2026-12-13: "approved. dont make the page able to be scrolled horizontally. in the
current state it can be scrolled horizontally while there are no more component on the right side".
The cause was the tooltip group's drawing box, which added 68 to 76 px of empty width to the deck
area and the tray; it is removed on the board, and the ruling is written into "The canvas". The
board is frozen (`docs/approved-surfaces.md`) and the kit's interface is built to follow it.

**After the build, 2026-12-13.** The session put its open questions to the owner as lists of
choices, each with a recommendation. The table holds the owner's choices from those lists; they are
not the owner's own words.

| Question | The owner's choice | What follows |
|---|---|---|
| Read's size on a large screen | A slide fills the window's height | Read departs from the board's 1024 px column: a slide grows until one whole slide and the gap to the next fill the window under the bar. A window too small for that keeps the column. The board is not redrawn |
| One deck open in two tabs, each saving notes | The tabs share the notes | Each tab takes up the other's notes as they are saved |
| The presenter window's notes size | The two buttons come back | Smaller notes and Larger notes at the foot, five sizes from 18 to 40 px, 22 px to start. The board does not draw them |
| The demo deck's cream, serif slides | Leave them | The demo shows that a deck's look is its own |
| A PDF, or a `.pptx` people can edit | PDF only | See "Open for the owner" |
| One repository for every canvas, or one each | One each | A shared engine is extracted when a third canvas exists |
| Who can see the repository | Public, with the demo on GitHub Pages and a version tag | Done with version 0.3.0 |
| The shipped Albert Sans file; a tooltip that opens downward near a top edge; `deck.html#slide-id` opening Slide | All three stand | The other calls in "The canvas" were not put to the owner and stand as written, as does `data-pres-bleed` |

On Deck in Titles, the same day, in the owner's words: "is it better to make it fit to screen? when
'titles' button are toggled, i think the numbering and the title name should be aligned center
vertically", then "not just numbering and title name but every component inside the entry". So
every part of a Titles row is centred on the row, which departs from the board, where they sit at
the top. "Fit to screen" is read by the session as the Titles list: it stopped at 1320 px (a call of
the session's, drawn on the board) and was made as wide as the window, like Deck in Slides.

The owner then saw one row run the whole width of a 2560 px window and said, in words another
session relayed: "i think on a bigger screen the component inside the entry is too far for an
eyesight to reach, making user tired looking far left to far right for every entry". The owner
named the problem, not the fix. The session tried columns of rows that fill the window (0.3.2) and
put them to the owner beside the 1320 px limit the board draws. The owner's choice, relayed the same
way: "back to narrow single list. what about when clicking an entry, it will open the slide in the
right side? so it opens the entry details." So Titles is one list no wider than 1320 px, as on the
board, with every part of a row centred. The second sentence is a proposal for the empty side of a
wide window: a slide's details beside the list. It is drawn as a proposal in
`docs/design/prototype/titles-detail.html` (open it from a file and press Play), and the owner
approved that page as drawn ("approved", 2026-12-13); the kit has it since 0.4.0. The owner's own part of
it is the slide beside the list on a click. The rest were the session's and the builder's calls,
which his approval of the page covers as drawn: the pane only in Titles and only on a window of about 1600 px or more with no tray open;
a list of 900 px beside it; what the pane holds (the picture, number, title and status, then the
notes, source line, open question, check and review, read only); a click or the arrow keys choose,
and Enter, a double click or Open in Slide open Slide; a slide is always chosen; the pane scrolls by
itself when the notes outgrow it. Not drawn, so the build's own calls. The session asked the owner
about them and recommended keeping each as built; the owner's answer: "go with your recommendation"
(2026-12-14). So they stand: the
check's faults in the pane (worded as in Slide; a fault pushes down the part under it); the pane
goes by the room the Deck screen has, so a tray open on a 2560 px window keeps it and on a 1920 px
window removes it; the row's picture chooses the slide while the pane shows; a slide moved becomes
the chosen one; "As the file is" still lists the notes in the review, as Slide does; on a window
lower than the frames drawn, the pane's column keeps 840 px or the pane's width and the pane
scrolls for the lower parts. Left out: a cut or a move of an element is not drawn on the pane's
picture; "In your review" names it. After a move the row and the pane carry the slide's new number
while the page number printed on the slide itself is still the file's, since the review is a proposal
on top of the file; put to the owner with the same answer, so it stays.
