<!-- presentation-canvas 0.4.0 -->
# presentation-canvas: the rules for a deck

You are a coding agent asked to write or change a presentation deck. This folder is everything you
need. Read this page once, in full, before you write a line.

## What a deck is

A deck is one HTML page that holds every slide as a section, grouped in sections of the storyline.
Each slide names its own title, its one exhibit and its source line in attributes. The kit reads
them to show the storyline, to present it, to print it to PDF and to check the deck against the
rules of a good deck. The kit checks the deck each time it opens and reports the deck's mistakes,
so you can correct them without looking at the screen.

## How to start

1. Copy `starter.html` to where the deck will live, and `starter.css` beside it as `deck.css`.
2. Correct three links in the copy, as the comment at the top of `starter.html` says: the kit's
   stylesheet to `kit/canvas.css`, the kit's script to `kit/canvas.js`, and the starter's stylesheet
   to `deck.css`. Adjust the `kit/` part to where this folder now sits.
3. Replace the starter's slides with the deck's own. Keep the `<title>`: it is the deck's name.

Nothing is installed or generated. The deck opens from a plain file, offline, in a browser. If the
script does not run, the page still reads as a plain document: the slides follow each other down
the page.

Keep this folder whole. `canvas.css` loads `AlbertSans.woff2` from beside it, the typeface of the
kit's own top bar and screens (its licence is `AlbertSans-OFL.txt`). A slide never gets that font:
a deck's typefaces come from its own stylesheet.

The rules of this page bind every deck: write only the attributes listed below, with the meaning
given. Anything else that starts with `data-pres-` is reported by the check as a typing mistake.

## A complete deck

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
    <section id="cover" class="cover" data-pres-slide data-pres-status="approved">
      <h1 data-pres-title>A second branch cuts the longest waits by two thirds</h1>
      <template data-pres-notes>Say who the deck is for, then the one decision it asks for.</template>
    </section>

    <section id="waiting" data-pres-slide>
      <h2 data-pres-title>One member in three waits more than a week for a drill</h2>
      <figure data-pres-exhibit>
        <table>
          <tr><th>Wait</th><th>Requests</th></tr>
          <tr><td>Within a week</td><td>2,100</td></tr>
          <tr><td>Longer</td><td>1,050</td></tr>
        </table>
      </figure>
      <p data-pres-source>Source: request log, 2026</p>
      <template data-pres-notes>Say where the count comes from before the table.</template>
    </section>
  </div>
