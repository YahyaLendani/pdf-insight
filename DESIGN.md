---
name: PDF Insight
description: A journal's front matter for one document; a title page to submit a PDF, an article page that reports it.
colors:
  paper: '#f6f1e7'
  page: '#fffdf8'
  ink: '#1b1915'
  ink-2: '#514b42'
  ink-3: '#6b6355'
  hair: '#d8cfbf'
  hair-soft: '#e9e1d2'
  cobalt: '#1d48d8'
  cobalt-deep: '#163bb5'
  cobalt-tint: '#e9eefc'
  coral: '#d9472f'
  coral-text: '#b0381f'
  coral-tint: '#fbe7df'
  code-bg: '#16181d'
  code-ink: '#e8e4da'
  code-muted: '#b8b3a7'
  code-rule: '#2d3038'
typography:
  display:
    fontFamily: "'Sitka Heading', 'Sitka Text', Sitka, Charter, 'Iowan Old Style', 'Noto Serif', Georgia, serif"
    fontSize: '3.25rem'
    fontWeight: 600
    lineHeight: 1.02
    letterSpacing: '-0.02em'
  headline:
    fontFamily: "'Sitka Heading', 'Sitka Text', Sitka, Charter, 'Iowan Old Style', 'Noto Serif', Georgia, serif"
    fontSize: '2.5rem'
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: '-0.015em'
  title:
    fontFamily: "'Sitka Heading', 'Sitka Text', Sitka, Charter, 'Iowan Old Style', 'Noto Serif', Georgia, serif"
    fontSize: '1.625rem'
    fontWeight: 600
    lineHeight: 1.2
  caption:
    fontFamily: "'Sitka Heading', 'Sitka Text', Sitka, Charter, 'Iowan Old Style', 'Noto Serif', Georgia, serif"
    fontSize: '1.125rem'
    fontWeight: 600
    lineHeight: 1.3
  abstract:
    fontFamily: "'Sitka Text', Sitka, Charter, 'Iowan Old Style', 'Noto Serif', Georgia, serif"
    fontSize: '1.3125rem'
    fontWeight: 400
    lineHeight: 1.55
  lede:
    fontFamily: "'Sitka Text', Sitka, Charter, 'Iowan Old Style', 'Noto Serif', Georgia, serif"
    fontSize: '1.1875rem'
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "'Segoe UI', system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif"
    fontSize: '1rem'
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "'Segoe UI', system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif"
    fontSize: '0.8125rem'
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: '0.08em'
  hint:
    fontFamily: "'Segoe UI', system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif"
    fontSize: '0.84375rem'
    fontWeight: 400
    lineHeight: 1.45
  code:
    fontFamily: "'Cascadia Mono', Consolas, 'SFMono-Regular', Menlo, monospace"
    fontSize: '0.84375rem'
    fontWeight: 400
    lineHeight: 1.6
rounded:
  none: '0'
  button: '2px'
spacing:
  gutter: '2rem'
  gutter-narrow: '1rem'
  column-gap: '3.5rem'
  margin-column: '300px'
  section: '1.75rem'
  measure: '1180px'
components:
  button-primary:
    backgroundColor: '{colors.cobalt}'
    textColor: '#ffffff'
    rounded: '{rounded.button}'
    padding: '0 1.1rem'
    height: '2.75rem'
  button-primary-hover:
    backgroundColor: '{colors.cobalt-deep}'
  button-primary-large:
    backgroundColor: '{colors.cobalt}'
    textColor: '#ffffff'
    rounded: '{rounded.button}'
    padding: '0 1.5rem'
    height: '3rem'
  button-secondary:
    backgroundColor: 'transparent'
    textColor: '{colors.ink}'
    rounded: '{rounded.button}'
    padding: '0 1.1rem'
    height: '2.75rem'
  button-text:
    backgroundColor: 'transparent'
    textColor: '{colors.cobalt}'
    padding: '0 0.25rem'
    height: '2.75rem'
  button-text-hover:
    textColor: '{colors.cobalt-deep}'
  dropzone:
    backgroundColor: '{colors.page}'
    textColor: '{colors.ink}'
    rounded: '{rounded.none}'
    padding: '2rem 2.25rem'
  dropzone-active:
    backgroundColor: '{colors.cobalt-tint}'
    textColor: '{colors.cobalt}'
  sheet:
    backgroundColor: '{colors.page}'
    textColor: '{colors.ink}'
    rounded: '{rounded.none}'
    padding: '1.75rem 2rem'
  tab:
    textColor: '{colors.ink-2}'
    typography: '{typography.body}'
    height: '2.75rem'
  tab-active:
    textColor: '{colors.ink}'
  notice:
    backgroundColor: '{colors.cobalt-tint}'
    textColor: '{colors.ink}'
    padding: '0.85rem 1.1rem'
  warning-partial:
    backgroundColor: '{colors.coral-tint}'
    textColor: '{colors.coral-text}'
    padding: '0.75rem 0.9rem'
  json-panel:
    backgroundColor: '{colors.code-bg}'
    textColor: '{colors.code-ink}'
    typography: '{typography.code}'
    padding: '1.1rem 1.1rem 1.3rem'
  select-field:
    backgroundColor: 'transparent'
    textColor: '{colors.ink}'
    rounded: '{rounded.none}'
    height: '2.25rem'
