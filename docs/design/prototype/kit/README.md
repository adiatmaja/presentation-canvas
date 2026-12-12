<!-- prototype-canvas 0.5.1 -->
# prototype-canvas: the rules for a board

You are a coding agent asked to write or change a prototype board. This folder is everything you
need. Read this page once, in full, before you write a line.

## What a board is

A board is one HTML page that holds every screen of a prototype as a frame, in sections. Each
button names the screen it goes to in one attribute; the canvas reads that attribute to draw the
arrows, to follow a click, and to play a role's path screen by screen. The canvas checks the board
each time it opens and reports its own mistakes, so you can correct them without looking at the
screen.

## How to start

1. Copy `starter.html` to where the board will live.
2. Correct the two paths at its top (`canvas.css` and `canvas.js`) to where those files now sit.
3. Replace the starter's screens with the board's own. Keep the `<title>`: it is the board's name.

Nothing is installed or generated. The board opens from a plain file, offline, in a browser. If the
script does not run, the page still reads as a plain document: the frames follow each other down
the page.

The rules of this page bind every board: write only the attributes listed below, with the meaning
given. Anything else that starts with `data-proto` is reported by the check as a typing mistake.

## A complete board

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Tool Library: prototype</title>
  <link rel="stylesheet" href="kit/canvas.css">
  <link rel="stylesheet" href="app.css">          <!-- the screens' own look -->
  <script src="kit/canvas.js" defer></script>
</head>
<body>
  <nav data-proto-paths>
    <a href="#m-signin" title="Borrows a drill from the phone">Member</a>
    <a href="#d-queue" title="Hands tools over at the desk">Desk staff</a>
  </nav>

  <div data-proto-section="Member: phone">
    <section id="m-signin" data-proto-frame="phone" data-proto-name="Sign in"
             data-proto-status="approved" data-proto-states="empty wrong">
      <template data-proto-note>Members sign in with the number printed on their card.</template>
      <p data-proto-when="wrong">That number is not on our list.</p>
      <button data-proto-to="m-browse @wrong" data-proto-action="Checks the card number">Sign in</button>
    </section>
  </div>
</body>
</html>
```

(The example is cut short: its `m-browse`, `d-queue` and the second path's frame are not shown, so
the check would list them. A real board holds every frame its destinations and paths name.)

## The contract

These names are the whole interface. Use them exactly.

### Outside the frames

| Markup | Meaning |
|---|---|
| `<title>` | The board's name in the top bar |
| `<nav data-proto-paths>` holding `<a href="#frame-id" title="caption">Role</a>` | One play path per link, in this order. A path is a role and the frame it starts on; from there Play follows the viewer's clicks. Two roles may start on the same frame. The caption is optional |
| `<div data-proto-section="Name">` | A section of the canvas; it holds frames, in canvas order |
| `<svg>` holding only `<symbol>`, `<defs>`, `<title>` and `<desc>` | An icon sprite: it draws nothing itself, and a `<use href="#i-drill">` inside a frame draws its icon from it |

Every frame must sit inside a section, and the board needs at least one play path.

### On a frame

| Attribute | Meaning |
|---|---|
| `data-proto-frame="phone"`, `"desktop"` or `"WIDTHxHEIGHT"` | Marks the frame and sets its size: phone 360x800, desktop 1366x768, or the size given (for example `1024x600`) |
| `id` | The frame's id: unique, used in links and in reviews |
| `data-proto-name` | The name above the frame |
| `data-proto-status="design"`, `"approved"` or `"built"` | Where the screen stands. Missing means `design` |
| `data-proto-states="empty filled wrong"` | The screen's states; the first is shown first. The kit writes the current one as `data-proto-state` on the frame, for the board's own stylesheet to use |
| `data-proto-below="frame-id"` | A side screen: placed in a second row under that frame |
| `<template data-proto-note>` as a child | The note shown when the frame is selected. It may hold HTML, which is shown as written: it is the author's own markup, so keep it to text, lists and links |

Every frame needs an `id` and a `data-proto-name`.

### On any element inside a frame

| Attribute | Meaning |
|---|---|
| `data-proto-when="wrong"` | Shown only in those states |
| `data-proto-question="..."` | An open question: a marker on the element, and a line in the notes. Also allowed on the frame |

### On a button, link or hotspot

| Attribute | Meaning |
|---|---|
| `data-proto-to="frame-id"` | Where a click goes, and where the arrow goes. `frame-id@state` opens it in that state; `@state` stays on this frame and changes its state. Several values, space-separated, are the control's outcomes: the first is the main one, the rest are drawn as branches. A click on a control with one outcome goes there; with several it offers them as a short list. An outcome that stays on the same frame draws no arrow and is named in the notes |
| `data-proto-kind="back"` or `"branch"` | For the first outcome: a dashed arrow, drawn only while its frame is selected; or a red arrow for a path that leaves the main line |
| `data-proto-action="..."` | What the control does, in words. A control with this gets a number on the frame and a line in the notes |
| `data-proto-label="..."` | Its short name in the notes. Missing means its own text |
| `data-proto-requires="..."` | When it is disabled, in words, for the notes |
| `data-proto-needs-choice` | Disabled until an option is chosen; a number as the value asks for that many groups to be answered |
| `data-proto-option` | An option the viewer can choose. Options that share a parent are one group, with one chosen at a time; the kit writes `data-proto-chosen` on it. An option may carry a destination as its value, in the same forms as `data-proto-to`. Every button in the frame that waits for a choice then goes to the destination of the first chosen option that has one, and otherwise to its own. The kit draws that arrow from the waiting button, as a branch; the author does not repeat it on the button |
| `data-proto-needs-input="#m-card"` | Disabled until the field holds text. The value is a CSS selector inside the frame: one field, several (`#m-card, #m-pin`) or a class. Every field it matches that is shown must hold text; a field hidden by a state or a tab does not count, so a field drawn once per state can share a class and one button |
| `data-proto-off-when="wrong"` | Disabled in those states |