</body>
</html>
```

## The contract

These names are the whole interface. Use them exactly.

### Outside the slides

| Markup | Meaning |
|---|---|
| `<title>` | The deck's name in the top bar |
| `<html lang>` | The deck's language. The check reads it for the word "and": English ("and") and Indonesian ("dan") are covered; in any other language that one rule is skipped |
| `<div data-pres-section="Name">` | A section: a group of slides under its name in Deck, and a heading of the outline. It holds slides, in order |

Every slide must sit inside a section.

### On a slide

| Attribute | Meaning |
|---|---|
| `data-pres-slide` | Marks the slide: a fixed 1920 x 1080 box that the kit scales |
| `id` | The slide's id: unique, used in links and in reviews |
| `data-pres-status="draft"` or `"approved"` | Where the slide stands. Missing means `draft` |
| `<template data-pres-notes>` as a child | The speaker notes: shown when the slide is selected and in the presenter window. Text, lists and links |

Every slide needs an `id`.

### Inside a slide

| Attribute | Meaning |
|---|---|
| `data-pres-title` | The element that holds the slide's title. Every slide has exactly one. It is the slide's name in Deck and in the review, and its line in the outline |
| `data-pres-exhibit` | The exhibit: the one chart, table, diagram or screen that proves the title |
| `data-pres-source` | The source line of the exhibit |
| `data-pres-question="..."` | An open question, for example a figure you could not confirm: a marker on the element and a line in the notes. Also allowed on the slide |
| `data-pres-bleed` | A bleed: the element is cut on purpose, by the frame around it, by its own box or by the slide's edge, such as a photo cropped by its frame or a large numeral running off the slide. It takes no value and changes nothing on screen |

### Written by the kit

| Where | Attribute | Meaning |
|---|---|---|
| On `<html>` | `data-pres-theme="light"` or `"dark"` | The theme of the kit's own interface. Never write it yourself |

The kit sets nothing inside a slide, except that while its Markers switch is on it previews what the
owner marked in the review (see below): a new text in place of an element's own text, an element
taken out of the page, an element shown at a new place among its siblings. It keeps the nodes it
takes out or moves and puts those same nodes back when the preview goes. It never changes the file.

### In the page's script

`window.presCanvas` has `version`, `check()` (the list of faults, each with its level, slide id and
message), `review()` (the review as text) and `outline()` (the outline as text). Nothing else is
public.

## The slides' own stylesheet

The kit draws its top bar and screens apart from the page, so your stylesheet cannot restyle them
and they cannot restyle your slides. Each slide is a box of 1920 x 1080 pixels, whatever the
window: the kit scales the whole box to fit. Write the slides' CSS under these rules:

- **Size in the slide's own pixels.** The slide is always 1920 x 1080, so every size is a plain
  pixel of that box. Never use `vh`, `vw` or `@media`: the window is not the slide, and Deck
  shows many slides at once.
- **The kit sizes, places and hides the slide.** Its rules for the slide's width, height, their
  minimum and maximum, overflow, position while the kit shows it and visibility win over
  yours. Do not set them. The slide's `display` and everything inside the slide belong to your stylesheet.
- **Scope selectors under `[data-pres-slide]`**, for example `[data-pres-slide] .card { ... }`, so a
  rule cannot reach anything outside the slides.
- **Text is 22 px or more.** The check warns about anything smaller.
- **Slide numbers come from a CSS counter**, never typed by hand.
- **No font from the network.** Either font files beside the deck, loaded with `@font-face`, so the
  deck looks the same on every machine; or a stack of fonts already on the machine, as the starter
  uses, which another machine may set in a different face, so check for cut-off text there before
  presenting from it. Keep to two typefaces.
- **The print rules belong to the kit.** Do not write your own `@page`: the kit's page size and
  margin win over it.
- **Copy `starter.css` as `deck.css` and make it yours.** The kit never reads it. It holds the type
  sizes and margins as custom properties and the base layouts: the default slide, `.cover`,
  `.divider` and `.closing`.

## Check the deck

The deck checks itself each time it opens, on the rendered page, after its fonts and images are in.
In a browser, read the result without looking at the screen:

- In the console, the check prints one line per fault.
- Or run `presCanvas.check()` in the page: it returns a list of `{ level, slide, message }`,
  where `slide` is the slide's id or `null`.

Two levels:

| Level | Meaning | What to do |
|---|---|---|
| `error` | The deck is wrong: a slide is cut off, an image is missing, a title or an id is wrong, an attribute is misspelled | Correct it. **A deck is not done while it lists an error** |
| `warning` | Probably a slip against the rules of a good deck | Correct it, or be sure it is meant |

The errors, with the wording the check uses:

| Message | Meaning |
|---|---|
| `<element> reaches N px past the slide's <edge> edge` | Text or an element runs out of the slide |
| `<element> is cut off by the <tag> around it` | A box with hidden overflow clips it |
| `<element> holds more than its box shows, and the rest is cut off` | Its own text is longer than its box |
| `the slide is W x H px, not 1920 x 1080: a rule in the deck sizes it` | A rule of the deck's stylesheet (such as `zoom` or an `!important` size) beat the kit's |
| `<img> did not load: <src>` (or `did not load, as it has no src`) | An image that is missing |
| `slide "<id>" has no title: mark the element that holds it with data-pres-title` | No title |
| `slide "<id>" has N titles; mark only one element with data-pres-title` | Two titles |
| `N slides have the id "<id>"` | Two slides, one id |
| `<slide> has no id` | A slide that cannot be linked to |
| `<slide> is outside every section` | A slide not inside a `data-pres-section` |
| `<slide> has the status "<x>"; use draft or approved` | A status that is not in the contract |
| `<slide> has data-pres-<x>, which is not in the contract` | A typing mistake in an attribute name, on a slide or on any element |

The first three errors skip a bleed (`data-pres-bleed`) and everything inside it, and a frame that
clips only a bleed. Mark a crop or an overrun you made on purpose, never a fault you want to hide:
unmarked content cut by the same frame is still listed, and every other rule still reads inside a
bleed.

The warnings:

