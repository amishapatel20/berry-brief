# Artwork Revision Brief Builder

A local-first, single-page web app that turns a product-team email and packaging source files into a structured, reviewable artwork revision brief.

The project is built around the Dancing Fish Granola Co. Berry Crunch example: the existing 480 g pack is changing to 600 g, the oil and sweetener are changing, marketing copy is being replaced, and the next barcode is not yet available.

> **Implementation note:** This is a working decision-support prototype, not a connected large-language-model (LLM) product. It uses explicit text-matching rules and document extraction in the browser. It does not send files or email text to an AI service. The user must verify extracted evidence and approve every final change.

<img width="1920" height="1009" alt="Artwork Revision Brief Builder (127 0 0 1_5173) - Project - Visual Studio Code 03-12-2026 17_51_49" src="https://github.com/user-attachments/assets/ca6968b6-6a95-427c-8a66-7cc5759f26f4" />

<img width="1920" height="1009" alt="Artwork Revision Brief Builder (127 0 0 1_5173) - Project - Visual Studio Code 03-12-2026 17_51_58" src="https://github.com/user-attachments/assets/e325d1c3-5eb7-499a-bbc7-bb47b152c82f" />


<img width="1920" height="1009" alt="Artwork Revision Brief Builder (127 0 0 1_5173) - Project - Visual Studio Code 03-12-2026 17_52_33" src="https://github.com/user-attachments/assets/062117b2-1e6c-4399-88a6-c23b045e21d9" />

<img width="1920" height="1009" alt="Artwork Revision Brief Builder (127 0 0 1_5173) - Project - Visual Studio Code 03-12-2026 18_06_20" src="https://github.com/user-attachments/assets/8293f584-0d2b-40ea-a8f3-86aa0d4ad218" />


<img width="1920" height="1009" alt="Artwork Revision Brief Builder (127 0 0 1_5173) - Project - Visual Studio Code 03-12-2026 17_52_53" src="https://github.com/user-attachments/assets/e25f7d04-cc46-4c03-a03c-0471592a55ec" />
<img width="1920" height="1009" alt="Artwork Revision Brief Builder (127 0 0 1_5173) - Project - Visual Studio Code 03-12-2026 17_52_43" src="https://github.com/user-attachments/assets/5156edb8-d6cd-4c96-9300-9a594d9a08eb" />




## Contents