A screen where a path ends still gets a control that leads back, as a real app would: the check
reports a screen with no way out.

### Helpers inside a frame

| Markup | Meaning |
|---|---|
| `data-proto-tab="x"` and `data-proto-panel="x"` | A tab and the panel it shows. The first tab is open when the board opens, or the one you mark `aria-selected="true"`; from then on the kit keeps `aria-selected` on the tabs and `hidden` on the panels |
| `data-proto-scroll` | The scrolling area of a phone screen: dragged with the pointer, with a marker when a numbered control is out of view |
| `<img data-proto-shot>` with `<a data-proto-hotspot style="left:6%;top:59%;width:88%;height:6%">` | A screen shown as a picture, with a hotspot per control placed in percent of the picture |

### Written by the kit

| Where | Attribute | Meaning |
|---|---|---|
| On a frame | `data-proto-state` | The state shown now (see `data-proto-states`) |
| On an option | `data-proto-chosen` | The option the viewer chose |
| On `<html>` | `data-proto-theme="light"` or `"dark"` | The theme in use. A board's stylesheet may read it; the kit itself never restyles a screen |

Never write these three yourself. Inside a frame the kit also sets `hidden` (per state and per tab),
`disabled` (a control that is waiting) and `aria-selected` (a tab). While its Markers switch is on,
it also previews what the owner marked in the review (see below): a new text in place of an
element's own text, an element taken out of the page, an element shown at a new place among its
siblings. It keeps the nodes it takes out or moves and puts those same nodes back when the preview
goes. It changes nothing else, and never the file.

### In the page's script

`window.protoCanvas` has `version`, `check()` (the list of faults, each with its level, frame id
and message), `review()` (the review as text) and `spec()` (the build spec as text, see below).
Nothing else is public.

## The screens' own stylesheet

The kit draws its top bar and panels apart from the page, so your stylesheet cannot restyle them
and they cannot restyle your screens. Each frame is a fixed-size box that the kit sizes for you.
Write the screens' CSS under these rules:

- **Size against the frame, never the window.** Use `cqh`, `cqw` and `@container` queries. Never
  use `vh`, `vw` or `@media`: the window is not the screen, and a board shows many screens at once.
- **A fixed or absolute overlay fills its frame.** Give it `position: fixed` (or `absolute`) with
  `inset: 0`; it fills the frame, not the page.
- **Scope selectors under `[data-proto-frame]`**, for example `[data-proto-frame] .card { ... }`,
  so a rule cannot reach anything outside the screens.
