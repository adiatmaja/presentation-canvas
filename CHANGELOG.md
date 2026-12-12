# Changelog

Versions follow [Semantic Versioning](https://semver.org/). The public interface is the attribute
contract in [`kit/README.md`](kit/README.md); every change to it gets a line here.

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