---

# Design System: PDF Insight

## Overview

**Creative North Star: "The Journal Front Matter"**

PDF Insight is set like a journal's front matter for a single document. The empty state is a title page: a serif headline, a one-paragraph lede, and one white page (the drop target) lying on warm paper. Once a file is analysed, the result becomes an article: the document's own title as headline, a byline, an abstract, numbered key points, margin notes for limits, and captioned booktabs tables. The privacy disclosure and local history sit in a margin column beside the work, then follow a finished article as a colophon.

The system is flat, ruled and quiet. Structure comes from hairline and ink rules, type scale and a two-column measure, never from tinted boxes. One accent, cobalt, carries every structural and actionable mark (the running-head rule, numerals, links, the primary button, focus); a second accent, coral, exists only to say "this result is partial" or "check this". Density is that of a well-set report: generous measure for reading text, compact sans for interface chrome.

It refuses the dashboard of tinted cards, chips and per-section colours, and the generic AI look (purple gradients, glass, glow, blobs, sparkles, robots, decorative charts). Progress is honest: real stages set as a table of contents, with a real elapsed timer and no percentages.

**Key Characteristics:**

- Warm paper ground with a single white page surface per state.
- Hairline rules instead of boxes; booktabs tables with 2px ink top and bottom rules.
- Book serif for headings, reading text and numerals; system sans for interface; mono only for JSON and error codes.
- Cobalt is the only structural/action accent; coral is reserved for partial results and items to check.
- Square corners everywhere except a 2px softening on buttons.
- Motion limited to 150-250ms colour and drag-over transitions; all of it collapses under reduced motion.

## Colors

A warm, near-monochrome paper-and-ink palette with one vivid cobalt and one restrained coral.

### Primary

- **Printer's Cobalt** (cobalt): the 4px rule atop the running head, the italic "Insight" in the wordmark, the lines in the wordmark mark and illustration, section labels, key-point and table-caption numerals, source-page references, the current processing stage, links, text buttons, the primary button, the active tab underline, focus outlines, `accent-color` and `caret-color`. Contrast 6.28 on paper, 6.95 on page; white on cobalt 7.07.
- **Deep Cobalt** (cobalt-deep): hover state of the primary and text buttons only (white on it 9.02).
- **Cobalt Wash** (cobalt-tint): the drag-over state of the drop page and the stale-language notice. Never a section background.

### Secondary

- **Correction Coral** (coral): borders only: the partial-result note and the error-boundary sheet. 3.81 on paper, so it is never used for text or for icons that must be read.
- **Coral Ink** (coral-text): text and icons in the coral family: the "Partial result" label, the "Check" (verify) icon, the error-sheet octagon icon. 5.13 on coral-tint, 5.44 on paper.
- **Coral Wash** (coral-tint): the fill of the partial-result note, the only filled note in the system.

### Neutral

- **Warm Paper** (paper): page ground; also `theme-color` and the favicon ground.
- **Page White** (page): the one raised-feeling surface: drop page, file/progress sheet, error sheet, error-boundary sheet.
- **Ink** (ink): body text, headings, 1px structural rules (header bottom, sheet borders, article-head rule, colophon rule, table rules), secondary button border. 15.59 on paper.
- **Ink 2** (ink-2): secondary text: lede, hints, byline, table heads, margin text, inactive tabs. 7.66 on paper.
- **Ink 3** (ink-3): pending processing stages and italic "none" placeholders. 5.27 on paper; the lightest colour allowed for text on paper.
- **Hairline** (hair): margin-column divider, abstract rule, list and detail rows, progress-panel rule, tab hover underline. Decorative only (1.37 on paper).
- **Soft Hairline** (hair-soft): row rules inside tables.
- **Code Ground / Code Ink / Code Muted / Code Rule** (code-bg, code-ink, code-muted, code-rule): the dark JSON viewer only. code-ink 13.99 and code-muted 8.49 on code-bg. On this surface the focus outline lightens to `#a7beff` and secondary buttons take a `#5c606b` border.