| Message | Meaning |
|---|---|
| `the title has N words; keep it to 15 or fewer` | A title that is too long |
| `the title has "and" in it, so it may carry two messages; give each its own slide` | "and" (or "dan" in an Indonesian deck, or "&") in a title |
| `the title has an em dash in it; write it as one sentence` | An em dash in a title |
| `the slide has N exhibits; keep the one that proves the title` | More than one exhibit |
| `the exhibit has no source line: mark it with data-pres-source` | An exhibit with no source line |
| `N pieces of text are smaller than 22 px; the first is ...` | Text under 22 px, generated text in `::before` and `::after` included |
| `the slide has N words outside its title, exhibit and source; move the explanation into the notes` | More than 40 words of prose |
| `the deck uses N typefaces (...); keep to 2` | More than two typefaces in the deck |
| `the title stands at X, Y px; on the other slides with an exhibit it stands at X, Y px` | A title in a different place than on the other slides with an exhibit |
| `the slide is approved but still has an open question` | An `approved` slide with a `data-pres-question` |
| `<element> is outside every slide, so it is not shown` | Content in the page outside every slide |

The top bar also shows the count; clicking it lists the faults and goes to each one.

## When the owner pastes a review

The owner reviews the deck in the browser and copies the review as text, in this form:

```text
Review of "A second branch for the Tool Library" (deck.html)
- waiting "One member in three now waits more than a week for a drill": approved
- ask "We ask the committee for the room and two Saturdays": change
  move before: cost "The second branch costs less than one year of late fees"
- cost "The second branch costs less than one year of late fees": change. Lead with the fee figure.
  - p "Source: treasurer's estimate" at `#cost > p:nth-of-type(2)`
    new text: Source: treasurer's ledger, 2025
- team "Who we are": change
  remove
```

The slides come in the order the review leaves the deck, so a moved slide is listed where it will
stand.

Apply it to the deck:

1. For each line that says `approved`, set `data-pres-status="approved"` on that slide.
2. For each line that says `change`, change the slide as the comment asks. Leave its status as it
   is.
3. **Never approve a slide the review did not approve.** A slide the review does not mention stays
   as it is.
4. A line under `Slides no longer in the deck:` names a slide that has been removed or renamed.
   Do not invent it again; tell the owner it was not found.
5. When the review says `No comments yet.`, change nothing.
6. Run the check again; the deck must list no error.

A line may read `approved. <comment>`: set the status and also act on the comment.

### A comment, a removal or a move on a slide

A slide's own line can be followed by one indented line:

- `remove` means: delete that whole slide, with everything inside it, and nothing else. A removed
  slide has no other line under it; an element inside it gets no line of its own.
- `move before: <id> "<title>"` (or `move after:`) names another slide, one the review neither
  moves nor removes. Put the slide directly before (or after) that slide, in that slide's section,
  without changing either.
- `move into section: "<section>"` names a section, the `data-pres-section` with that name. It is
  used when no slide is left in place in the section the slide moves to. Put the slide in that
  section, after the slides already there.
- Act on every `remove` and `move` from the slides found at the start: delete the removed slides,
  take out every moved one, then put each moved slide where its line says. Slides whose lines name
  the same slide and the same side, or the same section, stand there side by side in the order of
  their lines.
- If a slide the line names is not in the deck, or no section or more than one has the name, do
  not guess. Change nothing for that line, and tell the owner it was not found.

### A comment on one element

An indented line under a slide's line is about one element of that slide, and only that element:

- It reads `` <tag> "<quote>" at `<selector>` ``, then `: <comment>` when the owner wrote one. The
  quote is the element's text, cut at 40 characters with `…`; an element with no text has no quote
  (`img at ...`).
- Find the element with the selector, in the deck's document: it matches that one element. Then
  confirm it with the tag and the quote. The selector locates; the quote is the check.
- **Find every element the review names before you change anything**: each element line's element,
  and each sibling a `move` line names. The selectors describe the file as it is now; an edit that
  adds, removes or moves an element can make a later selector point at a different one.
- Act on the comment for that element alone. Its slide's own comment, if any, is on the line above.
- `new text: <wording>` on the next line means that element's text becomes exactly that wording.
  Change nothing else about the element for it. The owner may have seen the new text on the slide
  already: the deck previews it in their browser while they type. The file still holds the old text
  until you edit it, and a deck you open yourself shows the file.
- `remove` on the next line means: delete that element, with everything inside it, and nothing
  else. An element marked `remove` has no `move` or `new text:` line; its comment, if any, is on the
  element line.
- `move before: <tag> "<quote>" at <selector>` (or `move after:`) names a sibling of that element,
  a child of the same parent, found the same way. Put the element directly before (or after) that
  sibling, among the same parent's children, without changing the element or the sibling. Under a
  `move` line a `new text:` line may follow.
- **If a selector matches nothing, or the element it matches does not fit the tag and the quote,
  do not guess.** This holds for the element and for a sibling a `move` line names. **Change
  nothing for that line, and tell the owner the element was not found.**
- Run the check after the edits: a removed element can leave a slide with no title or no exhibit.

A slide with element lines but no comment of its own reads `change`; an `approved` slide may also
carry element lines. Lines under `Slides no longer in the deck:` carry theirs the same way.

The review holds only what the owner wrote about a slide as it is now. A comment or approval written
before the slide's markup, or the deck's order, changed is held back: it is left out of the text and
the count, and the kit marks that slide until the owner confirms the note still applies or clears
it. Changing `data-pres-status`, or only the whitespace, does not count as a change; a change made
only in the stylesheet is not seen.

## The outline

The owner copies an outline from Share (Copy outline), or you read it with `presCanvas.outline()`. It is Markdown: the deck in slide order, for
a second reader of the copy and for the speaker. It says only what the file says: each slide's
section, id, title, status, the text on it, its source line and its notes.

These headings are stable:

| Heading | Holds |
|---|---|
| `# Outline: "<deck>" (<file>)` | The deck it was made from |
| `## <section>` | One per section |
| `### <number>. <id> "<title>"` | One per slide, in deck order |

