import type {
  AMViolationRecord,
  CaseData,
  CaseDataRecord,
  EnforcementQueueRecord,
  NoteHistoryEntry,
  NoteHistoryRecord,
  ProductStatus,
  UserSelection,
  UserSelectionRecord,
} from "@/lib/db-types"

type ProductStatusHistoryItem = {
  status: string
  date: string
}

export type AMViolationApiRow = AMViolationRecord & {
  product_status_history?: ProductStatusHistoryItem[] | string | null
}

export type AMViolationApiResponse = ReturnType<typeof mapViolationRow> & {
  suspect_image?: string | null
  master_image_1?: string | null
  suspect_reseller_url?: string | null
  details_loaded?: boolean | null
}

export function mapCaseDataRecord(row: CaseDataRecord): CaseData {
  return {
    caseStatus: row.case_status ?? "",
    caseId: row.case_id ?? "",
    infringementTypes: row.infringement_types ?? [],
    trademarkNumber: row.trademark_number ?? "",
    complaintVerbiage: row.complaint_verbiage ?? "",
    caseNotes: row.case_notes ?? "",
    status: row.status ?? "",
    violationTypes: row.violation_types ?? [],
    masterProductUrl: row.master_product_url ?? "",
  }
}

export function mapUserSelectionRecord(row: UserSelectionRecord): UserSelection {
  return {
    violationTypes: row.violation_types ?? [],
    wrongMaster: row.wrong_master,
    masterRank: row.master_rank,
    actionTaken: row.action_taken,
    customMasterUrl: row.custom_master_url ?? "",
    partialMatch: row.partial_match,
  }
}

export function mapNoteHistoryRecord(row: NoteHistoryRecord): NoteHistoryEntry {
  return {
    note: row.note,
    timestamp: row.created_at ?? new Date(0).toISOString(),
    ...(row.user ? { user: row.user } : {}),
  }
}

export function mapEnforcementRow(row: EnforcementQueueRecord & { submitted_at?: string | Date | null }) {
  const submittedAtValue = row.submitted_at as unknown
  const submittedAt =
    typeof submittedAtValue === "object" && submittedAtValue instanceof Date
      ? submittedAtValue.toISOString()
      : typeof submittedAtValue === "string"
        ? submittedAtValue
        : null

  return {
    id: row.id ?? null,
    status: row.status,
    reseller_name: row.reseller_name,
    submitted_at: submittedAt,
    platform: row.platform,
    region: row.region,
    product_code: row.product_code,
    submitted_by: row.submitted_by,
  }
}

export function mapViolationRow(row: AMViolationApiRow) {
  const { lost_sales, product_status_history, ...rest } = row

  return {
    ...rest,
    "lost sales": lost_sales,
    product_status_history: normalizeProductStatusHistory(product_status_history),
  }
}

function normalizeProductStatusHistory(value: AMViolationApiRow["product_status_history"]) {
  if (Array.isArray(value)) {
    return value
  }

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }

  return []
}
