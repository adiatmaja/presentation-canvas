# Fonts for the prototype board's looks

Fetched 2026-12-12 for the three looks D, E and F of the interface prototype
(`docs/design/prototype/`), each built on a page world of the owner's design reference. Those worlds
load their faces from Google Fonts; the board makes no network request, so each face it needs is a
`woff2` file in `docs/design/prototype/fonts/` with its licence text beside it.

- **Files**: the Latin subset Google Fonts serves to a current Chrome, copied unchanged. Inter,
  Archivo and Albert Sans come as one variable file covering weights 400 to 600; the other faces as
  one file per weight.
- **Licence**: every face is under the SIL Open Font License 1.1 (the `license: "OFL"` field of
  its `METADATA.pb` in the google/fonts repository, and the text of its `OFL.txt`, which sits
  beside the font). IBM Plex Mono reserves the font name "Plex".
- **Which look needs which**: D Geist Pixel, IBM Plex Mono, Inter; E Anton, Archivo; F Albert Sans.
  If the owner picks a look, the kit would have to ship its faces: that is the owner's decision.

| URL | Fetched | HTTP | Quoted line(s) | Used for | Verdict |
|---|---|---|---|---|---|
| <https://fonts.googleapis.com/css2?family=Geist+Pixel&display=swap> and <https://raw.githubusercontent.com/google/fonts/main/ofl/geistpixel/OFL.txt> | 2026-12-12 | 200, 200 | "Copyright 2026 The Geist Project Authors (https://github.com/vercel/geist-font)"; METADATA.pb `license: "OFL"` | `fonts/GeistPixel-Regular.woff2` (16.736 B), look D display | SAYS IT |
| <https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&display=swap> and <https://raw.githubusercontent.com/google/fonts/main/ofl/ibmplexmono/OFL.txt> | 2026-12-12 | 200, 200 | "Copyright © 2017 IBM Corp. with Reserved Font Name "Plex""; `license: "OFL"` | `fonts/IBMPlexMono-Regular.woff2`, `-Medium.woff2`, look D controls and states | SAYS IT |
| <https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap> and <https://raw.githubusercontent.com/google/fonts/main/ofl/inter/OFL.txt> | 2026-12-12 | 200, 200 | "Copyright 2020 The Inter Project Authors (https://github.com/rsms/inter)"; `license: "OFL"` | `fonts/Inter.woff2` (variable), look D slide titles | SAYS IT |
| <https://fonts.googleapis.com/css2?family=Anton&display=swap> and <https://raw.githubusercontent.com/google/fonts/main/ofl/anton/OFL.txt> | 2026-12-12 | 200, 200 | "Copyright 2020 The Anton Project Authors (https://github.com/googlefonts/AntonFont.git)"; `license: "OFL"` | `fonts/Anton-Regular.woff2`, look E display | SAYS IT |
| <https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600&display=swap> and <https://raw.githubusercontent.com/google/fonts/main/ofl/archivo/OFL.txt> | 2026-12-12 | 200, 200 | "Copyright 2020 The Archivo Project Authors (https://github.com/Omnibus-Type/Archivo)"; `license: "OFL"` | `fonts/Archivo.woff2` (variable), look E text and controls | SAYS IT |
| <https://fonts.googleapis.com/css2?family=Albert+Sans:wght@400;500;600&display=swap> and <https://raw.githubusercontent.com/google/fonts/main/ofl/albertsans/OFL.txt> | 2026-12-12 | 200, 200 | "Copyright 2021 The Albert Sans Project Authors (https://github.com/usted/Albert-Sans)"; `license: "OFL"` | `fonts/AlbertSans.woff2` (variable), look F, every word | SAYS IT |
| <https://fonts.googleapis.com/css2?family=Google+Sans+Flex:wght,ROND@400..600,0..100&display=swap>, <https://raw.githubusercontent.com/google/fonts/main/ofl/googlesansflex/OFL.txt> and <https://raw.githubusercontent.com/google/fonts/main/ofl/googlesansflex/METADATA.pb> | 2026-12-12 | 200, 200, 200 | "Copyright 2015 The Google Sans Flex Authors (https://github.com/googlefonts/googlesans-flex)"; METADATA.pb `license: "OFL"`, axes ROND, opsz, slnt, wdth, wght | `fonts/GoogleSansFlex.woff2` (variable, weights 400 to 600 and roundness 0 to 100; 50.120 B), styling G, every word | SAYS IT |
| <https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400..600&display=swap>, <https://raw.githubusercontent.com/google/fonts/main/ofl/ibmplexsans/OFL.txt> and its `METADATA.pb` | 2026-12-12 | 200, 200, 200 | "Copyright © 2017 IBM Corp. with Reserved Font Name "Plex""; METADATA.pb `license: "OFL"` | `fonts/IBMPlexSans.woff2` (variable, weights 400 to 600; 45.712 B), styling K, every word | SAYS IT |