## What the owner sees

You never need these screens to write a deck. They are named here so that you know what the owner
means by them.

| Name | What it is |
|---|---|
| Deck | The first screen: every slide under its section, as pictures (Slides) or as a list (Titles), with the owner's review applied or as the file is. The owner cuts and moves slides here. On a wide window, Titles shows the slide the owner chooses beside the list, with its notes, source line, open questions, faults and review notes: a click or the Up and Down arrows choose a slide, Enter or a double click opens it in Slide |
| Slide | One slide large, with its notes, source line, open questions and faults beside it. The owner approves it, comments on it, or picks one element and writes a note on it |
| Review | In the top bar, with the count of notes. It lists the notes, each with its undo, and copies the review as text |
| The check | In the top bar, with the count of faults. It lists them by slide |
| Share | Read, a link to Read, Save as PDF and Copy outline |
| Present | One slide fills the window |
| Read | Every slide down one page, for someone who was sent the link |

## Links

| Link | Opens |
|---|---|
| `deck.html#<id>` | Slide, on that slide |
| `deck.html#present:<id>` | Present, on that slide |
| `deck.html#read` | Read: every slide down one page, each as large as the window can show whole (in a small window, a column of 1024 px or the window's width), with none of the review's tools. The view for someone who was sent the link |
| `deck.html#read:<id>` | Read, at that slide |
| `deck.html#presenter:<id>` | The presenter window, on that slide. Open it with `P` from Present; opened alone it says it is not connected |

A link to a slide that does not exist opens the deck in its normal first view.

## Present and Save as PDF

In Present, one slide fills the window. Started from Deck or Slide it follows the owner's review:
cut slides are skipped and moved slides come in their new place. Started from Read or from a link
it shows the file as written. Keys:

| Key | Does |
|---|---|
| Right arrow, Down arrow, Space, Page Down | Next slide |
| Left arrow, Up arrow, Page Up | Previous slide |
| Home, End | First slide, last slide |
| A number, then Enter | Jump to that slide |
| `B` | Blank the screen; any key brings it back |
| `F` | Full screen |
| `P` | Open the presenter window: the current slide, the next slide, the notes with two buttons for their size, a clock and the time elapsed, kept in step with the main window |
| Escape | Back to where Present was started: Deck, Slide or Read |

The same keys work in the presenter window and move both windows, except `F` and `P`; there `B`
blanks the main window and the presenter window says so, and Escape ends the presentation in both. Either window can be reloaded: the two
find each other again. While the presenter window cannot reach the main window, it says it is not
connected, and its keys move only itself.

Save as PDF opens the browser's print, with the page set to the slide's size and one slide to a
page, the kit's interface left out. The PDF is the file as written: a review's removals, moves
and new texts are not in it. The page size is reliable in Chrome and Edge only.

## What the kit does not do

- Edit a slide in the browser: dragging, resizing or typing into it. You change the file.
- Export a `.pptx`, or a PDF with notes pages.
- Help with callout pins on a screenshot, or with a live page inside a slide. Both stay plain
  markup in the slide: a positioned label, an `<iframe>`. The check catches a pin that lands
  outside the slide, and nothing more.
- Builds and transitions. A slide must survive as a still.
- A slide size other than 1920 x 1080.
- A theme for the slides: the look comes from the deck's own stylesheet.
- Record who opened a deck and which slides they read.
- Work live with others, run a server, or check a deck from the command line.
- Load anything from the network, or need anything installed.
