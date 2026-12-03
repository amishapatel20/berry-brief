import { describe, expect, it } from 'vitest'
import { buildRevisionBrief } from './briefBuilder'
import type { ParsedDocument } from '../types'

const email = [
  'Hi team, we are moving Berry Crunch from 480 g to 600 g from the next production run.',
  'We are also simplifying the recipe: the oil is now sunflower oil only, and we are replacing the honey with date syrup.',
  'Please remove the line "Start tapping, swishing & shaking your tail fins!" as marketing is replacing it with new copy “Berry good mornings start with a splash of crunch”.',
  'The new barcode is coming from the GS1 team next week, so leave that empty for now.',
].join('\n')

function document(
  kind: ParsedDocument['kind'],
  sections: ParsedDocument['sections'],
): ParsedDocument {
  return {
    fileName: kind === 'artwork' ? 'carton.pdf' : 'content.xlsx',
    kind,
    sections,
    text: sections.map((section) => section.text).join('\n'),
    warnings: [],
  }
}

describe('buildRevisionBrief', () => {
  it('creates sourced rows for each explicit change and keeps them pending review', () => {
    const artwork = document('artwork', [
      { label: 'Artwork page 1', page: 1, locationHint: 'Page 1, upper-left text area', text: 'Net Wt 480 g' },
      { label: 'Artwork page 1', page: 1, locationHint: 'Page 1, middle-right text area', text: 'Start tapping, swishing & shaking your tail fins!' },
      { label: 'Artwork page 1', page: 1, locationHint: 'Page 1, lower-left text area', text: 'Ingredients: oats, honey, sunflower oil' },
      { label: 'Artwork page 1', page: 1, locationHint: 'Page 1, upper-center text area', text: 'UPC barcode' },
    ])
    const content = document('content', [
      { label: 'Content Sheet, row 8', text: 'Nutritive sweetener | Honey | Coconut sugar' },
    ])

    const result = buildRevisionBrief(email, artwork, content)
    const byId = new Map(result.rows.map((row) => [row.id, row]))

    expect(byId.get('net-quantity')?.newValue).toBe('600 g')
    expect(byId.get('net-quantity')?.source).toContain('Email line 1')
    expect(byId.get('oil-declaration')?.newValue).toContain('sunflower oil')
    expect(byId.get('sweetener-declaration')?.newValue).toContain('date syrup')
    expect(byId.get('marketing-copy')?.newValue).toBe('Berry good mornings start with a splash of crunch')
    expect(byId.get('barcode')?.newValue).toContain('Leave the barcode area empty')
    expect(byId.get('nutrition-facts')?.newValue).toContain('approved Nutrition Facts')
    expect(result.rows.every((row) => row.status === 'pending')).toBe(true)
    expect(result.followUps.map((item) => item.id)).toEqual(
      expect.arrayContaining(['ingredients', 'nutrition', 'pack-format']),
    )
  })

  it('flags a sugar-claim review and nutrition data mismatch without inventing label values', () => {
    const artwork = document('artwork', [
      { label: 'Artwork page 1', text: 'No Added Sugar' },
      { label: 'Artwork page 1', text: 'Nutrition Facts Servings per container 8 Serving size 85 g Calories 166' },
    ])
    const content = document('content', [
      { label: 'Content Sheet, row 33', text: 'Per serving | 250 g | 480 g | 1000 g' },
    ])

    const result = buildRevisionBrief(email, artwork, content)
    const claimRow = result.rows.find((row) => row.id === 'no-added-sugar-claim')
    const nutritionRow = result.rows.find((row) => row.id === 'nutrition-facts')

    expect(claimRow?.newValue).toContain('Hold for product/regulatory review')
    expect(nutritionRow?.newValue).toContain('do not copy unverified')
    expect(result.conflicts.some((conflict) => conflict.includes('250 g, 480 g, and 1000 g'))).toBe(true)
    expect(result.conflicts.some((conflict) => conflict.includes('85 g'))).toBe(true)
    expect(result.followUps.some((item) => item.id === 'claims')).toBe(true)
  })

  it('reports absent source files instead of claiming artwork values were verified', () => {
    const result = buildRevisionBrief(email)
    const weight = result.rows.find((row) => row.id === 'net-quantity')

    expect(weight?.currentValue).toContain('confirm exact artwork wording')
    expect(result.conflicts.some((conflict) => conflict.includes('Artwork PDF has not been uploaded'))).toBe(true)
    expect(result.conflicts.some((conflict) => conflict.includes('Content sheet has not been uploaded'))).toBe(true)
  })
})
