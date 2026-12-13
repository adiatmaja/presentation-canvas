# Changelog

Versions follow [Semantic Versioning](https://semver.org/). The public interface is the attribute
contract in [`kit/README.md`](kit/README.md); every change to it gets a line here.

## 0.4.0 (2026-12-14)

No change to the contract.

- Deck in Titles, on a window wide enough (the Deck screen 1600 px or more): the list keeps 900 px
  and the slide the owner chooses shows beside it, large, with its number, title and status, then
  its notes, source line, open questions, the check's faults and the notes in the review, read
  only. A click on a row or the Up and Down arrows choose a slide; Enter, a double click or Open in
  Slide opens it in Slide. The list scrolls by itself and the pane holds still. A slide moved by
  drag or by its grip becomes the chosen one.
- A narrower window, or an open tray that leaves less room, shows Titles as before.

## 0.3.4 (2026-12-13)

No change to the contract.

- Deck in Titles is one list again, no wider than 1320 px. The columns of 0.3.2 are gone: read
  across, they sent the eye from one side of the window to the other for every pair of slides.
  Every part of a row stays centred on the row.

## 0.3.3 (2026-12-13)

No change to the contract.

- Deck in Titles: a status too long for its column ("Moved here from" a section with a long name)
  is cut there with an ellipsis and read whole in a tooltip. It used to run on under the slide's
  picture.
- After a slide is dropped, the grip's tooltip no longer opens away from the pointer. The grip
  still keeps the focus, so the arrow keys go on moving the slide.

## 0.3.2 (2026-12-13)

No change to the contract.

- Deck in Titles: a wide window holds two or more columns of rows, read across like the tiles, so
  the parts of a row stay close together. In 0.3.1 one row ran the whole width of the window, which
  put a title far from its status on a large screen. A slide can be dragged from one column to
  another.

## 0.3.1 (2026-12-13)

No change to the contract.

- Read: Page Down, Page Up and Space go to the next or the previous slide, under its section's
  heading when it opens one. In 0.3.0 they moved a fixed distance, so each section heading pushed
  the slides further down until their lower part was cut off.
- Deck in Titles: the number, the title, the status, the picture and the tools of a row are centred
  on one line, and the list is as wide as the window. It used to stop at 1320 px.

## 0.3.0 (2026-12-13)

No change to the contract.

- Read: a slide grows until one whole slide fits the window. It was a 1024 px column at every
  window size, which left a slide small on a large screen. A window too small for that keeps the
  1024 px column.
- The presenter window has Smaller notes and Larger notes again: five sizes from 18 to 40 px,
  remembered in the browser. 0.2.0 had dropped them.
- One deck open in two tabs: each tab takes up the notes the other saves. Before, the tab that
  saved last wrote over the other's notes.

## 0.2.1 (2026-12-13)

No change to the contract.

- Deck in Slides: a row of tiles is as tall as its longest title needs. Every tile used to keep
  room for three title lines, which left an empty band under short titles.
- Slide: where the filmstrip cuts off on a long deck, each end says how many slides lie beyond it.
- `kit/README.md` said Read is scaled to the window's width. It is a column as wide as the window
  up to 1024 px.

## 0.2.0 (2026-12-13)

The interface is rebuilt. The contract is unchanged: every attribute, `check()`, `review()`,
`outline()`, the stored review and the printed PDF read as in 0.1.0.

- Deck replaces the pan-and-zoom canvas and its side panels: the slides under their sections as
  pictures (Slides) or as a list (Titles), with the review applied or as the file is.
- Slide: one slide large, its notes, source line, open questions and faults beside it, and the note
  on one element.
- Review and the check open from the top bar; Read, the link to Read, Save as PDF and Copy outline
  are under Share.
- **A link changes meaning:** `deck.html#<id>` opens Slide on that slide. In 0.1.0 it opened the
  canvas with the slide selected.
- Present started from Deck or Slide follows the review (cut slides skipped, moved slides in their
  new place); started from Read or a link it shows the file. Escape returns to where it started.
- The kit folder gains `AlbertSans.woff2` and `AlbertSans-OFL.txt`, the typeface of the kit's own
  interface. Copy the whole folder. No slide is given that font.
- No screen scrolls sideways.

## 0.1.0 (2026-12-12)

The first version.

- The contract: `data-pres-section`, `data-pres-slide`, `data-pres-status` (`draft`, `approved`),
  `data-pres-notes`, `data-pres-title`, `data-pres-exhibit`, `data-pres-source`,
  `data-pres-question` and `data-pres-bleed` (cut on purpose, so the check does not call it cut off). The kit writes `data-pres-theme` on `<html>`. `window.presCanvas` has
  `version`, `check()`, `review()` and `outline()`.
- The canvas: every slide in its section, the storyline panel, a panel for the selected slide, a
  light and a dark theme.
- The check, with errors and warnings, run on the rendered page each time the deck opens.
- The review as text: a comment or an approval per slide, a comment on one element, a slide removed
  or moved, each previewed while Markers is on.
  A moved slide's line names a slide the review leaves in place (`move before:`, `move after:`), or
  its section (`move into section:`) when none is left there; slides are listed in the order the
  review leaves the deck.
- Present with a presenter window, Read, Save as PDF, and the outline as Markdown.
- `kit/starter.html` and `kit/starter.css`, a blank deck and its stylesheet.
