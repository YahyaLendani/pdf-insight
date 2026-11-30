# AI log

## Tools actually used

- **Claude Code**, running the Claude Opus 5.5 model in the Claude desktop app's Code tab. It wrote the code, tests, configuration and documentation, and ran every command below.
- From that session:
  - shell: npm, Vitest, ESLint, Prettier, `tsc`, Vite, `wrangler` (deploy, `secret`, `tail`), `gh` (repository, variable and Pages setup), `curl`, and Python with `fpdf` to generate a synthetic test invoice
  - web search and page fetching, to check the current Gemini, pdf.js, Vite and Cloudflare documentation and the Gemini API terms
  - the desktop app's built-in browser pane, for local and deployed browser tests and the screenshot
- No other AI tools were used. The model behind the product is Google Gemini (`gemini-3.5-flash-lite`), called by the Worker at runtime.

## Important prompts actually given

These are the project owner's instructions to the coding assistant, in short excerpts.

1. **Build prompt and first instruction:** an English build prompt, the employer's brief and the sample contract, plus: "Follow the build prompt. Maintain a checklist mapping every mandatory requirement to its implementation and verification evidence. Finish the required functionality before optional enhancements. Before declaring completion, test the deployed application with the supplied PDF and a different PDF, validate the downloaded JSON, and report every failed or unverified requirement honestly."
2. **Continuation with a live-integration plan:** "Stop cosmetic changes until the live integration is verified." This was followed by seven steps:
   - verify the Gemini endpoint, structured output, image input and thinking settings against current official documentation
   - check Google's EEA terms and correct the privacy notice, without enabling billing
   - run a minimal live request, then text plus an image, through the real Worker handler
   - run the supplied PDF through the real model and check the injection, page 11 and JSON validity
   - verify the domain, redirect, base path, pdf.js worker asset and CORS while preserving the portfolio site and DNS
   - test the deployed site from a fresh browser
   - write the docs from evidence
3. **Setup decisions the assistant asked about.** Answers: use the workers.dev subdomain `yahyalendani`; "Billing is linked" for the Gemini project; create and push the public repository `pdf-insight`.

## AI mistakes and how they were caught

Each mistake was made by the coding assistant (me) and found by a test, a typecheck, a live run or a review.

| Mistake                                                                                                                                | How it was caught                                                                                                                | Fix and verification                                                                                                                                                |
| -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Used pdf.js options and methods from older versions (`isEvalSupported`, `doc.destroy()`) that the installed pdfjs-dist 6 no longer has | `tsc` against the installed package types (TS2353, TS2339)                                                                       | Removed the option and switched to `doc.loadingTask.destroy()`; typecheck passes                                                                                    |
| A scripted edit wrote the Unicode-space character class in `worker/src/grounding.ts` (`[   ]`) with broken escapes                     | Inspecting the written line (`sed … \| cat -A`) and lint                                                                         | Rewrote the line; lint and the grounding tests pass                                                                                                                 |
| The first header/footer removal could have deleted repeated substantive lines, such as an amount printed on every page                 | Self-review against the brief's "do not erase repeated amounts" rule                                                             | Limited removal to exact duplicates in the first or last two lines of at least 60% of pages, keeping the first occurrence. A unit test keeps a repeated amount.     |
| `.gitignore` re-allowed `.env.example` before the ignore rules, so the negation had no effect                                          | `git check-ignore` / `git status` showed the example files as ignored                                                            | Moved the negations last                                                                                                                                            |
| Files written with Python had CRLF line endings and failed Prettier                                                                    | `npm run format:check`                                                                                                           | Rewrote them with LF; the check passes                                                                                                                              |
| First chose `gemini-2.5-flash` from memory; the current documentation showed it is scheduled to be rerouted on 2026-12-01              | Documentation check                                                                                                              | Switched to a current model                                                                                                                                         |
| Copied every Zod array limit (`maxItems` 100–200) into the provider JSON schema                                                        | **Live test only:** Gemini returned 400 "too many states for serving". On 3.8 Flash the same schema showed up as 503s and hangs. | Kept only small caps in the provider schema (Zod still enforces all limits). Added a unit test that fails if any `maxItems` is above 7. Live runs then succeeded.   |
| Kept `gemini-3.8-flash` as the default without a live run                                                                              | Live runs through the deployed Worker, with upstream statuses read from `wrangler tail` (logging added for this)                 | Every request failed with 503 or a 45 s timeout. Switched to `gemini-3.5-flash-lite`, which passed every live test.                                                 |
| The amount-grounding check flagged a correct 295,200 PLN on page 4, because the PDF text layer splits it as `295\n200,00 zł`           | A live sample run (`AMOUNT_NOT_LOCATED_IN_TEXT [4]`)                                                                             | The check now also searches a line-joined variant. Tests cover the split case and the "do not match inside a longer number" case. The live rerun showed no warning. |
| A config comment claimed latency "well under 30 s" before anything had been measured                                                   | Review during live verification                                                                                                  | Replaced it with the measured values and a pointer to `docs/VERIFICATION.md`                                                                                        |
| The privacy notice did not reflect Gemini's paid-tier terms                                                                            | Review of the Gemini API terms (only Paid Services are allowed for EEA users)                                                    | Rewrote the English and Polish notices (paid tier, no product-improvement use, up to 55 days of abuse-monitoring retention)                                         |

| Reported a false model bug: I called the sample result's `2014-01-01` (page 9) an invented date made from a bare year, without checking the source text | The project owner pointed out that page 9 reads "Migracja obejmie dane od 1 stycznia 2014 r." | Checked the page 9 text layer: the date is printed. Withdrew the claim in `docs/VERIFICATION.md`. Added a synthetic bare-year live check (`scripts/fixtures/bare-year-request.json`); 4 of 4 runs produced no invented dates. |
| Treated labelled share capital and a missing optional price as extraction defects, although our own prompt asks for a selective extraction | The project owner's review | Rechecked `worker/src/prompt.ts` (important amounts, at most about 40; share capital "only with that context") and reclassified both as expected behaviour |
| Focus dropped to `<body>` whenever a phase change removed the focused button (after choosing a file, "Choose another file", "New document") | Keyboard-only pass on the deployed site | Added `useRestoreLostFocus` (`src/lib/focus.ts`) and render tests; re-ran the keyboard pass on the redeployed site and focus now follows each phase |

## Observations about the model's output

These came from the product's live output, not from the assistant's code:

- Optional items vary between runs. For example, English run 3 did not list the 310,000 PLN rejected option or the "advance due 14 days after signing" rule, while other runs did. This is allowed by the selective extraction contract.
- The Polish summary of one run contains a typo ("zmiejszonym").

See `docs/VERIFICATION.md`.