- [The problem this app solves](#the-problem-this-app-solves)
- [What the website does](#what-the-website-does)
- [End-to-end user workflow](#end-to-end-user-workflow)
- [How the analysis works](#how-the-analysis-works)
- [Berry Crunch example rules](#berry-crunch-example-rules)
- [Review, follow-ups, and finalization](#review-follow-ups-and-finalization)
- [Local processing and privacy](#local-processing-and-privacy)
- [Known limitations](#known-limitations)
- [Technology and project structure](#technology-and-project-structure)
- [Run the project](#run-the-project)
- [Commands and validation](#commands-and-validation)
- [Troubleshooting](#troubleshooting)
- [Possible next steps](#possible-next-steps)

## The problem this app solves

A product-change email rarely lists every packaging consequence. A designer needs more than a short instruction such as “change 480 g to 600 g.” They need to know:

- which artwork elements are affected;
- what the artwork says now and what should replace it;
- where each element appears;
- why the change is required and which source supports it;
- what information is missing or inconsistent; and
- which parts of the artwork must remain untouched.

This app brings the email, current artwork, and product content sheet into one review workflow. It drafts one row per proposed change using the requested columns:

**Element | Current value on artwork | New value | Location on artwork | Reason for change | Source (email line or user answer)**

It also identifies likely knock-on changes, asks for missing approved information, and keeps each suggestion in a pending state until a person accepts, edits, or rejects it.

## What the website does

The app is a responsive, one-page workflow with these sections:

1. **Source material:** upload the current artwork and content sheet, then edit the prefilled product-team email.
2. **Source evidence:** see the extracted text summary, open the artwork PDF in a separate tab, and inspect sample extracted lines or spreadsheet rows.
3. **Draft analysis:** review conflicts and proposed revision rows in a table.
4. **Missing information:** provide answers and apply them to the relevant row.
5. **Protect the rest:** review a separate “Designer must not change” list.
6. **Export:** download the accepted revision brief as Markdown or CSV after review is complete.

The table can be horizontally scrolled on smaller screens. The app does not directly edit or overwrite the uploaded artwork; it creates a brief for a designer.

## End-to-end user workflow

### 1. Add the source files

- **Current artwork:** a PDF carton proof.
- **Content sheet:** an `.xlsx` Excel workbook.
- Each file must be smaller than **30 MB**.
- The app accepts PDF and XLSX, not legacy `.xls` files.
- The example product-team email is prefilled and editable. Paste the original email wording to preserve useful line references.

Uploading files is helpful but not required to run an analysis. If a source is missing, the app still drafts what it can from the email and displays a warning that artwork values, locations, or cross-source conflicts could not be verified.

### 2. Wait for local extraction

After each file is selected, the app parses it in the browser. The **Analyze request** button is disabled while a document is being read. The source summary shows the filename and the number of extracted PDF text lines or non-empty workbook rows.

The source summary displays up to the first eight extracted lines or rows as a quick preview. Matching source snippets are also included in the proposed rows. Use **Open artwork PDF in a new tab** to inspect the full proof visually.

### 3. Analyze the email against the sources

Select **Analyze request**. The app:

- reads the email line by line;
- matches supported change patterns;
- searches the extracted artwork and workbook text for relevant evidence;
- proposes follow-on rows when the explicit changes can affect other label content;
- shows warnings when information is missing or source values conflict; and
- creates follow-up questions for decisions that need approved product or regulatory input.

Email citations use the **non-empty line number** in the text area. Artwork citations include the PDF page and an approximate text region where available. Spreadsheet evidence includes the worksheet name and row number.

### 4. Resolve and review

Every suggested row starts as **pending**. For each row:

- **Edit** opens all six brief fields for correction. Saving an edit returns the row to pending so it must be reviewed again.
- **Accept** keeps the row for the agency brief.
- **Reject** records that the suggestion was reviewed but should not be included.

Follow-up answers are not added automatically while typing. Select **Apply answer to brief** to place the answer into its related row and cite it as a user answer. Applying an answer returns that row to pending, so it must be accepted or rejected again. Editing an answer after applying it reopens that follow-up until it is applied again.

### 5. Finalize and export

Export is enabled only when:

- every proposed row has been accepted or rejected; and
- every follow-up has a non-empty answer that has been applied.

The app does not decide on the user's behalf whether an unresolved claim or missing product value is safe to publish. The user should enter the approved wording or decision before finalizing.

**Finalize & download** creates `berry-crunch-artwork-revision-brief.md`. It includes accepted rows, the do-not-change list, applied follow-up answers, and rejected suggestions in a separate section. **Export CSV** creates `berry-crunch-artwork-revision-brief.csv` with the six requested columns and accepted rows only.

The files are generated as browser downloads. The app does not save them to a server.

## How the analysis works

### Document extraction

#### PDF artwork

The app uses PDF.js to read selectable text from each PDF page. It groups text items into approximate lines, sorts text left-to-right within those lines, and uses the PDF text coordinates to label a rough region such as `Page 1, lower-left text area`.

These are **text-position hints**, not guaranteed package panel locations. Carton proofs often contain rotated panels, dieline marks, overlapping instructions, and text converted to outlines. The parser does not perform OCR, interpret artwork images, or understand the dieline. If little selectable text is found, the app warns that the PDF may need visual or OCR review.

#### Excel workbook

The app reads the XLSX ZIP/XML structure in the browser. It follows workbook relationships to each worksheet and reads shared strings, inline strings, booleans, numeric values, and cached formula results. Non-empty rows are labelled with their worksheet and row number.

This is a text extraction step, not a full spreadsheet rendering engine. It does not recalculate formulas or reproduce Excel formatting, number formats, merged-cell layout, charts, or images. Confirm values in Excel when formatting or formulas affect their meaning.

### Change rules

The current revision logic lives in [`src/lib/briefBuilder.ts`](./src/lib/briefBuilder.ts). It is deliberately explicit and conservative for the supplied Berry Crunch email:

| Email or source evidence | Drafted behavior |
|---|---|
| An email phrase like “from 480 g to 600 g” | Propose a net-quantity change and a Nutrition Facts/serving review. Search artwork for the old weight and use its text position when found. |
| “Sunflower oil only” | Propose updating the oil declaration. Do not invent the rest of the approved ingredient list. |
| “Replacing the honey with date syrup” | Propose replacing honey, ask for the full approved ingredient/allergen copy, and ask whether other sweeteners such as coconut sugar remain. |
| The exact old and new marketing lines from the example | Propose replacing the line. If the old line is not found in selectable PDF text, show a conflict asking the user to confirm the location visually. |
| Barcode and “leave that empty” in the email | Instruct the designer to leave the barcode area blank until GS1 supplies the new code; do not retain the old barcode or invent a placeholder. |
| Date syrup in the email and “No Added Sugar” found in artwork or the content sheet | Add a separate claim-review row and ask for an approved decision. If the claim is found only in the content sheet, the row says to confirm that it is actually on the artwork. |
| Any supported weight change | Ask for the approved serving size, servings per container, and full Nutrition Facts for the revised formula and pack. |
| A supported weight change | Ask whether the carton dimensions or format also change. |

Rules only run when the corresponding wording is detected. For example, weight matching expects a phrase with a “from … g to … g” pattern, and the example copy rule looks for the supplied old and new lines. This prototype is not a general-purpose language-understanding engine; substantially different email wording may require an edit to the rule or manual row correction.

### Conflicts and uncertainty

The analyzer does not treat every extracted text match as trustworthy. It can show warnings for:

- a requested line that is not found in selectable PDF text;
- missing artwork or content-sheet files;
- content-sheet nutrition columns containing 250 g, 480 g, and 1000 g, which conflict with the expected per-serving interpretation in the Berry Crunch example; and
- an apparent 85 g serving-size value near serving information in the artwork, which needs confirmation before recalculation.

The app may not detect every conflict. A PDF can contain visible text that is not extractable, and spreadsheet headings or formatting may not survive text extraction. Review the actual artwork and workbook before relying on a row.

## Berry Crunch example rules

With the supplied email and source files, the prototype is designed to propose rows for:

1. Net quantity: **480 g → 600 g**.
2. Oil declaration: use sunflower oil only, while retaining the complete approved formula as a follow-up.
3. Sweetener declaration: replace honey with date syrup; confirm the full ingredients and whether coconut sugar remains.
4. Marketing copy: replace “Start tapping, swishing & shaking your tail fins!” with “Berry good mornings start with a splash of crunch”.
5. Barcode: leave the reserved area empty until GS1 supplies the new barcode.
6. “No Added Sugar” claim: hold for product/regulatory confirmation because the recipe is changing to date syrup.
7. Nutrition Facts and servings: use approved values for the revised formula and 600 g pack; do not copy unreconciled content-sheet figures.

The follow-up cards ask for the complete approved ingredient/allergen copy, claim decision, nutrition/serving data, and pack-format confirmation. These are **draft prompts**, not assumptions that the product team has already approved those decisions.

The separate do-not-change list currently protects:

- the brand and Berry Crunch product identity;
- unrelated brand assets, colors, illustrations, layout, and copy;
- the dieline, cut/fold guides, and panel orientation; and
- other claims and legal copy unless a specific row flags them for review.

The barcode instruction is also repeated in this section: leave the area empty until GS1 provides the replacement.

## Review, follow-ups, and finalization

### What a row contains

The brief table includes the six requested fields plus a review status and controls. The source field can cite:

- a non-empty email line;
- a PDF page or extracted text line;
- an XLSX worksheet row; or
- an answer supplied by the user.

PDF source regions should be treated as approximate. Users can edit the location and all other fields before accepting a row.

### Status meaning

- **Pending:** no final decision yet, including rows that have just been edited or had a follow-up answer applied.
- **Accepted:** include this row in the Markdown and CSV output.
- **Rejected:** omit this suggestion from the main output table. The Markdown export retains a separate rejected-suggestions section for traceability.

Accepting a row means a person has reviewed it; it does not mean the underlying claim, formula, or legal copy has been independently validated by the software.

## Local processing and privacy

- There is no backend, sign-in, analytics service, external model API, or environment-variable/API-key setup in this project.
- PDF and XLSX files are read by browser code. Email text and extracted content stay in the current page's memory while the app is open.
- The PDF preview uses a temporary browser object URL. It is revoked when replaced or when the page unmounts.
- The app does not write uploads to local storage, IndexedDB, or a server.
- Exported briefs are created as in-browser downloads.
- A development or hosting server must still deliver the website's static app files. The source documents themselves are not uploaded by the app.

## Known limitations

1. **Rule-based, not generative AI:** change detection uses regular expressions and exact phrases. It handles the supplied scenario, but different wording or product categories can be missed.
2. **No OCR or visual artwork understanding:** scanned PDFs and text converted to outlines may not be searchable. The app cannot identify visual panel content from an image.
3. **Approximate locations:** PDF coordinate zones can be misleading on rotated or folded dielines. Always verify the panel and orientation in the source proof.
4. **No automatic regulatory decision:** the software flags a possible claim issue but cannot decide whether “No Added Sugar,” organic, vegan, allergen, or other claims remain valid.
5. **No formula or nutrition calculation:** provide approved nutrition values and serving declarations. The app does not calculate them from ingredient weights.
6. **No barcode creation or validation:** the app only records the instruction to leave the barcode area blank.
7. **No artwork editing:** the output is a design brief, not an edited PDF or production-ready label.
8. **Simple workbook extraction:** no formula recalculation or full Excel visual/format interpretation.
9. **Human review is required:** extracted values, change suggestions, source locations, conflict warnings, and the do-not-change list must be checked before release.

## Technology and project structure

### Technology

- React 19 for the single-page interface.
- TypeScript for application and domain types.
- Vite 8 for local development and production bundling.
- PDF.js for PDF text extraction.
- `fflate` and browser XML parsing for XLSX extraction.
- Vitest for the change-rule tests.
- Oxlint for linting.

### Main files

```text
index.html
README.md
package.json
src/
  App.tsx                    Main screen, upload flow, review state, and exports
  App.css                    Page layout and responsive styles
  index.css                  Global styles and design tokens
  main.tsx                   React application entry point
  types.ts                   Source document, brief row, and review-state types
  lib/
    documentReaders.ts       Local PDF and XLSX readers
    briefBuilder.ts          Email rules, source matching, follow-ups, and conflicts
    briefBuilder.test.ts     Focused tests for the example analysis
```

### Adding or changing a rule

1. Update `buildRevisionBrief` in `src/lib/briefBuilder.ts`.
2. Add or adjust a focused test in `src/lib/briefBuilder.test.ts`.
3. Confirm each new row cites the originating email line or user answer and does not invent a current or replacement value.
4. Run tests, lint, and the production build.
5. Verify the rule with representative artwork and workbook files in the browser.

The UI is driven by the row and follow-up types in `src/types.ts`. A rule can create rows and follow-up cards without adding a separate screen.

## Run the project

### Prerequisites

- Node.js version supported by Vite 8 (Node.js 22.12 or newer is recommended).
- npm.
- A modern browser with JavaScript and browser file APIs enabled.

### Install dependencies

From the project directory:

```powershell
npm.cmd install
```

In PowerShell environments where the `npm` script is blocked by execution policy, use `npm.cmd` as shown. On macOS/Linux, use `npm`.

### Start development server

```powershell
npm.cmd run dev
```

Open the local address printed by Vite, usually `http://localhost:5173`. Vite may select another port if that one is busy. The server is for serving the development app; uploaded files are parsed by the browser.

### Build and preview

```powershell
npm.cmd run build
npm.cmd run preview
```

The production bundle is written to `dist/`. `preview` serves that built bundle locally. The app is a static front end and does not require a separate API server.

## Commands and validation

| Command | Purpose |
|---|---|
| `npm.cmd run dev` | Start the Vite development server. |
| `npm.cmd test` | Run the Vitest suite once. |
| `npm.cmd run build` | Type-check with TypeScript and create the production bundle. |
| `npm.cmd run lint` | Run Oxlint. |
| `npm.cmd run preview` | Serve the built `dist/` output locally. |
| `npm.cmd audit --omit=dev` | Check production dependencies for known npm advisories. |

The focused tests verify that the example email creates sourced, pending rows; that the “No Added Sugar” and nutrition mismatch cases are raised without inventing label values; and that missing source files are reported.

## Troubleshooting

### The PDF uploads but artwork values are missing

The PDF may be scanned, flattened, converted to outlines, or composed of rotated dieline panels. Open the PDF visually, verify the value and location, then edit the proposed row. OCR is not currently included.

### A PDF location points to the wrong panel

The generated location is a rough coordinate region, not a panel recognizer. Use the dieline and open PDF to confirm the correct panel, then edit the location field.

### The XLSX cannot be read

Check that the file is a valid, unencrypted `.xlsx` workbook and is smaller than 30 MB. Legacy `.xls`, password-protected workbooks, and damaged ZIP/XML workbooks are not supported. If the workbook uses formulas, verify their cached results in Excel.

### The suggested row is incomplete or too broad

The matching rules deliberately avoid fabricating approved copy. Edit the row with confirmed wording or answer the relevant follow-up and apply it. If the email uses a new phrase, update the corresponding rule and test it.

### A newly uploaded source is not reflected in the current brief

After replacing the artwork, content sheet, or email, select **Analyze request** again. The current review is a snapshot of the inputs at the time analysis ran.

### Finalize is disabled

Check the finalize panel. Every row must be accepted or rejected, and every follow-up must have an answer applied. Applying an answer or editing a row resets the related row to pending; review it again.

## Possible next steps

These are future enhancements, not features currently implemented:

- add OCR for scanned or outlined artwork;
- render page thumbnails and let reviewers pin a row to a visual bounding box;
- improve panel detection for rotated dielines;
- add configurable rule packs for additional product categories and email phrasings;
- add richer workbook previews and Excel number-format handling;
- add versioned review history and approvals; and
- optionally support a user-configured language model, with explicit consent and a clear privacy/data-handling design before any document is sent to a model.
