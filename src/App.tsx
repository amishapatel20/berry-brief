import { useEffect, useMemo, useState, type ChangeEvent } from 'react'
import './App.css'
import { buildRevisionBrief } from './lib/briefBuilder'
import { readArtworkPdf, readContentSheet } from './lib/documentReaders'
import type { BriefRow, FollowUp, ParsedDocument } from './types'

const exampleEmail = [
  'Hi team, we are moving Berry Crunch from 480 g to 600 g from the next production run.',
  'We are also simplifying the recipe: the oil is now sunflower oil only, and we are replacing the honey with date syrup.',
  'Please remove the line "Start tapping, swishing & shaking your tail fins!" as marketing is replacing it with new copy “Berry good mornings start with a splash of crunch”.',
  'The new barcode is coming from the GS1 team next week, so leave that empty for now.',
].join('\n')

const unchangedItems = [
  'Brand name, Berry Crunch product identity, and unrelated brand assets.',
  'Artwork colors, illustrations, layout, and unrelated copy.',
  'Dieline, cut/fold guides, and panel orientation.',
  'Other claims and legal copy unless specifically flagged for review in a change row.',
]

const maxFileSize = 30 * 1024 * 1024

function FileCard({
  title,
  hint,
  fileName,
  accept,
  error,
  onChoose,
}: {
  title: string
  hint: string
  fileName?: string
  accept: string
  error?: string
  onChoose: (file: File) => void
}) {
  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (file) onChoose(file)
    event.target.value = ''
  }

  return (
    <label className={`upload-card${fileName ? ' is-loaded' : ''}`}>
      <span className="upload-icon" aria-hidden="true">{fileName ? '✓' : '+'}</span>
      <span className="upload-copy">
        <strong>{title}</strong>
        <span>{fileName ?? hint}</span>
        {error && <span className="inline-error">{error}</span>}
      </span>
      <span className="upload-action">{fileName ? 'Replace' : 'Choose file'}</span>
      <input type="file" accept={accept} onChange={handleChange} />
    </label>
  )
}

function csvEscape(value: string) {
  return `"${value.replace(/"/g, '""')}"`
}

function markdownCell(value: string) {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>')
}

function downloadBrief(rows: BriefRow[], responses: Record<string, string>) {
  const acceptedRows = rows.filter((row) => row.status === 'accepted')
  const table = [
    '| Element | Current value on artwork | New value | Location on artwork | Reason for change | Source (email line or user answer) |',
    '|---|---|---|---|---|---|',
    ...acceptedRows.map(
      (row) =>
        `| ${[
          row.element,
          row.currentValue,
          row.newValue,
          row.location,
          row.reason,
          row.source,
        ].map(markdownCell).join(' | ')} |`,
    ),
  ]
  const answerLines = Object.entries(responses)
    .filter(([, answer]) => answer.trim())
    .map(([id, answer]) => `- **${id}:** ${answer.trim()}`)
  const rejected = rows.filter((row) => row.status === 'rejected')
  const content = [
    '# Artwork revision brief — Dancing Fish Berry Crunch',
    '',
    `Generated ${new Date().toLocaleDateString()}. Accepted rows only; rejected rows are omitted.`,
    '',
    ...table,
    '',
    '## Do not change',
    ...unchangedItems.map((item) => `- ${item}`),
    '- Keep the barcode area empty until the new GS1 barcode is supplied.',
    '',
    ...(answerLines.length ? ['## Follow-up answers', ...answerLines, ''] : []),
    ...(rejected.length
      ? ['## Rejected suggestions', ...rejected.map((row) => `- ${row.element}: ${row.currentValue} → ${row.newValue}`), '']
      : []),
  ].join('\n')
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'berry-crunch-artwork-revision-brief.md'
  anchor.click()
  URL.revokeObjectURL(url)
}