### Named Rules

**The One Accent Rule.** Cobalt is the only colour that marks structure or action. If something is clickable, numbered, current or focused, it is cobalt or ink; it is never a new hue.

**The Coral Is A Warning Rule.** Coral appears only for a partial result, an item to check, or an error. Text and icons use coral-text; raw coral is a border colour only.

**The Ink-3 Floor Rule.** No text on paper or page is lighter than ink-3 (5.27:1). Hairline colours never carry text.

## Typography

**Display Font:** Sitka Heading (with Charter, Iowan Old Style, Noto Serif, Georgia, serif)
**Reading Font:** Sitka Text (same fallbacks) for lede, abstract, stages, error message, keywords, AI notice
**Body Font:** Segoe UI (with system-ui, -apple-system, Helvetica Neue, Arial)
**Mono Font:** Cascadia Mono (with Consolas, SFMono-Regular, Menlo)

**Character:** A book serif sets the document's voice (headlines, abstract, numerals); the operating system's sans sets the tool's voice (controls, labels, tables). All stacks are system fonts by the user's choice: no remote font service and no large downloads. Rendering therefore differs per OS (Sitka on Windows, Charter or Iowan on Apple platforms, Noto Serif or Georgia elsewhere); layouts must tolerate that. A self-hosted OFL serif remains an open option, pending the user's permission to add the download.

### Hierarchy

- **Display** (600, 3.25rem, 1.02, -0.02em; 2.25rem under 760px): the title-page headline. A smaller variant (2.125rem / 1.1; 1.75rem narrow) heads the error state.
- **Headline** (600, 2.5rem, 1.08, -0.015em; 1.875rem narrow): the article headline, which is the document's own title.
- **Title** (600, 1.625rem, 1.2; 1.375rem narrow): the file name on the file sheet. Wordmark is 600 1.5625rem/1 with italic 400 "Insight". Margin headings are 600 1.0625rem serif.
- **Caption** (600, 1.125rem, 1.3): numbered table captions ("1. Amounts").
- **Abstract** (400, 1.3125rem, 1.55, max 68ch): the summary paragraph. **Lede** (400, 1.1875rem, 1.5, max 54ch) under the display headline.
- **Body** (400, 1rem, 1.55 sans): interface and list text; key points at 1.03125rem, max 72ch.
- **Label** (600, 0.8125rem, 0.08em, uppercase, cobalt): section headings (Summary, Key points, Entities, Details, Notes, Progress). Each is the section's own heading, never a line above another heading. Table heads use a quieter variant (600, 0.78125rem, 0.04em, uppercase, ink-2); the keywords heading 0.78125rem, 0.06em.
- **Hint** (400, 0.84375rem, 1.45, ink-2): limits, explanations, status lines.
- **Code** (400, 0.84375rem, 1.6 mono): JSON view, JSON file name, error codes.

### Named Rules

**The Two Voices Rule.** Serif speaks for the document (headlines, abstract, numerals, captions, stages); sans speaks for the tool (buttons, tabs, fields, tables, labels). Do not swap them.

**The Tabular Figures Rule.** Every number that may be compared (amounts, dates, pages, elapsed time, file size, stage counters) uses `tabular-nums`, and `lining-nums` where serif numerals sit beside text.

## Layout

A centred measure of `min(1180px, 100% - 2 × gutter)` with gutter 2rem (1rem under 760px). The running head is a flex row (wordmark left, language settings right) between a 4px cobalt top rule and a 1px ink bottom rule.

The main layout is a two-column grid: the work column (`minmax(0, 1fr)`) and a 300px margin column separated by a 3.5rem gap, the margin carrying a 1px hairline left rule and 1.75rem inner padding. Vertical padding 2.75rem top, 4.5rem bottom.

When a result is shown, the layout becomes single-column at full measure and the margin moves below it as a colophon: a two-column grid (privacy | history) under a 1px ink rule. The result's overview is itself a grid of the same proportions (`1fr | 300px`, 3.5rem gap): abstract, key points and entities on the left; notes (warnings) and document details in the margin; the two tables span full width below in a `1.15fr | 1fr` pair with a 3rem gap; the AI notice closes the article under an ink rule.

Section rhythm is about 1.75rem between margin sections and 1.9rem below the abstract; lists breathe at 0.35-0.5rem per row.

