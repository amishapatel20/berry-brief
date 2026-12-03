import { strFromU8, unzipSync } from 'fflate'
import type { ParsedDocument, SourceSection } from '../types'

async function loadPdfJs() {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  return pdfjs
}

function normalizedLocation(x: number, y: number, width: number, height: number) {
  const horizontal = x < width / 3 ? 'left' : x > (width * 2) / 3 ? 'right' : 'center'
  const vertical = y > (height * 2) / 3 ? 'upper' : y < height / 3 ? 'lower' : 'middle'
  return `${vertical}-${horizontal}`
}

export async function readArtworkPdf(file: File): Promise<ParsedDocument> {
  const pdfjs = await loadPdfJs()
  const document = await pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
  }).promise
  const sections: SourceSection[] = []

  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber)
    const viewport = page.getViewport({ scale: 1 })
    const content = await page.getTextContent()
    const lines = new Map<number, Array<{ text: string; x: number }>>()

    for (const item of content.items) {
      if (!('str' in item) || !item.str.trim()) continue
      const y = Math.round(item.transform[5] / 3) * 3
      const line = lines.get(y) ?? []
      line.push({ text: item.str.trim(), x: item.transform[4] })
      lines.set(y, line)
    }

    const pageLines = [...lines.entries()]
      .sort(([a], [b]) => b - a)
      .map(([y, items]) => {
        const ordered = items.sort((a, b) => a.x - b.x)
        const text = ordered.map((item) => item.text).join(' ').replace(/\s+/g, ' ').trim()
        const x = ordered.reduce((total, item) => total + item.x, 0) / ordered.length
        return {
          text,
          y,
          location: normalizedLocation(x, y, viewport.width, viewport.height),
        }
      })

    for (const line of pageLines) {
      if (!line.text) continue
      sections.push({
        label: `Artwork page ${pageNumber}`,
        text: line.text,
        page: pageNumber,
        locationHint: `Page ${pageNumber}, ${line.location} text area`,
      })
    }
  }

  const text = sections.map((section) => section.text).join('\n')
  const warnings =
    text.replace(/\s/g, '').length < 80
      ? ['Little or no selectable text was found. This may be a scanned proof; verify it visually.']
      : []

  return { fileName: file.name, kind: 'artwork', text, sections, warnings }
}

function xmlDocument(files: Record<string, Uint8Array>, path: string): Document {
  const contents = files[path]
  if (!contents) throw new Error(`The workbook is missing ${path}.`)
  const xml = new DOMParser().parseFromString(strFromU8(contents), 'application/xml')
  if (xml.querySelector('parsererror')) throw new Error(`The workbook contains invalid XML in ${path}.`)
  return xml
}

function descendants(root: Document | Element, name: string): Element[] {
  return Array.from(root.getElementsByTagNameNS('*', name))
}

function normalizedZipPath(target: string): string {
  const parts = target.startsWith('/') ? [] : ['xl']
  for (const part of target.replace(/^\/+/, '').split('/')) {
    if (part === '..') parts.pop()
    else if (part && part !== '.') parts.push(part)
  }
  return parts.join('/')
}

function columnIndex(reference: string): number {
  const letters = reference.match(/^[A-Z]+/i)?.[0].toUpperCase() ?? 'A'
  return [...letters].reduce((value, letter) => value * 26 + letter.charCodeAt(0) - 64, 0) - 1
}

function sharedStrings(files: Record<string, Uint8Array>): string[] {
  if (!files['xl/sharedStrings.xml']) return []
  const document = xmlDocument(files, 'xl/sharedStrings.xml')
  return descendants(document, 'si').map((item) =>
    descendants(item, 't').map((text) => text.textContent ?? '').join(''),
  )
}

function cellValue(cell: Element, strings: string[]): string {
  const type = cell.getAttribute('t')
  const value = descendants(cell, 'v')[0]?.textContent ?? ''
  if (type === 's') return strings[Number(value)] ?? ''
  if (type === 'inlineStr') {
    return descendants(cell, 't').map((text) => text.textContent ?? '').join('')
  }
  if (type === 'b') return value === '1' ? 'TRUE' : 'FALSE'
  if (value) return value
  const formula = descendants(cell, 'f')[0]?.textContent
  return formula ? `=${formula}` : ''
}

export async function readContentSheet(file: File): Promise<ParsedDocument> {
  const archive = unzipSync(new Uint8Array(await file.arrayBuffer()))
  const workbook = xmlDocument(archive, 'xl/workbook.xml')
  const relationships = xmlDocument(archive, 'xl/_rels/workbook.xml.rels')
  const targets = new Map(
    descendants(relationships, 'Relationship').map((relationship) => [
      relationship.getAttribute('Id') ?? '',
      relationship.getAttribute('Target') ?? '',
    ]),
  )
  const strings = sharedStrings(archive)
  const sections: SourceSection[] = []

  for (const sheet of descendants(workbook, 'sheet')) {
    const name = sheet.getAttribute('name') ?? 'Sheet'
    const relationshipId =
      sheet.getAttribute('r:id') ??
      sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') ??
      ''
    const target = targets.get(relationshipId)
    if (!target) throw new Error(`Could not find the workbook path for sheet “${name}”.`)
    const sheetXml = xmlDocument(archive, normalizedZipPath(target))

    for (const row of descendants(sheetXml, 'row')) {
      const values: string[] = []
      for (const cell of descendants(row, 'c')) {
        const index = columnIndex(cell.getAttribute('r') ?? 'A1')
        values[index] = cellValue(cell, strings)
      }
      const text = values.filter(Boolean).join(' | ').trim()
      if (!text) continue
      sections.push({
        label: `${name}, row ${row.getAttribute('r') ?? sections.length + 1}`,
        text,
      })
    }
  }

  return {
    fileName: file.name,
    kind: 'content',
    text: sections.map((section) => `${section.label}: ${section.text}`).join('\n'),
    sections,
    warnings: sections.length
      ? []
      : ['No non-empty spreadsheet rows were found. Check that the selected workbook contains data.'],
  }
}
