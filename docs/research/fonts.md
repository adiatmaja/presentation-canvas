# Fonts for the prototype board's stylings

Fetched 2026-12-12 for the component stylings F, G, H, J and K of the interface prototype
(`docs/design/prototype/`). The board makes no network request, so each face a styling needs is a
`woff2` file in `docs/design/prototype/fonts/` with its licence text beside it. Styling H uses the
system face and ships no file.

- **Files**: the Latin subset Google Fonts serves to a current Chrome, copied unchanged, each one
  variable file covering weights 400 to 600.
- **Licence**: every face is under the SIL Open Font License 1.1 (the `license: "OFL"` field of
  its `METADATA.pb` in the google/fonts repository, and the text of its `OFL.txt`, which sits
  beside the font). IBM Plex Sans reserves the font name "Plex"; the file is served unchanged.
- **Which styling needs which**: F Albert Sans, G Google Sans Flex, J Archivo, K IBM Plex Sans.
  The faces of the rejected looks D and E (Geist Pixel, IBM Plex Mono, Anton) and Inter, which no
  styling uses any more, were removed. If the owner picks a styling, the kit would have to ship its
  face: that is the owner's decision.

| URL | Fetched | HTTP | Quoted line(s) | Used for | Verdict |
|---|---|---|---|---|---|
| <https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600&display=swap> and <https://raw.githubusercontent.com/google/fonts/main/ofl/archivo/OFL.txt> | 2026-12-12 | 200, 200 | "Copyright 2020 The Archivo Project Authors (https://github.com/Omnibus-Type/Archivo)"; `license: "OFL"` | `fonts/Archivo.woff2` (variable), styling J, every word | SAYS IT |
| <https://fonts.googleapis.com/css2?family=Albert+Sans:wght@400;500;600&display=swap> and <https://raw.githubusercontent.com/google/fonts/main/ofl/albertsans/OFL.txt> | 2026-12-12 | 200, 200 | "Copyright 2021 The Albert Sans Project Authors (https://github.com/usted/Albert-Sans)"; `license: "OFL"` | `fonts/AlbertSans.woff2` (variable), styling F, every word | SAYS IT |
| <https://fonts.googleapis.com/css2?family=Google+Sans+Flex:wght,ROND@400..600,0..100&display=swap>, <https://raw.githubusercontent.com/google/fonts/main/ofl/googlesansflex/OFL.txt> and <https://raw.githubusercontent.com/google/fonts/main/ofl/googlesansflex/METADATA.pb> | 2026-12-12 | 200, 200, 200 | "Copyright 2015 The Google Sans Flex Authors (https://github.com/googlefonts/googlesans-flex)"; METADATA.pb `license: "OFL"`, axes ROND, opsz, slnt, wdth, wght | `fonts/GoogleSansFlex.woff2` (variable, weights 400 to 600 and roundness 0 to 100; 50.120 B), styling G, every word | SAYS IT |
| <https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400..600&display=swap>, <https://raw.githubusercontent.com/google/fonts/main/ofl/ibmplexsans/OFL.txt> and its `METADATA.pb` | 2026-12-12 | 200, 200, 200 | "Copyright © 2017 IBM Corp. with Reserved Font Name "Plex""; METADATA.pb `license: "OFL"` | `fonts/IBMPlexSans.woff2` (variable, weights 400 to 600; 45.712 B), styling K, every word | SAYS IT |
