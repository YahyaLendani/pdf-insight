# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences, weighted equally:

- **Evaluators** opening the reviewer preset (`?ui=pl&output=document`) to judge whether this is a trustworthy, well-made tool. They usually try one or two documents in a single sitting and read the result closely.
- **Document users** who need to understand a business PDF quickly (an invoice, contract, offer or report, in Polish or English) and take its key facts away as structured data.

Desktop is the primary context when trade-offs arise; on mobile the app must stay fully usable with its own composition.

## Product Purpose

Upload a PDF and get a 3–5 sentence summary, key points, and structured data (document details, people and organizations, amounts, dates, keywords) that can be copied or downloaded as JSON. Success means the reader understands the document faster and can trust what the result does and does not claim.

## Positioning

The PDF never leaves the browser: text is extracted locally and only page text, plus images of pages without a text layer, goes to the analysis API. Every result is validated against one shared schema before it is shown. The app states its limits openly: coverage, pages not analyzed, scanned pages read visually, amounts not found verbatim, and instruction-like text excluded.

## Operating Context

- Static frontend on GitHub Pages under `/pdf-insight/` (custom domain `yahyalendani.me`); a Cloudflare Worker calls Gemini and stores nothing.
- English and Polish interfaces; the analysis can be written in English or in the document's language.
- Optional local history stores up to 10 validated results in the browser, and is off by default.
- Typical inputs: invoices, contracts, offers and reports, including scans.

## Capabilities and Constraints

- PDF only, up to 10 MB; file selection and drag-and-drop; progress stages with a real elapsed timer; cancellation, errors and retry.
- Results: summary, key points, document details, entities, amounts and dates with source pages, keywords, warnings, JSON copy and download.
- The API accepts only the two production origins. Backend, schema, prompts, limits and CORS are outside the scope of presentation work.
- No invented progress percentages, metrics or capabilities.

## Brand Commitments

- Name: **PDF Insight**.
- The user's visual constraints for the current redesign: a warm paper-like background, dark ink text, a vivid cobalt accent with an optional restrained coral or warm-yellow second accent, and an editorial workspace for documents. No purple gradients, glass, glow, blobs, decorative charts, AI sparkles or robots, and no marketing copy.

## Evidence on Hand

- Synthetic fixtures for demonstrations: an English invoice (`invoice-en.pdf`) and a Polish monthly report, plus verification records in `docs/VERIFICATION.md`.
- No customers, testimonials or usage metrics exist; none may be invented.

## Product Principles

1. Honest by default: show what was analyzed, what was not, and what needs checking. Never imply that AI-extracted facts were verified.
2. Privacy is part of the product and is always disclosed in full.
3. The document leads: the result reads like a well-made report, not a dashboard.
4. Every state is real: progress, errors and history reflect the actual application state.

## Accessibility & Inclusion

Full keyboard operation with visible focus, managed focus after phase changes, reduced-motion support, 44 px touch targets on touch screens, WCAG AA contrast, and complete Polish typography (ą ć ę ł ń ó ś ź ż).