- Keep a screen's own look in its own stylesheet (`app.css` above), linked after `canvas.css`.
- Read the state with `[data-proto-state="wrong"]` when a state changes how a screen looks.

## Check the board

The board checks itself each time it opens. In a browser, read the result without looking at the
screen:

- In the console, the check prints one line per fault.
- Or run `protoCanvas.check()` in the page: it returns a list of `{ level, frame, message }`,
  where `frame` is the frame's id or `null`.

Two levels:

| Level | Meaning | What to do |
|---|---|---|
| `error` | The board is wrong: a click or an arrow would go nowhere, an id is missing or repeated, an attribute is misspelled | Correct it. **A board is not done while it lists an error** |
| `warning` | Probably a slip: a frame nothing reaches or with no way out, an open question on a settled screen, or content outside every frame (it is not shown) | Correct it, or be sure it is meant |

The errors the check finds:

- a destination, on a control or on an option, that names no frame or a state its frame does not
  have
- two frames with one id; a frame with no id or no name
- a frame outside every section
- a play path that points at no frame; a board with no play path
- `data-proto-when`, `data-proto-off-when` or `data-proto-below` naming something that is not there
- a `data-proto-needs-input` selector that matches nothing in its frame
- an attribute that starts with `data-proto` and is not in the contract (a typing mistake)
- a status or a frame size that is not in the contract

The warnings:

- a frame that no arrow reaches and no path starts on
- a frame that arrows reach, but no path can get to from its start (for example two frames that
  lead only to each other)
- a frame with no control that leads to another frame (a control that only changes its own state
  does not count)
- an `approved` or `built` frame that still holds a `data-proto-question`
- content in the page that is outside every frame (it is not shown), an `<svg>` that draws
  something included; an icon sprite (see "Outside the frames") is not reported

The top bar also shows the count; clicking it lists the faults and goes to each one.

## When the owner pastes a review

The owner reviews on the board and copies the result as text, in this form:

```text
Review of "Tool Library: prototype" (board.html)
- m-signin "Sign in": approved
  - input at `#m-card`: Show the number pad on a phone.
- m-browse "Browse tools": change. The filter should stay in view when the list scrolls.
- m-ask "Ask to borrow": change
  - button "Check the request" at `#m-ask > footer > button`: Make it as tall as the day buttons.
  - button "Sat 16" at `#m-ask > div:nth-of-type(1) > div > div:nth-of-type(1) > div > button:nth-of-type(3)`: Closed on Saturdays now.
    remove
  - p "The desk is open 9 to 1." at `#m-ask > div:nth-of-type(1) > div > div:nth-of-type(1) > p:nth-of-type(2)`
    move before: p "Which day will you collect it?" at `#m-ask > div:nth-of-type(1) > div > div:nth-of-type(1) > p:nth-of-type(1)`
    new text: The desk is open 9 to 1 on weekdays.