function downloadCsv(rows: BriefRow[]) {
  const acceptedRows = rows.filter((row) => row.status === 'accepted')
  const header = [
    'Element',
    'Current value on artwork',
    'New value',
    'Location on artwork',
    'Reason for change',
    'Source (email line or user answer)',
  ]
  const body = acceptedRows.map((row) =>
    [row.element, row.currentValue, row.newValue, row.location, row.reason, row.source]
      .map(csvEscape)
      .join(','),
  )
  const blob = new Blob([[header.map(csvEscape).join(','), ...body].join('\r\n')], {
    type: 'text/csv;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'berry-crunch-artwork-revision-brief.csv'
  anchor.click()
  URL.revokeObjectURL(url)
}

function App() {
  const [email, setEmail] = useState(exampleEmail)
  const [artwork, setArtwork] = useState<ParsedDocument>()
  const [contentSheet, setContentSheet] = useState<ParsedDocument>()
  const [artworkUrl, setArtworkUrl] = useState('')
  const [artworkError, setArtworkError] = useState('')
  const [sheetError, setSheetError] = useState('')
  const [readingCount, setReadingCount] = useState(0)
  const [analysis, setAnalysis] = useState<ReturnType<typeof buildRevisionBrief>>()
  const [rows, setRows] = useState<BriefRow[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [appliedAnswers, setAppliedAnswers] = useState<Set<string>>(new Set())
  const [editingId, setEditingId] = useState<string>()
  const [editDraft, setEditDraft] = useState<BriefRow>()
  const [error, setError] = useState('')

  const pendingCount = rows.filter((row) => row.status === 'pending').length
  const unansweredFollowUps = useMemo(
    () => (analysis?.followUps ?? []).filter((item) => !appliedAnswers.has(item.id)),
    [analysis, appliedAnswers],
  )
  const canFinalize =
    rows.length > 0 && pendingCount === 0 && unansweredFollowUps.length === 0
  const isReading = readingCount > 0

  useEffect(() => {
    return () => {
      if (artworkUrl) URL.revokeObjectURL(artworkUrl)
    }
  }, [artworkUrl])

  async function loadFile(file: File, kind: 'artwork' | 'content') {
    if (file.size > maxFileSize) {
      const message = 'Choose a file smaller than 30 MB.'
      if (kind === 'artwork') setArtworkError(message)
      else setSheetError(message)
      return
    }

    setReadingCount((current) => current + 1)
    setError('')
    if (kind === 'artwork') setArtworkError('')
    else setSheetError('')
    try {
      if (kind === 'artwork') {
        const parsed = await readArtworkPdf(file)
        setArtwork(parsed)
        setArtworkUrl(URL.createObjectURL(file))
      } else {
        setContentSheet(await readContentSheet(file))
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'The document could not be read.'
      if (kind === 'artwork') setArtworkError(message)
      else setSheetError(message)
    } finally {
      setReadingCount((current) => Math.max(0, current - 1))
    }
  }

  function analyze() {
    setError('')
    if (!email.trim()) {
      setError('Paste the product-team email before generating a brief.')
      return
    }
    const result = buildRevisionBrief(email, artwork, contentSheet)
    setAnalysis(result)
    setRows(result.rows)
    setAnswers({})
    setAppliedAnswers(new Set())
    setEditingId(undefined)
    setEditDraft(undefined)
    window.setTimeout(() => document.getElementById('review')?.scrollIntoView({ behavior: 'smooth' }), 0)
  }

  function beginEdit(row: BriefRow) {
    setEditingId(row.id)
    setEditDraft({ ...row })
  }

  function saveEdit() {
    if (!editDraft) return
    setRows((current) =>
      current.map((row) =>
        row.id === editDraft.id ? { ...editDraft, status: 'pending' } : row,
      ),
    )
    setEditingId(undefined)
    setEditDraft(undefined)
  }

  function setStatus(id: string, status: BriefRow['status']) {
    setRows((current) => current.map((row) => row.id === id ? { ...row, status } : row))
  }

  function applyAnswer(followUp: FollowUp) {
    const answer = answers[followUp.id]?.trim()
    if (!answer) return
    setRows((current) =>
      current.map((row) => {
        if (row.id !== followUp.rowId) return row
        const answerText = `User answer (${followUp.title}): “${answer}”`
        if (followUp.id === 'pack-format') {
          return {
            ...row,
            location: `${row.location}. Pack-format confirmation: ${answer}`,
            source: `${row.source}; ${answerText}`,
            status: 'pending',
          }
        }
        return {
          ...row,
          newValue: answer,
          source: `${row.source}; ${answerText}`,
          status: 'pending',
        }
      }),
    )
    setAppliedAnswers((current) => new Set(current).add(followUp.id))
  }

  function updateAnswer(id: string, value: string) {
    setAnswers((current) => ({ ...current, [id]: value }))
    setAppliedAnswers((current) => {
      const next = new Set(current)
      next.delete(id)
      return next
    })
  }

  function handleFinalize() {
    if (!canFinalize) return
    downloadBrief(rows, answers)
  }

  function handleExportCsv() {
    if (!canFinalize) return
    downloadCsv(rows)
  }

  const documentWarnings = [...(artwork?.warnings ?? []), ...(contentSheet?.warnings ?? [])]

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Dancing Fish Granola Co. home">
          <span className="brand-mark">df</span>
          <span>DANCING FISH <b>GRANOLA CO.</b></span>
        </a>
        <span className="privacy-chip"><span className="privacy-dot" /> LOCAL & PRIVATE</span>
      </header>

      <section className="hero">
        <div className="eyebrow"><span>ARTWORK OPERATIONS</span><i /> REVISION BRIEF BUILDER</div>
        <h1>Turn a change request<br /><em>into a clear brief.</em></h1>
        <p>Read the email against the pack, catch knock-on changes, and give your designer a reviewable, source-linked instruction set.</p>
        <div className="hero-meta">
          <span><b>01</b> Add source files</span>
          <span><b>02</b> Review suggested changes</span>
          <span><b>03</b> Finalize the brief</span>
        </div>
      </section>

      <section className="workflow-card input-card" aria-labelledby="input-heading">
        <div className="section-heading">
          <div className="section-number">01</div>
          <div>
            <p className="kicker">SOURCE MATERIAL</p>
            <h2 id="input-heading">Start with the request</h2>
          </div>
          <span className="section-hint">Files are processed in this browser only.</span>
        </div>

        <div className="file-grid">
          <FileCard
            title="Current artwork"
            hint="Select the carton proof · PDF"
            fileName={artwork?.fileName}
            accept=".pdf,application/pdf"
            error={artworkError}
            onChoose={(file) => void loadFile(file, 'artwork')}
          />
          <FileCard
            title="Content sheet"
            hint="Select the product content · XLSX"
            fileName={contentSheet?.fileName}
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            error={sheetError}
            onChoose={(file) => void loadFile(file, 'content')}
          />
        </div>

        <label className="field-label" htmlFor="email">PRODUCT-TEAM EMAIL <span>Paste the original wording; line references are preserved.</span></label>
        <textarea
          id="email"
          className="email-input"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          rows={5}
          spellCheck
        />
        {error && <p className="error-banner" role="alert">{error}</p>}

        <div className="input-footer">
          <p>PDF and spreadsheet parsing runs locally. No document text is sent to a service.</p>
          <button className="primary-button" type="button" onClick={analyze} disabled={isReading}>
            {isReading ? 'Reading source files…' : 'Analyze request'} <span aria-hidden="true">→</span>
          </button>
        </div>
      </section>

      {(artwork || contentSheet) && (
        <section className="source-summary" aria-label="Uploaded source files">
          <div className="source-summary-title">
            <span className="check-badge">✓</span>
            <div><strong>Source files ready</strong><span>Extracted text is evidence, not an artwork approval.</span></div>
          </div>
          {artwork && (
            <details className="source-details">
              <summary>{artwork.fileName} · {artwork.sections.length} text lines extracted</summary>
              <div className="source-excerpts">
                {artwork.sections.slice(0, 8).map((section, index) => (
                  <p key={`${section.label}-${index}`}><small>{section.locationHint}</small>{section.text}</p>
                ))}
                {artwork.sections.length > 8 && <small>Showing the first 8 lines. Matching evidence will be cited in the brief.</small>}
              </div>
              {artworkUrl && <a className="text-link" href={artworkUrl} target="_blank" rel="noreferrer">Open artwork PDF in a new tab ↗</a>}
            </details>
          )}
          {contentSheet && (
            <details className="source-details">
              <summary>{contentSheet.fileName} · {contentSheet.sections.length} rows extracted</summary>
              <div className="source-excerpts">
                {contentSheet.sections.slice(0, 8).map((section, index) => (
                  <p key={`${section.label}-${index}`}><small>{section.label}</small>{section.text}</p>
                ))}
                {contentSheet.sections.length > 8 && <small>Showing the first 8 rows. Matching evidence will be cited in the brief.</small>}
              </div>
            </details>
          )}
          {documentWarnings.map((warning) => <p className="warning-line" key={warning}>! {warning}</p>)}
        </section>
      )}

      {analysis && (
        <section className="review-section" id="review" aria-labelledby="review-heading">
          <div className="review-header">
            <div>
              <p className="kicker">DRAFT ANALYSIS</p>
              <h2 id="review-heading">Review the proposed brief</h2>
              <p className="review-subtitle">Every row starts unapproved. Edit the wording or evidence, then accept or reject it.</p>
            </div>
            <div className="review-stats">
              <span><b>{rows.length}</b> proposed rows</span>
              <span><b>{analysis.followUps.length}</b> follow-ups</span>
            </div>
          </div>

          {analysis.conflicts.length > 0 && (
            <div className="conflict-panel">
              <div className="conflict-icon">!</div>
              <div>
                <strong>Needs attention before artwork release</strong>
                <ul>{analysis.conflicts.map((conflict) => <li key={conflict}>{conflict}</li>)}</ul>
              </div>
            </div>
          )}

          <div className="table-scroll">
            <table className="brief-table">
              <thead>
                <tr>
                  <th>Element</th>
                  <th>Current value on artwork</th>
                  <th>New value</th>
                  <th>Location on artwork</th>
                  <th>Reason for change</th>
                  <th>Source</th>
                  <th>Review</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className={`row-${row.status}`}>
                    {editingId === row.id && editDraft ? (
                      <>
                        <td colSpan={6}>
                          <div className="edit-grid">
                            {([
                              ['element', 'Element'],
                              ['currentValue', 'Current value on artwork'],
                              ['newValue', 'New value'],
                              ['location', 'Location on artwork'],
                              ['reason', 'Reason for change'],
                              ['source', 'Source'],
                            ] as const).map(([field, label]) => (
                              <label className="edit-field" key={field}>
                                <span>{label}</span>
                                <textarea
                                  value={editDraft[field]}
                                  onChange={(event) => setEditDraft({ ...editDraft, [field]: event.target.value })}
                                  rows={field === 'element' ? 1 : 3}
                                />
                              </label>
                            ))}
                          </div>
                        </td>
                        <td className="review-actions">
                          <button className="mini-button accept-button" type="button" onClick={saveEdit}>Save</button>
                          <button className="mini-button" type="button" onClick={() => { setEditingId(undefined); setEditDraft(undefined) }}>Cancel</button>
                        </td>
                      </>
                    ) : (
                      <>
                        <td><strong className="element-name">{row.element}</strong>{row.note && <small className="row-note">{row.note}</small>}</td>
                        <td>{row.currentValue}</td>
                        <td className="new-value">{row.newValue}</td>
                        <td>{row.location}</td>
                        <td>{row.reason}</td>
                        <td className="source-cell">{row.source}</td>
                        <td className="review-actions">
                          <span className={`status-label status-${row.status}`}>{row.status}</span>
                          <button className="mini-button" type="button" onClick={() => beginEdit(row)}>Edit</button>
                          <button className="mini-button accept-button" type="button" onClick={() => setStatus(row.id, 'accepted')} aria-label={`Accept ${row.element}`}>Accept</button>
                          <button className="mini-button reject-button" type="button" onClick={() => setStatus(row.id, 'rejected')} aria-label={`Reject ${row.element}`}>Reject</button>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {analysis.followUps.length > 0 && (
            <section className="followups" aria-labelledby="followups-heading">
              <div className="followups-heading">
                <div>
                  <p className="kicker">MISSING INFORMATION</p>
                  <h3 id="followups-heading">Resolve these follow-ups</h3>
                </div>
                <span>{unansweredFollowUps.length} open</span>
              </div>
              <div className="followup-grid">
                {analysis.followUps.map((followUp) => {
                  const applied = appliedAnswers.has(followUp.id)
                  return (
                    <article className={`followup-card${applied ? ' is-applied' : ''}`} key={followUp.id}>
                      <div className="followup-topline"><span>{applied ? '✓ Resolved' : 'Needs answer'}</span><b>{followUp.title}</b></div>
                      <p>{followUp.prompt}</p>
                      <textarea
                        aria-label={`Answer: ${followUp.title}`}
                        placeholder="Enter approved wording or decision…"
                        value={answers[followUp.id] ?? ''}
                        onChange={(event) => updateAnswer(followUp.id, event.target.value)}
                        rows={3}
                      />
                      <button
                        className="mini-button followup-apply"
                        type="button"
                        disabled={!answers[followUp.id]?.trim()}
                        onClick={() => applyAnswer(followUp)}
                      >
                        Apply answer to brief
                      </button>
                    </article>
                  )
                })}
              </div>
            </section>
          )}

          <section className="unchanged-panel" aria-labelledby="unchanged-heading">
            <div className="unchanged-title">
              <span className="lock-icon" aria-hidden="true">↗</span>
              <div><p className="kicker">PROTECT THE REST</p><h3 id="unchanged-heading">Designer must not change</h3></div>
            </div>
            <ul>{unchangedItems.map((item) => <li key={item}>{item}</li>)}</ul>
            <p className="barcode-note">Barcode instruction: leave the reserved area empty until GS1 provides the replacement.</p>
          </section>

          <div className="finalize-bar">
            <div>
              <strong>{canFinalize ? 'All review steps are complete.' : 'Brief is not ready to finalize.'}</strong>
              <span>
                {canFinalize
                  ? 'Only accepted rows will be included in the agency brief.'
                  : `${pendingCount} row(s) still need a decision · ${unansweredFollowUps.length} follow-up(s) need an answer applied.`}
              </span>
            </div>
            <div className="export-actions">
              <button className="secondary-button" type="button" disabled={!canFinalize} onClick={handleExportCsv}>Export CSV</button>
              <button className="primary-button" type="button" disabled={!canFinalize} onClick={handleFinalize}>Finalize & download <span aria-hidden="true">↓</span></button>
            </div>
          </div>
        </section>
      )}

      <footer className="page-footer">
        <span>DANCING FISH GRANOLA CO. <b>·</b> ARTWORK CHANGE WORKFLOW</span>
        <span>Drafting aid only · Verify all regulated copy with the responsible reviewer.</span>
      </footer>
    </main>
  )
}

export default App
