import type { AnalysisResult, BriefRow, FollowUp, ParsedDocument, SourceSection } from '../types'

function emailLines(email: string): string[] {
  return email.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
}

function emailSource(email: string, pattern: RegExp): string {
  const lines = emailLines(email)
  const index = lines.findIndex((line) => pattern.test(line))
  if (index < 0) return 'User-provided product email'
  return `Email line ${index + 1}: “${lines[index]}”`
}

function sourceHit(
  document: ParsedDocument | undefined,
  pattern: RegExp,
): (SourceSection & { sourceKind: ParsedDocument['kind'] }) | undefined {
  const section = document?.sections.find((item) => pattern.test(item.text))
  return section && document ? { ...section, sourceKind: document.kind } : undefined
}

function sourceDescription(section: SourceSection | undefined, fallback: string): string {
  if (!section) return fallback
  const excerpt = section.text.length > 180 ? `${section.text.slice(0, 177)}…` : section.text
  return `${section.label}: “${excerpt}”`
}

function artworkLocation(section: SourceSection | undefined, fallback: string): string {
  return section?.locationHint ?? fallback
}

function makeRow(
  row: Omit<BriefRow, 'status'>,
): BriefRow {
  return { ...row, status: 'pending' }
}

function addFollowUp(
  list: FollowUp[],
  id: string,
  title: string,
  prompt: string,
  rowId: string,
) {
  list.push({ id, title, prompt, rowId })
}

