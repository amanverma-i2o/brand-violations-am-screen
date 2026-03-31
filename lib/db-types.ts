export type ProductStatus = "Active" | "Suppressed" | "Re-listed"

export type ResellerTag = "Active" | "New" | "Not Listed"

export const ENFORCEMENT_WORKFLOW_STATUSES = ["pending", "in_progress", "completed", "cancelled"] as const
export type EnforcementWorkflowStatus = (typeof ENFORCEMENT_WORKFLOW_STATUSES)[number]

export interface LegacyViolationRecord {
  id?: number
  org_name: string
  suspect_product_code: string
  suspect_image: string | null
  suspect_url: string | null
  suspect_title: string | null
  suspect_brand: string | null
  top_5_masters: string | null
  master_product_code_1: string | null
  master_title_1: string | null
  master_brand_1: string | null
  master_image_1: string | null
  master_product_code_2: string | null
  master_title_2: string | null
  master_brand_2: string | null
  master_image_2: string | null
  master_product_code_3: string | null
  master_title_3: string | null
  master_brand_3: string | null
  master_image_3: string | null
  master_product_code_4: string | null
  master_title_4: string | null
  master_brand_4: string | null
  master_image_4: string | null
  master_product_code_5: string | null
  master_title_5: string | null
  master_brand_5: string | null
  master_image_5: string | null
}

export interface AMViolationRecord {
  id?: number
  org_id: string | null
  org_name: string
  platform: string | null
  region: string | null
  period: string | null
  suspect_product_code: string
  suspect_title: string | null
  suspect_brand: string | null
  suspect_all_images: string | null
  suspect_bullet_points: string | null
  suspect_a_plus: string | null
  suspect_description: string | null
  suspect_category: string | null
  suspect_rating: string | null
  suspect_review_count: string | null
  suspect_url: string | null
  reseller_url: string | null
  product_code: string | null
  suspect_reseller_name: string | null
  lost_sales: string | null
  master_title: string | null
  master_brand: string | null
  master_all_images: string | null
  master_bullet_points: string | null
  master_a_plus: string | null
  master_description: string | null
  master_category: string | null
  master_rating: string | null
  master_review_count: string | null
  master_type: string | null
  violation_type: string | null
  pc_category: string | null
  pc_brand: string | null
  rt_team_status: string | null
  rt_team_member: string | null
  comment: string | null
  product_status: ProductStatus | null
  product_status_date: string | null
  created_at?: string
  updated_at?: string
}

export interface KeywordRecord {
  id?: number
  keyword: string
  client_name: string | null
  org_id: string | null
  org_name: string
  number_of_pages: number | null
  region: string | null
  platform: string | null
  period: string | null
}

export interface CaseDataRecord {
  suspect_product_code: string
  case_status: string | null
  case_id: string | null
  infringement_types: string[] | null
  trademark_number: string | null
  complaint_verbiage: string | null
  case_notes: string | null
  status: string | null
  violation_types: string[] | null
  master_product_url: string | null
}

export interface UserSelectionRecord {
  suspect_product_code: string
  violation_types: string[] | null
  wrong_master: boolean
  master_rank: number | null
  action_taken: boolean
  custom_master_url: string | null
  partial_match: boolean
}

export interface NoteHistoryRecord {
  id?: number
  suspect_product_code: string
  note: string
  user: string | null
  created_at?: string
}

export interface EnforcementQueueRecord {
  id?: number
  suspect_product_code: string
  reseller_name: string
  platform: string | null
  region: string | null
  product_code: string | null
  status: EnforcementWorkflowStatus
  submitted_by: string | null
  submitted_at?: string
}

export interface ProductStatusHistoryRecord {
  id?: number
  suspect_product_code: string
  status: ProductStatus
  observed_date: string
  created_at?: string
}

export interface CaseData {
  caseStatus: string
  caseId: string
  infringementTypes?: string[]
  trademarkNumber?: string
  complaintVerbiage?: string
  caseNotes?: string
  status?: string
  violationTypes?: string[]
  masterProductUrl?: string
}

export interface UserSelection {
  violationTypes: string[]
  wrongMaster: boolean
  masterRank: number | null
  actionTaken?: boolean
  customMasterUrl?: string
  partialMatch?: boolean
}

export interface NoteHistoryEntry {
  note: string
  timestamp: string
  user?: string
}
