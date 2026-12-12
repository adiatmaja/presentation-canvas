# Why people pay for presentation software, and what of it the kit must have

Fetched 2026-12-12, for the owner's request "re check what core features it must have. compare it
with other project that has the same function and even paid ones. why did users willing to pay. for
what feature?". The open tools are compared in `similar-tools.md`; this file is about the paid ones.

- **Answer**: people do not pay for making slides. Making, presenting and exporting a deck is free
  in Google Slides, PowerPoint on the web, Gamma and Pitch. They pay for five things around the
  slides, ranked below by how many vendors put the feature behind payment (a feature that is free
  cannot be what is paid for).
- **1. The deck written for them (AI).** Every vendor meters it: Gamma's plans differ mainly by AI
  allowance, Pitch sells AI credits, Microsoft puts Copilot in the paid plans, Beautiful.ai leads
  its only plans with "Unlimited AI content generation".
- **2. A deck that looks like their company and not like the vendor.** Removing the vendor's mark
  (Gamma Plus), "Custom branding" (Gamma Pro), custom fonts and unbranded PDF and PowerPoint exports
  (Pitch Plus), a custom theme builder, branded themes and "brand guardrails" (Beautiful.ai), brand
  kits and templates (what G2 reviewers name first about Canva).
- **3. Slides that lay themselves out.** Beautiful.ai has no free plan and sells "Smart Slide
  auto-design features" and "Over 300 Smart Slide layouts"; reviewers of Canva and PowerPoint name
  templates before anything else.
- **4. Knowing who read it.** Links that "track visits, slide views, and time spent on slide"
  (Pitch Team), "Detailed analytics & advanced sharing" (Gamma Pro), "Viewer and slide analytics"
  (Beautiful.ai Team).
- **5. A team working in one place.** Live editing together, a central slide and template library,
  "Version control & locked slides" (Beautiful.ai Team), teamspaces (Pitch Team). Google Slides
  gives live editing away, and reviewers name it as the reason they use it.