```

Apply it to the board:

1. For each line that says `approved`, set `data-proto-status="approved"` on that frame.
2. For each line that says `change`, change the screen as the comment asks. Leave its status as it
   is.
3. **Never approve a frame the review did not approve.** A frame the review does not mention stays
   as it is.
4. A line under `Screens no longer on the board:` names a frame that has been removed or renamed.
   Do not invent it again; tell the owner it was not found.
5. When the review says `No comments yet.`, change nothing.
6. Run the check again; the board must list no error.

A line may read `approved. <comment>`: set the status and also act on the comment.

### A comment on one element

An indented line under a screen's line is about one element of that screen, and only that element:

- It reads `` <tag> "<quote>" at `<selector>` ``, then `: <comment>` when the owner wrote one. The
  quote is the element's `data-proto-label` or its text, cut at 40 characters with `…`; an element
  with no text has no quote (`input at ...`).
- Find the element with the selector, in the board's document: it matches that one element. Then
  confirm it with the tag and the quote. The selector locates; the quote is the check.
- **Find every element the review names before you change anything**: each element line's element,
  and each sibling a `move` line names. The selectors describe the file as it is now; an edit that
  adds, removes or moves an element can make a later selector point at a different one.
- Act on the comment for that element alone. Its screen's own comment, if any, is on the line above.
- `new text: <wording>` on the next line means that element's text becomes exactly that wording.
  Change nothing else about the element for it. The owner may have seen the new text on the screen
  already: the board previews it in their browser while they type. The file still holds the old
  text until you edit it, and a board you open yourself shows the file.
- `remove` on the next line means: delete that element, with everything inside it, and nothing
  else. An element marked `remove` has no `move` or `new text:` line; its comment, if any, is on the
  element line. An element inside a removed one gets no line of its own.
- `move before: <tag> "<quote>" at <selector>` (or `move after:`) names a sibling of that element,
  a child of the same parent, found the same way. Put the element directly before (or after) that
  sibling, among the same parent's children, without changing the element or the sibling. The line
  states where the element stands once every `remove` and `move` of the review is done, so act on
  them all from the elements found at the start. Under a `move` line a `new text:` line may follow.
- **If a selector matches nothing, or the element it matches does not fit the tag and the quote,
  do not guess.** This holds for the element and for a sibling a `move` line names. **Change
  nothing for that line, and tell the owner the element was not found.**
- Run the check after the edits: a removed button can leave a screen that nothing leads to, or one
  with no way out.

A screen with element lines but no comment of its own reads `change`; an `approved` screen may also
carry element lines. Lines under `Screens no longer on the board:` carry theirs the same way.

The review holds only what the owner wrote about a screen as it is now. A comment or approval written
before the frame's markup changed, element comments included, is held back: it is left out of the
text and the count, and the board marks that screen until the owner confirms the note still applies
or clears it. Changing
`data-proto-status`, or only the whitespace, does not count as a change; a change made only in the
stylesheet is not seen.

## When the owner pastes a build spec

Once screens are approved, the owner copies a build spec from the board (Copy build spec, in the
panel shown when no screen is selected) and hands it to the agent that builds the real app. It is
Markdown. It says what to build and how the screens connect; the board's file stays the reference
for layout, wording and look. It says only what the board's markup says.

These headings are stable, in this order:

| Heading | Holds |
|---|---|
| `# Build spec: "<board title>" (<file>)` | The board it was copied from |
| `## Before you build` | Only when there is something to resolve: the check's error count, and each screen where the owner's review in the browser disagrees with the file (approved there while the file says `design`, or a comment or an element line asking for a change). A review held back because its screen changed is not counted |
| `## Scope` | Three lines: `To build (approved)`, `Already built`, and `Not agreed yet (design), do not build`, each a list of `<id> "<name>"`, or `none` |
| `## Paths` | One `### <role>: <caption>` per play path, with the screen it starts on |
| `## Screens` | One `### <id> "<name>"` per screen, in board order, whatever its status |

Under each screen: its section, size and status (from `data-proto-status`), its note, its states,
its controls and its open questions. Each control's outcomes are written as given / when / then:
`Given` only where the board states a condition (an option chosen, a field to fill, a state in which
the control is disabled). Where a control has several outcomes and the markup gives no condition,
the spec says so. `(a way back)` marks a control that returns to an earlier screen, and `(a branch
off the main line)` one that leaves the main route. A destination that is not a frame reads
`<what the markup says> (not on this board)`.

Build from it:

1. **Resolve "Before you build" first.** Correct the board's errors; ask the owner for the review
   and apply it (see above); then ask for a new build spec.
2. Build the screens listed under `To build`, as the board's file shows them.
3. **Do not build a screen listed as not agreed yet**, and leave one listed as already built as it
   is. Every screen is listed under `## Screens` so that you can see where an approved one leads;
   where it leads to a screen that is not agreed yet, ask the owner what the control should do for
   now.
4. Where the spec and the board's file disagree, or the spec leaves something open, ask the owner
   rather than guess.

## Links

| Link | Opens |
|---|---|
| `board.html#frame-id` | The canvas with that frame selected and in view |
| `board.html#play:frame-id` | Play, on that frame |

A link to a frame that does not exist opens the board in its normal first view.

## What the kit does not do

- Edit on the canvas, work live with others, or run a server.
- Show a real running app inside a frame: a frame holds the markup you write in it.
- Return from a screen to whichever one the viewer came from: a `back` control names one frame.
- Seal a frame from the page's stylesheet: scope your selectors as above.
- Export a frame as a picture, or check a board from the command line.
- Load anything from the network, or need anything installed.
