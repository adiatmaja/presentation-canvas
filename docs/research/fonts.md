# Fonts for the prototype board

Fetched 2026-12-12 for the interface prototype (`docs/design/prototype/`). The board makes no
network request, so the face its controls use is a `woff2` file in `docs/design/prototype/fonts/`
with its licence text beside it.

- **File**: the Latin subset Google Fonts serves to a current Chrome, copied unchanged, one variable
  file covering weights 400 to 600.
- **Licence**: SIL Open Font License 1.1 (the `license: "OFL"` field of its `METADATA.pb` in the
  google/fonts repository, and the text of its `OFL.txt`, which sits beside the font).
- **Which face**: Albert Sans, the face of styling F, which the owner picked for the interface
  (2026-12-13). The faces of the stylings not picked were removed with their frames. The kit ships
  this one file when the interface is built, unless the owner says otherwise.

| URL | Fetched | HTTP | Quoted line(s) | Used for | Verdict |
|---|---|---|---|---|---|
| <https://fonts.googleapis.com/css2?family=Albert+Sans:wght@400;500;600&display=swap> and <https://raw.githubusercontent.com/google/fonts/main/ofl/albertsans/OFL.txt> | 2026-12-12 | 200, 200 | "Copyright 2021 The Albert Sans Project Authors (https://github.com/usted/Albert-Sans)"; `license: "OFL"` | `fonts/AlbertSans.woff2` (variable), every word of the interface | SAYS IT |
