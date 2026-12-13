# presentation-canvas

> A review and presenting tool for HTML slide decks: every slide in its section, a check that lists
> the deck's faults, Present with a presenter window, a reading view, a PDF, and a review that goes
> back to a coding agent as text.

![The demo deck in Deck: the slides of each section as pictures with their titles and status, and the review's notes open on the right](docs/demo.png)

[Live demo](https://adiatmaja.github.io/presentation-canvas/demo/) ·
[A broken deck, showing every fault](https://adiatmaja.github.io/presentation-canvas/demo/faults.html) ·
[Rules for the agent](kit/README.md) · [Changelog](CHANGELOG.md)

| | |
|---|---|
| **Cost** | Free. No account, seat, credit or call quota |
| **Stack** | Plain HTML, CSS and JavaScript. No framework, build step, dependency or network request |
| **A deck** | One HTML page, opened from a file. Without the script it still reads as a plain document |

## What it does

| Part | What you get |
|---|---|
| Deck | Every slide is real HTML, a 1920 x 1080 box, shown under its section as a picture, in a light and a dark theme. Slides are cut and moved here |
| Titles | The same deck as a list: the sections and the numbered titles of their slides, read top to bottom as the deck's argument |
| Slide | One slide large, with its notes, source line, open questions and faults beside it |
| Check | The deck lists its own faults each time it opens: cut-off text, a missing image, a long title, small text, a missing source line |
| Review | A comment or an approval per slide, a comment on one element, or a slide cut or moved, copied as text |
| Present | One slide filling the window, with a presenter window for the notes, the next slide and a clock |
| Read | Every slide down one page, for someone who was sent the link |
| PDF | One slide per page, from the browser's print |
| Outline | The deck as Markdown, for a second reader of the copy |

## Workflow

A coding agent writes the deck, you review it, and the review goes back to the agent as text.

```text
  ┌───────────────────┐     ┌───────────────────┐     ┌───────────────────┐
  │  The agent writes │     │  You open it      │     │  You review it    │
  │  the deck         │────▶│  in a browser     │────▶│  and press        │
  │  (one HTML page)  │     │  (Deck, the       │     │  "Copy review"    │
  │                   │     │   check)          │     │                   │
  └───────────────────┘     └───────────────────┘     └─────────┬─────────┘
            ▲                                                   │
            │                                          the review, as text
            │                                                   │
            │               ┌───────────────────┐               │
            │               │  The agent        │               │
            └───────────────│  applies it to    │◀──────────────┘
                            │  the same file    │
                            └───────────────────┘
```

| Step | In the browser | From a script |
|---|---|---|
| Check | The badge in the top bar counts the faults and lists each one | `window.presCanvas.check()` |
| Review | Open a slide, comment or approve, then open Review, press "Copy review" and paste it to the agent | `window.presCanvas.review()` |
| Outline | Press "Copy outline" under Share | `window.presCanvas.outline()` |

A new text, a removed element, a cut slide or a moved one shows in the browser at once. The file
stays as it is until the agent applies the review.

## Quick start

1. Copy the [`kit/`](kit/) folder into the project.
2. Copy [`kit/starter.html`](kit/starter.html) to where the deck will live and
   [`kit/starter.css`](kit/starter.css) beside it as `deck.css`, then correct the three links the
   comment at the top of the starter names.
3. Point the agent at [`kit/README.md`](kit/README.md). It holds every attribute, a worked example
   and the rules, so an agent that has only that folder can write a deck.

To update, replace the folder with a newer version and read [`CHANGELOG.md`](CHANGELOG.md).

## What a deck looks like

```html
<link rel="stylesheet" href="kit/canvas.css">
<link rel="stylesheet" href="deck.css">
<script src="kit/canvas.js" defer></script>

<div data-pres-section="Why now">
  <section id="waiting" data-pres-slide data-pres-status="approved">
    <h2 data-pres-title>One member in three now waits more than a week for a drill</h2>
    <figure data-pres-exhibit><!-- a chart, a table, a diagram or a screen --></figure>
    <p data-pres-source>Source: loan register, January to October</p>
    <template data-pres-notes>Say where the count comes from before the chart.</template>
  </section>
  <!-- more slides -->
</div>
```

## Project structure

```text
kit/              the tool: copy this folder into a project
  canvas.js       the screens, the check, the review, Present and the outline
  canvas.css      its look, in a light and a dark theme, and the print rules
  AlbertSans.woff2      the typeface of the tool's own interface, loaded from this folder
  AlbertSans-OFL.txt    its licence
  README.md       every attribute and rule, written for the agent
  starter.html    an empty deck to start from
  starter.css     the stylesheet that deck starts with: base layouts, type sizes, margins
demo/             an invented tool library's deck, and a broken deck that shows every fault
docs/             the design, the plan and the research behind the decisions
index.html        the entry page of the hosted demo; a deck never needs it
CHANGELOG.md      every change to the contract, by version
```

## Similar tools

The five closest open tools. None was run: each row is read from the tool's own README on
2026-12-12, and the full notes are in [`docs/research/similar-tools.md`](docs/research/similar-tools.md).

| Tool | What it does | Runs on | Here instead |
|---|---|---|---|
| [open-slide](https://github.com/open-slide/open-slide) | The closest: a fixed 1920 x 1080 slide, comments on an element that the agent applies, a presenter view, export to HTML, PDF and PPTX; slides are React components | Node, a dev server | Plain HTML in one page that lists its own faults. It does not edit on the slide and does not export PPTX |
| [frontend-slides](https://github.com/zarazhangrui/frontend-slides) | A skill that writes a single HTML file per deck with its engine inside | A browser; a script for PDF | The engine is a kit folder shared by every deck, with a check and a review. It has no style library |
| [html-ppt-skill](https://github.com/lewislulu/html-ppt-skill) | Themes and a presenter window in static HTML, CSS and JavaScript | A browser | The same presenter idea, plus a check and a review. It has no theme library |
| [deckmark](https://github.com/sowenzhang/deckmark) | Comments on slide elements, handed to the agent | Node 22+, a local server | The review is text copied from the page, with no server. It sends nothing to the agent by itself |
| [slide-creator](https://github.com/kaisersong/slide-creator) | A generator with checks on a deck's content and geometry | Python 3.10+ | The check lives in the deck and runs in the browser. It has no content review run by a model |

## Limits

| Limit | What it means |
|---|---|
| PDF page size | Reliable in Chrome and Edge only. Other browsers may print another page size |
| One document | All slides share one page, so a slide's stylesheet must be scoped under `[data-pres-slide]` |
| No editable PowerPoint file | The handover is a PDF. A `.pptx` that people can edit is not made |
| The review | It lives in the browser until it is copied |
| The file | The tool never changes it. Every change to the deck is made by the agent, in the file |

## Licence

[MIT](LICENSE).