- **What PowerPoint itself is paid for**: the desktop apps and Copilot; the web version is free.
  Reviewers value that it works offline, that everyone can open the file ("compatibility is
  unbeatable"), and the depth of control over design and animation. They dislike how much there is
  to tweak and how clumsy working together is.
- **Where the kit stands**:

  | What is paid for | In the kit | How |
  |---|---|---|
  | The deck written for them | Yes, by design | The owner's coding agent writes the page; the kit's rules and check are what make that reliable |
  | Own brand, no vendor mark | Yes | The slides are the project's own stylesheet and fonts; the kit puts nothing on a slide or in the PDF |
  | Slides that lay themselves out | **Partly; a gap in the first design** | The check is the guardrail (cut-off content, text size, typefaces, a title that moves). The first design shipped no layout at all, so an agent with only the kit started every deck from nothing. Added: a starter stylesheet with the base layouts |
  | Offline, opens anywhere | Yes | One page opened from a file; this is what Google Slides is most faulted for |
  | A link to send | **A gap in the first design** | A sent link opened the owner's review canvas. Added: a reading view (`#read`), the slides stacked down one page |
  | An editable PowerPoint file | No | The one thing people pay for that a file-only kit cannot do; Pitch charges for it. Open for the owner |
  | Knowing who read it | No | Needs a server that records visits. Out of scope for a page opened from a file |
  | Live editing together, a shared library | No | The review as text and the project's own version history stand in for it; two people cannot edit at once |
  | Animation and transitions | No | Praised in PowerPoint, but the owner's own rule is that a slide survives as a still |

- **What the research changed in the design**: a reading view, a starter stylesheet, and two keys
  presenters expect (a number and Enter to jump, `B` to blank the screen) were added. Nothing was
  removed. The `.pptx` question stays open, with more weight: it is the only paid feature the
  owner's recipients may depend on.
- **Thin**: prices and plan contents are each vendor's own page on one day. Why people pay is read
  from what vendors gate and from one G2 editor's summary of reviews, not from a survey of buyers.
  Canva's and Prezi's own pricing pages could not be read (rows below). Keynote, Tome, Plus AI and
  DocSend were not fetched. No figure was found for how many buyers pay for which reason.

| URL | Fetched | HTTP | Quoted line(s) | Used for | Verdict |
|---|---|---|---|---|---|
| https://gamma.app/pricing (read from the Wayback copy of 2026-12-07; the live page answered 403) | 2026-12-12 | 200, 851.757 B | Free: "Create up to 10 slides per prompt" · "Import from PDF & PPTX" · "Export to PDF, PPTX, PNG & Google Slides" · Plus: "For extra AI power and removing Gamma branding" · Pro: "Custom branding" · "Detailed analytics & advanced sharing" · "Publish up to 10 custom domains" · Ultra: "For 20× more AI usage and unlocking access to the most advanced models" | What Gamma gives away and what it gates | SAYS IT (prices not on the lines read) |
| https://gamma.app/insights/why-were-evolving-our-pricing-model-at-gamma (Wayback copy of 2025-10-12; live 403) | 2026-12-12 | 200, 197.926 B | "credits map directly to AI costs: more expensive AI actions require more credits" · "Our Plus and Pro plans will come with access to all the standard features… along with replenishable credits to access our premium features." | That Gamma's paid tiers are mainly an AI allowance | SAYS IT |
| https://pitch.com/pricing | 2026-12-12 | 200, 709.005 B | Free, €0: "Unlimited presentations" · "Custom templates" · "Create & edit via MCP" · Plus, €10 a month: "Custom fonts" · "PowerPoint exports: Export presentations as PPTX files, with no added Pitch branding" · Team, €15: "Create links that let you track visits, slide views, and time spent on slide" · "3 teamspaces" · Business, €20: "Create, edit, and analyze decks in bulk via MCP, or automate workflows with our API." · table: PDF exports "Branded" on Free, "Unbranded" on paid | What Pitch gates: own fonts, unbranded and PowerPoint export, tracked links, team spaces | SAYS IT |
| https://www.beautiful.ai/pricing | 2026-12-12 | 200, 454.171 B | "14-day free trial of Pro or Team" (no free plan) · Pro, $14.50: "Unlimited AI content generation" · "Smart Slide auto-design features" · "Over 300 Smart Slide layouts" · "Custom theme builder" · Teams, $50 or $40: "Real-time, live collaborative editing" · "Centralized slide & template library" · "Version control & locked slides" · "Viewer and slide analytics" · Enterprise: "Configurable brand guardrails" | A vendor with no free plan: what it believes is worth paying for | SAYS IT |
| https://support.microsoft.com/en-us/topic/7c813f33-d3bf-4e5b-9b92-dcab8ae910d2 | 2026-12-12 | 200, 115.359 B | "only the free web versions of Word, Excel, and PowerPoint are available to you" · "Both these subscriptions include the desktop versions of apps like Word, Excel, PowerPoint, and Outlook which you can install on a PC or Mac." · "the latest AI-powered features, such as Copilot in Word, Excel, PowerPoint, Outlook, and Designer" | What PowerPoint's payment unlocks: the desktop apps and Copilot | SAYS IT |
| https://learn.g2.com/best-presentation-software (a G2 editor's picks, quoting G2 reviews) | 2026-12-12 | 200, 238.694 B | PowerPoint: "compatibility is unbeatable" · "I can work on the app offline" · "Most of the people I work with already use Microsoft tools, so sharing and presenting files is usually straightforward." · dislike: "It can feel overwhelming at times" · "Collaboration is a bit clunky compared to tools like Google Slides." · Google Slides: "Real-time collaboration is a game-changer for me." · dislike: "Working offline can be a hassle." · Canva: "brand kits… G2 reviewers often highlight" · dislike: "Some elements and templates require me to have Canva Pro" | What users value and fault in the three most used tools | PARTLY (one editor's selection of reviews, not G2's counts) |
| https://www.canva.com/pricing/ | 2026-12-12 | 403 | (not read) Tried: the page with a browser User-Agent, 403; the Wayback copy of 2026-12-12, which holds Canva's own block page; a second Wayback copy, 429. A search result gave "US$144 /year" for Pro and Brand Kits, Magic Resize and the background remover as Pro features | What Canva gates | UNVERIFIED (three attempts named; the figures are a search snippet) |
| https://prezi.com/pricing/ | 2026-12-12 | 200, 219.286 B | (plans are drawn by script; the page and its Wayback copy of 2026-12-11 hold only "Start your 14-day FREE trial today") | What Prezi gates | UNVERIFIED (live page and one Wayback copy read; no plan text in either) |