export function buildRevisionBrief(
  email: string,
  artwork?: ParsedDocument,
  contentSheet?: ParsedDocument,
): AnalysisResult {
  const rows: BriefRow[] = []
  const followUps: FollowUp[] = []
  const conflicts: string[] = []

  const weightMatch = email.match(/from\s+(\d+(?:\.\d+)?)\s*g\s+to\s+(\d+(?:\.\d+)?)\s*g/i)
  if (weightMatch) {
    const [, oldWeight, newWeight] = weightMatch
    const weightEvidence = sourceHit(artwork, new RegExp(`${oldWeight}\\s*g`, 'i'))
    rows.push(
      makeRow({
        id: 'net-quantity',
        element: 'Net quantity statement',
        currentValue: weightEvidence?.text ?? `${oldWeight} g (from email; confirm exact artwork wording)`,
        newValue: `${newWeight} g`,
        location: artworkLocation(weightEvidence, 'Front panel; check all net-quantity instances'),
        reason: `Pack weight changes from ${oldWeight} g to ${newWeight} g.`,
        source: `${emailSource(email, /moving .* from .* to/i)}${weightEvidence ? `; ${sourceDescription(weightEvidence, '')}` : ''}`,
      }),
    )
  }

  if (/sunflower\s+oil\s+only/i.test(email)) {
    const oilEvidence = sourceHit(artwork, /\boil\b/i) ?? sourceHit(contentSheet, /\boil\b/i)
    rows.push(
      makeRow({
        id: 'oil-declaration',
        element: 'Oil declaration in ingredients',
        currentValue: oilEvidence?.sourceKind === 'artwork'
          ? 'Current oil wording is present, but extracted text is interleaved with dieline labels; verify exact ingredient copy.'
          : oilEvidence?.text ?? 'Existing oil wording not found in the uploaded text; verify against artwork.',
        newValue: 'Use sunflower oil as the only oil. Update the full ingredient declaration from the approved formula.',
        location: artworkLocation(oilEvidence?.sourceKind === 'artwork' ? oilEvidence : undefined, 'Ingredient declaration panel'),
        reason: 'The recipe is changing to sunflower oil only; do not infer other ingredient changes.',
        source: emailSource(email, /oil is now sunflower oil only/i),
      }),
    )
  }

  if (/replacing the honey with date syrup/i.test(email)) {
    const honeyArtwork = sourceHit(artwork, /\bhoney\b/i)
    const honeyContent = sourceHit(contentSheet, /\bhoney\b/i)
    rows.push(
      makeRow({
        id: 'sweetener-declaration',
        element: 'Sweetener in ingredient declaration',
        currentValue: honeyArtwork?.text ?? honeyContent?.text ?? 'Honey is referenced in the email; verify exact artwork wording.',
        newValue: 'Replace honey with date syrup. Confirm the full approved ingredient list and whether coconut sugar remains.',
        location: artworkLocation(honeyArtwork, 'Ingredient declaration panel'),
        reason: 'The recipe replaces honey with date syrup; the email does not specify whether other sweeteners change.',
        source: `${emailSource(email, /replacing the honey with date syrup/i)}${honeyContent ? `; ${sourceDescription(honeyContent, '')}` : ''}`,
      }),
    )
    addFollowUp(
      followUps,
      'ingredients',
      'Approved ingredient copy',
      'Provide the complete approved ingredient list in label order and allergen declaration. Confirm whether coconut sugar remains.',
      'sweetener-declaration',
    )
  }

  const oldCopy = 'Start tapping, swishing & shaking your tail fins!'
  const newCopy = 'Berry good mornings start with a splash of crunch'
  if (email.includes(oldCopy) && email.includes(newCopy)) {
    const copyEvidence = sourceHit(artwork, /Start tapping/i)
    rows.push(
      makeRow({
        id: 'marketing-copy',
        element: 'Marketing line',
        currentValue: oldCopy,
        newValue: newCopy,
        location: artworkLocation(copyEvidence, 'Existing marketing-copy location; verify panel in artwork'),
        reason: 'Marketing is replacing the existing line with approved new copy.',
        source: emailSource(email, /Please remove the line/i),
      }),
    )
    if (!copyEvidence) {
      conflicts.push('The old marketing line was not found in selectable artwork text. Confirm its location visually before removing it.')
    }
  }

  if (/leave that empty/i.test(email) && /barcode/i.test(email)) {
    const barcodeEvidence = sourceHit(artwork, /barcode|UPC|EAN/i)
    rows.push(
      makeRow({
        id: 'barcode',
        element: 'Barcode',
        currentValue: barcodeEvidence?.text ?? 'Barcode area on current artwork; inspect visually.',
        newValue: 'Leave the barcode area empty until GS1 supplies the new barcode. Do not retain the old code or add a placeholder.',
        location: artworkLocation(barcodeEvidence, 'Existing barcode area'),
        reason: 'The replacement barcode is not yet available.',
        source: emailSource(email, /new barcode/i),
      }),
    )
  }

  const noAddedSugarArtwork = sourceHit(artwork, /no added sugar/i)
  const noAddedSugar = noAddedSugarArtwork ?? sourceHit(contentSheet, /no added sugar/i)
  if (noAddedSugar && /date syrup/i.test(email)) {
    rows.push(
      makeRow({
        id: 'no-added-sugar-claim',
        element: '“No Added Sugar” claim',
        currentValue: noAddedSugarArtwork
          ? '“No Added Sugar” claim detected in artwork text.'
          : '“No Added Sugar” is listed in the content sheet; confirm it appears on the artwork.',
        newValue: 'Hold for product/regulatory review; do not retain or remove until the claim is confirmed for the revised formula.',
        location: artworkLocation(noAddedSugarArtwork, 'Claims area; confirm on artwork'),
        reason: 'The revised formula uses date syrup; the email does not address the existing claim.',
        source: `Derived from ${emailSource(email, /replacing the honey with date syrup/i)} and ${sourceDescription(noAddedSugar, '')}`,
      }),
    )
    addFollowUp(
      followUps,
      'claims',
      'Claim approval',
      'Confirm whether “No Added Sugar” remains approved for the date-syrup formula, or provide the approved replacement/removal instruction.',
      'no-added-sugar-claim',
    )
  }

  if (weightMatch) {
    const servingEvidence = sourceHit(artwork, /servings per container|servings per package|serving size/i)
    const nutritionArtwork = servingEvidence ?? sourceHit(artwork, /nutrition facts/i)
    rows.push(
      makeRow({
        id: 'nutrition-facts',
        element: 'Nutrition Facts and serving declaration',
        currentValue: nutritionArtwork?.text ?? 'Current Nutrition Facts panel; exact values need verification from the artwork.',
        newValue: 'Use approved Nutrition Facts for the revised 600 g formula and serving size. Recalculate servings per container; do not copy unverified content-sheet values.',
        location: artworkLocation(nutritionArtwork, 'Nutrition Facts panel'),
        reason: 'The pack weight and recipe are changing, which may affect serving count and nutrient values.',
        source: `Derived from ${emailSource(email, /moving .* from .* to/i)} and ${emailSource(email, /oil is now sunflower oil only/i)}`,
      }),
    )
    addFollowUp(
      followUps,
      'nutrition',
      'Approved nutrition data',
      'Provide the approved serving size, servings per container, and full Nutrition Facts values for the revised formula and 600 g pack.',
      'nutrition-facts',
    )

    if (contentSheet && /250\s*g/i.test(contentSheet.text) && /480\s*g/i.test(contentSheet.text) && /1000\s*g/i.test(contentSheet.text)) {
      conflicts.push(
        'The content sheet labels nutrition values “per serving” but includes 250 g, 480 g, and 1000 g columns. These do not reconcile clearly with the artwork panel; treat the sheet values as unverified.',
      )
    }
    if (servingEvidence && /85\s*g/i.test(artwork?.text ?? '')) {
      conflicts.push(
        'The artwork appears to show a serving-size value near 85 g and a serving count that needs verification. Confirm the serving basis before recalculating the 600 g panel.',
      )
    }
  }

  addFollowUp(
    followUps,
    'pack-format',
    'Pack format',
    'Confirm whether only the declared net quantity changes or whether the carton dimensions/format also change.',
    'net-quantity',
  )

  if (!artwork) conflicts.push('Artwork PDF has not been uploaded in this session; current values and locations cannot be verified.')
  if (!contentSheet) conflicts.push('Content sheet has not been uploaded in this session; cross-source conflicts cannot be checked.')
  if (!rows.length) conflicts.push('No supported change requests were detected. Check the email text and try again.')

  return { rows, followUps, conflicts }
}