**Responsive (recompose, don't shrink):**

- **≤960px:** layout gap 2.5rem; the drop page stacks (illustration above text, max 260px wide).
- **≤760px:** gutter 1rem; the header stacks with settings in a two-column grid and hint left-aligned; everything becomes one column, the margin moves under the work with a 1px ink top rule; notes come before the abstract; tables stack and scroll horizontally inside their region (min 30rem); entities stack; primary buttons on the drop page and sheet go full width; display, headline, title and abstract step down.
- **pointer: coarse:** buttons, tabs, selects and checkbox rows keep a 2.75rem (44px) minimum height (they already default to it).

## Elevation & Depth

The system is flat. Depth is tonal and ruled: the white page surface sits on warm paper with a 1px ink border, and nothing casts a shadow. The only `box-shadow` in the build is an inset 1px cobalt line that doubles the drop page's border while a file is dragged over it; it is a stroke, not elevation. Motion supplies the one sense of lift: the illustrated page rises 5px and tilts -1.5deg on drag-over (250ms, `cubic-bezier(0.16, 1, 0.3, 1)`), disabled under `prefers-reduced-motion`.

### Shadow Vocabulary

- **Drag-over stroke** (`box-shadow: inset 0 0 0 1px var(--cobalt)`): only on the active drop page.

### Named Rules

**The Paper Doesn't Float Rule.** No drop shadows, glows or blurs. A surface is distinguished by its fill (page on paper) and its rule, never by lift.

## Shapes

Square corners. Surfaces, notes, tables, selects and the JSON viewer are all 0 radius; buttons alone take a barely-there 2px. Form is drawn with rules: 1px ink for structure, 1px hairline for subdivision, 2px ink for booktabs top and bottom, 1.5px dotted leaders in the processing table of contents, and a 3px underline (offset 10px) for the active tab. Selects are an underline only (1px ink bottom border, inline SVG chevron). The page illustration and wordmark mark share one silhouette: a sheet with a folded top-right corner, drawn in 1.6px ink strokes with cobalt text lines.

## Components

### Buttons

Printed and decisive: solid cobalt for the one primary action, ink outline for the rest, underlined cobalt text for quiet navigation.

- **Shape:** nearly square (2px radius), min height 2.75rem, padding 0 1.1rem, sans 600 0.9375rem.
- **Primary:** cobalt fill, white text; hover cobalt-deep. Large variant (3rem, 0 1.5rem, 1rem text) on the drop page. One primary per state.
- **Secondary:** transparent with 1px ink border; hover a 6% ink wash. Used for Cancel and Reanalyze.
- **Text:** cobalt, 1px underline offset 4px; hover cobalt-deep with a 2px underline. Used for "New document", "Choose another", history Open/Delete.
- **Code:** on the dark JSON toolbar, white text with a `#5c606b` border; hover 8% white wash.
- **Focus / Disabled:** 2px cobalt outline offset 2px (lightened to `#a7beff` on the code surface); disabled at 50% opacity. Transitions 150ms ease-out on colour only.

### Inputs / Fields

- **Select (language settings):** an underlined field: no box, 1px ink bottom border (cobalt on hover), 600 0.875rem ink, chevron at right, min height 2.25rem; label in 0.84375rem ink-2 beside it (stacked above under 760px).
- **Checkbox (history toggle):** native checkbox at 1.15rem tinted by `accent-color: cobalt`, in a 2.75rem-high row.

### Navigation

- **Running head:** wordmark (folded-sheet mark + serif "PDF _Insight_") left, settings right, cobalt 4px top rule, ink 1px bottom rule. Stacks under 760px.
- **Tabs (Overview / JSON):** sans 600 0.9375rem text with no box; inactive ink-2; hover ink with a hairline underline; active ink with a 3px cobalt underline offset 10px.

### Title Page / Drop Page (signature)

A white page (1px ink border, 2rem 2.25rem padding) laid out as a `260px | 1fr` grid: a decorative SVG of a page resolving into labelled report sections (Summary, Amounts, Dates, in the current UI language) on the left; the drop sentence in reading serif, the large primary button, and the size limit hint on the right. **Drag-over:** cobalt-tint fill, cobalt border doubled by the inset stroke, the sentence turns cobalt 600, and the illustrated page lifts. The illustration is `aria-hidden`; its text lines use the literal `#c9bfad`.

### File Sheet and Processing Table of Contents (signature)

The file sheet is a white page (1.75rem 2rem padding): serif file name, a definition row of size and pages (tabular, 600), then the progress panel under a hairline. Progress is set as a table of contents: numbered stages (counter numerals in sans 600) in reading serif, a dotted leader (`1.5px dotted #b6ab97`), and a status word at the right. Pending stages are ink-3, done stages ink with the word "done", the current stage ink 600 with its numeral and "in progress" in cobalt. Below: the real elapsed seconds (tabular) and a secondary Cancel button. There are no percentages and no bars.

### Article Head

Headline (the document's own title) and byline (file name · type · date, separated by middle dots) on the left; at right, the completion status line, then the tabs and the "New document" text button. Closed by a 1px ink rule. A stale-language notice, when needed, is a cobalt-tint band with a 1px cobalt border, message plus secondary Reanalyze button.

### Abstract, Key Points and Entities

- **Abstract:** cobalt label, the summary in reading serif 1.3125rem (max 68ch), then keywords as an inline italic serif list separated by semicolons; closed by a hairline.
- **Key points:** an ordered list with serif cobalt numerals ("1.") in a 2.1rem hanging column. The numbers are for reference only; they never imply that an AI-generated point was verified.
- **Entities:** organizations and people side by side (stacked under 760px), each a small ink-2 sub-heading over a plain list; empty lists read "none" in italic ink-3.

### Tables (booktabs)

Captioned with a serif numeral counter ("1. Amounts", "2. Dates") where the numeral is cobalt. 2px ink top and bottom rules, 1px ink under the head row, soft hairlines between rows, no vertical rules or fills. Head cells: sans uppercase 0.78125rem ink-2. Amounts are right-aligned, tabular and lining, weight 600; dates are tabular and unbroken. The page column is right-aligned and holds a plain-text reference ("p. 2" / "s. 2"), set in cobalt 600, not a link; a missing page shows an en dash. Tables scroll horizontally inside a focusable region on narrow screens.

### Notes (warnings)

Margin notes sorted by severity, each separated by a hairline, with a 17px stroke icon (inline SVG, 1.75 stroke, currentColor) and a 600 label.

- **Partial** (octagon icon): the only filled note: coral-tint fill, 1px coral border, coral-text label, page list in ink.
- **Check / verify** (magnifier icon): unfilled; only the icon takes coral-text.
- **Note** (info icon): unfilled, label ink-2 at 400.
  Page lists stay ink-2 and do not wrap.

### Details

A definition list in the margin: 7rem label column (ink-2, 0.8125rem) and value column (0.875rem, tabular), each row under a hairline.

### JSON Viewer

A dark slab (code-bg, code-ink) directly below the tabs: a toolbar with the mono file name (code-muted, ellipsised), Copy/Download code buttons and a status line (`#a6e3c4`), separated by a code-rule line; then the `pre` view in mono 0.84375rem/1.6, tab size 2, max height 70vh with its own scroll. No syntax colouring.

### Error Sheet

A small display headline over a white sheet: a coral-text octagon icon beside the message in reading serif 1.125rem, an optional retry-after hint, the error code in mono hint, then primary Retry and text "Choose another". The React error-boundary fallback uses the same sheet with a coral border.

### Margin: Privacy and History

Margin text is sans 0.875rem ink-2 under serif 600 1.0625rem headings. Privacy is always shown in full. History is a checkbox toggle (off by default), a hint, and a hairline-ruled list of entries: file name in ink 600, then Open/Delete text buttons.

### AI Notice

Closes every article: an info icon and a reading-serif 0.875rem ink-2 sentence under a 1px ink rule, spanning the full width.

## Do's and Don'ts

### Do:

- **Do** keep the ground paper (#f6f1e7) and give each state at most one page-white surface with a 1px ink border.
- **Do** divide content with rules (1px ink for structure, 1px hairline for subdivision, 2px ink for table bounds) rather than fills.
- **Do** keep cobalt as the only accent for structure and action, and keep coral for partial results, items to check and errors.
- **Do** set reading text and numerals in the serif stack and interface text in the sans stack, using system fonts only.
- **Do** use tabular figures for every comparable number and right-align amounts and page references.
- **Do** show only real state: real stages, real elapsed time, real coverage and warnings.
- **Do** keep text at ink-3 (5.27:1) or darker on paper, with a 2px cobalt focus outline and 44px targets on touch screens.
- **Do** recompose at 960px and 760px instead of shrinking the desktop layout.

### Don't:

- **Don't** put cards inside cards or tint sections into a dashboard of boxes.
- **Don't** use pills, chips or tag badges; keywords are an inline semicolon list.
- **Don't** use gradients, glass, glow, blobs, drop shadows or per-section colours.
- **Don't** use sparkles, robots, decorative charts or any AI iconography.
- **Don't** use checkmarks or any mark that implies an AI-extracted fact was verified; key-point numbers are references only.
- **Don't** invent progress percentages, metrics, counts or capabilities.
- **Don't** add motion beyond short colour transitions and the drag-over lift, and keep all of it inside the reduced-motion override.
- **Don't** load remote font services or large font downloads.
