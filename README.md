# Artwork Revision Brief Builder

**Live website:** [berry-brief-mu.vercel.app](https://berry-brief-mu.vercel.app)
<img width="1920" height="1009" alt="Artwork Revision Brief Builder (127 0 0 1_5173) - Project - Visual Studio Code 03-12-2026 17_51_49" src="https://github.com/user-attachments/assets/376ba293-c0b8-4b03-b7d8-e1c0df453344" />

<img width="1920" height="1009" alt="Artwork Revision Brief Builder (127 0 0 1_5173) - Project - Visual Studio Code 03-12-2026 17_51_58" src="https://github.com/user-attachments/assets/3151336e-b281-42b7-8683-3370c49a95b5" />


<img width="1920" height="1009" alt="Artwork Revision Brief Builder (127 0 0 1_5173) - Project - Visual Studio Code 03-12-2026 17_52_12" src="https://github.com/user-attachments/assets/80873faf-45a5-466f-b601-a210eb423b3d" />

<img width="1920" height="1009" alt="Artwork Revision Brief Builder (127 0 0 1_5173) - Project - Visual Studio Code 03-12-2026 18_06_20" src="https://github.com/user-attachments/assets/19b1364b-58ec-4118-ac82-47ea17db7f73" />


<img width="1920" height="1009" alt="Artwork Revision Brief Builder (127 0 0 1_5173) - Project - Visual Studio Code 03-12-2026 17_52_53" src="https://github.com/user-attachments/assets/7d39079a-d30f-4903-895e-c6af1507f758" />
<img width="1920" height="1009" alt="Artwork Revision Brief Builder (127 0 0 1_5173) - Project - Visual Studio Code 03-12-2026 17_52_43" src="https://github.com/user-attachments/assets/2b3718a2-30ba-4579-ae9a-0060be1aa3cf" />


## The problem

Packaging change emails are written for people, not for artwork production. A request such as “move from 480 g to 600 g” can affect more than the weight statement: serving count and Nutrition Facts may need review, and a recipe change can affect ingredient copy and claims.

A designer needs a precise, traceable brief: what is on the pack now, what should change, where it is, why it is changing, what evidence supports the instruction, and what must stay untouched. Missing or conflicting product information must be resolved rather than guessed.

## The solution

This website turns the product-team email, current artwork PDF, and product content XLSX into a draft revision brief. It combines source extraction with explicit change rules, highlights likely downstream effects, asks for missing approved information, and keeps a person in control of every final row.

The brief uses the requested columns:

**Element | Current value on artwork | New value | Location on artwork | Reason for change | Source (email line or user answer)**

## What happens when the website opens

The home screen is a single-page workspace:

- The product-team email is prefilled with the Berry Crunch example and can be edited.
- Two upload cards are ready for the current carton artwork PDF and the product content XLSX.
- A “Local & Private” indicator explains that uploaded documents are read in the browser.
- The **Analyze request** button starts the workflow after the files finish loading.

Files are optional for a first draft, but without them the app cannot verify artwork values, locations, or conflicts between sources. It will show that limitation in the analysis.

## How it works — step by step

### 1. Read the source documents

**Artwork PDF:** PDF.js extracts selectable text from each page. The reader groups text items into approximate lines and uses their coordinates to suggest a rough region such as “Page 1, lower-left text area.” The source summary shows a short excerpt, and the complete PDF can be opened in another tab for visual checking.

**Content XLSX:** `fflate` reads the workbook archive and the browser’s XML parser reads workbook relationships, worksheet rows, shared strings, and cell values. Evidence is labelled with its worksheet and row.

### 2. Compare the email with the evidence

When **Analyze request** is selected, the rule builder scans the email for supported change phrases and searches the extracted document text for related values. It creates a draft row for each detected instruction and adds likely knock-on rows. The source column points to the non-empty email line, artwork page/text region, content-sheet row, or later user answer.

### 3. Surface consequences and uncertainty

The app does not assume the email contains everything. For example, a weight change prompts a Nutrition Facts and serving-count review. A date-syrup change triggers a review of the existing “No Added Sugar” claim if that claim appears in the source text.

When required facts are missing or sources disagree, the app shows a warning and a follow-up question. It avoids inventing approved ingredient copy, nutrition values, claim decisions, or a replacement barcode.

### 4. Review the proposed brief

Every row begins as **pending**. A reviewer can edit any of its six fields, then accept or reject the row. Saving an edit returns the row to pending so it must be reviewed again.

Follow-up answers are applied to their associated row and cited as user answers. Applying an answer also returns that row to pending. Finalization stays disabled until every row has a decision and every follow-up answer has been applied.

### 5. Export the agency brief

The separate “Designer must not change” list protects the unaffected brand assets, layout, copy, and dieline. The barcode area is explicitly kept empty until GS1 provides the new code.

After review, the user can download:

- **Markdown:** accepted rows, the do-not-change list, applied follow-up answers, and rejected suggestions in a separate section.
- **CSV:** accepted rows in the six requested columns.

## Berry Crunch example

With the supplied email and source files, the analyzer drafts these seven areas for review:

1. **Net quantity:** 480 g → 600 g.
2. **Oil declaration:** sunflower oil only; use the approved full formula for final copy.
3. **Sweetener:** replace honey with date syrup; confirm the full ingredients and whether coconut sugar remains.
4. **Marketing line:** replace “Start tapping, swishing & shaking your tail fins!” with “Berry good mornings start with a splash of crunch”.
5. **Barcode:** leave the reserved area empty until the new GS1 barcode is available.
6. **“No Added Sugar” claim:** hold for product/regulatory confirmation because the formula is changing.
7. **Nutrition Facts and servings:** obtain approved values for the revised formula and 600 g pack; do not copy unreconciled content-sheet figures.

The follow-up cards request the approved ingredient/allergen copy, the claim decision, nutrition and serving data, and confirmation of whether the carton format changes. These are questions—not assumptions or generated product specifications.

## Approach and what makes it different

Compared with a simple find-and-replace workflow, this solution focuses on the **impact of a change across the pack**:

- **Connects three inputs:** everyday email wording, the visible artwork text, and structured workbook content.
- **Looks for knock-on effects:** a weight or recipe change can affect information beyond the exact words named in the email.
- **Keeps evidence attached:** each instruction records where it came from so a reviewer and designer can trace it.
- **Makes uncertainty visible:** conflicting nutrition information and missing approvals become questions, not fabricated copy.
- **Uses human approval as a release gate:** suggestions are not silently treated as final; every row must be accepted, edited, or rejected.
- **Protects what should remain stable:** unaffected artwork is listed separately, and the barcode instruction is explicit.
- **Processes documents locally:** there is no model API or document upload service in this prototype.

The current implementation is intentionally a deterministic, rule-based prototype rather than an LLM-based assistant. That makes its behavior inspectable and keeps the supplied product documents in the browser, but it also means that new phrasing and product types need additional rules and tests.

## Technology stack

| Technology | Role in the project |
|---|---|
| React 19 | Renders the single-page upload, analysis, follow-up, and review experience. |
| TypeScript | Defines the document, evidence, brief-row, and review-state types. |
| Vite 8 | Runs the development server and builds the static site. |
| PDF.js | Extracts selectable text and approximate text coordinates from artwork PDFs. |
| `fflate` + browser XML APIs | Reads XLSX workbook content without sending it to a server. |
| Vitest | Tests the example change rules, evidence, and conflict handling. |
| Oxlint | Checks the codebase for lint issues. |
| Browser File and Blob APIs | Read selected files and generate Markdown/CSV downloads. |
| Vercel | Hosts the production website and builds from the connected GitHub repository. |

### Main code areas

- `src/App.tsx` — page layout, file selection, analysis trigger, row editing, follow-up answers, review status, and exports.
- `src/lib/documentReaders.ts` — local PDF and XLSX extraction.
- `src/lib/briefBuilder.ts` — email matching, evidence lookup, draft rows, follow-ups, and conflict warnings.
- `src/types.ts` — shared TypeScript data contracts.
- `src/lib/briefBuilder.test.ts` — focused tests for the Berry Crunch rules.
- `src/App.css` and `src/index.css` — responsive layout and visual styling.

## Deployment

The production site is hosted on Vercel:

**https://berry-brief-mu.vercel.app**

The Vercel project imports the `amishapatel20/berry-brief` GitHub repository and uses the Vite preset. The production build completes as a static front end; no backend service or environment variables are required. The GitHub integration is configured so updates pushed to `main` can trigger a new Vercel deployment.

## Improvements to explore

- Add OCR for scanned or outlined artwork and show page thumbnails for visual verification.
- Let reviewers mark exact text on a rendered pack panel instead of relying on approximate PDF coordinate regions.
- Expand the rule set to support more products, label formats, and natural variations in email wording.
- Add approved product-data sources for ingredients, nutrition, allergens, claims, and GS1 barcode delivery.
- Add an optional language-model layer for broader email interpretation, with explicit user consent, source citations, and a clear privacy design before any document is sent to a model.
- Add collaborative approvals, change history, and versioned briefs for agency handoff.
- Add broader parser and browser end-to-end tests for different PDF and XLSX formats.

## Responsible-use boundary

This prototype does not edit artwork, calculate nutrition values, validate a barcode, or make regulatory decisions. PDF text locations are approximate; scanned or rotated proofs may not extract reliably. Review the source files and obtain approved product and regulatory copy before releasing artwork to production.
