export type ReviewStatus = 'pending' | 'accepted' | 'rejected'

export interface SourceSection {
  label: string
  text: string
  page?: number
  locationHint?: string
}

export interface ParsedDocument {
  fileName: string
  kind: 'artwork' | 'content'
  text: string
  sections: SourceSection[]
  warnings: string[]
}

export interface BriefRow {
  id: string
  element: string
  currentValue: string
  newValue: string
  location: string
  reason: string
  source: string
  status: ReviewStatus
  note?: string
}

export interface FollowUp {
  id: string
  title: string
  prompt: string
  rowId: string
}

export interface AnalysisResult {
  rows: BriefRow[]
  followUps: FollowUp[]
  conflicts: string[]
}
