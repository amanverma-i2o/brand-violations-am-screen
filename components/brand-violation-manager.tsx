"use client"

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"

// Removed duplicate imports for Dialog components
// import { DialogContent, DialogHeader, DialogFooter, DialogTitle, DialogDescription } from "@/components/ui/dialog"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { TableCell, TableRow, TableBody } from "@/components/ui/table"
import {
  Eye,
  X,
  Info,
  Upload,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Calendar,
  FileUp,
  FileDown,
  FileText,
  ExternalLink,
  Download,
  Filter,
  Edit,
} from "lucide-react"
import { useState, useEffect, useMemo, useRef } from "react"
import { cn } from "@/lib/utils" // Assuming cn utility is available
import type { AMViolationApiResponse } from "@/lib/api-mappers"
import jsPDF from "jspdf"
import html2canvas from "html2canvas"

type ViolationType = {
  org_name: string
  suspect_product_code: string
  suspect_image: string
  suspect_url: string
  suspect_title: string
  suspect_brand: string
  top_5_masters: string
  master_product_code_1: string
  master_title_1: string
  master_brand_1: string
  master_image_1: string
  master_product_code_2: string
  master_title_2: string
  master_brand_2: string
  master_image_2: string
  master_product_code_3: string
  master_title_3: string
  master_brand_3: string
  master_image_3: string
  master_product_code_4: string
  master_title_4: string
  master_brand_4: string
  master_image_4: string
  master_product_code_5: string
  master_title_5: string
  master_brand_5: string
  master_image_5: string
  master_type?: string
  violation_type?: string
  shortName?: string
}

// AM data interface
interface AMDataType {
  org_id: string
  org_name: string // Mapped from "Brands" column
  period?: string // Mapped from "Date" column
  region?: string // Marketplace region (US, CA, MX, etc.)
  platform?: string // Marketplace platform (Amazon, Walmart, etc.) - from "Platform" column
  suspect_product_code: string // From "suspect_product_code" column
  suspect_title: string // From "suspect_title" column
  suspect_brand: string
  suspect_all_images: string // Mapped from "Suspect_Image_Rainforest" column
  suspect_bullet_points: string
  suspect_a_plus: string // Mapped from "suspect_a_plus_content" column
  suspect_description: string // From "suspect_description" column
  suspect_category: string // From "suspect_category" column
  suspect_rating: string // From "suspect_rating" column
  suspect_review_count: string // Mapped from "suspect_review_counts" column
  suspect_image?: string
  suspect_url?: string // From "suspect_url" column
  reseller_url?: string // From "Reseller URL" column
  suspect_reseller_url?: string
  product_code: string // Mapped from "Master ASIN" column
  suspect_reseller_name: string // Mapped from "sellers_last_30_days" column
  "lost sales": string // Mapped from "lost_sales" column
  master_title: string
  master_brand: string // From "master_brand" column
  master_all_images: string
  master_image_1?: string
  master_bullet_points: string
  master_a_plus: string
  master_description: string
  master_category: string
  master_rating: string
  master_review_count: string
  violation_type: string // Mapped from "Violation Type" column
  master_type?: string // Product group/type
  pc_category?: string // From "pc_category" column
  pc_brand?: string // Product brand from PC
  rt_team_status?: string // From "RT Team Status" column
  rt_team_member?: string // From "RT Team Member" column
  comment?: string // From "Comment" column
  caseStatus?: string
  caseId?: string
  product_status?: "Active" | "Suppressed" | "Re-listed" // Fetched weekly every Monday
  product_status_date?: string // Date current status was first observed (YYYY-MM-DD)
  product_status_history?: Array<{ status: "Active" | "Suppressed" | "Re-listed"; date: string }> // Weekly snapshots oldest → newest
  reseller_tag?: "Active" | "New" | "Not Listed" // Weekly change tag for the reseller in enforcement modal
  details_loaded?: boolean
}

type UserSelection = {
  violationTypes: string[]
  wrongMaster: boolean
  masterRank: number | null
  actionTaken?: boolean // Track if user has clicked Next/Previous
  customMasterUrl?: string
  partialMatch?: boolean // NEW: Track if user marked this as partial match
}

type AmCaseDataEntry = {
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

type EnforcementStatus = "pending" | "completed" | "in_progress" | "cancelled"

type KeywordApiRow = {
  keyword: string
  platform?: string | null
}

type EnforcementApiRow = {
  id?: number | null
  status?: EnforcementStatus | null
  reseller_name?: string | null
  submitted_at?: string | null
}

const getIdentificationDate = (suspectCode: string): Date => {
  // Generate consistent random dates based on suspect code for stability across renders
  const hash = suspectCode.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0)
  const daysAgo = (hash % 30) + 1 // Random 1-30 days ago
  const date = new Date()
  date.setDate(date.getDate() - daysAgo)
  return date
}

const formatIdentificationDate = (suspectCode: string): string => {
  const identifiedDate = getIdentificationDate(suspectCode)
  const now = new Date()
  const diffTime = Math.abs(now.getTime() - identifiedDate.getTime())
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))

  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
  const month = monthNames[identifiedDate.getMonth()]
  const day = identifiedDate.getDate()

  const daysText = diffDays === 0 ? "today" : diffDays === 1 ? "1 day" : `${diffDays} days`

  return `${month} ${day} (${daysText})`
}

const detectPlatform = (productCode: string): "amazon" | "walmart" => {
  // Amazon ASINs typically start with B0 followed by alphanumeric
  if (productCode && productCode.startsWith("B0")) {
    return "amazon"
  }
  // Default to walmart for other patterns
  return "walmart"
}

const normalizeViolationType = (type: string): string => {
  if (!type) return ""
  const lowerType = type.toLowerCase()

  // Handle various multipack spellings
  if (lowerType.includes("multi")) {
    return "Multipack"
  }
  // Handle trademark variations
  else if (lowerType.includes("trademark")) {
    return "Trademark"
  }
  // Handle image variations
  else if (lowerType.includes("image")) {
    return "Image"
  }
  // Handle bundle variations
  else if (lowerType.includes("bundle")) {
    return "Bundle"
  }
  // Handle duplicate variations
  else if (lowerType.includes("duplicate")) {
    return "Duplicate"
  }

  return type
}

const parseViolationTypes = (violationType: string): string[] => {
  if (!violationType) return []
  // Split by comma (used in CSV) or forward slash (legacy support)
  const delimiter = violationType.includes(",") ? "," : "/"
  return violationType
    .split(delimiter)
    .map((v) => {
      const trimmed = v.trim()
      // Normalize to standard violation type names used in checkboxes
      return normalizeViolationType(trimmed)
    })
    .filter(Boolean)
}

// Smart parser for reseller names that handles company suffixes
const parseResellerNames = (resellerString: string): string[] => {
  if (!resellerString) return []
  
  // Company suffixes that should stay with the previous part
  const companySuffixes = ['LLC', 'Inc', 'Inc.', 'Co', 'Co.', 'Corp', 'Corp.', 'Ltd', 'Ltd.', 'L.L.C.', 'L.P.', 'LP']
  
  // Split by comma first
  const parts = resellerString.split(',').map(s => s.trim()).filter(Boolean)
  
  const resellers: string[] = []
  let currentReseller = ''
  
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]
    
    // Check if this part is a company suffix
    if (companySuffixes.includes(part)) {
      // Append to previous reseller name
      currentReseller += ', ' + part
    } else {
      // If we have a current reseller being built, save it
      if (currentReseller) {
        resellers.push(currentReseller)
      }
      // Start new reseller
      currentReseller = part
    }
  }
  
  // Don't forget the last one
  if (currentReseller) {
    resellers.push(currentReseller)
  }
  
  return resellers
}

// Parse reseller URLs that are comma-separated
const parseResellerUrls = (urlString: string): string[] => {
  if (!urlString) return []
  // Split by comma and filter out empty strings
  return urlString.split(',').map(url => url.trim()).filter(Boolean)
}

// Calculate enforcement priority based ONLY on violation listing count
const calculateEnforcementPriority = (violationListingCount: number): "high" | "medium" | "low" => {
  // High Priority: More than 5 violation listings
  if (violationListingCount > 5) return "high"
  // Medium Priority: 3-5 violation listings
  if (violationListingCount >= 3) return "medium"
  // Low Priority: 1-2 violation listings
  return "low"
}

// Generate marketplace product URL based on platform, region, and product code
const getMarketplaceProductUrl = (productCode: string, platform?: string, region?: string): string => {
  const normalizedPlatform = platform?.toLowerCase() || "amazon"
  const normalizedRegion = region?.toUpperCase() || "US"
  
  if (normalizedPlatform === "amazon") {
    // Map region codes to Amazon domain
    const amazonDomainMap: Record<string, string> = {
      US: "amazon.com",
      CA: "amazon.ca",
      MX: "amazon.com.mx",
      UK: "amazon.co.uk",
      DE: "amazon.de",
      FR: "amazon.fr",
      IT: "amazon.it",
      ES: "amazon.es",
      JP: "amazon.co.jp",
      IN: "amazon.in",
      BR: "amazon.com.br",
      AU: "amazon.com.au",
    }
    
    const domain = amazonDomainMap[normalizedRegion] || "amazon.com"
    return `https://www.${domain}/dp/${productCode}`
  } 
  else if (normalizedPlatform === "walmart") {
    // Map region codes to Walmart domain
    const walmartDomainMap: Record<string, string> = {
      US: "walmart.com",
      CA: "walmart.ca",
      MX: "walmart.com.mx",
    }
    
    const domain = walmartDomainMap[normalizedRegion] || "walmart.com"
    return `https://www.${domain}/ip/${productCode}`
  }
  
  // Default fallback to Amazon US
  return `https://www.amazon.com/dp/${productCode}`
}

// Get risk level badge color
const getRiskLevelColor = (risk: "high" | "medium" | "low") => {
  switch (risk) {
    case "high": return "bg-red-100 text-red-700 border-red-300"
    case "medium": return "bg-orange-100 text-orange-700 border-orange-300"
    case "low": return "bg-green-100 text-green-700 border-green-300"
  }
}

// Get action status badge color
const getActionStatusColor = (status: string) => {
  switch (status) {
    case "not_started": return "bg-gray-100 text-gray-700"
    case "submitted": return "bg-blue-100 text-blue-700"
    case "in_review": return "bg-yellow-100 text-yellow-700"
    case "resolved": return "bg-green-100 text-green-700"
    case "rejected": return "bg-red-100 text-red-700"
    default: return "bg-gray-100 text-gray-700"
  }
}

const mapProductGroup = (masterType: string | undefined): string => {
  if (!masterType || masterType.trim() === "") return "Others"

  const normalized = masterType.trim().toLowerCase()

  if (normalized === "core assortment" || normalized === "core") return "Assortment"
  if (normalized === "assortment variations" || normalized === "variation") return "Assortment Variations"
  if (normalized === "1p catalogue" || normalized === "catalogue with 1p offer in last 3 months") return "1P Products"
  if (normalized === "non-core") return "Others"

  return "Others"
}

const fetchJson = async <T,>(input: RequestInfo | URL, init?: RequestInit): Promise<T> => {
  const apiKey = process.env.NEXT_PUBLIC_API_KEY
  const headers: Record<string, string> = {
    ...(init?.headers as Record<string, string>),
    ...(apiKey ? { "x-api-key": apiKey } : {}),
  }
  const response = await fetch(input, { ...init, headers })
  if (!response.ok) {
    const errorText = await response.text().catch(() => "")
    throw new Error(errorText || `Request failed with status ${response.status}`)
  }

  return response.json() as Promise<T>
}

const toPrimaryImage = (imageList?: string) => imageList?.split(",")[0]?.trim() || ""

const normalizeEnforcementStatus = (status: string | null | undefined): EnforcementStatus | null => {
  if (!status) return null

  if (status === "ordered" || status === "received") {
    return "in_progress"
  }

  if (status === "pending" || status === "completed" || status === "in_progress" || status === "cancelled") {
    return status
  }

  return null
}

export function BrandViolationManager() {
  const [amCaseData, setAmCaseData] = useState<Record<string, AmCaseDataEntry>>({})

  const [violations, setViolations] = useState<ViolationType[]>([])
  const [loading, setLoading] = useState(true)
  const [shortNames, setShortNames] = useState<Record<string, string>>({})
  const [selectedViolation, setSelectedViolation] = useState<ViolationType | null>(null)
  const [currentModalIndex, setCurrentModalIndex] = useState(0)
  const [selectedViolationTypes, setSelectedViolationTypes] = useState<string[]>([])
  // Removed wrongMasterProduct state
  const [notAViolation, setNotAViolation] = useState(false) // This state is now unused but kept for now
  const [showValidationTooltip, setShowValidationTooltip] = useState(false)
  const [selectedMasterRank, setSelectedMasterRank] = useState<number | null>(null)
  const [customMasterUrl, setCustomMasterUrl] = useState<string>("")
  const [partialMatch, setPartialMatch] = useState(false)
  const [urlValidation, setUrlValidation] = useState<{
    isValid: boolean | null
    platform: "Amazon" | "Walmart" | null
    productId: string | null
  }>({ isValid: null, platform: null, productId: null })
  const [currentPage, setCurrentPage] = useState(1)
  const [recordsPerPage, setRecordsPerPage] = useState(50) // Made configurable
  const [selectedOrgName, setSelectedOrgName] = useState<string>("All Organizations")
  const [orgNames, setOrgNames] = useState<string[]>([])
  // Removed orgDropdownOpen state
  const [userSelections, setUserSelections] = useState<Record<string, UserSelection>>({})
  const [selectedDetail, setSelectedDetail] = useState<ViolationType | null>(null)
  const [selectedProductGroup, setSelectedProductGroup] = useState<string | null>(null)
  const [selectedViolationTypeFilter, setSelectedViolationTypeFilter] = useState<string | null>(null)
  const [selectedInfringementTypeFilter, setSelectedInfringementTypeFilter] = useState<string | null>(null)
  const [selectedCaseStatusFilter, setSelectedCaseStatusFilter] = useState<string | null>(null)
  const [isKPIRowExpanded, setIsKPIRowExpanded] = useState(false)
  const [currentView, setCurrentView] = useState<"product" | "reseller">("product")
  const [amOrgDropdownOpen, setAmOrgDropdownOpen] = useState(false)
  
  // Reseller View states
  const [expandedResellers, setExpandedResellers] = useState<Set<string>>(new Set())
  const [resellerRiskFilter, setResellerRiskFilter] = useState<string | null>(null)
  const [resellerActionFilter, setResellerActionFilter] = useState<string | null>(null)
  const [resellerData, setResellerData] = useState<Record<string, {
    actionStatus: "not_started" | "submitted" | "in_review" | "resolved" | "rejected"
    detectedDate: string
    lastActionDate?: string
    evidence: {
      screenshots: boolean
      listingUrls: boolean
      buyBoxProof: boolean
    }
  }>>({})
  const [expandedProducts, setExpandedProducts] = useState<Set<string>>(new Set())
  const [amSelectedOrgName, setAmSelectedOrgName] = useState<string>("")
  const [amOrgNames, setAmOrgNames] = useState<string[]>([]) // DECLARED HERE

  // Keywords modal state
  const [isKeywordsModalOpen, setIsKeywordsModalOpen] = useState(false)
  // keywords: { "Amazon US": string[], "Walmart US": string[] }
  const [keywords, setKeywords] = useState<Record<string, string[]>>({})
  const [keywordsLoading, setKeywordsLoading] = useState(false)
  const [keywordSearch, setKeywordSearch] = useState("")
  const [newKeyword, setNewKeyword] = useState("")
  const [selectedKeywordMarketplace, setSelectedKeywordMarketplace] = useState("Amazon US")

  // Note modal state
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false)
  const [selectedNoteProductCode, setSelectedNoteProductCode] = useState<string>("")
  const [currentNote, setCurrentNote] = useState("")
  const [noteHistory, setNoteHistory] = useState<Record<string, Array<{ note: string; timestamp: string; user?: string }>>>({})
  const [noteModalTab, setNoteModalTab] = useState<"current" | "history">("current")

  // Enforcement modal state
  const [isTestBuyModalOpen, setIsTestBuyModalOpen] = useState(false)
  const [selectedTestBuyProductCode, setSelectedTestBuyProductCode] = useState<string>("")
  const [testBuyStatus, setTestBuyStatus] = useState<Record<string, EnforcementStatus>>({})
  const [selectedTestBuyProduct, setSelectedTestBuyProduct] = useState<AMDataType | null>(null)
  const [selectedTestBuyReseller, setSelectedTestBuyReseller] = useState<string>("")

  const [salesSortOrder, setSalesSortOrder] = useState<"asc" | "desc" | null>(null)

  // AM data state
  const [amData, setAmData] = useState<AMDataType[]>([])
  const [selectedAmDetail, setSelectedAmDetail] = useState<AMDataType | null>(null)

  // AM modal
  // Renamed states to match the update's convention (isAmModalOpen, setIsAmModalOpen)
  const [isAmModalOpen, setIsAmModalOpen] = useState(false)
  const [selectedAmRecord, setSelectedAmRecord] = useState<AMDataType | null>(null)
  const [currentAmIndex, setCurrentAmIndex] = useState(0)
  const [amViolationTypes, setAmViolationTypes] = useState<string[]>([])
  const [amValidationStatus, setAmValidationStatus] = useState<string>("")

  // Renamed state for AM custom master URL
  const [masterProductUrl, setMasterProductUrl] = useState("")
  // Renamed state for AM URL validation
  const [amUrlValidation, setAmUrlValidation] = useState<{
    isValid: boolean | null
    platform: "Amazon" | "Walmart" | null
    productId: string | null
    error?: string // Add error field for more specific messages
  }>({ isValid: null, platform: null, productId: null })

  const [suspectImageIndex, setSuspectImageIndex] = useState(0)
  const [masterImageIndex, setMasterImageIndex] = useState(0)

  // Case Documentation fields
  const [showCaseDocumentation, setShowCaseDocumentation] = useState(false)
  const [infringementTypes, setInfringementTypes] = useState<string[]>([])
  const [trademarkNumber, setTrademarkNumber] = useState<string>("")
  const [complaintVerbiage, setComplaintVerbiage] = useState<string>("")
  const [caseNotes, setCaseNotes] = useState<string>("")
  
  // Tab state for modal footer
  const [activeModalTab, setActiveModalTab] = useState<"case-details" | "documentation">("case-details")
  
  // Apply complaint verbiage to all records
  const [applyVerbiageToAll, setApplyVerbiageToAll] = useState<boolean>(false)
  
  // Track if any changes were made to the current record
  const [hasChanges, setHasChanges] = useState<boolean>(false)
  
  // Store verbiage templates keyed by violation+infringement type combination
  const [verbiageTemplates, setVerbiageTemplates] = useState<Record<string, string>>({})
  
  // Track selected records for PDF download (max 50)
  const [selectedRecords, setSelectedRecords] = useState<Set<string>>(new Set())

  const [selectedDateRange, setSelectedDateRange] = useState<string>("Till Date")
  const [dateDropdownOpen, setDateDropdownOpen] = useState(false)
  const [customStartDate, setCustomStartDate] = useState<string>("")
  const [customEndDate, setCustomEndDate] = useState<string>("")
  const [showCustomDatePicker, setShowCustomDatePicker] = useState(false)

  // Upload modal state variables
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [uploadMode, setUploadMode] = useState<"manual" | "bulk">("manual")
  const [uploadData, setUploadData] = useState({
    sellerUrl: "",
    masterUrl: "",
    violationType: "", // Single selection instead of array
  })
  const [bulkFile, setBulkFile] = useState<File | null>(null)

  const didHydrateUserSelectionsRef = useRef(false)
  const userSelectionsSaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const caseDataSaveTimeoutsRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  // Marketplace state variables
  const [selectedMarketplaces, setSelectedMarketplaces] = useState<string[]>([])
  const [marketplaceDropdownOpen, setMarketplaceDropdownOpen] = useState(false)

  // Filter panel state
  const [filterPanelOpen, setFilterPanelOpen] = useState(false)
  const [filterMasterProduct, setFilterMasterProduct] = useState("")
  const [filterSellerName, setFilterSellerName] = useState("")
  const [filterSuspectProduct, setFilterSuspectProduct] = useState("")
  const [filterBrand, setFilterBrand] = useState("")
  const [filterCategory, setFilterCategory] = useState("")

  const marketplaceOptions = [
    { id: "amazon-us", marketplace: "Amazon", region: "US", logo: "/images/amazon-logo.png" },
    { id: "amazon-ca", marketplace: "Amazon", region: "CA", logo: "/images/amazon-logo.png" },
    { id: "amazon-mx", marketplace: "Amazon", region: "MX", logo: "/images/amazon-logo.png" },
    { id: "walmart-us", marketplace: "Walmart", region: "US", logo: "/images/image.png" },
    { id: "walmart-ca", marketplace: "Walmart", region: "CA", logo: "/images/image.png" },
  ]

  const toggleMarketplace = (id: string) => {
    setSelectedMarketplaces((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
  }

  const getMarketplaceDisplay = () => {
    if (selectedMarketplaces.length === 0) return "All Marketplaces"
    if (selectedMarketplaces.length === 1) {
      const selected = marketplaceOptions.find((opt) => opt.id === selectedMarketplaces[0])
      return selected ? `${selected.marketplace} ${selected.region}` : "All Marketplaces"
    }
    const first = marketplaceOptions.find((opt) => opt.id === selectedMarketplaces[0])
    return first ? `${first.marketplace} ${first.region} +${selectedMarketplaces.length - 1}` : "All Marketplaces"
  }

  // Generate template key from violation and infringement types
  const generateTemplateKey = (violationTypes: string[], infringementTypes: string[]) => {
    const sortedViolations = [...violationTypes].sort().join(",")
    const sortedInfringements = [...infringementTypes].sort().join(",")
    return `${sortedViolations}|${sortedInfringements}`
  }

  const mergeCaseDataEntry = (existing: AmCaseDataEntry | undefined, partial: Partial<AmCaseDataEntry> = {}): AmCaseDataEntry => ({
    caseStatus: partial.caseStatus ?? existing?.caseStatus ?? "NA",
    caseId: partial.caseId ?? existing?.caseId ?? "",
    infringementTypes: partial.infringementTypes ?? existing?.infringementTypes ?? [],
    trademarkNumber: partial.trademarkNumber ?? existing?.trademarkNumber ?? "",
    complaintVerbiage: partial.complaintVerbiage ?? existing?.complaintVerbiage ?? "",
    caseNotes: partial.caseNotes ?? existing?.caseNotes ?? "",
    status: partial.status ?? existing?.status ?? "",
    violationTypes: partial.violationTypes ?? existing?.violationTypes ?? [],
    masterProductUrl: partial.masterProductUrl ?? existing?.masterProductUrl ?? "",
  })

  const updateLocalCaseData = (productCode: string, partial: Partial<AmCaseDataEntry>) => {
    let nextEntry: AmCaseDataEntry = mergeCaseDataEntry(undefined, partial)

    setAmCaseData((prev) => {
      nextEntry = mergeCaseDataEntry(prev[productCode], partial)
      return {
        ...prev,
        [productCode]: nextEntry,
      }
    })

    return nextEntry
  }

  const persistCaseDataEntry = async (productCode: string, entry: AmCaseDataEntry) => {
    try {
      const response = await fetchJson<{ data?: AmCaseDataEntry }>(`/api/case-data/${encodeURIComponent(productCode)}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(entry),
      })

      if (response.data) {
        setAmCaseData((prev) => ({
          ...prev,
          [productCode]: mergeCaseDataEntry(prev[productCode], response.data),
        }))
      }
    } catch (error) {
      console.error("[v0] Failed to persist case data:", productCode, error)
    }
  }

  const buildCurrentAmCaseDataEntry = (productCode: string): AmCaseDataEntry =>
    mergeCaseDataEntry(amCaseData[productCode], {
      status: hasChanges ? "Completed" : (amCaseData[productCode]?.status || ""),
      violationTypes: amViolationTypes,
      infringementTypes: infringementTypes,
      trademarkNumber: trademarkNumber,
      complaintVerbiage: complaintVerbiage,
      caseNotes: caseNotes,
      masterProductUrl: masterProductUrl,
    })

  const persistCurrentAmRecord = async () => {
    if (!selectedAmRecord) return

    const currentProductCode = selectedAmRecord.suspect_product_code
    const entry = buildCurrentAmCaseDataEntry(currentProductCode)
    updateLocalCaseData(currentProductCode, entry)
    await persistCaseDataEntry(currentProductCode, entry)
  }

  const scheduleInlineCaseDataSave = (productCode: string, partial: Partial<AmCaseDataEntry>) => {
    const entry = updateLocalCaseData(productCode, partial)
    const existingTimeout = caseDataSaveTimeoutsRef.current[productCode]
    if (existingTimeout) {
      clearTimeout(existingTimeout)
    }

    caseDataSaveTimeoutsRef.current[productCode] = setTimeout(() => {
      void persistCaseDataEntry(productCode, entry)
      delete caseDataSaveTimeoutsRef.current[productCode]
    }, 1000)
  }

  const loadNoteHistory = async (productCode: string) => {
    try {
      const history = await fetchJson<Array<{ note: string; timestamp: string; user?: string }>>(
        `/api/notes?code=${encodeURIComponent(productCode)}`,
      )
      setNoteHistory((prev) => ({
        ...prev,
        [productCode]: history,
      }))
    } catch (error) {
      console.error("[v0] Failed to load note history:", productCode, error)
      setNoteHistory((prev) => ({
        ...prev,
        [productCode]: [],
      }))
    }
  }

  const getKeywordApiContext = (marketplaceLabel: string) => {
    const [platform = "", region = "US"] = marketplaceLabel.split(" ")
    return { platform, region }
  }

  const addKeyword = async () => {
    const keyword = newKeyword.trim()
    if (!keyword || !amSelectedOrgName || amSelectedOrgName === "All Organizations") {
      return
    }

    const { platform, region } = getKeywordApiContext(selectedKeywordMarketplace)
    const existingKeywords = keywords[selectedKeywordMarketplace] || []
    const alreadyExists = existingKeywords.some((item) => item.toLowerCase() === keyword.toLowerCase())

    if (alreadyExists) {
      setNewKeyword("")
      return
    }

    try {
      await fetchJson("/api/keywords", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          keyword,
          orgName: amSelectedOrgName,
          platform,
          region,
        }),
      })

      setKeywords((prev) => ({
        ...prev,
        [selectedKeywordMarketplace]: [keyword, ...(prev[selectedKeywordMarketplace] || [])],
      }))
      setNewKeyword("")
    } catch (error) {
      console.error("[v0] Failed to add keyword:", error)
    }
  }

  const removeKeyword = async (keyword: string) => {
    if (!amSelectedOrgName || amSelectedOrgName === "All Organizations") {
      return
    }

    const { platform, region } = getKeywordApiContext(selectedKeywordMarketplace)

    try {
      await fetchJson("/api/keywords", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          keyword,
          orgName: amSelectedOrgName,
          platform,
          region,
        }),
      })

      setKeywords((prev) => ({
        ...prev,
        [selectedKeywordMarketplace]: (prev[selectedKeywordMarketplace] || []).filter((item) => item !== keyword),
      }))
    } catch (error) {
      console.error("[v0] Failed to remove keyword:", error)
    }
  }

  const submitEnforcementRequest = async () => {
    if (!selectedTestBuyProduct || !selectedTestBuyReseller) return

    try {
      const response = await fetchJson<{ data?: { status?: EnforcementStatus | null } }>("/api/enforcement", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          suspectProductCode: selectedTestBuyProductCode,
          resellerName: selectedTestBuyReseller,
          platform: selectedTestBuyProduct.platform,
          region: selectedTestBuyProduct.region,
          productCode: selectedTestBuyProduct.product_code,
        }),
      })

      setTestBuyStatus((prev) => ({
        ...prev,
        [selectedTestBuyProductCode]: response.data?.status || "pending",
      }))
      setIsTestBuyModalOpen(false)
      setSelectedTestBuyReseller("")
    } catch (error) {
      console.error("[v0] Failed to submit enforcement request:", error)
    }
  }

  const getEnforcementResellerOptions = (product: AMDataType) => {
    return Array.from(
      new Map(
        amData
          .filter((item) => item.product_code === product.product_code)
          .flatMap((item) =>
            parseResellerNames(item.suspect_reseller_name || "").map((resellerName) => [
              resellerName,
              {
                resellerName,
                platform: item.platform,
                region: item.region,
              },
            ] as const),
          ),
      ).values(),
    )
  }

  const mapAmApiRecord = (record: AMViolationApiResponse): AMDataType => ({
    org_id: record.org_id ?? "",
    org_name: record.org_name,
    period: record.period ?? "",
    region: record.region ?? "",
    platform: record.platform ?? "",
    suspect_product_code: record.suspect_product_code,
    suspect_title: record.suspect_title ?? "",
    suspect_brand: record.suspect_brand ?? "",
    suspect_all_images: record.suspect_all_images ?? "",
    suspect_bullet_points: record.suspect_bullet_points ?? "",
    suspect_a_plus: record.suspect_a_plus ?? "",
    suspect_description: record.suspect_description ?? "",
    suspect_category: record.suspect_category ?? "",
    suspect_rating: record.suspect_rating ?? "",
    suspect_review_count: record.suspect_review_count ?? "",
    suspect_image: record.suspect_image ?? toPrimaryImage(record.suspect_all_images ?? undefined),
    suspect_url: record.suspect_url ?? "",
    reseller_url: record.reseller_url ?? "",
    suspect_reseller_url: record.suspect_reseller_url ?? record.reseller_url ?? "",
    product_code: record.product_code ?? "",
    suspect_reseller_name: record.suspect_reseller_name ?? "",
    "lost sales": record["lost sales"] ?? "",
    master_title: record.master_title ?? "",
    master_brand: record.master_brand ?? "",
    master_all_images: record.master_all_images ?? "",
    master_image_1: record.master_image_1 ?? toPrimaryImage(record.master_all_images ?? undefined),
    master_bullet_points: record.master_bullet_points ?? "",
    master_a_plus: record.master_a_plus ?? "",
    master_description: record.master_description ?? "",
    master_category: record.master_category ?? "",
    master_rating: record.master_rating ?? "",
    master_review_count: record.master_review_count ?? "",
    violation_type: record.violation_type ?? "",
    master_type: mapProductGroup(record.master_type ?? undefined),
    pc_category: record.pc_category ?? "",
    pc_brand: record.pc_brand ?? "",
    rt_team_status: record.rt_team_status ?? "",
    rt_team_member: record.rt_team_member ?? "",
    comment: record.comment ?? "",
    product_status: record.product_status ?? undefined,
    product_status_date: record.product_status_date ?? "",
    product_status_history: Array.isArray(record.product_status_history) ? record.product_status_history : [],
    details_loaded: Boolean(record.details_loaded),
  })

  const mergeAmRecordIntoState = (record: AMDataType) => {
    setAmData((prev) =>
      prev.map((item) => (item.suspect_product_code === record.suspect_product_code ? { ...item, ...record } : item)),
    )
    setSelectedAmRecord((prev) =>
      prev?.suspect_product_code === record.suspect_product_code ? { ...prev, ...record } : prev,
    )
    return record
  }

  const hydrateAmRecordDetails = async (productCode: string): Promise<AMDataType | null> => {
    const existingRecord = amData.find((item) => item.suspect_product_code === productCode)
    if (existingRecord?.details_loaded) {
      return existingRecord
    }

    try {
      const record = mapAmApiRecord(await fetchJson<AMViolationApiResponse>(`/api/violations/${encodeURIComponent(productCode)}`))
      return mergeAmRecordIntoState(record)
    } catch (error) {
      console.error("[v0] Failed to hydrate AM record details:", productCode, error)
      return existingRecord ?? null
    }
  }
  
  // Toggle record selection for PDF download
  const toggleRecordSelection = (productCode: string) => {
    setSelectedRecords((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(productCode)) {
        newSet.delete(productCode)
      } else {
        if (newSet.size < 50) {
          newSet.add(productCode)
        }
      }
      return newSet
    })
  }
  
  // Helper function to load image as data URL
  const loadImageAsDataURL = async (url: string): Promise<string | null> => {
    try {
      // Create a canvas to draw the image
      const img = document.createElement('img')
      img.crossOrigin = 'anonymous'
      
      return new Promise((resolve) => {
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas')
            canvas.width = img.width
            canvas.height = img.height
            const ctx = canvas.getContext('2d')
            if (ctx) {
              ctx.drawImage(img, 0, 0)
              const dataURL = canvas.toDataURL('image/jpeg', 0.8)
              resolve(dataURL)
            } else {
              resolve(null)
            }
          } catch (e) {
            console.log("[v0] Canvas error:", e)
            resolve(null)
          }
        }
        img.onerror = () => resolve(null)
        img.src = url
      })
    } catch (error) {
      console.log("[v0] Image load error:", error)
      return null
    }
  }
  
  // Generate PDF from selected records
  const generatePDF = async () => {
    // Build a snapshot of case data with current modal values merged in (no setTimeout needed)
    const caseDataSnapshot = { ...amCaseData }
    if (isAmModalOpen && selectedAmRecord) {
      const currentProductCode = selectedAmRecord.suspect_product_code
      caseDataSnapshot[currentProductCode] = {
        ...caseDataSnapshot[currentProductCode],
        violationTypes: amViolationTypes,
        infringementTypes: infringementTypes,
        trademarkNumber: trademarkNumber,
        complaintVerbiage: complaintVerbiage,
        caseNotes: caseNotes,
        masterProductUrl: masterProductUrl,
      }
      // Also persist to state for UI consistency
      setAmCaseData(caseDataSnapshot)
    }

    const selectedData = await Promise.all(
      filteredAmData
        .filter((record) => selectedRecords.has(record.suspect_product_code))
        .map(async (record) => (await hydrateAmRecordDetails(record.suspect_product_code)) || record),
    )
    if (selectedData.length === 0) return

    const pdf = new jsPDF("p", "mm", "a4")
    const pageWidth = pdf.internal.pageSize.getWidth()
    const pageHeight = pdf.internal.pageSize.getHeight()

    for (let i = 0; i < selectedData.length; i++) {
      const record = selectedData[i]
      const caseData = caseDataSnapshot[record.suspect_product_code] || {}
      
      if (i > 0) pdf.addPage()
      
      // Add title
      pdf.setFontSize(16)
      pdf.setFont("helvetica", "bold")
      pdf.text(`Suspect vs Master Comparison`, 15, 15)
      
      pdf.setFontSize(10)
      pdf.setFont("helvetica", "normal")
      pdf.text(`Record ${i + 1} of ${selectedData.length} | ASIN: ${record.suspect_product_code}`, 15, 22)
      
      let yPosition = 30
      
      // Helper function to add table row
      const addTableRow = (label: string, suspectValue: string, masterValue: string, isMultiline = false) => {
        pdf.setDrawColor(220, 220, 220)
        pdf.line(15, yPosition, 195, yPosition)
        yPosition += 3
        pdf.setFontSize(8)
        pdf.setFont("helvetica", "bold")
        
        // Wrap label text if it's too long (max width ~45)
        const labelLines = pdf.splitTextToSize(label, 45)
        pdf.text(labelLines, 17, yPosition + 3)
        
        pdf.setFont("helvetica", "normal")
        
        if (isMultiline) {
          const suspectLines = pdf.splitTextToSize(suspectValue, 60)
          const masterLines = pdf.splitTextToSize(masterValue, 60)
          const labelHeight = labelLines.length * 3.5
          const rowHeight = Math.max(suspectLines.length, masterLines.length, labelLines.length) * 3.5
          
          pdf.text(suspectLines, 65, yPosition + 3)
          pdf.text(masterLines, 130, yPosition + 3)
          yPosition += Math.max(rowHeight, 8)
        } else {
          const labelHeight = labelLines.length * 3.5
          pdf.text(suspectValue, 65, yPosition + 3)
          pdf.text(masterValue, 130, yPosition + 3)
          yPosition += Math.max(labelHeight, 8)
        }
      }
      
      // Draw comparison table header
      pdf.setFillColor(240, 240, 240)
      pdf.rect(15, yPosition, 180, 8, 'F')
      pdf.setFontSize(9)
      pdf.setFont("helvetica", "bold")
      pdf.text("Attribute", 17, yPosition + 5.5)
      pdf.text("Suspect Product", 65, yPosition + 5.5)
      pdf.text("Master Product", 130, yPosition + 5.5)
      yPosition += 8
      
      // Add all attribute rows
      addTableRow("Title", record.suspect_title || "N/A", record.master_title || "N/A", true)
      addTableRow("Brand", record.suspect_brand || "N/A", record.master_brand || "N/A")
      addTableRow("Category", record.suspect_category || "N/A", record.master_category || "N/A", true)
      addTableRow("Rating", record.suspect_rating || "N/A", record.master_rating || "N/A")
      addTableRow("Review Count", record.suspect_review_count || "N/A", record.master_review_count || "N/A")
      
      // Main Image row with images
      pdf.line(15, yPosition, 195, yPosition)
      yPosition += 3
      pdf.setFont("helvetica", "bold")
      pdf.text("Main Image", 17, yPosition + 3)
      yPosition += 2
      
      // Load and add main images with fallback to all_images
      try {
        // Parse all images for fallback
        const suspectAllImages = record.suspect_all_images ? record.suspect_all_images.split(',').map(img => img.trim()).filter(img => img) : []
        const masterAllImages = record.master_all_images ? record.master_all_images.split(',').map(img => img.trim()).filter(img => img) : []
        
        console.log("[v0] Loading main images. Suspect URL:", record.suspect_image)
        console.log("[v0] Suspect fallback images available:", suspectAllImages.length)
        console.log("[v0] Master URL:", record.master_image_1)
        console.log("[v0] Master fallback images available:", masterAllImages.length)
        
        // Try main image first, then fallback to first image from all_images
        let suspectDataURL = await loadImageAsDataURL(record.suspect_image || "")
        if (!suspectDataURL && suspectAllImages.length > 0) {
          console.log("[v0] Main suspect image failed, trying fallback:", suspectAllImages[0])
          suspectDataURL = await loadImageAsDataURL(suspectAllImages[0])
        }
        
        let masterDataURL = await loadImageAsDataURL(record.master_image_1 || "")
        if (!masterDataURL && masterAllImages.length > 0) {
          console.log("[v0] Main master image failed, trying fallback:", masterAllImages[0])
          masterDataURL = await loadImageAsDataURL(masterAllImages[0])
        }
        
        const imgWidth = 40
        const imgHeight = 40
        
        if (suspectDataURL) {
          pdf.addImage(suspectDataURL, "JPEG", 65, yPosition, imgWidth, imgHeight)
          console.log("[v0] Successfully added suspect image to PDF")
        } else {
          pdf.setFontSize(7)
          pdf.setFont("helvetica", "normal")
          pdf.text("Image unavailable", 65, yPosition + 20)
          console.log("[v0] Suspect image unavailable - all attempts failed")
        }
        
        if (masterDataURL) {
          pdf.addImage(masterDataURL, "JPEG", 130, yPosition, imgWidth, imgHeight)
          console.log("[v0] Successfully added master image to PDF")
        } else {
          pdf.setFontSize(7)
          pdf.text("Image unavailable", 130, yPosition + 20)
          console.log("[v0] Master image unavailable - all attempts failed")
        }
        
        yPosition += imgHeight + 5
      } catch (error) {
        console.log("[v0] Error processing main images:", error)
        yPosition += 30
      }
      
      // Additional attributes
      addTableRow("Product Code", record.suspect_product_code || "N/A", record.product_code || "N/A")
      addTableRow("Buy Box Winner (30-Day Snapshot at Detection)", record.suspect_reseller_name || "N/A", "N/A")
      addTableRow("Est Monthly Sales", record["lost sales"] || "N/A", "N/A")
      addTableRow("Description", 
        (record.suspect_description || "N/A").substring(0, 200),
        (record.master_description || "N/A").substring(0, 200), 
        true
      )
      addTableRow("A+ Content",
        (record.suspect_a_plus || "N/A").substring(0, 200),
        (record.master_a_plus || "N/A").substring(0, 200),
        true
      )
      addTableRow("Bullet Points",
        (record.suspect_bullet_points || "N/A").substring(0, 150),
        (record.master_bullet_points || "N/A").substring(0, 150),
        true
      )
      
      // Close the table
      pdf.line(15, yPosition, 195, yPosition)
      yPosition += 8
      
      // Add violation types
      pdf.setFontSize(11)
      pdf.text("Violation Types:", 15, yPosition)
      yPosition += 6
      pdf.setFontSize(9)
      const violationTypes = caseData.violationTypes || parseViolationTypes(record.violation_type)
      pdf.text(violationTypes.join(", "), 15, yPosition)
      yPosition += 8
      
      // Add infringement types
      if (caseData.infringementTypes && caseData.infringementTypes.length > 0) {
        pdf.setFontSize(11)
        pdf.text("Infringement Types:", 15, yPosition)
        yPosition += 6
        pdf.setFontSize(9)
        pdf.text(caseData.infringementTypes.join(", "), 15, yPosition)
        yPosition += 8
      }
      
      // Add complaint verbiage
      if (caseData.complaintVerbiage) {
        pdf.setFontSize(11)
        pdf.text("Complaint Verbiage:", 15, yPosition)
        yPosition += 6
        pdf.setFontSize(9)
        const lines = pdf.splitTextToSize(caseData.complaintVerbiage, pageWidth - 30)
        pdf.text(lines, 15, yPosition)
        yPosition += (lines.length * 5) + 5
      }
      
      // Add internal notes if available
      if (caseData.caseNotes) {
        pdf.setFontSize(11)
        pdf.text("Internal Notes:", 15, yPosition)
        yPosition += 6
        pdf.setFontSize(9)
        const noteLines = pdf.splitTextToSize(caseData.caseNotes, pageWidth - 30)
        pdf.text(noteLines, 15, yPosition)
      }
    }
    
    // Download the PDF
    pdf.save(`brand-violations-${new Date().toISOString().split('T')[0]}.pdf`)
    console.log("[v0] PDF downloaded successfully")
  }

  const updateAmCaseData = (asin: string, field: "caseStatus" | "caseId", value: string) => {
    scheduleInlineCaseDataSave(asin, {
      [field]: value,
    })
  }

  const getCaseStatusBadge = (status: string) => {
    const statusConfig = {
      NA: { color: "bg-blue-100 text-blue-800", icon: null },
      Accepted: { color: "bg-green-100 text-green-800", icon: "✓" },
      "Partially Accepted": { color: "bg-yellow-100 text-yellow-800", icon: "●" },
      "Under Review": { color: "bg-blue-100 text-blue-800", icon: "●" },
      "Under Additional Review": { color: "bg-gray-100 text-gray-800", icon: "−" },
      Rejected: { color: "bg-red-100 text-red-800", icon: "✕" },
      Closed: { color: "bg-green-100 text-green-800", icon: "✓" },
    }
    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig["NA"]
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${config.color}`}>
        {config.icon && <span>{config.icon}</span>}
        {status}
      </span>
    )
  }

  // load API-backed data
  useEffect(() => {
    const loadData = async () => {
      setLoading(true)
      try {
        const [legacyData, violationsData, caseData, selectionData, enforcementData] = await Promise.all([
          fetchJson<ViolationType[]>("/api/legacy-violations"),
          fetchJson<AMViolationApiResponse[]>("/api/violations"),
          fetchJson<Record<string, AmCaseDataEntry>>("/api/case-data"),
          fetchJson<Record<string, UserSelection>>("/api/user-selections"),
          fetchJson<Record<string, EnforcementApiRow>>("/api/enforcement"),
        ])

        const validLegacyData = legacyData.filter(
          (row) => row.suspect_product_code && row.suspect_product_code.trim() !== "",
        )
        const legacyShortNames = validLegacyData.reduce<Record<string, string>>((acc, violation) => {
          if (violation.suspect_title && violation.suspect_title.length > 25) {
            acc[violation.suspect_product_code] = `${violation.suspect_title.substring(0, 22)}...`
          }
          return acc
        }, {})
        const legacyOrgs = Array.from(new Set(validLegacyData.map((v) => v.org_name).filter(Boolean)))

        const amRows = violationsData
          .filter((row) => row.suspect_product_code && row.suspect_product_code.trim() !== "")
          .map(mapAmApiRecord)
        const amOrgs = Array.from(new Set(amRows.map((row) => row.org_name).filter(Boolean)))
        const enforcementStatuses = Object.fromEntries(
          Object.entries(enforcementData).flatMap(([productCode, value]) => {
            const status = normalizeEnforcementStatus(value?.status)
            return status ? [[productCode, status]] : []
          }),
        )

        setViolations(validLegacyData)
        setOrgNames(legacyOrgs)
        setShortNames(legacyShortNames)
        setAmData(amRows)
        setAmOrgNames(amOrgs.length === 0 ? ["All Organizations"] : ["All Organizations", ...amOrgs])
        setAmCaseData(caseData || {})
        setUserSelections(selectionData || {})
        setTestBuyStatus(enforcementStatuses)
      } catch (error) {
        console.error("[v0] Error fetching data:", error)
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [])

  // Set "All Organizations" as default when organizations are loaded
  useEffect(() => {
    if (amOrgNames.length > 0 && !amSelectedOrgName) {
      setAmSelectedOrgName("All Organizations")
      console.log("[v0] Set default organization to: All Organizations")
    }
  }, [amOrgNames, amSelectedOrgName])

  // Auto-save case documentation fields when they change
  useEffect(() => {
    if (selectedAmRecord && isAmModalOpen) {
      setAmCaseData((prev) => ({
        ...prev,
        [selectedAmRecord.suspect_product_code]: {
          ...prev[selectedAmRecord.suspect_product_code],
          infringementTypes,
          trademarkNumber,
          complaintVerbiage,
          caseNotes,
        },
      }))
    }
  }, [infringementTypes, trademarkNumber, complaintVerbiage, caseNotes, selectedAmRecord, isAmModalOpen])
  
  // Auto-populate complaint verbiage when violation/infringement types match a template
  useEffect(() => {
    if (selectedAmRecord && isAmModalOpen && !complaintVerbiage) {
      const templateKey = generateTemplateKey(amViolationTypes, infringementTypes)
      const matchingTemplate = verbiageTemplates[templateKey]
      if (matchingTemplate) {
        setComplaintVerbiage(matchingTemplate)
        console.log("[v0] Auto-populated verbiage from template on type change:", templateKey)
      }
    }
  }, [amViolationTypes, infringementTypes, selectedAmRecord, isAmModalOpen, verbiageTemplates])
  
  // Load keywords from API when modal opens
  useEffect(() => {
    if (!isKeywordsModalOpen || !amSelectedOrgName || amSelectedOrgName === "All Organizations") return

    const load = async () => {
      setKeywordsLoading(true)
      try {
        const keywordRows = await fetchJson<KeywordApiRow[]>(
          `/api/keywords?org_name=${encodeURIComponent(amSelectedOrgName)}`,
        )
        const apiAmznKws = keywordRows.filter((row) => row.platform === "Amazon").map((row) => row.keyword)
        const apiWalmartKws = keywordRows.filter((row) => row.platform === "Walmart").map((row) => row.keyword)
        setKeywords({
          "Amazon US": apiAmznKws,
          "Walmart US": apiWalmartKws,
        })
        setSelectedKeywordMarketplace(apiAmznKws.length > 0 ? "Amazon US" : "Walmart US")
      } catch (e) {
        console.error("[v0] Failed to load keywords:", e)
      } finally {
        setKeywordsLoading(false)
      }
    }

    load()
  }, [isKeywordsModalOpen, amSelectedOrgName])

  useEffect(() => {
    if (!didHydrateUserSelectionsRef.current) {
      didHydrateUserSelectionsRef.current = true
      return
    }

    if (userSelectionsSaveTimeoutRef.current) {
      clearTimeout(userSelectionsSaveTimeoutRef.current)
    }

    userSelectionsSaveTimeoutRef.current = setTimeout(() => {
      void fetchJson("/api/user-selections", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          selections: userSelections,
        }),
      }).catch((error) => {
        console.error("[v0] Failed to persist user selections:", error)
      })
    }, 1000)
  }, [userSelections])

  useEffect(() => {
    if (!isNoteModalOpen || !selectedNoteProductCode) return

    setCurrentNote(amCaseData[selectedNoteProductCode]?.caseNotes || "")
    void loadNoteHistory(selectedNoteProductCode)
  }, [isNoteModalOpen, selectedNoteProductCode])

  useEffect(() => {
    return () => {
      if (userSelectionsSaveTimeoutRef.current) {
        clearTimeout(userSelectionsSaveTimeoutRef.current)
      }

      Object.values(caseDataSaveTimeoutsRef.current).forEach((timeoutId) => clearTimeout(timeoutId))
    }
  }, [])

  const getSavedAction = (productCode: string): UserSelection | undefined => {
    return userSelections[productCode]
  }

  const baseViolations = useMemo(() => {
    return selectedOrgName === "All Organizations"
      ? violations
      : violations.filter((v) => v.org_name === selectedOrgName)
  }, [violations, selectedOrgName])

  // Filter violations by date range
  const filteredByDateViolations = useMemo(() => {
    if (!violations) return []

    const today = new Date()
    let startDate = new Date(0) // Default to the beginning of time
    let endDate = new Date(today.getTime() + 24 * 60 * 60 * 1000) // Default to end of today

    switch (selectedDateRange) {
      case "Till Date":
        // No filter, use default endDate
        break
      case "This Week": {
        const dayOfWeek = today.getDay()
        const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1 // Sunday is 0, Monday is 1
        startDate = new Date(today.setDate(today.getDate() - diffToMonday))
        startDate.setHours(0, 0, 0, 0)
        endDate = new Date(today.setDate(today.getDate() + (7 - diffToMonday))) // End of the week
        endDate.setHours(23, 59, 59, 999)
        break
      }
      case "Last Week": {
        const dayOfWeek = today.getDay()
        const diffToLastMonday = dayOfWeek === 0 ? 7 : dayOfWeek - 1
        startDate = new Date(today.setDate(today.getDate() - diffToLastMonday - 7))
        startDate.setHours(0, 0, 0, 0)
        endDate = new Date(today.setDate(today.getDate() - diffToLastMonday))
        endDate.setHours(23, 59, 59, 999)
        break
      }
      case "This Month": {
        startDate = new Date(today.getFullYear(), today.getMonth(), 1)
        startDate.setHours(0, 0, 0, 0)
        endDate = new Date(today.getFullYear(), today.getMonth() + 1, 0)
        endDate.setHours(23, 59, 59, 999)
        break
      }
      case "Last Month": {
        const currentMonth = today.getMonth()
        const currentYear = today.getFullYear()
        startDate = new Date(currentYear, currentMonth - 1, 1)
        startDate.setHours(0, 0, 0, 0)
        endDate = new Date(currentYear, currentMonth, 0)
        endDate.setHours(23, 59, 59, 999)
        break
      }
      case "Custom Date":
        if (customStartDate && customEndDate) {
          startDate = new Date(customStartDate)
          startDate.setHours(0, 0, 0, 0)
          endDate = new Date(customEndDate)
          endDate.setHours(23, 59, 59, 999)
        }
        break
      default:
        break
    }

    // Assuming violations have a date field to filter by. If not, this filter won't work.
    // For demonstration, let's assume there's a 'date' field in ViolationType.
    // You'll need to adjust this based on your actual data structure.
    return violations.filter((v) => {
      // This part needs actual date data from your CSV or API
      // Example: const violationDate = new Date(v.date);
      // return violationDate >= startDate && violationDate <= endDate;
      return true // For now, return all violations if no date field
    })
  }, [violations, selectedDateRange, customStartDate, customEndDate])

  const filteredViolations = useMemo(() => {
    let filtered = baseViolations

    // Apply date filter first
    if (selectedDateRange !== "Till Date") {
      // This is a placeholder as there's no date field in ViolationType
      // In a real scenario, you would filter 'filtered' based on 'startDate' and 'endDate'
      // Example: filtered = filteredByDateViolations.filter(...)
    }

    if (selectedProductGroup) {
      filtered = filtered.filter((item) => item.master_type === selectedProductGroup)
    }

    if (selectedViolationTypeFilter) {
      filtered = filtered.filter((item) => {
        const types = parseViolationTypes(item.violation_type || "")
        return types.includes(selectedViolationTypeFilter)
      })
    }

    return filtered
  }, [baseViolations, selectedProductGroup, selectedViolationTypeFilter, userSelections, selectedDateRange]) // Added selectedDateRange dependency

  // Get unique brands and categories with cross-filtering support
  // When a brand is selected, show only categories that exist for that brand (and match marketplace/org)
  // When a category is selected, show only brands that exist for that category (and match marketplace/org)
  // Dynamically filtered organization list based on current filters
  const filteredOrgNames = useMemo(() => {
    const orgs = new Set<string>()
    
    // Start with base data
    let dataToFilter = amData
    
    // Apply marketplace filter
    if (selectedMarketplaces.length > 0) {
      dataToFilter = dataToFilter.filter((item) => {
        const itemRegion = item.region || ""
        const itemPlatform = item.platform || ""
        return selectedMarketplaces.some((marketplaceId) => {
          const marketplace = marketplaceOptions.find((opt) => opt.id === marketplaceId)
          if (!marketplace) return false
          const platformMatch = itemPlatform.toLowerCase() === marketplace.marketplace.toLowerCase()
          const regionMatch = itemRegion.toUpperCase() === marketplace.region.toUpperCase()
          return platformMatch && regionMatch
        })
      })
    }
    
    // Apply filter panel filters (brand, category, etc.)
    if (filterBrand) {
      dataToFilter = dataToFilter.filter((item) => item.pc_brand === filterBrand)
    }
    
    if (filterCategory) {
      dataToFilter = dataToFilter.filter((item) => item.pc_category === filterCategory)
    }
    
    if (filterMasterProduct) {
      dataToFilter = dataToFilter.filter((item) => 
        item.product_code?.toLowerCase().includes(filterMasterProduct.toLowerCase())
      )
    }
    
    if (filterSellerName) {
      dataToFilter = dataToFilter.filter((item) => 
        item.suspect_reseller_name?.toLowerCase().includes(filterSellerName.toLowerCase())
      )
    }
    
    if (filterSuspectProduct) {
      dataToFilter = dataToFilter.filter((item) => 
        item.suspect_product_code?.toLowerCase().includes(filterSuspectProduct.toLowerCase())
      )
    }
    
    dataToFilter.forEach(item => {
      if (item.org_name && item.org_name.trim() !== "") {
        orgs.add(item.org_name.trim())
      }
    })
    
    return ["All Organizations", ...Array.from(orgs).sort()]
  }, [amData, selectedMarketplaces, filterBrand, filterCategory, filterMasterProduct, filterSellerName, filterSuspectProduct, marketplaceOptions])

  const uniqueBrands = useMemo(() => {
    const brands = new Set<string>()
    
    // Start with base data filtered by org and marketplace
    let dataToFilter = amData
    
    // Apply organization filter
    if (amSelectedOrgName && amSelectedOrgName !== "All Organizations") {
      dataToFilter = dataToFilter.filter((item) => item.org_name === amSelectedOrgName)
    }
    
    // Apply marketplace filter
    if (selectedMarketplaces.length > 0) {
      dataToFilter = dataToFilter.filter((item) => {
        const itemRegion = item.region || ""
        const itemPlatform = item.platform || ""
        return selectedMarketplaces.some((marketplaceId) => {
          const marketplace = marketplaceOptions.find((opt) => opt.id === marketplaceId)
          if (!marketplace) return false
          const platformMatch = itemPlatform.toLowerCase() === marketplace.marketplace.toLowerCase()
          const regionMatch = itemRegion.toUpperCase() === marketplace.region.toUpperCase()
          return platformMatch && regionMatch
        })
      })
    }
    
    // If category is selected, only show brands that have that category
    if (filterCategory) {
      dataToFilter = dataToFilter.filter((item) => item.pc_category === filterCategory)
    }
    
    dataToFilter.forEach(item => {
      if (item.pc_brand && item.pc_brand.trim() !== "") {
        brands.add(item.pc_brand.trim())
      }
    })
    
    return Array.from(brands).sort()
  }, [amData, amSelectedOrgName, selectedMarketplaces, filterCategory, marketplaceOptions])

  const uniqueCategories = useMemo(() => {
    const categories = new Set<string>()
    
    // Start with base data filtered by org and marketplace
    let dataToFilter = amData
    
    // Apply organization filter
    if (amSelectedOrgName && amSelectedOrgName !== "All Organizations") {
      dataToFilter = dataToFilter.filter((item) => item.org_name === amSelectedOrgName)
    }
    
    // Apply marketplace filter
    if (selectedMarketplaces.length > 0) {
      dataToFilter = dataToFilter.filter((item) => {
        const itemRegion = item.region || ""
        const itemPlatform = item.platform || ""
        return selectedMarketplaces.some((marketplaceId) => {
          const marketplace = marketplaceOptions.find((opt) => opt.id === marketplaceId)
          if (!marketplace) return false
          const platformMatch = itemPlatform.toLowerCase() === marketplace.marketplace.toLowerCase()
          const regionMatch = itemRegion.toUpperCase() === marketplace.region.toUpperCase()
          return platformMatch && regionMatch
        })
      })
    }
    
    // If brand is selected, only show categories that have that brand
    if (filterBrand) {
      dataToFilter = dataToFilter.filter((item) => item.pc_brand === filterBrand)
    }
    
    dataToFilter.forEach(item => {
      if (item.pc_category && item.pc_category.trim() !== "") {
        categories.add(item.pc_category.trim())
      }
    })
    
    return Array.from(categories).sort()
  }, [amData, amSelectedOrgName, selectedMarketplaces, filterBrand, marketplaceOptions])

  const filteredAmData = useMemo(() => {
    let filtered = amData
    
    // Filter by selected marketplaces using region and platform columns from CSV
    if (selectedMarketplaces.length > 0) {
      filtered = filtered.filter((item) => {
        // Extract region and platform from the CSV data
        const itemRegion = item.region || ""
        const itemPlatform = item.platform || ""
        
        // Check if this item matches any selected marketplace
        return selectedMarketplaces.some((marketplaceId) => {
          const marketplace = marketplaceOptions.find((opt) => opt.id === marketplaceId)
          if (!marketplace) return false
          
          // Match both platform and region (case-insensitive)
          const platformMatch = itemPlatform.toLowerCase() === marketplace.marketplace.toLowerCase()
          const regionMatch = itemRegion.toUpperCase() === marketplace.region.toUpperCase()
          
          return platformMatch && regionMatch
        })
      })
      console.log("[v0] Filtered data by marketplace:", selectedMarketplaces, "Count:", filtered.length)
    }
    
    // Filter by selected organization using amSelectedOrgName
    if (amSelectedOrgName && amSelectedOrgName !== "All Organizations") {
      filtered = filtered.filter((item) => item.org_name === amSelectedOrgName)
      console.log("[v0] Filtered data by organization:", amSelectedOrgName, "Count:", filtered.length)
    }

    // Apply text filters
    if (filterMasterProduct) {
      filtered = filtered.filter((item) => 
        item.product_code?.toLowerCase().includes(filterMasterProduct.toLowerCase())
      )
    }

    if (filterSellerName) {
      filtered = filtered.filter((item) => 
        item.suspect_reseller_name?.toLowerCase().includes(filterSellerName.toLowerCase())
      )
    }

    if (filterSuspectProduct) {
      filtered = filtered.filter((item) => 
        item.suspect_product_code?.toLowerCase().includes(filterSuspectProduct.toLowerCase()) ||
        item.suspect_title?.toLowerCase().includes(filterSuspectProduct.toLowerCase())
      )
    }

    if (filterBrand) {
      filtered = filtered.filter((item) => item.pc_brand === filterBrand)
    }

    if (filterCategory) {
      filtered = filtered.filter((item) => item.pc_category === filterCategory)
    }
    
    // No KPI filtering applied here - KPIs always show full data
    return filtered
  }, [amData, amSelectedOrgName, selectedMarketplaces, filterMasterProduct, filterSellerName, filterSuspectProduct, filterBrand, filterCategory])

  const filteredAmDataForTable = useMemo(() => {
    let filtered = filteredAmData
    
    // Apply product group filter (but not for "total" which means show all)
    if (selectedProductGroup && selectedProductGroup !== "total") {
      if (selectedProductGroup === "revenue") {
        // Filter for records that have estimated monthly sales data
        filtered = filtered.filter((item) => {
          const salesValue = item["lost sales"]
          const salesAmount = Number.parseFloat(salesValue?.replace(/[$,]/g, "") || "0")
          return salesAmount > 0
        })
        console.log("[v0] Filtered by revenue - records with sales:", filtered.length)
      } else {
        // Filter by product type
        filtered = filtered.filter((item) => item.master_type === selectedProductGroup)
      }
    }
    
    if (selectedViolationTypeFilter) {
      filtered = filtered.filter((item) => {
        const types = parseViolationTypes(item.violation_type)
        // Normalize type names to match our breakdown keys
        return types.some((type) => normalizeViolationType(type) === selectedViolationTypeFilter)
      })
    }
    
    // Filter by infringement type
    if (selectedInfringementTypeFilter) {
      filtered = filtered.filter((item) => {
        // Check if violation_type contains "Trademark" for Trademark infringement
        const violationType = item.violation_type || ""
        if (selectedInfringementTypeFilter === "Trademark" && violationType.toLowerCase().includes("trademark")) {
          return true
        }
        
        // Check user-selected infringement types from case data
        const caseData = amCaseData[item.suspect_product_code]
        const infringementTypes = caseData?.infringementTypes || []
        return infringementTypes.includes(selectedInfringementTypeFilter)
      })
      console.log("[v0] Filtered by infringement type:", selectedInfringementTypeFilter, "Count:", filtered.length)
    }
    
    // Filter by case status (Brand Registry KPIs)
    if (selectedCaseStatusFilter) {
      filtered = filtered.filter((item) => {
        const caseData = amCaseData[item.suspect_product_code]
        const caseStatus = caseData?.caseStatus
        
        switch (selectedCaseStatusFilter) {
          case "filed":
            return caseStatus && caseStatus !== "NA"
          case "under_review":
            return caseStatus === "Under Review" || caseStatus === "Under Additional Review"
          case "accepted":
            return caseStatus === "Accepted" || caseStatus === "Partially Accepted"
          case "rejected":
            return caseStatus === "Rejected"
          case "closed":
            return caseStatus === "Closed"
          case "missing_case_id":
            return caseStatus && caseStatus !== "NA" && !caseData?.caseId
          default:
            return true
        }
      })
      console.log("[v0] Filtered by case status:", selectedCaseStatusFilter, "Count:", filtered.length)
    }
    
    return filtered
  }, [filteredAmData, selectedProductGroup, selectedViolationTypeFilter, selectedInfringementTypeFilter, selectedCaseStatusFilter, amCaseData])

  // Group data by reseller for Reseller View with smart name parsing
  const resellerGroupedData = useMemo(() => {
    const grouped: Record<string, {
      resellerName: string
      products: typeof filteredAmDataForTable
      totalViolations: number
      resellerUrls: string[]
      riskLevel: "high" | "medium" | "low"
      actionStatus: "not_started" | "submitted" | "in_review" | "resolved" | "rejected"
    }> = {}

    filteredAmDataForTable.forEach((item) => {
      // Parse reseller names smartly (handles "MARR Products, LLC" as one name)
      const resellerNames = parseResellerNames(item.suspect_reseller_name || "Unknown Reseller")
      const resellerUrls = parseResellerUrls(item.suspect_reseller_url || "")
      
      // Each product can have multiple resellers, so we add it to each reseller's group
      resellerNames.forEach((resellerName, index) => {
        if (!grouped[resellerName]) {
          grouped[resellerName] = {
            resellerName,
            products: [],
            totalViolations: 0,
            resellerUrls: [],
            riskLevel: "low",
            actionStatus: resellerData[resellerName]?.actionStatus || "not_started"
          }
        }
        
        // Add product to this reseller (avoid duplicates)
        const alreadyAdded = grouped[resellerName].products.some(
          p => p.suspect_product_code === item.suspect_product_code
        )
        if (!alreadyAdded) {
          grouped[resellerName].products.push(item)
          grouped[resellerName].totalViolations += 1
        }
        
        // Add corresponding URL if available
        if (resellerUrls[index] && !grouped[resellerName].resellerUrls.includes(resellerUrls[index])) {
          grouped[resellerName].resellerUrls.push(resellerUrls[index])
        }
      })
    })

    // Calculate enforcement priority and apply filters
    const result = Object.values(grouped).map(reseller => ({
      ...reseller,
      riskLevel: calculateEnforcementPriority(reseller.products.length),
      actionStatus: resellerData[reseller.resellerName]?.actionStatus || "not_started"
    }))

    // Apply filters
    let filtered = result
    if (resellerRiskFilter) {
      filtered = filtered.filter(r => r.riskLevel === resellerRiskFilter)
    }
    if (resellerActionFilter) {
      filtered = filtered.filter(r => r.actionStatus === resellerActionFilter)
    }

    // Sort by priority (High → Medium → Low), then by listing count
    const priorityOrder = { high: 3, medium: 2, low: 1 }
    return filtered.sort((a, b) => {
      const priorityDiff = priorityOrder[b.riskLevel] - priorityOrder[a.riskLevel]
      if (priorityDiff !== 0) return priorityDiff
      return b.products.length - a.products.length
    })
  }, [filteredAmDataForTable, resellerData, resellerRiskFilter, resellerActionFilter])

  const sortedAndPaginatedData = useMemo(() => {
    const dataToSort = [...filteredAmDataForTable]

    // Apply sorting if salesSortOrder is set
    if (salesSortOrder) {
      dataToSort.sort((a, b) => {
        const salesA = Number.parseFloat(a["lost sales"] || "0")
        const salesB = Number.parseFloat(b["lost sales"] || "0")

        if (salesSortOrder === "desc") {
          return salesB - salesA // Descending: highest first
        } else {
          return salesA - salesB // Ascending: lowest first
        }
      })
    }

    // Apply pagination after sorting
    const startIndex = (currentPage - 1) * recordsPerPage
    const endIndex = startIndex + recordsPerPage
    return dataToSort.slice(startIndex, endIndex)
  }, [filteredAmDataForTable, salesSortOrder, currentPage, recordsPerPage])

  const totalPages = Math.ceil(filteredAmDataForTable.length / recordsPerPage)

  useEffect(() => {
    if (!selectedViolation) return

    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedViolation(null)
      }
    }

    window.addEventListener("keydown", handleKeyPress)
    return () => window.removeEventListener("keydown", handleKeyPress)
  }, [selectedViolation])

  const handleViolationTypeToggle = (type: string) => {
    const newTypes = selectedViolationTypes.includes(type)
      ? selectedViolationTypes.filter((t) => t !== type)
      : [...selectedViolationTypes, type]

    setSelectedViolationTypes(newTypes)
    setShowValidationTooltip(false)

    if (selectedDetail) {
      setUserSelections({
        ...userSelections,
        [selectedDetail.suspect_product_code]: {
          violationTypes: newTypes,
          wrongMaster: false,
          masterRank: selectedMasterRank,
          actionTaken: true, // Mark as action taken
          customMasterUrl: customMasterUrl.trim() || undefined,
          partialMatch: partialMatch,
        },
      })
    }
  }

  const handleNotAViolationToggle = () => {
    // Logic now handled by empty violation types array
  }

  const validateAndExtractUrl = (url: string) => {
    if (!url.trim()) {
      setUrlValidation({ isValid: null, platform: null, productId: null })
      return
    }

    // Strict Amazon URL pattern: must be https://www.amazon.com/dp/ASIN
    const amazonMatch = url.match(/^https:\/\/www\.amazon\.com\/dp\/([A-Z0-9]{10})(?:\/|$|\?)/i)
    if (amazonMatch) {
      const productId = amazonMatch[1]

      // Check if suspect is also Amazon
      if (selectedDetail && !selectedDetail.suspect_url.includes("amazon.com")) {
        setUrlValidation({
          isValid: false,
          platform: "Amazon",
          productId: productId,
        })
        return
      }

      if (selectedDetail) {
        const existingMasters = [
          selectedDetail.master_product_code_1,
          selectedDetail.master_product_code_2,
          selectedDetail.master_product_code_3,
          selectedDetail.master_product_code_4,
          selectedDetail.master_product_code_5,
        ].filter(Boolean)

        if (existingMasters.some((masterId) => masterId === productId)) {
          setUrlValidation({
            isValid: false,
            platform: "Amazon",
            productId: productId,
          })
          return
        }
      }

      setUrlValidation({
        isValid: true,
        platform: "Amazon",
        productId: productId,
      })
      return
    }

    // Strict Walmart URL pattern: must be https://www.walmart.com/ip/product_id
    const walmartMatch = url.match(/^https:\/\/www\.walmart\.com\/ip\/(?:[^/]+\/)?(\d+)(?:\/|$|\?)/i)
    if (walmartMatch) {
      const productId = walmartMatch[1]

      // Check if suspect is also Walmart
      if (selectedDetail && !selectedDetail.suspect_url.includes("walmart.com")) {
        setUrlValidation({
          isValid: false,
          platform: "Walmart",
          productId: productId,
        })
        return
      }

      if (selectedDetail) {
        const existingMasters = [
          selectedDetail.master_product_code_1,
          selectedDetail.master_product_code_2,
          selectedDetail.master_product_code_3,
          selectedDetail.master_product_code_3,
          selectedDetail.master_product_code_4,
          selectedDetail.master_product_code_5,
        ].filter(Boolean)

        if (existingMasters.some((masterId) => masterId === productId)) {
          setUrlValidation({
            isValid: false,
            platform: "Walmart",
            productId: productId,
          })
          return
        }
      }

      setUrlValidation({
        isValid: true,
        platform: "Walmart",
        productId: productId,
      })
      return
    }

    // Invalid URL - doesn't match required format
    setUrlValidation({ isValid: false, platform: null, productId: null })
  }

  const validateAndExtractAmUrl = (url: string) => {
    if (!url.trim()) {
      setAmUrlValidation({ isValid: null, platform: null, productId: null, error: undefined })
      return
    }

    // Strict Amazon URL pattern: must be https://www.amazon.com/dp/ASIN
    const amazonMatch = url.match(/^https:\/\/www\.amazon\.com\/dp\/([A-Z0-9]{10})(?:\/|$|\?)/i)
    if (amazonMatch) {
      const productId = amazonMatch[1]

      // Check if suspect is also Amazon
      if (
        selectedAmRecord &&
        !selectedAmRecord.suspect_all_images?.includes("amazon.com") &&
        !selectedAmRecord.suspect_url?.includes("amazon.com")
      ) {
        setAmUrlValidation({
          isValid: false,
          platform: "Amazon",
          productId: productId,
          error: "Suspect product is not on Amazon.",
        })
        return
      }

      setAmUrlValidation({
        isValid: true,
        platform: "Amazon",
        productId: productId,
        error: undefined,
      })
      return
    }

    // Strict Walmart URL pattern: must be https://www.walmart.com/ip/product_id
    const walmartMatch = url.match(/^https:\/\/www\.walmart\.com\/ip\/(?:[^/]+\/)?(\d+)(?:\/|$|\?)/i)
    if (walmartMatch) {
      const productId = walmartMatch[1]

      // Check if suspect is also Walmart
      if (
        selectedAmRecord &&
        !selectedAmRecord.suspect_all_images?.includes("walmart.com") &&
        !selectedAmRecord.suspect_url?.includes("walmart.com")
      ) {
        setAmUrlValidation({
          isValid: false,
          platform: "Walmart",
          productId: productId,
          error: "Suspect product is not on Walmart.",
        })
        return
      }

      setAmUrlValidation({
        isValid: true,
        platform: "Walmart",
        productId: productId,
        error: undefined,
      })
      return
    }

    // Invalid URL - doesn't match required format
    setAmUrlValidation({
      isValid: false,
      platform: null,
      productId: null,
      error: "Invalid URL format. Must be Amazon or Walmart product URL.",
    })
  }

  const handleMasterSelect = (rank: number) => {
    const newMasterRank = selectedMasterRank === rank ? null : rank

    setSelectedMasterRank(newMasterRank)

    if (newMasterRank !== null) {
      setCustomMasterUrl("")
      setUrlValidation({ isValid: null, platform: null, productId: null })
    }

    if (selectedDetail) {
      setUserSelections({
        ...userSelections,
        [selectedDetail.suspect_product_code]: {
          violationTypes: selectedViolationTypes,
          wrongMaster: false,
          masterRank: newMasterRank, // Use newMasterRank here
          actionTaken: true, // Mark as action taken
          customMasterUrl: customMasterUrl.trim() || undefined,
          partialMatch: partialMatch,
        },
      })
    }
  }

  const handleReset = () => {
    setUserSelections({})

    setSelectedOrgName("All Organizations")
    setCurrentPage(1)
    setRecordsPerPage(50) // Reset records per page

    setSelectedViolationTypes([])
    setNotAViolation(false) // Reset this too, though unused
    setSelectedMasterRank(null)
    // Clear custom URL on reset
    setCustomMasterUrl("")
    setPartialMatch(false)
    // Clear URL validation state on reset
    setUrlValidation({ isValid: null, platform: null, productId: null })
    // Resetting the new filters
    setSelectedProductGroup(null)
    setSelectedViolationTypeFilter(null)
    setSelectedDateRange("Till Date")
    setCustomStartDate("")
    setCustomEndDate("")
    setShowCustomDatePicker(false)
    setDateDropdownOpen(false)
    // Reset marketplace filter
    setSelectedMarketplaces([])
    setMarketplaceDropdownOpen(false)

    // Reset AM filters
    setAmSelectedOrgName("All Organizations")
    setAmOrgDropdownOpen(false)
    // Reset AM-specific state variables
    // Use reset states for AM modal
    setMasterProductUrl("") // Reset AM custom master URL
    setAmUrlValidation({ isValid: null, platform: null, productId: null, error: undefined }) // Reset AM validation state
    setIsAmModalOpen(false) // Close AM modal
    // Resetting individual filters if needed:
    // setSelectedKPI(null); // If there was a global selectedKPI
  }

  const handleNext = () => {
    if (selectedDetail) {
      setUserSelections({
        ...userSelections,
        [selectedDetail.suspect_product_code]: {
          violationTypes: selectedViolationTypes,
          wrongMaster: false,
          masterRank: selectedMasterRank,
          actionTaken: true,
          customMasterUrl: customMasterUrl.trim() || undefined,
          partialMatch: partialMatch,
        },
      })
    }

    if (currentModalIndex === filteredViolations.length - 1) {
      setSelectedDetail(null)
      return
    }

    const nextIndex = currentModalIndex + 1 // removed % filteredViolations.length
    setCurrentModalIndex(nextIndex)
    const nextViolation = filteredViolations[nextIndex]
    setSelectedDetail(nextViolation)

    const savedAction = getSavedAction(nextViolation.suspect_product_code)
    if (savedAction) {
      setSelectedViolationTypes(savedAction.violationTypes || [])
      setSelectedMasterRank(savedAction.masterRank ?? null)
      setCustomMasterUrl(savedAction.customMasterUrl || "")
      setPartialMatch(savedAction.partialMatch || false)
      if (savedAction.customMasterUrl) {
        validateAndExtractUrl(savedAction.customMasterUrl)
      } else {
        setUrlValidation({ isValid: null, platform: null, productId: null })
      }
    } else {
      setSelectedViolationTypes(["Duplicate"]) // Default to 'Duplicate'
      setSelectedMasterRank(null)
      setCustomMasterUrl("")
      setPartialMatch(false)
      setUrlValidation({ isValid: null, platform: null, productId: null })
    }
    setShowValidationTooltip(false)
  }

  const handlePrevious = () => {
    if (selectedDetail) {
      setUserSelections({
        ...userSelections,
        [selectedDetail.suspect_product_code]: {
          violationTypes: selectedViolationTypes,
          wrongMaster: false,
          masterRank: selectedMasterRank,
          actionTaken: true,
          customMasterUrl: customMasterUrl.trim() || undefined,
          partialMatch: partialMatch,
        },
      })
    }

    if (currentModalIndex === 0) {
      setSelectedDetail(null)
      return
    }

    const prevIndex = currentModalIndex - 1 // removed === 0 ? filteredViolations.length - 1 :
    setCurrentModalIndex(prevIndex)
    const prevViolation = filteredViolations[prevIndex]
    setSelectedDetail(prevViolation)

    const savedAction = getSavedAction(prevViolation.suspect_product_code)
    if (savedAction) {
      setSelectedViolationTypes(savedAction.violationTypes || [])
      setSelectedMasterRank(savedAction.masterRank ?? null)
      setCustomMasterUrl(savedAction.customMasterUrl || "")
      setPartialMatch(savedAction.partialMatch || false)

      if (savedAction.customMasterUrl) {
        validateAndExtractUrl(savedAction.customMasterUrl)
      } else {
        setUrlValidation({ isValid: null, platform: null, productId: null })
      }
    } else {
      setSelectedViolationTypes(["Duplicate"])
      setSelectedMasterRank(null)
      setCustomMasterUrl("")
      setPartialMatch(false)
      setUrlValidation({ isValid: null, platform: null, productId: null })
    }
    setShowValidationTooltip(false)
  }

  const handleEyeClick = (violation: ViolationType, index: number) => {
    const globalIndex = (currentPage - 1) * recordsPerPage + index
    setSelectedDetail(violation)
    setCurrentModalIndex(globalIndex)

    const savedAction = getSavedAction(violation.suspect_product_code)
    if (savedAction) {
      setSelectedViolationTypes(savedAction.violationTypes)
      // Removed wrongMasterProduct from here
      setNotAViolation(false) // Set to false as "Not a Violation" is no longer a distinct state
      setSelectedMasterRank(savedAction.masterRank)
      setCustomMasterUrl(savedAction.customMasterUrl || "")
      setPartialMatch(savedAction.partialMatch || false)
      // Load and set URL validation state from saved customMasterUrl
      if (savedAction.customMasterUrl) {
        validateAndExtractUrl(savedAction.customMasterUrl)
      } else {
        setUrlValidation({ isValid: null, platform: null, productId: null })
      }
    } else {
      setSelectedViolationTypes(["Duplicate"]) // Default to 'Duplicate'
      setNotAViolation(false)
      setSelectedMasterRank(null)
      setCustomMasterUrl("")
      setPartialMatch(false)
      setUrlValidation({ isValid: null, platform: null, productId: null })
    }

    setShowValidationTooltip(false)
  }

  const calculateKPIs = (currentViolations: ViolationType[] = baseViolations) => {
    let validDetections = 0
    let masterMissing = 0
    let invalidDetections = 0
    let pendingDetection = 0
    // REMOVED manualMasterMappings counter

    currentViolations.forEach((v) => {
      const savedAction = getSavedAction(v.suspect_product_code)

      // REMOVED manual master mappings tracking logic

      if (!savedAction || !savedAction.actionTaken) {
        // No action taken or popup never opened
        pendingDetection++
      } else if (
        savedAction.violationTypes &&
        savedAction.violationTypes.length > 0 &&
        (savedAction.masterRank !== null || (savedAction.customMasterUrl && savedAction.customMasterUrl.trim() !== ""))
      ) {
        // Violation types selected AND (master selected OR custom URL provided) = Valid Detection
        validDetections++
      } else if (savedAction.violationTypes && savedAction.violationTypes.length > 0) {
        // Violation types selected but NO master and NO custom URL
        masterMissing++
      } else {
        // No violation types (empty array) + action taken = Invalid Detection
        invalidDetections++
      }
    })

    const totalDetections = currentViolations.length

    const pendingPercentage = totalDetections > 0 ? Math.round((pendingDetection / totalDetections) * 100) : 0
    const validPercentage = totalDetections > 0 ? Math.round((validDetections / totalDetections) * 100) : 0
    const invalidPercentage = totalDetections > 0 ? Math.round((invalidDetections / totalDetections) * 100) : 0
    const masterMissingPercentage = totalDetections > 0 ? Math.round((masterMissing / totalDetections) * 100) : 0
    // REMOVED manualMasterMappingsPercentage calculation

    return {
      validDetections,
      invalidDetections,
      masterMissing,
      pendingDetection,
      totalDetections,
      // REMOVED manualMasterMappings from return object
      pendingPercentage,
      validPercentage,
      invalidPercentage,
      masterMissingPercentage,
      // REMOVED manualMasterMappingsPercentage from return object
    }
  }

  const kpis = calculateKPIs(baseViolations)

  // const getRTStatus = (asin: string) => {
  //   const savedAction = getSavedAction(asin)

  //   if (savedAction?.actionTaken) {
  //     return { label: "Completed", className: "bg-green-100 text-green-800 border-green-200" }
  //   }

  //   return { label: "Pending", className: "bg-yellow-100 text-yellow-800 border-yellow-200" }
  // }

  const getViolationTypeDisplay = (asin: string): string => {
    const saved = userSelections[asin]
    // Simplified logic: If no actionTaken, show 'Duplicate' (or default)
    if (!saved || !saved.actionTaken) {
      return "Duplicate" // Default for items with no recorded action
    }
    // Removed notViolation check
    if (saved.violationTypes && saved.violationTypes.length > 0) {
      return saved.violationTypes.join(", ")
    }
    // If action taken but no violation types, it's an invalid violation (implies not a violation)
    return "Invalid Violation"
  }

  const handleKPIClick = (filterType: string | null) => {
    if (selectedProductGroup === filterType) {
      setSelectedProductGroup(null)
    } else {
      setSelectedProductGroup(filterType)
    }
    setCurrentPage(1)
  }

  const handleViolationTypeKPIClick = (violationType: string | null) => {
    if (selectedViolationTypeFilter === violationType) {
      setSelectedViolationTypeFilter(null)
    } else {
      setSelectedViolationTypeFilter(violationType)
    }
    setCurrentPage(1)
  }

  const handleInfringementTypeKPIClick = (infringementType: string | null) => {
    if (selectedInfringementTypeFilter === infringementType) {
      setSelectedInfringementTypeFilter(null)
    } else {
      setSelectedInfringementTypeFilter(infringementType)
    }
    setCurrentPage(1)
    console.log("[v0] Infringement type filter set to:", infringementType)
  }

  const handleCaseStatusKPIClick = (caseStatus: string | null) => {
    if (selectedCaseStatusFilter === caseStatus) {
      setSelectedCaseStatusFilter(null)
    } else {
      setSelectedCaseStatusFilter(caseStatus)
    }
    setCurrentPage(1)
    console.log("[v0] Case status filter set to:", caseStatus)
  }

  const getMasterProductUrl = (suspectUrl: string, masterProductCode: string): string => {
    if (!masterProductCode) return "#"

    if (suspectUrl.includes("walmart.com")) {
      return `https://www.walmart.com/ip/${masterProductCode}`
    } else if (suspectUrl.includes("amazon.com")) {
      return `https://www.amazon.com/dp/${masterProductCode}`
    }

    return "#"
  }

  const getSuspectPlatform = (suspectUrl: string): "Amazon" | "Walmart" | null => {
    if (suspectUrl.includes("amazon.com")) return "Amazon"
    if (suspectUrl.includes("walmart.com")) return "Walmart"
    return null
  }

  const handleAmModalOpen = (record: AMDataType, index: number) => {
    console.log("[v0] AM Modal Open - Record:", record.suspect_product_code, "Violation Type:", record.violation_type)
    setSelectedAmRecord(record)
    setCurrentAmIndex(index) // Added index for navigation
    setIsAmModalOpen(true) // Use setIsAmModalOpen to open modal
    setSuspectImageIndex(0)
    setMasterImageIndex(0)
    setHasChanges(false) // Reset change tracker
    setAmValidationStatus("") // Reset validation status
    setAmUrlValidation({ isValid: null, platform: null, productId: null, error: undefined })
    
    // Load existing case data if available, otherwise use CSV data
    const existingCaseData = amCaseData[record.suspect_product_code]
    if (existingCaseData && existingCaseData.violationTypes) {
      // Load all saved data
      setAmViolationTypes(existingCaseData.violationTypes)
      setInfringementTypes(existingCaseData.infringementTypes || [])
      setTrademarkNumber(existingCaseData.trademarkNumber || "")
      setComplaintVerbiage(existingCaseData.complaintVerbiage || "")
      setCaseNotes(existingCaseData.caseNotes || "")
      setMasterProductUrl(existingCaseData.masterProductUrl || "")
      console.log("[v0] Loaded saved violation types:", existingCaseData.violationTypes)
  } else {
    // Load from CSV
    const allViolationTypes = parseViolationTypes(record.violation_type)
    
    // Separate Trademark from other violation types
    const violationTypesOnly = allViolationTypes.filter((type) => type !== "Trademark")
    const hasTrademarkInCSV = allViolationTypes.includes("Trademark")
    
    // Set violation types without Trademark
    setAmViolationTypes(violationTypesOnly)
    
    // Auto-select Trademark in infringement types if detected in CSV
    setInfringementTypes(hasTrademarkInCSV ? ["Trademark"] : [])
    
    setTrademarkNumber("")
    setMasterProductUrl("")
    setCaseNotes("")
    
    // Check if there's a matching template for these violation types
    const templateKey = generateTemplateKey(violationTypesOnly, hasTrademarkInCSV ? ["Trademark"] : [])
    const matchingTemplate = verbiageTemplates[templateKey]
    if (matchingTemplate) {
      setComplaintVerbiage(matchingTemplate)
      console.log("[v0] Auto-populated verbiage from template:", templateKey)
    } else {
      setComplaintVerbiage("")
      console.log("[v0] No template found for:", templateKey)
    }
      
      console.log("[v0] Loaded CSV violation types:", violationTypesOnly)
    }

    if (!record.details_loaded) {
      void hydrateAmRecordDetails(record.suspect_product_code)
    }
  }

  const handleAmNext = async () => {
    if (selectedAmRecord) {
      await persistCurrentAmRecord()
      console.log("[v0] Saved record data:", selectedAmRecord.suspect_product_code, "Violation Types:", amViolationTypes)
    }
    
    if (currentAmIndex === filteredAmData.length - 1) {
      setIsAmModalOpen(false) // Close modal
      return
    }
    
    const nextIndex = currentAmIndex + 1
    const nextRecord = filteredAmData[nextIndex]
    setCurrentAmIndex(nextIndex)
    setSelectedAmRecord(nextRecord)
    if (!nextRecord.details_loaded) {
      void hydrateAmRecordDetails(nextRecord.suspect_product_code)
    }
    setSuspectImageIndex(0) // Reset image indices
    setMasterImageIndex(0)
    setHasChanges(false) // Reset change tracker for next record
    
    // Load saved data if available, otherwise use CSV data
    const savedData = amCaseData[nextRecord.suspect_product_code]
    if (savedData && savedData.violationTypes) {
      setAmViolationTypes(savedData.violationTypes)
      setInfringementTypes(savedData.infringementTypes || [])
      setTrademarkNumber(savedData.trademarkNumber || "")
      setComplaintVerbiage(savedData.complaintVerbiage || "")
      setCaseNotes(savedData.caseNotes || "")
      setMasterProductUrl(savedData.masterProductUrl || "")
      console.log("[v0] Loaded saved violation types:", savedData.violationTypes)
    } else {
      const violationTypes = parseViolationTypes(nextRecord.violation_type)
      setAmViolationTypes(violationTypes)
      setInfringementTypes([])
      setTrademarkNumber("")
      setMasterProductUrl("")
      setCaseNotes("")
      
      // Check if there's a matching template for these violation types
      const templateKey = generateTemplateKey(violationTypes, [])
      const matchingTemplate = verbiageTemplates[templateKey]
      if (matchingTemplate) {
        setComplaintVerbiage(matchingTemplate)
        console.log("[v0] Auto-populated verbiage from template on next:", templateKey)
      } else {
        setComplaintVerbiage("")
      }
      
      console.log("[v0] Loaded CSV violation types:", violationTypes)
    }
    
    setAmValidationStatus("") // Reset validation status
    setAmUrlValidation({ isValid: null, platform: null, productId: null, error: undefined })
  }

  const handleAmPrevious = async () => {
    if (selectedAmRecord) {
      await persistCurrentAmRecord()
      console.log("[v0] Saved record data:", selectedAmRecord.suspect_product_code, "Violation Types:", amViolationTypes)
    }
    
    if (currentAmIndex === 0) {
      setIsAmModalOpen(false) // Close modal
      return
    }
    
    const prevIndex = currentAmIndex - 1
    const prevRecord = filteredAmData[prevIndex]
    setCurrentAmIndex(prevIndex)
    setSelectedAmRecord(prevRecord)
    if (!prevRecord.details_loaded) {
      void hydrateAmRecordDetails(prevRecord.suspect_product_code)
    }
    setSuspectImageIndex(0) // Reset image indices
    setMasterImageIndex(0)
    setHasChanges(false) // Reset change tracker for previous record
    
    // Load saved data if available, otherwise use CSV data
    const savedData = amCaseData[prevRecord.suspect_product_code]
    if (savedData && savedData.violationTypes) {
      setAmViolationTypes(savedData.violationTypes)
      setInfringementTypes(savedData.infringementTypes || [])
      setTrademarkNumber(savedData.trademarkNumber || "")
      setComplaintVerbiage(savedData.complaintVerbiage || "")
      setCaseNotes(savedData.caseNotes || "")
      setMasterProductUrl(savedData.masterProductUrl || "")
      console.log("[v0] Loaded saved violation types:", savedData.violationTypes)
    } else {
      const violationTypes = parseViolationTypes(prevRecord.violation_type)
      setAmViolationTypes(violationTypes)
      setInfringementTypes([])
      setTrademarkNumber("")
      setMasterProductUrl("")
      setCaseNotes("")
      
      // Check if there's a matching template for these violation types
      const templateKey = generateTemplateKey(violationTypes, [])
      const matchingTemplate = verbiageTemplates[templateKey]
      if (matchingTemplate) {
        setComplaintVerbiage(matchingTemplate)
        console.log("[v0] Auto-populated verbiage from template on previous:", templateKey)
      } else {
        setComplaintVerbiage("")
      }
      
      console.log("[v0] Loaded CSV violation types:", violationTypes)
    }
    
    setAmValidationStatus("") // Reset validation status
    setAmUrlValidation({ isValid: null, platform: null, productId: null, error: undefined })
  }

  const handleAmViolationTypeToggle = (type: string) => {
    setAmViolationTypes((prev) => (prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]))
  }

  const handleUploadClick = () => {
    setShowUploadModal(true)
    setUploadMode("manual")
    setUploadData({ sellerUrl: "", masterUrl: "", violationType: "" }) // Reset to empty string for single type
    setBulkFile(null)
  }

  const handleUploadSubmit = () => {
    if (uploadMode === "manual") {
      // Handle manual entry submission
      console.log("[v0] Manual upload:", uploadData)
      // TODO: Add logic to process manual entry
      // Validate Seller URL before submitting manual entry
      if (
        !uploadData.sellerUrl ||
        !uploadData.sellerUrl.match(/^https:\/\/(www\.amazon\.com\/dp\/|www\.walmart\.com\/ip\/)/)
      ) {
        alert("Please enter a valid Seller URL (Amazon or Walmart).")
        return
      }
      if (!uploadData.violationType) {
        alert("Please select a Violation Type.")
        return
      }
    } else {
      // Handle bulk upload submission
      console.log("[v0] Bulk file upload:", bulkFile?.name)
      // TODO: Add logic to process bulk file
      if (!bulkFile) {
        alert("Please select a CSV file to upload.")
        return
      }
    }
    setShowUploadModal(false)
    // Reset upload form fields after successful submission (or modal close)
    setUploadData({ sellerUrl: "", masterUrl: "", violationType: "" })
    setBulkFile(null)
  }

  const handleUploadViolationToggle = (type: string) => {
    setUploadData((prev) => ({
      ...prev,
      violationType: prev.violationType === type ? "" : type, // Toggle off if clicking same, otherwise set new
    }))
  }

  const violationTypeBreakdown = useMemo(() => {
    const breakdown = {
      Duplicate: { count: 0, revenue: 0 },
      Bundle: { count: 0, revenue: 0 },
      Image: { count: 0, revenue: 0 },
      Multipack: { count: 0, revenue: 0 },
    }

    // Filter by product group and revenue, but NOT by violation type
    // This allows the breakdown to show all violation types regardless of which one is selected
    let dataForBreakdown = filteredAmData
    
    if (selectedProductGroup && selectedProductGroup !== "total") {
      if (selectedProductGroup === "revenue") {
        // Filter for records that have estimated monthly sales data
        dataForBreakdown = dataForBreakdown.filter((item) => {
          const salesValue = item["lost sales"]
          const salesAmount = Number.parseFloat(salesValue?.replace(/[$,]/g, "") || "0")
          return salesAmount > 0
        })
      } else {
        // Filter by product type
        dataForBreakdown = dataForBreakdown.filter((item) => item.master_type === selectedProductGroup)
      }
    }

    console.log("[v0] Calculating violation breakdown for", dataForBreakdown.length, "records")

    dataForBreakdown.forEach((item) => {
      const types = parseViolationTypes(item.violation_type)
      const revenue = Number.parseFloat(item["lost sales"]?.replace(/[$,]/g, "") || "0")

      types.forEach((type) => {
        // Normalize type names to match our breakdown keys
        const normalizedType = normalizeViolationType(type)

        if (breakdown[normalizedType as keyof typeof breakdown]) {
          breakdown[normalizedType as keyof typeof breakdown].count++
          breakdown[normalizedType as keyof typeof breakdown].revenue += revenue
        }
      })
    })

    console.log("[v0] Final breakdown:", breakdown)
    return breakdown
  }, [filteredAmData, selectedProductGroup])

  // Calculate infringement type breakdown based on user-selected infringement types in case data
  const infringementTypeBreakdown = useMemo(() => {
    const breakdown = {
      Trademark: { count: 0, revenue: 0 },
      Copyright: { count: 0, revenue: 0 },
      Patent: { count: 0, revenue: 0 },
    }

    // Filter by product group and revenue, but NOT by violation type
    let dataForBreakdown = filteredAmData
    
    if (selectedProductGroup && selectedProductGroup !== "total") {
      if (selectedProductGroup === "revenue") {
        dataForBreakdown = dataForBreakdown.filter((item) => {
          const salesValue = item["lost sales"]
          const salesAmount = Number.parseFloat(salesValue?.replace(/[$,]/g, "") || "0")
          return salesAmount > 0
        })
      } else {
        dataForBreakdown = dataForBreakdown.filter((item) => item.master_type === selectedProductGroup)
      }
    }

    console.log("[v0] Calculating infringement breakdown for", dataForBreakdown.length, "records")

    dataForBreakdown.forEach((item) => {
      const revenue = Number.parseFloat(item["lost sales"]?.replace(/[$,]/g, "") || "0")
      
      // Check if violation_type contains "Trademark" and auto-count it as Trademark infringement
      const violationType = item.violation_type || ""
      if (violationType.toLowerCase().includes("trademark")) {
        breakdown.Trademark.count++
        breakdown.Trademark.revenue += revenue
      }
      
      // Also check user-selected infringement types from case data
      const caseData = amCaseData[item.suspect_product_code]
      const infringementTypes = caseData?.infringementTypes || []

      infringementTypes.forEach((type) => {
        if (breakdown[type as keyof typeof breakdown]) {
          // Avoid double-counting if Trademark was already counted from violation_type
          if (type === "Trademark" && violationType.toLowerCase().includes("trademark")) {
            return // Skip to avoid double counting
          }
          breakdown[type as keyof typeof breakdown].count++
          breakdown[type as keyof typeof breakdown].revenue += revenue
        }
      })
    })

    console.log("[v0] Final infringement breakdown:", breakdown)
    return breakdown
  }, [filteredAmData, selectedProductGroup, amCaseData])

  // State for masterProductUrl and its validation status in AM Modal
  const [isValidUrl, setIsValidUrl] = useState<boolean | null>(null) // Moved from above, related to masterProductUrl

  const handleSalesSortToggle = () => {
    if (salesSortOrder === null) {
      setSalesSortOrder("desc") // First click: highest to lowest
    } else if (salesSortOrder === "desc") {
      setSalesSortOrder("asc") // Second click: lowest to highest
    } else {
      setSalesSortOrder(null) // Third click: remove sorting
    }
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      <div className="flex-1 flex flex-col overflow-hidden">
  <header className="bg-white border-b border-gray-200 px-6 py-4">
  <div className="flex items-center justify-between">
  <div className="flex items-center gap-6">
  <div className="flex items-center gap-2 bg-gray-100 rounded-lg p-1">
    <button
      onClick={() => setCurrentView("product")}
      className={cn(
        "px-4 py-2 text-sm font-medium rounded-md transition-all",
        currentView === "product" 
          ? "bg-white text-blue-600 shadow-sm" 
          : "text-gray-600 hover:text-gray-900"
      )}
    >
      Product View
    </button>
    <button
      onClick={() => setCurrentView("reseller")}
      className={cn(
        "px-4 py-2 text-sm font-medium rounded-md transition-all",
        currentView === "reseller" 
          ? "bg-white text-blue-600 shadow-sm" 
          : "text-gray-600 hover:text-gray-900"
      )}
    >
      Reseller View
    </button>
  </div>
  </div>
  
  <div className="flex items-center gap-4">
            <div className="relative">
              <button
                onClick={() => setAmOrgDropdownOpen(!amOrgDropdownOpen)}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              >
                <span>{amSelectedOrgName || "Select Client"}</span>
                <ChevronDown className="w-4 h-4" />
              </button>

              {amOrgDropdownOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white border border-gray-200 rounded-lg shadow-lg z-50 max-h-96 overflow-y-auto">
                  {filteredOrgNames.map((orgName) => {
                    // Calculate filtered record count for each organization
                    let dataToCount = amData
                    
                    // Apply marketplace filter
                    if (selectedMarketplaces.length > 0) {
                      dataToCount = dataToCount.filter((item) => {
                        const itemRegion = item.region || ""
                        const itemPlatform = item.platform || ""
                        return selectedMarketplaces.some((marketplaceId) => {
                          const marketplace = marketplaceOptions.find((opt) => opt.id === marketplaceId)
                          if (!marketplace) return false
                          const platformMatch = itemPlatform.toLowerCase() === marketplace.marketplace.toLowerCase()
                          const regionMatch = itemRegion.toUpperCase() === marketplace.region.toUpperCase()
                          return platformMatch && regionMatch
                        })
                      })
                    }
                    
                    // Apply filter panel filters
                    if (filterBrand) {
                      dataToCount = dataToCount.filter((item) => item.pc_brand === filterBrand)
                    }
                    if (filterCategory) {
                      dataToCount = dataToCount.filter((item) => item.pc_category === filterCategory)
                    }
                    if (filterMasterProduct) {
                      dataToCount = dataToCount.filter((item) => 
                        item.product_code?.toLowerCase().includes(filterMasterProduct.toLowerCase())
                      )
                    }
                    if (filterSellerName) {
                      dataToCount = dataToCount.filter((item) => 
                        item.suspect_reseller_name?.toLowerCase().includes(filterSellerName.toLowerCase())
                      )
                    }
                    if (filterSuspectProduct) {
                      dataToCount = dataToCount.filter((item) => 
                        item.suspect_product_code?.toLowerCase().includes(filterSuspectProduct.toLowerCase())
                      )
                    }
                    
                    const count = orgName === "All Organizations"
                      ? dataToCount.length
                      : dataToCount.filter(item => item.org_name === orgName).length
                    
                    return (
                      <button
                        key={orgName}
                        onClick={() => {
                          setAmSelectedOrgName(orgName)
                          setAmOrgDropdownOpen(false)
                          setCurrentPage(1)
                        }}
                        className={`w-full text-left px-4 py-2 hover:bg-gray-50 text-sm flex justify-between items-center ${
                          amSelectedOrgName === orgName ? "bg-blue-50 text-blue-700 font-medium" : "text-gray-700"
                        }`}
                      >
                        <span>{orgName}</span>
                        <span className="text-xs text-gray-500">({count})</span>
                      </button>
                    )
                  })}
                </div>
              )}
              </div>

              <button
                onClick={() => {
                  if (amSelectedOrgName && amSelectedOrgName !== "All Organizations") {
                    setIsKeywordsModalOpen(true)
                  }
                }}
                disabled={!amSelectedOrgName || amSelectedOrgName === "All Organizations"}
                className={cn(
                  "px-4 py-2 border rounded-lg text-sm font-medium transition-colors",
                  amSelectedOrgName && amSelectedOrgName !== "All Organizations"
                    ? "bg-white border-gray-300 text-gray-700 hover:bg-gray-50 cursor-pointer"
                    : "bg-gray-100 border-gray-300 text-gray-400 cursor-not-allowed"
                )}
                title={
                  !amSelectedOrgName || amSelectedOrgName === "All Organizations"
                    ? "Select a single organization to manage keywords"
                    : "Manage keywords for this organization"
                }
              >
                Keywords
              </button>

              <div className="relative">
                <button
                  onClick={() => setMarketplaceDropdownOpen(!marketplaceDropdownOpen)}
                  className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors min-w-[200px]"
                >
                  <span>{getMarketplaceDisplay()}</span>
                  <ChevronDown className="w-4 h-4 ml-auto" />
                </button>

                {marketplaceDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-72 bg-white border border-gray-200 rounded-lg shadow-lg z-50">
                    <div className="px-4 py-2 border-b border-gray-200 bg-gray-50">
                      <p className="text-xs font-semibold text-gray-700 uppercase">Select Marketplaces</p>
                    </div>
                    <div className="max-h-80 overflow-y-auto">
                      {marketplaceOptions.map((option) => {
                        const isSelected = selectedMarketplaces.includes(option.id)
                        return (
                          <button
                            key={option.id}
                            onClick={() => toggleMarketplace(option.id)}
                            className={`w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 text-sm transition-colors ${
                              isSelected ? "bg-blue-50" : ""
                            }`}
                          >
                            <div
                              className={`w-5 h-5 border-2 rounded flex items-center justify-center flex-shrink-0 ${
                                isSelected ? "bg-blue-600 border-blue-600" : "border-gray-300"
                              }`}
                            >
                              {isSelected && (
                                <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                  <path
                                    fillRule="evenodd"
                                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                    clipRule="evenodd"
                                  />
                                </svg>
                              )}
                            </div>
                            <img
                              src={option.logo || "/images/placeholder.svg"}
                              alt={option.marketplace}
                              className="w-5 h-5 object-contain"
                            />
                            <span className={`font-medium ${isSelected ? "text-blue-700" : "text-gray-700"}`}>
                              {option.marketplace}
                            </span>
                            <span
                              className={`ml-auto px-2 py-0.5 rounded text-xs font-medium ${
                                isSelected ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-600"
                              }`}
                            >
                              {option.region}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                    <div className="px-4 py-3 border-t border-gray-200 bg-gray-50 flex items-center justify-end">
                      <button
                        onClick={() => setMarketplaceDropdownOpen(false)}
                        className="px-3 py-1.5 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 font-medium"
                      >
                        Apply
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="relative">
                <button
                  onClick={() => setFilterPanelOpen(!filterPanelOpen)}
                  className={cn(
                    "p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors relative",
                    filterPanelOpen && "bg-blue-50 text-blue-600",
                    (filterMasterProduct || filterSellerName || filterSuspectProduct || filterBrand || filterCategory) && "bg-blue-50 text-blue-600"
                  )}
                  title="Filter"
                >
                  <Filter className="w-5 h-5" />
                  {(filterMasterProduct || filterSellerName || filterSuspectProduct || filterBrand || filterCategory) && (
                    <span className="absolute -top-1 -right-1 w-3 h-3 bg-blue-600 rounded-full" />
                  )}
                </button>

                {filterPanelOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-white border border-gray-200 rounded-lg shadow-lg z-50 p-4">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-sm font-semibold text-gray-900">Filter Options</h3>
                      <button
                        onClick={() => setFilterPanelOpen(false)}
                        className="text-gray-400 hover:text-gray-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-3">
                      {/* Master Product */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Master Product
                        </label>
                        <input
                          type="text"
                          value={filterMasterProduct}
                          onChange={(e) => setFilterMasterProduct(e.target.value)}
                          placeholder="Search by master product code"
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                      </div>

                      {/* Seller Name */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Seller Name
                        </label>
                        <input
                          type="text"
                          value={filterSellerName}
                          onChange={(e) => setFilterSellerName(e.target.value)}
                          placeholder="Search by seller name"
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                      </div>

                      {/* Suspect Product */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Suspect Product
                        </label>
                        <input
                          type="text"
                          value={filterSuspectProduct}
                          onChange={(e) => setFilterSuspectProduct(e.target.value)}
                          placeholder="Search by ASIN or title"
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                      </div>

                      {/* Brand */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Brand
                        </label>
                        <select
                          value={filterBrand}
                          onChange={(e) => setFilterBrand(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        >
                          <option value="">All Brands</option>
                          {uniqueBrands.map((brand) => (
                            <option key={brand} value={brand}>
                              {brand}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Category */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Category
                        </label>
                        <select
                          value={filterCategory}
                          onChange={(e) => setFilterCategory(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        >
                          <option value="">All Categories</option>
                          {uniqueCategories.map((category) => (
                            <option key={category} value={category}>
                              {category}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="mt-4 pt-3 border-t border-gray-200 flex gap-2">
                      <button
                        onClick={() => {
                          setFilterMasterProduct("")
                          setFilterSellerName("")
                          setFilterSuspectProduct("")
                          setFilterBrand("")
                          setFilterCategory("")
                        }}
                        className="flex-1 px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
                      >
                        Clear All
                      </button>
                      <button
                        onClick={() => setFilterPanelOpen(false)}
                        className="flex-1 px-3 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors"
                      >
                        Apply
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

  <main className="flex-1 overflow-y-auto px-6 py-6">
  {currentView === "product" ? (
    <>
  {/* ROW 1 - Primary KPIs (6 cards) */}
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 mb-4">
                  {/* KPI 1: Total Violations */}
            <div
              onClick={() => handleKPIClick("total")}
              className={cn(
                "bg-white p-3 rounded-lg shadow-sm border cursor-pointer transition-all",
                selectedProductGroup === "total" && "ring-2 ring-primary border-primary",
              )}
            >
              <div className="text-xs text-gray-500 mb-1 font-medium">Total Violations</div>
              <div className="text-xl font-bold text-gray-900">{filteredAmData.length}</div>
            </div>

            {/* KPI 2: Estimated Monthly Revenue at Risk ($) */}
            <div
              onClick={() => handleKPIClick("revenue")}
              className={cn(
                "bg-white p-3 rounded-lg shadow-sm border-2 cursor-pointer hover:shadow-md transition-all",
                selectedProductGroup === "revenue" ? "ring-2 ring-red-500 border-red-500" : "border-red-300",
              )}
            >
              <div className="text-xs text-gray-500 mb-1 font-medium">Estimated Monthly Revenue at Risk ($)</div>
              <div className="text-xl font-bold text-red-600">
                $
                {filteredAmDataForTable
                  .reduce((sum, item) => {
                    const amount = Number.parseFloat(item["lost sales"]?.replace(/[$,]/g, "") || "0")
                    return sum + amount
                  }, 0)
                  .toLocaleString()}
              </div>
            </div>

            {/* KPIs 3-6: Product Groups with count + revenue */}
            {["Assortment", "Assortment Variations", "1P Products", "Others"].map((productGroup) => {
              const groupData = filteredAmData.filter((item) => item.master_type === productGroup)
              const count = groupData.length
              const revenue = groupData.reduce((sum, item) => {
                const amount = Number.parseFloat(item["lost sales"]?.replace(/[$,]/g, "") || "0")
                return sum + amount
              }, 0)

              return (
                <div
                  key={productGroup}
                  onClick={() => handleKPIClick(productGroup)}
                  className={cn(
                    "bg-white p-3 rounded-lg shadow-sm border cursor-pointer hover:shadow-md transition-all",
                    selectedProductGroup === productGroup && "ring-2 ring-primary border-primary",
                  )}
                >
                  <div className="text-xs text-gray-500 mb-1 font-medium">{productGroup}</div>
                  <div className="text-xl font-bold text-gray-900">{count}</div>
                  <div className="text-xs text-gray-600 mt-1">{'$' + revenue.toLocaleString()}</div>
                </div>
              )
            })}
          </div>

          {/* ROW 2 - Brand Registry KPIs and Violation Type Breakdown */}
          <div className="mb-4">
            {/* Single toggle header for both panels */}
            <button
              onClick={() => setIsKPIRowExpanded(prev => !prev)}
              className="w-full flex items-center justify-between px-3 py-2 mb-2 rounded-lg border border-gray-200 bg-white shadow-sm hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-gray-900">Brand Registry KPIs &amp; Violation Types</span>
                <span className="text-xs text-gray-400">{isKPIRowExpanded ? "Click to collapse" : "Click to expand"}</span>
              </div>
              <svg
                className={cn("w-4 h-4 text-gray-400 transition-transform duration-200", isKPIRowExpanded ? "rotate-180" : "rotate-0")}
                fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            <div className={cn("grid grid-cols-1 lg:grid-cols-2 gap-4 transition-all duration-300 ease-in-out overflow-hidden", isKPIRowExpanded ? "max-h-[1200px] opacity-100" : "max-h-0 opacity-0 pointer-events-none")}>
            {/* Left: Brand Registry KPIs */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3">
                {/* Cases Filed - Blue */}
                <div 
                  onClick={() => handleCaseStatusKPIClick("filed")}
                  className={cn(
                    "cursor-pointer p-3 rounded-lg border transition-all hover:shadow-md",
                    selectedCaseStatusFilter === "filed" 
                      ? "bg-blue-100 border-blue-400 ring-2 ring-blue-500" 
                      : "bg-blue-50 border-blue-200"
                  )}
                >
                  <div className="text-xs text-blue-700 mb-1 font-medium">Cases Filed</div>
                  <div className="text-xl font-bold text-blue-900">
                    {Object.values(amCaseData).filter((data) => data.caseStatus && data.caseStatus !== "NA").length}
                  </div>
                </div>

                {/* Retracked - Yellow */}
                <div 
                  onClick={() => handleCaseStatusKPIClick("under_review")}
                  className={cn(
                    "cursor-pointer p-3 rounded-lg border transition-all hover:shadow-md",
                    selectedCaseStatusFilter === "under_review" 
                      ? "bg-yellow-100 border-yellow-400 ring-2 ring-yellow-500" 
                      : "bg-yellow-50 border-yellow-200"
                  )}
                >
                  <div className="text-xs text-yellow-700 mb-1 font-medium">Retracked</div>
                  <div className="text-xl font-bold text-yellow-900">
                    {
                      Object.values(amCaseData).filter(
                        (data) => data.caseStatus === "Under Review" || data.caseStatus === "Under Additional Review",
                      ).length
                    }
                  </div>
                </div>

                {/* Accepted - Green */}
                <div 
                  onClick={() => handleCaseStatusKPIClick("accepted")}
                  className={cn(
                    "cursor-pointer p-3 rounded-lg border transition-all hover:shadow-md",
                    selectedCaseStatusFilter === "accepted" 
                      ? "bg-green-100 border-green-400 ring-2 ring-green-500" 
                      : "bg-green-50 border-green-200"
                  )}
                >
                  <div className="text-xs text-green-700 mb-1 font-medium">Accepted</div>
                  <div className="text-xl font-bold text-green-900">
                    {
                      Object.values(amCaseData).filter(
                        (data) => data.caseStatus === "Accepted" || data.caseStatus === "Partially Accepted",
                      ).length
                    }
                  </div>
                </div>

                {/* Rejected - Red */}
                <div 
                  onClick={() => handleCaseStatusKPIClick("rejected")}
                  className={cn(
                    "cursor-pointer p-3 rounded-lg border transition-all hover:shadow-md",
                    selectedCaseStatusFilter === "rejected" 
                      ? "bg-red-100 border-red-400 ring-2 ring-red-500" 
                      : "bg-red-50 border-red-200"
                  )}
                >
                  <div className="text-xs text-red-700 mb-1 font-medium">Rejected</div>
                  <div className="text-xl font-bold text-red-900">
                    {Object.values(amCaseData).filter((data) => data.caseStatus === "Rejected").length}
                  </div>
                </div>

                {/* Closed - Gray */}
                <div 
                  onClick={() => handleCaseStatusKPIClick("closed")}
                  className={cn(
                    "cursor-pointer p-3 rounded-lg border transition-all hover:shadow-md",
                    selectedCaseStatusFilter === "closed" 
                      ? "bg-gray-200 border-gray-400 ring-2 ring-gray-500" 
                      : "bg-gray-50 border-gray-200"
                  )}
                >
                  <div className="text-xs text-gray-700 mb-1 font-medium">Closed</div>
                  <div className="text-xl font-bold text-gray-900">
                    {Object.values(amCaseData).filter((data) => data.caseStatus === "Closed").length}
                  </div>
                </div>

                {/* Missing Case ID - Orange */}
                <div 
                  onClick={() => handleCaseStatusKPIClick("missing_case_id")}
                  className={cn(
                    "cursor-pointer p-3 rounded-lg border transition-all hover:shadow-md",
                    selectedCaseStatusFilter === "missing_case_id" 
                      ? "bg-orange-100 border-orange-400 ring-2 ring-orange-500" 
                      : "bg-orange-50 border-orange-200"
                  )}
                >
                  <div className="text-xs text-orange-700 mb-1 font-medium">Missing Case ID</div>
                  <div className="text-xl font-bold text-orange-900">
                    {
                      Object.values(amCaseData).filter(
                        (data) => data.caseStatus && data.caseStatus !== "NA" && !data.caseId,
                      ).length
                    }
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Violation & Infringement Type Breakdown */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
              <div className="p-3">
              {/* Violation Types Section */}
              <div className="mb-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  <div onClick={() => handleViolationTypeKPIClick("Duplicate")} className={cn("cursor-pointer rounded-lg border bg-card p-2 text-card-foreground shadow-sm transition-all hover:shadow-md", selectedViolationTypeFilter === "Duplicate" && "ring-2 ring-primary")}>
                    <div className="text-xs text-gray-500 mb-0.5 font-medium">Duplicate</div>
                    <div className="text-lg font-bold text-gray-900">{violationTypeBreakdown.Duplicate.count}</div>
                    <div className="text-xs text-gray-600">{'$' + violationTypeBreakdown.Duplicate.revenue.toLocaleString()}</div>
                  </div>
                  <div onClick={() => handleViolationTypeKPIClick("Bundle")} className={cn("cursor-pointer rounded-lg border bg-card p-2 text-card-foreground shadow-sm transition-all hover:shadow-md", selectedViolationTypeFilter === "Bundle" && "ring-2 ring-primary")}>
                    <div className="text-xs text-gray-500 mb-0.5 font-medium">Bundle</div>
                    <div className="text-lg font-bold text-gray-900">{violationTypeBreakdown.Bundle.count}</div>
                    <div className="text-xs text-gray-600">{'$' + violationTypeBreakdown.Bundle.revenue.toLocaleString()}</div>
                  </div>
                  <div onClick={() => handleViolationTypeKPIClick("Image")} className={cn("cursor-pointer rounded-lg border bg-card p-2 text-card-foreground shadow-sm transition-all hover:shadow-md", selectedViolationTypeFilter === "Image" && "ring-2 ring-primary")}>
                    <div className="text-xs text-gray-500 mb-0.5 font-medium">Image</div>
                    <div className="text-lg font-bold text-gray-900">{violationTypeBreakdown.Image.count}</div>
                    <div className="text-xs text-gray-600">{'$' + violationTypeBreakdown.Image.revenue.toLocaleString()}</div>
                  </div>
                  <div onClick={() => handleViolationTypeKPIClick("Multipack")} className={cn("cursor-pointer rounded-lg border bg-card p-2 text-card-foreground shadow-sm transition-all hover:shadow-md", selectedViolationTypeFilter === "Multipack" && "ring-2 ring-primary")}>
                    <div className="text-xs text-gray-500 mb-0.5 font-medium">Multipack</div>
                    <div className="text-lg font-bold text-gray-900">{violationTypeBreakdown.Multipack.count}</div>
                    <div className="text-xs text-gray-600">{'$' + violationTypeBreakdown.Multipack.revenue.toLocaleString()}</div>
                  </div>
                </div>
              </div>
              {/* Infringement Types Section */}
              <div className="pt-2 border-t border-gray-200">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  <div onClick={() => handleInfringementTypeKPIClick("Trademark")} className={cn("cursor-pointer p-2 rounded-lg border transition-all hover:shadow-md", selectedInfringementTypeFilter === "Trademark" ? "bg-purple-100 border-purple-400 ring-2 ring-purple-500" : "bg-purple-50 border-purple-200")}>
                    <div className="text-xs text-purple-700 mb-0.5 font-medium">Trademark</div>
                    <div className="text-lg font-bold text-purple-900">{infringementTypeBreakdown.Trademark.count}</div>
                    <div className="text-xs text-purple-600">{'$' + infringementTypeBreakdown.Trademark.revenue.toLocaleString()}</div>
                  </div>
                  <div onClick={() => handleInfringementTypeKPIClick("Copyright")} className={cn("cursor-pointer p-2 rounded-lg border transition-all hover:shadow-md", selectedInfringementTypeFilter === "Copyright" ? "bg-indigo-100 border-indigo-400 ring-2 ring-indigo-500" : "bg-indigo-50 border-indigo-200")}>
                    <div className="text-xs text-indigo-700 mb-0.5 font-medium">Copyright</div>
                    <div className="text-lg font-bold text-indigo-900">{infringementTypeBreakdown.Copyright.count}</div>
                    <div className="text-xs text-indigo-600">{'$' + infringementTypeBreakdown.Copyright.revenue.toLocaleString()}</div>
                  </div>
                  <div onClick={() => handleInfringementTypeKPIClick("Patent")} className={cn("cursor-pointer p-2 rounded-lg border transition-all hover:shadow-md", selectedInfringementTypeFilter === "Patent" ? "bg-cyan-100 border-cyan-400 ring-2 ring-cyan-500" : "bg-cyan-50 border-cyan-200")}>
                    <div className="text-xs text-cyan-700 mb-0.5 font-medium">Patent</div>
                    <div className="text-lg font-bold text-cyan-900">{infringementTypeBreakdown.Patent.count}</div>
                    <div className="text-xs text-cyan-600">{'$' + infringementTypeBreakdown.Patent.revenue.toLocaleString()}</div>
                  </div>
                </div>
              </div>
              </div>
            </div>
            </div>
          </div>

          {/* ROW 3 - Main Data Table */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
            {/* PDF Download Button */}
            {selectedRecords.size > 0 && (
              <div className="px-6 py-3 bg-blue-50 border-b border-blue-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-blue-900">
                    {selectedRecords.size} record{selectedRecords.size > 1 ? 's' : ''} selected
                  </span>
                  {selectedRecords.size >= 50 && (
                    <span className="text-xs text-blue-700">(Maximum reached)</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    onClick={() => setSelectedRecords(new Set())}
                    variant="outline"
                    size="sm"
                    className="text-xs"
                  >
                    Clear Selection
                  </Button>
                  <Button
                    onClick={generatePDF}
                    size="sm"
                    className="text-xs bg-blue-600 hover:bg-blue-700"
                  >
                    <FileDown className="h-4 w-4 mr-1" />
                    Download PDF ({selectedRecords.size})
                  </Button>
                </div>
              </div>
            )}
            <div className="overflow-x-auto max-h-[600px] min-h-[400px] overflow-y-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200 sticky top-0 z-10">
                  <tr>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider w-12">
                      <input
                        type="checkbox"
                        checked={selectedRecords.size === filteredAmData.length && filteredAmData.length > 0}
                        onChange={(e) => {
                          if (e.target.checked) {
                            const newSet = new Set<string>()
                            filteredAmData.slice(0, 50).forEach((record) => {
                              newSet.add(record.suspect_product_code)
                            })
                            setSelectedRecords(newSet)
                          } else {
                            setSelectedRecords(new Set())
                          }
                        }}
                        className="w-4 h-4 cursor-pointer"
                      />
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-80">
                      Suspect Details
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Violation Type
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Infringement Type
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Source
                    </th>
                    <th
                      className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition-colors"
                      onClick={handleSalesSortToggle}
                    >
                      <div className="flex items-center gap-2">
                        <span>Estimated Monthly Sales(At detection)</span>
                        <div className="flex flex-col">
                          <svg
                            className={`w-3 h-3 ${salesSortOrder === "asc" ? "text-blue-600" : "text-gray-400"}`}
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path d="M5 10l5-5 5 5H5z" />
                          </svg>
                          <svg
                            className={`w-3 h-3 -mt-1 ${salesSortOrder === "desc" ? "text-blue-600" : "text-gray-400"}`}
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path d="M15 10l-5 5-5-5h10z" />
                          </svg>
                        </div>
                      </div>
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Product Status
                    </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Note
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Recommended Action
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Enforcement Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Verbiage
                  </th>
                  </tr>
                </thead>
                <TableBody>
                  {sortedAndPaginatedData.map((item, index) => {
                    // Use sortedAndPaginatedData here
                    const caseData = amCaseData[item.suspect_product_code] || { caseStatus: "", caseId: "" }

                    const suspectProductUrl =
                      detectPlatform(item.suspect_product_code) === "amazon"
                        ? `https://www.amazon.com/dp/${item.suspect_product_code}`
                        : `https://www.walmart.com/ip/${item.suspect_product_code}`

                    const masterProductUrl =
                      detectPlatform(item.product_code) === "amazon"
                        ? `https://www.amazon.com/dp/${item.product_code}`
                        : `https://www.walmart.com/ip/${item.product_code}`

                    return (
                      <TableRow key={index} className="hover:bg-muted/50">
                        <TableCell className="text-center">
                          <input
                            type="checkbox"
                            checked={selectedRecords.has(item.suspect_product_code)}
                            onChange={() => toggleRecordSelection(item.suspect_product_code)}
                            disabled={!selectedRecords.has(item.suspect_product_code) && selectedRecords.size >= 50}
                            className="w-4 h-4 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          />
                        </TableCell>
                        <TableCell className="w-[250px]">
                          <div className="flex items-center gap-3">
                            <img
                              src={item.suspect_all_images?.split(",")[0] || "/placeholder.svg"}
                              alt="Product"
                              className="w-12 h-12 object-cover rounded"
                            />
                            <div className="flex flex-col gap-1">
                              <p className="text-sm font-medium text-gray-900" title={item.suspect_title || "No title"}>
                                {item.suspect_title
                                  ? item.suspect_title.length > 25
                                    ? item.suspect_title.substring(0, 25) + "..."
                                    : item.suspect_title
                                  : "No title"}
                              </p>
                              <div className="flex items-center gap-2">
                                {detectPlatform(item.suspect_product_code) === "amazon" ? (
                                  <img src="/images/amazon-logo.png" alt="Amazon" className="w-5 h-5 object-contain" />
                                ) : (
                                  <img src="/images/image.png" alt="Walmart" className="w-4 h-4 object-contain" />
                                )}
                                <a
                                  href={suspectProductUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-blue-600 text-xs hover:underline cursor-pointer"
                                >
                                  {item.suspect_product_code || "N/A"}
                                </a>
                              </div>
                              <div className="flex items-center gap-1 text-xs text-gray-600">
                                {item.suspect_rating && item.suspect_rating !== "Not Available" ? (
                                  <>
                                    <span className="text-yellow-500">★</span>
                                    <span className="font-medium">{item.suspect_rating}</span>
                                    {item.suspect_review_count && item.suspect_review_count !== "Not Available" && (
                                      <span className="text-gray-500">({item.suspect_review_count})</span>
                                    )}
                                  </>
                                ) : (
                                  <span className="text-gray-400">No rating</span>
                                )}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleAmModalOpen(item, index)}
                              className="h-8 w-8 p-0"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <div className="flex flex-wrap gap-1">
                              {(caseData.violationTypes || parseViolationTypes(item.violation_type))
                                .filter((type) => type !== "Trademark")
                                .map((type, idx) => (
                                <span key={idx} className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded">
                                  {type}
                                </span>
                              ))}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {(() => {
                            // Auto-detect Trademark from violation_type in CSV
                            const violationType = item.violation_type || ""
                            const hasTrademarkInCSV = violationType.toLowerCase().includes("trademark")
                            const userSelectedTypes = caseData.infringementTypes || []
                            
                            // Combine auto-detected and user-selected, avoiding duplicates
                            const allInfringementTypes = hasTrademarkInCSV 
                              ? [...new Set([...userSelectedTypes, "Trademark"])]
                              : userSelectedTypes
                            
                            return allInfringementTypes.length > 0 ? (
                              <div className="flex gap-1 flex-wrap">
                                {allInfringementTypes.map((type) => (
                                  <span key={type} className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded">
                                    {type}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-xs text-gray-400">Not Set</span>
                            )
                          })()}
                        </TableCell>
                        <TableCell>
                          <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">i2o</span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm font-semibold text-green-600">
                            {'$' + Number.parseFloat(item["lost sales"] || "0").toLocaleString()}
                          </span>
                        </TableCell>
                        <TableCell>
                          {(() => {
                            const status = item.product_status || "Active"
                            const date = item.product_status_date
                              ? new Date(item.product_status_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })
                              : null
                            const isLongSuppressed = status === "Suppressed" &&
                              (item.product_status_history || []).filter(h => h.status === "Suppressed").length > 1
                            const dateLabel = isLongSuppressed ? `since ${date}` : `as of ${date}`

                            const config = {
                              Active:     { dot: "bg-emerald-500", text: "text-emerald-700", bg: "bg-emerald-50",  border: "border-emerald-200" },
                              Suppressed: { dot: "bg-red-500",     text: "text-red-700",     bg: "bg-red-50",      border: "border-red-200"     },
                              "Re-listed":{ dot: "bg-amber-400",   text: "text-amber-700",   bg: "bg-amber-50",    border: "border-amber-200"   },
                            }[status] ?? { dot: "bg-gray-400", text: "text-gray-600", bg: "bg-gray-50", border: "border-gray-200" }

                            return (
                              <div className="flex flex-col gap-1">
                                <div className={cn("inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-xs font-medium w-fit", config.bg, config.border, config.text)}>
                                  <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", config.dot,
                                    status === "Active" && "animate-pulse"
                                  )} />
                                  {status}
                                </div>
                                {date && (
                                  <span className="text-[10px] text-gray-400 leading-none pl-0.5">{dateLabel}</span>
                                )}
                              </div>
                            )
                          })()}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="max-w-[180px] truncate text-xs text-gray-600" title={caseData.caseNotes || ""}>
                              {caseData.caseNotes || "-"}
                            </div>
                            <button
                              onClick={() => {
                                setSelectedNoteProductCode(item.suspect_product_code)
                                setCurrentNote(caseData.caseNotes || "")
                                setNoteModalTab("current")
                                setIsNoteModalOpen(true)
                              }}
                              className="text-gray-400 hover:text-blue-600 transition-colors"
                              title="Edit note"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                          </div>
                        </TableCell>
                        <TableCell>
                          <button
                            disabled={item.product_status === "Suppressed"}
                            onClick={() => {
                              const resellerOptions = getEnforcementResellerOptions(item)
                              setSelectedTestBuyProductCode(item.suspect_product_code)
                              setSelectedTestBuyProduct(item)
                              setSelectedTestBuyReseller(resellerOptions[0]?.resellerName || "")
                              setIsTestBuyModalOpen(true)
                            }}
                            title={item.product_status === "Suppressed" ? "Enforcement unavailable — product is currently suppressed" : undefined}
                            className={cn(
                              "inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-md transition-colors",
                              item.product_status === "Suppressed"
                                ? "bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed"
                                : "bg-blue-600 hover:bg-blue-700 text-white"
                            )}
                          >
                            Send for Enforcement
                          </button>
                        </TableCell>
                        <TableCell>
                          {testBuyStatus[item.suspect_product_code] ? (
                            <div className={cn(
                              "inline-flex items-center px-2 py-1 text-xs font-medium rounded-md border",
                              testBuyStatus[item.suspect_product_code] === "pending" && "bg-yellow-50 text-yellow-700 border-yellow-200",
                              testBuyStatus[item.suspect_product_code] === "completed" && "bg-green-50 text-green-700 border-green-200",
                              testBuyStatus[item.suspect_product_code] === "in_progress" && "bg-blue-50 text-blue-700 border-blue-200",
                              testBuyStatus[item.suspect_product_code] === "cancelled" && "bg-gray-100 text-gray-600 border-gray-200"
                            )}>
                              {testBuyStatus[item.suspect_product_code] === "pending" && "Pending"}
                              {testBuyStatus[item.suspect_product_code] === "completed" && "Completed"}
                              {testBuyStatus[item.suspect_product_code] === "in_progress" && "In Progress"}
                              {testBuyStatus[item.suspect_product_code] === "cancelled" && "Cancelled"}
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="max-w-[250px] truncate text-xs text-gray-600" title={caseData.complaintVerbiage || ""}>
                              {caseData.complaintVerbiage || "-"}
                            </div>
                            {caseData.complaintVerbiage && (
                              <button
                                onClick={() => {
                                  navigator.clipboard.writeText(caseData.complaintVerbiage || "")
                                }}
                                className="text-blue-600 hover:text-blue-700 text-xs font-medium whitespace-nowrap"
                              >
                                Copy
                              </button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </table>
            </div>
            {/* Pagination */}
            <div className="flex items-center justify-between border-t border-gray-200 px-6 py-4">
              <div className="text-sm text-gray-600">
                Showing {sortedAndPaginatedData.length} of {filteredAmDataForTable.length} results
              </div>
              <div className="flex items-center gap-4">
                <Button
                  variant="outline"
                  onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                >
                  Previous
                </Button>
                <span>
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                >
                  Next
                </Button>
  </div>
  </div>
  </div>
  </>
  ) : (
    <>
    {/* Reseller View Content */}
    
    {/* Top Summary KPIs - Enforcement Focused */}
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <div className="bg-white p-4 rounded-lg shadow-sm border-2 border-gray-300">
        <div className="text-xs text-gray-600 font-semibold mb-1">TOTAL VIOLATION SELLERS</div>
        <div className="text-2xl font-bold text-gray-900">
          {resellerGroupedData.length}
        </div>
      </div>
      <div className="bg-white p-4 rounded-lg shadow-sm border-2 border-red-200">
        <div className="flex items-center gap-1 mb-1">
          <div className="text-xs text-red-600 font-semibold">HIGH PRIORITY SELLERS</div>
          <div className="relative group">
            <Info className="w-3 h-3 text-gray-400 cursor-help" />
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
              Priority is based on the number of violation listings associated with this seller.
              High: &gt;5 listings, Medium: 3-5 listings, Low: 1-2 listings
              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-gray-900"></div>
            </div>
          </div>
        </div>
        <div className="text-2xl font-bold text-red-700">
          {resellerGroupedData.filter(r => r.riskLevel === "high").length}
        </div>
        <div className="text-xs text-gray-500 mt-1">&gt;5 violation listings</div>
      </div>
      <div className="bg-white p-4 rounded-lg shadow-sm border-2 border-blue-200">
        <div className="text-xs text-blue-600 font-semibold mb-1">TOTAL VIOLATION LISTINGS</div>
        <div className="text-2xl font-bold text-blue-700">
          {resellerGroupedData.reduce((sum, r) => sum + r.totalViolations, 0)}
        </div>
      </div>
      <div className="bg-white p-4 rounded-lg shadow-sm border-2 border-orange-200">
        <div className="text-xs text-orange-600 font-semibold mb-1">ENFORCEMENT ACTIONS PENDING</div>
        <div className="text-2xl font-bold text-orange-700">
          {resellerGroupedData.filter(r => r.actionStatus === "not_started" || r.actionStatus === "submitted").length}
        </div>
      </div>
    </div>

    {/* Filters */}
    <div className="flex items-center gap-4 mb-4">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-gray-700">Enforcement Priority:</span>
        <select
          value={resellerRiskFilter || "all"}
          onChange={(e) => setResellerRiskFilter(e.target.value === "all" ? null : e.target.value)}
          className="text-sm border border-gray-300 rounded-md px-3 py-1.5"
        >
          <option value="all">All</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-gray-700">Enforcement Status:</span>
        <select
          value={resellerActionFilter || "all"}
          onChange={(e) => setResellerActionFilter(e.target.value === "all" ? null : e.target.value)}
          className="text-sm border border-gray-300 rounded-md px-3 py-1.5"
        >
          <option value="all">All</option>
          <option value="not_started">Not Started</option>
          <option value="submitted">Submitted</option>
          <option value="in_review">In Review</option>
          <option value="resolved">Accepted</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>
    </div>

    {/* Expandable Reseller Threat List */}
    <div className="space-y-3">
      {resellerGroupedData.map((reseller) => {
        const isExpanded = expandedResellers.has(reseller.resellerName)
        
        return (
          <div key={reseller.resellerName} className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
            {/* Collapsed Row */}
            <div 
              className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50 transition-colors"
              onClick={() => {
                const newExpanded = new Set(expandedResellers)
                if (isExpanded) {
                  newExpanded.delete(reseller.resellerName)
                } else {
                  newExpanded.add(reseller.resellerName)
                }
                setExpandedResellers(newExpanded)
              }}
            >
              <div className="flex items-center gap-4 flex-1">
                <ChevronRight className={cn("w-5 h-5 text-gray-400 transition-transform", isExpanded && "rotate-90")} />
                
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-base font-semibold text-gray-900">{reseller.resellerName}</h3>
                    <span className={cn("text-xs px-2 py-0.5 rounded-full border font-medium uppercase", getRiskLevelColor(reseller.riskLevel))}>
                      {reseller.riskLevel} Priority
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-sm text-gray-600">
                    <span>{reseller.products.length} violation listing{reseller.products.length !== 1 ? 's' : ''}</span>
                    <span className="text-gray-500">
                      {(() => {
                        // Calculate violation severity summary
                        const violationTypes = new Set<string>()
                        reseller.products.forEach(product => {
                          const types = parseViolationTypes(product.violation_type)
                          types.forEach(t => violationTypes.add(t))
                        })
                        const typeArray = Array.from(violationTypes).filter(t => t !== "Trademark")
                        return typeArray.length > 0 ? typeArray.slice(0, 2).join(" + ") : "Multiple violations"
                      })()}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className={cn("text-xs px-3 py-1 rounded-full font-medium", getActionStatusColor(reseller.actionStatus))}>
                    {reseller.actionStatus.replace('_', ' ').toUpperCase()}
                  </span>
                </div>
              </div>
            </div>

            {/* Expanded Content */}
            {isExpanded && (
              <div className="border-t border-gray-200 bg-gray-50 p-4 space-y-4">

                {/* Row 1: Reseller Overview + Violation Type Breakdown side by side */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

                  {/* Reseller Overview */}
                  <div className="bg-white p-3 rounded-lg border border-gray-200">
                    <h4 className="text-sm font-semibold text-gray-900 mb-2">Reseller Overview</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between items-center">
                        <span className="text-gray-600">Store Link:</span>
                        {reseller.resellerUrls.length > 0 ? (
                          <a
                            href={reseller.resellerUrls[0]}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline flex items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            View Store <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-gray-400">N/A</span>
                        )}
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-gray-600">First Detected:</span>
                        <span className="font-medium text-gray-900">
                          {resellerData[reseller.resellerName]?.detectedDate || "Unknown"}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-gray-600">Total Violation Listings:</span>
                        <span className="font-medium text-gray-900">{reseller.totalViolations}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-gray-600">Enforcement Priority:</span>
                        <span className={cn("text-xs px-2 py-1 rounded-full border font-medium uppercase", getRiskLevelColor(reseller.riskLevel))}>
                          {reseller.riskLevel}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Violation Type Breakdown */}
                  <div className="bg-white p-3 rounded-lg border border-gray-200">
                    <h4 className="text-sm font-semibold text-gray-900 mb-2">Violation Type Breakdown</h4>
                    <div className="space-y-2">
                      {(() => {
                        const typeCounts: Record<string, number> = {
                          Duplicate: 0,
                          Trademark: 0,
                          Copyright: 0,
                          Bundle: 0,
                          Multipack: 0,
                        }
                        reseller.products.forEach(product => {
                          const types = parseViolationTypes(product.violation_type)
                          types.forEach(type => {
                            if (typeCounts.hasOwnProperty(type)) typeCounts[type]++
                          })
                        })
                        return Object.entries(typeCounts)
                          .filter(([_, count]) => count > 0)
                          .sort((a, b) => b[1] - a[1])
                          .map(([type, count]) => (
                            <div key={type} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                              <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center">
                                  <span className="text-base font-bold text-red-700">{count}</span>
                                </div>
                                <div>
                                  <div className="text-sm font-semibold text-gray-900">{type}</div>
                                  <div className="text-xs text-gray-500">
                                    {Math.round((count / reseller.totalViolations) * 100)}% of violations
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))
                      })()}
                      {reseller.totalViolations === 0 && (
                        <div className="text-sm text-gray-500 text-center py-4">No violation data available</div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Row 2: Violation Listings — full width */}
                <div className="bg-white p-3 rounded-lg border border-gray-200">
                  <h4 className="text-sm font-semibold text-gray-900 mb-2">Violation Listings</h4>
                  <div className="max-h-80 overflow-y-auto space-y-2 pr-2">
                    {reseller.products.map((product) => (
                      <div key={product.suspect_product_code} className="border-b border-gray-100 pb-2 last:border-b-0">
                        <div className="font-medium text-gray-900 text-sm truncate mb-1">{product.suspect_title}</div>
                        <div className="flex items-center gap-3 text-xs text-gray-500">
                          <span className="font-mono">
                            {product.platform === "Walmart" ? "Item ID" : "ASIN"}:{" "}
                            <a
                              href={getMarketplaceProductUrl(product.suspect_product_code, product.platform, product.region)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:text-blue-800 hover:underline"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {product.suspect_product_code}
                            </a>
                          </span>
                          <span className="text-red-600 font-medium">
                            {parseViolationTypes(product.violation_type).filter(t => t !== "Trademark").join(", ") || "Violation"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            )}
          </div>
        )
      })}
    </div>

    {resellerGroupedData.length === 0 && (
      <div className="text-center py-12 text-gray-500 bg-white rounded-lg border border-gray-200">
        No reseller data available
      </div>
    )}
    </>
  )}
  </main>
  </div>
    

      {/* Violation Detail Modal */}
      {selectedDetail && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-2xl w-full h-[95vh] flex flex-col relative">
            <button
              onClick={() => setSelectedDetail(null)}
              className="absolute top-3 right-3 text-gray-400 hover:text-gray-600 z-10"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="p-4 overflow-hidden">
              <div className="grid grid-cols-6 gap-3 h-full">
                <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-lg border-2 border-red-500 p-2 flex flex-col">
                  <div className="flex items-start justify-between mb-1">
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] font-bold text-red-600 uppercase">SUSPECTED</span>
                      {getSuspectPlatform(selectedDetail.suspect_url) === "Amazon" && (
                        <div className="flex items-center">
                          <img src="/images/amazon-logo.png" alt="Amazon" className="w-6 h-6" />
                        </div>
                      )}
                      {getSuspectPlatform(selectedDetail.suspect_url) === "Walmart" && (
                        <div className="flex items-center">
                          <img src="/images/image.png" alt="Walmart" className="w-5 h-5" />
                        </div>
                      )}
                    </div>
                    <a
                      href={selectedDetail.suspect_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[9px] text-cyan-600 hover:text-cyan-700 font-medium"
                    >
                      View PDP
                    </a>
                  </div>
                  <div className="flex items-center gap-1 mb-1.5">
                    <span className="text-[10px] text-gray-500">
                      ⏱ Identified: {formatIdentificationDate(selectedDetail.suspect_product_code)}
                    </span>
                  </div>
                  <div className="bg-white rounded p-1 mb-1.5 flex-shrink-0">
                    <img
                      src={selectedDetail.suspect_image || "/placeholder.svg"}
                      alt="Suspected"
                      className="w-full h-32 object-contain"
                    />
                  </div>
                  <div className="flex-1 flex flex-col justify-between min-h-0">
                    <div>
                      <p className="text-[9px] text-gray-500 uppercase mb-0.5">Brand</p>
                      <p className="text-xs font-semibold text-gray-900 mb-1.5">{selectedDetail.suspect_brand}</p>
                      <p className="text-[9px] text-gray-500 uppercase mb-0.5">Title</p>
                      <p className="text-[10px] text-gray-800 leading-tight line-clamp-7">
                        {selectedDetail.suspect_title}
                      </p>
                    </div>
                  </div>
                </div>

                {[1, 2, 3, 4, 5].map((rank) => {
                  const productCodeKey = `master_product_code_${rank}` as keyof ViolationType
                  const imageKey = `master_image_${rank}` as keyof ViolationType
                  const brandKey = `master_brand_${rank}` as keyof ViolationType
                  const titleKey = `master_title_${rank}` as keyof ViolationType

                  const masterProductCode = selectedDetail[productCodeKey] as string
                  const masterUrl = getMasterProductUrl(selectedDetail.suspect_url, masterProductCode)

                  return (
                    <div
                      key={rank}
                      className={`rounded-lg border-2 p-2 flex flex-col cursor-pointer transition-all ${
                        selectedMasterRank === rank
                          ? "bg-green-600 border-green-400 shadow-lg shadow-green-500/50"
                          : "bg-teal-700 border-teal-600 hover:border-teal-500"
                      }`}
                      onClick={() => handleMasterSelect(rank)}
                    >
                      <div className="flex items-start justify-between mb-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-[10px] font-bold uppercase ${
                              selectedMasterRank === rank ? "text-white" : "text-teal-200"
                            }`}
                          >
                            MASTER #{rank}
                          </span>
                        </div>
                        <a
                          href={masterUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`text-[9px] font-medium ${
                            selectedMasterRank === rank
                              ? "text-green-100 hover:text-white"
                              : "text-cyan-300 hover:text-cyan-200"
                          }`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          View PDP
                        </a>
                      </div>
                      <div className="bg-white rounded p-1 mb-1.5 flex-shrink-0">
                        <img
                          src={(selectedDetail[imageKey] as string) || "/placeholder.svg"}
                          alt={`Master ${rank}`}
                          className="w-full h-32 object-contain"
                        />
                      </div>
                      <div className="flex-1 flex flex-col justify-between min-h-0">
                        <div>
                          <p
                            className={`text-[9px] uppercase mb-0.5 ${
                              selectedMasterRank === rank ? "text-green-100" : "text-teal-300"
                            }`}
                          >
                            Brand
                          </p>
                          <p className="text-xs font-semibold text-white mb-1.5">
                            {selectedDetail[brandKey] as string}
                          </p>
                          <p
                            className={`text-[9px] uppercase mb-0.5 ${
                              selectedMasterRank === rank ? "text-green-100" : "text-teal-300"
                            }`}
                          >
                            Title
                          </p>
                          <p
                            className={`text-[10px] leading-tight line-clamp-7 ${
                              selectedMasterRank === rank ? "text-white" : "text-teal-100"
                            }`}
                          >
                            {selectedDetail[titleKey] as string}
                          </p>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="flex items-start justify-between gap-6 border-t border-gray-200 pt-6 pb-5 mt-6 min-h-[120px]">
              {/* Left segment (45-50%): Violation types */}
              <div className="flex-[0.48]">
                <h3 className="text-xs font-semibold text-gray-900 mb-1">Select type of Violation</h3>

                {/* Helper text / validation messages */}
                {selectedViolationTypes.length > 0 && selectedMasterRank === null && !customMasterUrl.trim() && (
                  <p className="text-[10px] text-orange-600 mb-2 font-medium">
                    ⚠️ Please select one master product above or enter a custom master URL
                  </p>
                )}
                {selectedViolationTypes.length > 0 && selectedMasterRank !== null && (
                  <p className="text-[10px] text-green-600 mb-2 font-medium">✓ Master #{selectedMasterRank} selected</p>
                )}
                {selectedViolationTypes.length > 0 && customMasterUrl.trim() && (
                  <p className="text-[10px] text-green-600 mb-2 font-medium">✓ Custom master URL provided</p>
                )}

                {/* Checkboxes in 1-2 rows */}
                <div className="flex items-center gap-x-4 gap-y-1.5 flex-wrap mb-3">
                  {["Duplicate", "Multipack", "Bundle", "Trademark", "Image"].map((type) => (
                    <label key={type} className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedViolationTypes.includes(type)}
                        onChange={() => handleViolationTypeToggle(type)}
                        className="w-3.5 h-3.5 text-blue-600"
                      />
                      <span className="text-xs text-gray-700 whitespace-nowrap">{type}</span>
                    </label>
                  ))}
                </div>

                <span className="text-xs text-gray-500 block">
                  Record {currentModalIndex + 1} of {filteredViolations.length}
                </span>
              </div>

              {/* Right segment: Custom URL Input */}
              <div className="flex-[0.35] flex items-start gap-4">
                {/* Manual URL Input */}
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-1.5">
                    <label className="text-xs font-medium whitespace-nowrap">Update Master Product:</label>
                    <div className="flex-1 flex items-center gap-2">
                      <input
                        type="text"
                        value={customMasterUrl}
                        onChange={(e) => {
                          const newUrl = e.target.value
                          setCustomMasterUrl(newUrl)
                          validateAndExtractUrl(newUrl)
                        }}
                        placeholder="Paste Amazon or Walmart product URL"
                        className="flex-1 px-2.5 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                      />
                      {customMasterUrl && (
                        <button
                          onClick={() => {
                            setCustomMasterUrl("")
                            setUrlValidation({ isValid: null, platform: null, productId: null })
                          }}
                          className="px-2 py-1.5 text-xs text-gray-600 hover:text-gray-800"
                          title="Clear URL"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Compact validation feedback */}
                  {customMasterUrl && urlValidation.isValid === true && (
                    <div className="mt-1 flex items-center gap-2 text-[10px] ml-[140px]">
                      <span className="text-green-600">✅ Valid</span>
                      <span
                        className={`px-1.5 py-0.5 rounded font-semibold ${
                          urlValidation.platform === "Amazon"
                            ? "bg-orange-100 text-orange-700"
                            : "bg-blue-100 text-blue-700"
                        }`}
                      >
                        {urlValidation.platform}
                      </span>
                      <span className="font-mono text-gray-700">{urlValidation.productId}</span>
                    </div>
                  )}
                  {customMasterUrl && urlValidation.isValid === false && (
                    <div className="mt-1 ml-[140px]">
                      {urlValidation.platform &&
                      urlValidation.productId &&
                      selectedDetail &&
                      [
                        selectedDetail.master_product_code_1,
                        selectedDetail.master_product_code_2,
                        selectedDetail.master_product_code_3,
                        selectedDetail.master_product_code_4,
                        selectedDetail.master_product_code_5,
                      ]
                        .filter(Boolean)
                        .includes(urlValidation.productId) ? (
                        <span className="text-red-600 text-[10px]">
                          ❌ This master product is already shown above. Please select it from the list instead.
                        </span>
                      ) : urlValidation.platform ? (
                        <span className="text-red-600 text-[10px]">
                          ❌ Platform mismatch: Suspect is from{" "}
                          {selectedDetail?.suspect_url.includes("amazon.com") ? "Amazon" : "Walmart"}, but you entered a{" "}
                          {urlValidation.platform} URL
                        </span>
                      ) : (
                        <span className="text-red-600 text-[10px]">
                          ❌ Invalid format. Use: https://www.amazon.com/dp/ASIN or https://www.walmart.com/ip/ID
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-col justify-start pt-0.5">
                  <label
                    className={`flex items-center gap-2 cursor-pointer group ${
                      !selectedMasterRank && !customMasterUrl.trim() ? "opacity-50 cursor-not-allowed" : ""
                    }`}
                    title={
                      !selectedMasterRank && !customMasterUrl.trim()
                        ? "Select a master product or enter a custom URL first"
                        : "Select this if the chosen master is related but not an exact match"
                    }
                  >
                    <input
                      type="checkbox"
                      checked={partialMatch}
                      onChange={(e) => setPartialMatch(e.target.checked)}
                      disabled={!selectedMasterRank && !customMasterUrl.trim()}
                      className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 disabled:cursor-not-allowed"
                    />
                    <span
                      className={`text-xs font-medium whitespace-nowrap ${
                        !selectedMasterRank && !customMasterUrl.trim() ? "text-gray-400" : "text-gray-700"
                      }`}
                    >
                      Partial Match
                    </span>
                  </label>
                </div>
              </div>

              {/* Right segment: Navigation buttons */}
              <div className="flex-[0.15] flex items-start justify-end pt-5 mr-4">
                <div className="flex gap-2 relative">
                  {showValidationTooltip && (
                    <div className="absolute -top-10 right-0 bg-red-600 text-white px-3 py-1.5 rounded text-xs z-50 whitespace-nowrap">
                      {selectedViolationTypes.length === 0 ? "Please choose type of violation" : ""}
                      <div className="absolute top-full right-4 w-0 h-0 border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-red-600"></div>
                    </div>
                  )}
                  <button
                    onClick={handlePrevious}
                    className="px-4 py-1.5 border border-gray-300 rounded text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {currentModalIndex === 0 ? "Close" : "Previous"}
                  </button>
                  <button
                    onClick={handleNext}
                    className="px-4 py-1.5 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {currentModalIndex === filteredViolations.length - 1 ? "Close" : "Next"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

  {/* AM Validation Modal */}
  {/* Use isAmModalOpen and setIsAmModalOpen */}
  <Dialog open={isAmModalOpen} onOpenChange={(open) => {
    if (!open && selectedAmRecord) {
      void persistCurrentAmRecord()
      console.log("[v0] Saved record data on close:", selectedAmRecord.suspect_product_code)
    }
    setIsAmModalOpen(open)
  }}>
        <DialogContent className="!w-[98vw] !max-w-[2400px] max-h-[95vh] overflow-hidden p-0 flex flex-col">
          {/* Close Icon */}
          {/* Replaced X icon with lucide-react X */}
          <button
            onClick={() => setIsAmModalOpen(false)}
            className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground z-50"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>

          {/* Modal Header */}
          <div className="px-6 py-4 border-b bg-white">
            <DialogHeader>
              <DialogTitle className="text-xl font-semibold">Suspect vs Master Comparison</DialogTitle>
            </DialogHeader>
          </div>

          {/* Modal Body - Scrollable Content */}
          {selectedAmRecord && (
            <div className="flex-1 overflow-auto min-h-0 max-h-[calc(95vh-200px)]">
              <table className="w-full border-collapse">
                <thead className="sticky top-0 bg-white z-10 shadow-sm">
                  <tr className="border-b-2 border-gray-300">
                    <th className="p-3 text-left bg-gray-50 w-[150px] font-semibold text-sm sticky left-0 z-10">
                      Attribute
                    </th>
                    <th className="p-3 text-left bg-red-50 w-[600px] font-semibold text-sm text-red-700">
                      Suspect Product
                    </th>
                    <th className="p-3 text-left bg-green-50 w-[600px] font-semibold text-sm text-green-700">
                      Master Product
                    </th>
                  </tr>
                </thead>
                <TableBody>
                  {[
                    { label: "Title", suspectKey: "suspect_title", masterKey: "master_title" },
                    { label: "Brand", suspectKey: "suspect_brand", masterKey: "master_brand" },
                    {
                      label: "Main Image",
                      suspectKey: "suspect_all_images",
                      masterKey: "master_all_images",
                      isImage: true,
                    },
                    {
                      label: "Bullet Points",
                      suspectKey: "suspect_bullet_points",
                      masterKey: "master_bullet_points",
                    },
                    { label: "A+ Content", suspectKey: "suspect_a_plus", masterKey: "master_a_plus" },
                    { label: "Description", suspectKey: "suspect_description", masterKey: "master_description" },
                    { label: "Category", suspectKey: "suspect_category", masterKey: "master_category" },
                    { label: "Rating", suspectKey: "suspect_rating", masterKey: "master_rating", isRating: true },
                    { label: "Review Count", suspectKey: "suspect_review_count", masterKey: "master_review_count" },
                    {
                      label: "Buy Box winner (30-Day Snapshot at Detection)",
                      suspectKey: "suspect_reseller_name",
                      masterKey: null,
                    },
                    {
                      label: "Product Code",
                      suspectKey: "suspect_product_code",
                      masterKey: "product_code",
                      isProductCode: true,
                    },
                    {
                      label: "Est. Monthly Sales (At Detection)",
                      suspectKey: "lost sales",
                      masterKey: null,
                      isCurrency: true,
                      isHighlighted: true,
                    },
                  ].map((attrConfig) => {
                    const {
                      label,
                      suspectKey,
                      masterKey,
                      isImage,
                      isRating,
                      isProductCode,
                      isCurrency,
                      isHighlighted,
                    } = attrConfig

                    const imageRenderer = (url: string, index: number) => {
                      const urls = url?.split(",") || []
                      const imageUrl = urls[index] || "/placeholder.svg"
                      return (
                        <img
                          key={index}
                          src={imageUrl || "/placeholder.svg"}
                          alt={`Image ${index + 1}`}
                          className="w-20 h-20 object-cover rounded-md border border-gray-200"
                        />
                      )
                    }

                    const renderAttribute = (value: string | undefined, isSuspect: boolean) => {
                      if (!value || value === "?") return <span className="text-gray-400">Not Available</span>

                      if (isImage) {
                        const urls = value.split(",").filter((u) => u.trim())
                        return (
                          <div className="flex items-center gap-2 flex-wrap">
                            {urls.slice(0, 9).map((_, i) => imageRenderer(value, i))}
                            {urls.length > 9 && <span className="text-xs text-gray-500">+{urls.length - 9} more</span>}
                          </div>
                        )
                      }

                      if (isRating) {
                        const rating = Number.parseFloat(value)
                        return (
                          <div className="flex items-center gap-2">
                            <div className="flex items-center">
                              {[...Array(5)].map((_, i) => (
                                <span key={i} className={i < Math.floor(rating) ? "text-yellow-400" : "text-gray-300"}>
                                  ★
                                </span>
                              ))}
                            </div>
                            <span className="text-sm font-medium">{value}</span>
                          </div>
                        )
                      }

                      if (isProductCode) {
                        const platform = detectPlatform(value)
                        return (
                          <a
                            href={
                              platform === "amazon"
                                ? `https://www.amazon.com/dp/${value}`
                                : `https://www.walmart.com/ip/${value}`
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline flex items-center gap-2"
                          >
                            <span>{value}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )
                      }

                      if (isCurrency) {
                        const amount = Number.parseFloat(value)
                        if (isNaN(amount)) return <span className="text-gray-400">Not Available</span>
                        return (
                          <span className="text-base font-semibold text-gray-900">
                            {'$' + amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        )
                      }

                      return <p className="text-sm whitespace-pre-wrap break-words">{value}</p>
                    }

                    const suspectValue = selectedAmRecord?.[suspectKey as keyof AMDataType] as string | undefined
                    const masterValue = masterKey
                      ? (selectedAmRecord?.[masterKey as keyof AMDataType] as string | undefined)
                      : undefined

                    return (
                      <TableRow
                        key={label}
                        className={
                          isHighlighted
                            ? "bg-amber-50/60 hover:bg-amber-50 border-l-4 border-l-amber-400"
                            : "hover:bg-muted/50"
                        }
                      >
                        <TableCell
                          className={`font-medium text-gray-700 align-top sticky left-0 z-10 ${isHighlighted ? "bg-amber-50/80" : "bg-gray-50"}`}
                        >
                          {label}
                        </TableCell>
                        <TableCell className="align-top max-w-[600px]">{renderAttribute(suspectValue, true)}</TableCell>
                        <TableCell className="align-top max-w-[600px]">
                          {masterValue !== undefined ? (
                            renderAttribute(masterValue, false)
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </table>
            </div>
          )}

          {/* Footer */}
          <div className="border-t bg-gray-50">
            {/* Tab Navigation */}
            <div className="flex border-b border-gray-200 px-6">
              <button
                onClick={() => setActiveModalTab("case-details")}
                className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                  activeModalTab === "case-details"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                }`}
              >
                Case Details
              </button>
              <button
                onClick={() => setActiveModalTab("documentation")}
                className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                  activeModalTab === "documentation"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                }`}
              >
                Documentation
              </button>
            </div>

            {/* Tab Content */}
            <div className="px-6 py-4 max-h-[400px] overflow-y-auto">
              <DialogFooter className="flex flex-col gap-3">
                {activeModalTab === "case-details" && (
                  <>
                    {/* Violation Type Selection */}
                    <div className="flex items-center gap-3">
                      <label className="text-xs font-medium whitespace-nowrap shrink-0">Select Violation Type(s):</label>
                      <div className="flex items-center gap-3 flex-wrap">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                      checked={amViolationTypes.includes("Duplicate")}
                      onChange={(e) => {
                        setHasChanges(true)
                        if (e.target.checked) {
                          setAmViolationTypes([...amViolationTypes, "Duplicate"])
                        } else {
                          setAmViolationTypes(amViolationTypes.filter((t) => t !== "Duplicate"))
                        }
                      }}
                            className="w-3.5 h-3.5"
                          />
                          <span className="text-xs">Duplicate</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                      checked={amViolationTypes.includes("Multipack")}
                      onChange={(e) => {
                        setHasChanges(true)
                        if (e.target.checked) {
                          setAmViolationTypes([...amViolationTypes, "Multipack"])
                        } else {
                          setAmViolationTypes(amViolationTypes.filter((t) => t !== "Multipack"))
                        }
                      }}
                            className="w-3.5 h-3.5"
                          />
                          <span className="text-xs">Multipack</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                      checked={amViolationTypes.includes("Bundle")}
                      onChange={(e) => {
                        setHasChanges(true)
                        if (e.target.checked) {
                          setAmViolationTypes([...amViolationTypes, "Bundle"])
                        } else {
                          setAmViolationTypes(amViolationTypes.filter((t) => t !== "Bundle"))
                        }
                      }}
                            className="w-3.5 h-3.5"
                          />
                          <span className="text-xs">Bundle</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                      checked={amViolationTypes.includes("Image")}
                      onChange={(e) => {
                        setHasChanges(true)
                        if (e.target.checked) {
                          setAmViolationTypes([...amViolationTypes, "Image"])
                        } else {
                          setAmViolationTypes(amViolationTypes.filter((t) => t !== "Image"))
                        }
                      }}
                            className="w-3.5 h-3.5"
                          />
                          <span className="text-xs">Image</span>
                        </label>
                      </div>
                    </div>

                    {/* Update Master Product */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-gray-700">Update Master Product:</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                    placeholder="Paste valid Amazon/Walmart URL"
                    value={masterProductUrl}
                    onChange={(e) => {
                      setHasChanges(true)
                      setMasterProductUrl(e.target.value)
                      validateAndExtractAmUrl(e.target.value)
                      setAmUrlValidation(amUrlValidation)
                      setIsValidUrl(amUrlValidation.isValid)
                    }}
                          className={`flex-1 rounded-md border border-gray-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 ${
                            masterProductUrl && amUrlValidation.isValid === true
                              ? "focus:ring-green-500 border-green-500"
                              : masterProductUrl && amUrlValidation.isValid === false
                                ? "focus:ring-red-500 border-red-500"
                                : "focus:ring-blue-500"
                          }`}
                        />
                        {masterProductUrl && (
                          <button
                            onClick={() => {
                              setMasterProductUrl("")
                              setIsValidUrl(null)
                              setAmUrlValidation({ isValid: null, platform: null, productId: null, error: undefined })
                            }}
                            className="px-2 py-2 text-xs text-gray-600 hover:text-gray-800"
                            title="Clear URL"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Trademark Number */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-gray-700">Trademark Number:</label>
                      <input
                  type="text"
                  value={trademarkNumber}
                  onChange={(e) => {
                    setHasChanges(true)
                    setTrademarkNumber(e.target.value)
                  }}
                  placeholder="e.g., 1234567"
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    {/* Infringement Type Selection */}
                    <div className="flex items-center gap-3">
                      <label className="text-xs font-medium whitespace-nowrap shrink-0">Select Infringement Type(s):</label>
                      <div className="flex items-center gap-3 flex-wrap">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                      checked={infringementTypes.includes("Trademark")}
                      onChange={(e) => {
                        setHasChanges(true)
                        if (e.target.checked) {
                          setInfringementTypes([...infringementTypes, "Trademark"])
                        } else {
                          setInfringementTypes(infringementTypes.filter((t) => t !== "Trademark"))
                        }
                      }}
                            className="w-3.5 h-3.5"
                          />
                          <span className="text-xs">Trademark</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                      checked={infringementTypes.includes("Copyright")}
                      onChange={(e) => {
                        setHasChanges(true)
                        if (e.target.checked) {
                          setInfringementTypes([...infringementTypes, "Copyright"])
                        } else {
                          setInfringementTypes(infringementTypes.filter((t) => t !== "Copyright"))
                        }
                      }}
                            className="w-3.5 h-3.5"
                          />
                          <span className="text-xs">Copyright</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                      checked={infringementTypes.includes("Patent")}
                      onChange={(e) => {
                        setHasChanges(true)
                        if (e.target.checked) {
                          setInfringementTypes([...infringementTypes, "Patent"])
                        } else {
                          setInfringementTypes(infringementTypes.filter((t) => t !== "Patent"))
                        }
                      }}
                            className="w-3.5 h-3.5"
                          />
                          <span className="text-xs">Patent</span>
                        </label>
                      </div>
                    </div>

                    {/* Validation Messages */}
                    {amViolationTypes.length === 0 && (
                      <p className="text-xs text-red-500 ml-2">Please select at least one violation type</p>
                    )}
                    {!amUrlValidation.isValid && masterProductUrl && (
                      <p className="text-xs text-red-500 ml-auto">
                        {amUrlValidation.error || "Please enter a valid Amazon or Walmart product URL"}
                      </p>
                    )}

                    {/* Navigation Buttons */}
                    <div className="flex justify-between items-center mt-4 pt-3 border-t border-gray-200">
                      <div className="text-xs text-muted-foreground">
                        Record {currentAmIndex + 1} of {filteredAmData.length}
                      </div>

                      <div className="flex gap-2">
                        <Button variant="outline" onClick={handleAmPrevious} disabled={currentAmIndex === 0}>
                          Previous
                        </Button>

                        <Button onClick={handleAmNext} disabled={currentAmIndex === filteredAmData.length - 1}>
                          Next
                        </Button>
                      </div>
                    </div>
                  </>
                )}

                {activeModalTab === "documentation" && (
                  <div className="w-full flex flex-col gap-4">
                    {/* Complaint Verbiage Section */}
                    <div className="flex flex-col">
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-xs font-medium text-gray-700">Complaint Verbiage</label>
                        {complaintVerbiage && (
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(complaintVerbiage)
                            }}
                            className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                          >
                            Copy
                          </button>
                        )}
                      </div>
                      <textarea
                        value={complaintVerbiage}
                        onChange={(e) => {
                          setHasChanges(true)
                          setComplaintVerbiage(e.target.value)
                        }}
                        placeholder="Enter the exact complaint language used..."
                        className="w-full h-[240px] rounded-md border border-gray-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                      />
                    </div>

                    {/* Actions Row at the bottom */}
                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-gray-200">
                      <div className="flex items-center gap-2 flex-wrap">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={applyVerbiageToAll}
                            onChange={(e) => {
                              setApplyVerbiageToAll(e.target.checked)
                              if (e.target.checked && complaintVerbiage) {
                                // Save as template for this violation + infringement combination
                                const templateKey = generateTemplateKey(amViolationTypes, infringementTypes)
                                setVerbiageTemplates((prev) => ({
                                  ...prev,
                                  [templateKey]: complaintVerbiage,
                                }))
                                console.log("[v0] Saved template for:", templateKey, "Verbiage:", complaintVerbiage.substring(0, 50))
                              }
                            }}
                            className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
                          />
                          <span className="text-xs text-gray-700">Apply changes in</span>
                        </label>
                        
                        {/* Display Violation Types */}
                        {amViolationTypes.length > 0 && (
                          <div className="flex items-center gap-1">
                            <span className="text-xs text-gray-500">Violation:</span>
                            {amViolationTypes.map((type, idx) => (
                              <span key={idx} className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded">
                                {type}
                              </span>
                            ))}
                          </div>
                        )}
                        
                        {/* Display Infringement Types */}
                        {infringementTypes.length > 0 && (
                          <div className="flex items-center gap-1">
                            <span className="text-xs text-gray-500">Infringement:</span>
                            {infringementTypes.map((type, idx) => (
                              <span key={idx} className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded">
                                {type}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setComplaintVerbiage("")
                            setCaseNotes("")
                          }}
                          className="text-xs h-8"
                        >
                          Clear
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </DialogFooter>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Upload Modal */}
      <Dialog open={showUploadModal} onOpenChange={setShowUploadModal}>
        <DialogContent className="w-[1100px] max-w-[1100px] max-h-[80vh] p-0">
          <div className="flex h-full flex-col">
            <DialogHeader className="px-8 pt-6 pb-3">
              <DialogTitle className="text-xl font-semibold">Upload Violation Data</DialogTitle>
              <DialogDescription className="text-sm">
                Add new violation records manually or upload CSV in bulk.
              </DialogDescription>
            </DialogHeader>

            {/* Body: scrolls if content is taller than 80vh */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden px-8 py-4">
              <div className="flex gap-8">
                {/* SECTION 1 — MANUAL ENTRY (LEFT SIDE - 40%) */}
                <div className="flex-[0.4] space-y-4">
                  <h3 className="text-sm font-semibold text-gray-900">Manual Entry</h3>

                  {/* Seller URL */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-gray-700">
                      Seller URL <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="url"
                      value={uploadData.sellerUrl}
                      onChange={(e) => setUploadData((prev) => ({ ...prev, sellerUrl: e.target.value }))}
                      placeholder="https://www.amazon.com/dp/ASIN or https://www.walmart.com/ip/..."
                      className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    {uploadData.sellerUrl &&
                      !uploadData.sellerUrl.match(/^https:\/\/(www\.amazon\.com\/dp\/|www\.walmart\.com\/ip\/)/) && (
                        <p className="text-[11px] text-red-500">Invalid URL format</p>
                      )}
                  </div>

                  {/* Master URL */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-gray-700">
                      Master URL <span className="text-gray-400">(Optional)</span>
                    </label>
                    <input
                      type="url"
                      value={uploadData.masterUrl}
                      onChange={(e) => setUploadData((prev) => ({ ...prev, masterUrl: e.target.value }))}
                      placeholder="Optional — enter matched master URL"
                      className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <p className="text-[11px] text-gray-500">
                      If empty, system will treat this as &apos;Master Not Found&apos;.
                    </p>
                  </div>

                  {/* Violation Type */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-gray-700">
                      Violation Type <span className="text-red-500">*</span>
                    </label>
                    <div className="space-y-1.5">
                      {["Duplicate", "Multipack", "Bundle", "Trademark", "Image"].map((type) => (
                        <label key={type} className="flex cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={uploadData.violationType === type}
                            onChange={() => handleUploadViolationToggle(type)}
                            className="h-4 w-4 text-blue-600 focus:ring-blue-500"
                          />
                          <span className="text-xs text-gray-700">{type}</span>
                        </label>
                      ))}
                    </div>
                    {!uploadData.violationType && uploadData.sellerUrl && (
                      <p className="text-[11px] text-red-500">Please select a violation type</p>
                    )}
                  </div>
                </div>

                {/* VERTICAL DIVIDER */}
                <div className="flex justify-center px-2">
                  <div className="h-full w-px bg-gray-200" />
                </div>

                {/* SECTION 2 — BULK UPLOAD (RIGHT SIDE - 60%) */}
                <div className="flex-[0.6] space-y-4">
                  <h3 className="text-sm font-semibold text-gray-900">Bulk Upload CSV</h3>

                  {/* Template Download */}
                  <div className="space-y-1.5">
                    <button
                      onClick={() => {
                        const template = "seller_url,violation_type,master_url\n"
                        const blob = new Blob([template], { type: "text/csv" })
                        const url = URL.createObjectURL(blob)
                        const a = document.createElement("a")
                        a.href = url
                        a.download = "violation_upload_template.csv"
                        a.click()
                        URL.revokeObjectURL(url)
                      }}
                      className="inline-flex items-center rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                    >
                      <FileDown className="h-4 w-4" />
                      Download CSV Template
                    </button>
                    <p className="text-[11px] text-gray-500">
                      Includes required columns: seller_url, violation_type, optional master_url.
                    </p>
                  </div>

                  {/* Drag & Drop */}
                  <div
                    className="flex min-h-[140px] cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-gray-300 p-6 text-center hover:border-gray-400"
                    onClick={() => document.getElementById("bulk-upload-input")?.click()}
                  >
                    {bulkFile ? (
                      <div className="flex w-full items-center justify-center gap-3">
                        <FileText className="h-8 w-8 text-green-600" />
                        <div className="flex-1 text-left">
                          <p className="text-sm font-medium text-gray-900">{bulkFile.name}</p>
                          <p className="text-[11px] text-gray-500">{(bulkFile.size / 1024).toFixed(2)} KB</p>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setBulkFile(null)
                          }}
                          className="rounded p-1 hover:bg-gray-100"
                        >
                          <X className="h-4 w-4 text-gray-500" />
                        </button>
                      </div>
                    ) : (
                      <div>
                        <FileUp className="mx-auto mb-2 h-10 w-10 text-gray-400" />
                        <p className="mb-1 text-sm font-medium text-gray-700">
                          Drag & drop CSV file or click to upload
                        </p>
                        <p className="text-[11px] text-gray-500">Only CSV files accepted</p>
                      </div>
                    )}
                    <input
                      type="file"
                      accept=".csv"
                      onChange={(e) => setBulkFile(e.target.files?.[0] || null)}
                      className="hidden"
                      id="bulk-upload-input"
                    />
                  </div>

                  {/* CSV Rules */}
                  <div className="space-y-0.5 text-[11px] text-gray-500">
                    <p>• Only CSV files accepted</p>
                    <p>• Max 5,000 rows per upload</p>
                    <p>• System automatically timestamps and records source</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <DialogFooter className="mt-0 flex justify-end gap-3 border-t px-8 py-3">
              <button
                onClick={() => {
                  setShowUploadModal(false)
                  setUploadData({ sellerUrl: "", masterUrl: "", violationType: "" })
                  setBulkFile(null)
                }}
                className="rounded-md border border-gray-300 px-4 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleUploadSubmit}
                disabled={Boolean(
                  !bulkFile &&
                    (
                      !uploadData.sellerUrl ||
                      !uploadData.violationType ||
                      !uploadData.sellerUrl.match(/^https:\/\/(www\.amazon\.com\/dp\/|www\.walmart\.com\/ip\/)/)
                    )
                )}
                className="rounded-md bg-blue-600 px-4 py-1.5 text-sm text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
              >
                {bulkFile ? "Upload File" : "Add Violation"}
              </button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Enforcement Confirmation Modal */}
      <Dialog open={isTestBuyModalOpen} onOpenChange={(open) => {
        setIsTestBuyModalOpen(open)
        if (!open) setSelectedTestBuyReseller("")
      }}>
        <DialogContent className="max-w-lg">
          <DialogHeader className="border-b pb-4">
            <DialogTitle className="text-xl font-semibold text-gray-900">
              Send for Enforcement
            </DialogTitle>
            <p className="text-sm text-gray-500 mt-1">
              Select the reseller to submit for enforcement action
            </p>
          </DialogHeader>

          <div className="py-5 space-y-4">
            {/* Suspect Product Summary */}
            {selectedTestBuyProduct && (
              <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Suspect Product</p>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {selectedTestBuyProduct.suspect_all_images && (
                      <img
                        src={selectedTestBuyProduct.suspect_all_images.split(",")[0].trim()}
                        alt=""
                        className="w-10 h-10 rounded object-cover border border-gray-200 shrink-0"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = "none" }}
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate max-w-[240px]">{selectedTestBuyProduct.suspect_title}</p>
                      <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-500">
                        <span className="font-mono">{selectedTestBuyProduct.suspect_product_code}</span>
                        <span>·</span>
                        <span>{selectedTestBuyProduct.platform}</span>
                        <span>·</span>
                        <span>{selectedTestBuyProduct.region}</span>
                      </div>
                    </div>
                  </div>
                  {/* Violation type badge */}
                  {selectedTestBuyProduct.violation_type && (
                    <span className="shrink-0 text-[10px] font-medium px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
                      {selectedTestBuyProduct.violation_type.split("/")[0]}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Reseller Selection */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-gray-700">Select Reseller</label>
                <span className="text-xs text-gray-400">Updated weekly · Mon</span>
              </div>
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {selectedTestBuyProduct && (() => {
                  const allResellers = getEnforcementResellerOptions(selectedTestBuyProduct)

                  return allResellers.length > 0 ? allResellers.map((reseller) => (
                      <button
                        key={reseller.resellerName}
                        type="button"
                        onClick={() => setSelectedTestBuyReseller(reseller.resellerName)}
                        className={cn(
                          "w-full text-left px-3 py-2.5 rounded-lg border transition-all text-sm",
                          selectedTestBuyReseller === reseller.resellerName
                            ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500"
                            : "border-gray-200 bg-white hover:bg-gray-50 hover:border-gray-300"
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className={cn(
                              "w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center",
                              selectedTestBuyReseller === reseller.resellerName
                                ? "border-blue-600 bg-blue-600"
                                : "border-gray-300"
                            )}>
                              {selectedTestBuyReseller === reseller.resellerName && (
                                <div className="w-1.5 h-1.5 rounded-full bg-white" />
                              )}
                            </div>
                            <span className="font-medium text-gray-900">{reseller.resellerName}</span>
                          </div>
                          <span className="text-xs text-gray-500 px-1.5 py-0.5 bg-gray-100 rounded">{reseller.platform} {reseller.region}</span>
                        </div>
                      </button>
                  )) : (
                    <p className="text-sm text-gray-500 text-center py-4">No resellers found for this product</p>
                  )
                })()}

              </div>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-700">
              <strong>Note:</strong> This will submit the selected reseller listing for enforcement review and set the status to Pending.
            </div>
          </div>

          <DialogFooter className="border-t pt-4">
            <button
              onClick={() => {
                setIsTestBuyModalOpen(false)
                setSelectedTestBuyReseller("")
              }}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                void submitEnforcementRequest()
              }}
              disabled={!selectedTestBuyReseller}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
            >
              Send for Enforcement
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Note Management Modal */}
      <Dialog open={isNoteModalOpen} onOpenChange={setIsNoteModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader className="border-b pb-4">
            <DialogTitle className="text-xl font-semibold text-gray-900">
              Note Management
            </DialogTitle>
            <p className="text-sm text-gray-500 mt-1">
              Add or view notes for product: <span className="font-mono text-gray-700">{selectedNoteProductCode}</span>
            </p>
          </DialogHeader>

          {/* Tabs */}
          <div className="flex border-b border-gray-200">
            <button
              onClick={() => setNoteModalTab("current")}
              className={cn(
                "px-4 py-2 text-sm font-medium border-b-2 transition-colors",
                noteModalTab === "current"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              )}
            >
              Current Note
            </button>
            <button
              onClick={() => setNoteModalTab("history")}
              className={cn(
                "px-4 py-2 text-sm font-medium border-b-2 transition-colors",
                noteModalTab === "history"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              )}
            >
              History ({noteHistory[selectedNoteProductCode]?.length || 0})
            </button>
          </div>

          <div className="flex-1 overflow-y-auto py-6">
            {noteModalTab === "current" ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Note
                  </label>
                  <textarea
                    value={currentNote}
                    onChange={(e) => setCurrentNote(e.target.value)}
                    placeholder="Enter your note here..."
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 min-h-[200px] resize-vertical"
                  />
                </div>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-700">
                  <strong>Tip:</strong> Saving updates the current note and adds a timestamped saved version to history.
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {noteHistory[selectedNoteProductCode] && noteHistory[selectedNoteProductCode].length > 0 ? (
                  noteHistory[selectedNoteProductCode].map((historyItem, index) => (
                    <div key={index} className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div className="text-xs text-gray-500">
                          {new Date(historyItem.timestamp).toLocaleString()}
                        </div>
                        <div className="text-xs text-gray-400 font-medium">
                          #{noteHistory[selectedNoteProductCode].length - index}
                        </div>
                      </div>
                      <div className="text-sm text-gray-700 whitespace-pre-wrap">
                        {historyItem.note}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-12">
                    <div className="text-gray-400 mb-2">
                      <FileText className="w-12 h-12 mx-auto" />
                    </div>
                    <p className="text-sm text-gray-500">No previous notes found</p>
                  </div>
                )}
              </div>
            )}
          </div>

          <DialogFooter className="border-t pt-4">
            <button
              onClick={() => setIsNoteModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            {noteModalTab === "current" && (
              <button
                onClick={async () => {
                  const existingNote = amCaseData[selectedNoteProductCode]?.caseNotes?.trim() || ""
                  const trimmedCurrentNote = currentNote.trim()

                  if (trimmedCurrentNote !== existingNote) {
                    try {
                      const historyResponse = await fetchJson<{
                        entry?: { note: string; timestamp: string; user?: string }
                      }>("/api/notes", {
                        method: "POST",
                        headers: {
                          "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                          suspectProductCode: selectedNoteProductCode,
                          note: trimmedCurrentNote,
                        }),
                      })

                      if (historyResponse.entry) {
                        setNoteHistory((prev) => ({
                          ...prev,
                          [selectedNoteProductCode]: [
                            historyResponse.entry!,
                            ...(prev[selectedNoteProductCode] || []).filter(
                              (entry) => entry.note.trim() !== trimmedCurrentNote,
                            ),
                          ],
                        }))
                      }
                    } catch (error) {
                      console.error("[v0] Failed to save note history:", error)
                    }
                  }

                  const nextCaseData = mergeCaseDataEntry(amCaseData[selectedNoteProductCode], {
                    caseNotes: trimmedCurrentNote,
                  })
                  setAmCaseData((prev) => ({
                    ...prev,
                    [selectedNoteProductCode]: nextCaseData,
                  }))
                  await persistCaseDataEntry(selectedNoteProductCode, nextCaseData)

                  console.log("[v0] Saved note for:", selectedNoteProductCode)
                  setIsNoteModalOpen(false)
                }}
                disabled={!currentNote.trim()}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
              >
                Save Note
              </button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Keywords Management Modal */}
      <Dialog open={isKeywordsModalOpen} onOpenChange={(open) => { setIsKeywordsModalOpen(open); if (!open) { setKeywordSearch(""); setNewKeyword("") } }}>
        <DialogContent fullScreen showCloseButton={false} className="overflow-hidden flex flex-col">
          {/* Header */}
          <div className="flex items-start justify-between px-6 pt-5 pb-4 border-b border-gray-200">
            <div>
              <DialogTitle className="text-lg font-semibold text-gray-900">Keyword Management</DialogTitle>
              <p className="text-sm text-gray-500 mt-0.5">
                Detection keywords for <span className="font-semibold text-gray-700">{amSelectedOrgName}</span>
              </p>
            </div>
          </div>

          {keywordsLoading ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="flex flex-col items-center gap-3 text-gray-500">
                <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                <p className="text-sm">Loading keywords...</p>
              </div>
            </div>
          ) : (
            <div className="flex flex-1 min-h-0">
              {/* Left sidebar — marketplace tabs */}
              <div className="w-44 shrink-0 border-r border-gray-200 bg-gray-50 flex flex-col py-3 gap-1 px-2">
                {Object.entries(keywords).map(([marketplace, kws]) => (
                  <button
                    key={marketplace}
                    onClick={() => { setSelectedKeywordMarketplace(marketplace); setKeywordSearch("") }}
                    className={cn(
                      "w-full text-left px-3 py-2.5 rounded-lg text-sm transition-colors",
                      selectedKeywordMarketplace === marketplace
                        ? "bg-blue-600 text-white font-medium"
                        : "text-gray-700 hover:bg-gray-200"
                    )}
                  >
                    <div className="font-medium truncate">{marketplace}</div>
                    <div className={cn("text-xs mt-0.5", selectedKeywordMarketplace === marketplace ? "text-blue-100" : "text-gray-400")}>
                      {kws.length.toLocaleString()} keywords
                    </div>
                  </button>
                ))}
              </div>

              {/* Right panel */}
              <div className="flex-1 flex flex-col min-h-0">
                {/* Search + Add */}
                <div className="px-4 py-3 border-b border-gray-200 space-y-2">
                  {/* Search */}
                  <div className="relative">
                    <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <input
                      type="text"
                      value={keywordSearch}
                      onChange={(e) => setKeywordSearch(e.target.value)}
                      placeholder="Search keywords..."
                      className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    {keywordSearch && (
                      <button onClick={() => setKeywordSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  {/* Add keyword */}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newKeyword}
                      onChange={(e) => setNewKeyword(e.target.value)}
                      placeholder="Add a new keyword or product title..."
                      className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newKeyword.trim()) {
                          void addKeyword()
                        }
                      }}
                    />
                    <button
                      onClick={() => {
                        void addKeyword()
                      }}
                      disabled={!newKeyword.trim()}
                      className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors shrink-0"
                    >
                      Add
                    </button>
                  </div>
                </div>

                {/* Keyword list */}
                <div className="flex-1 overflow-y-auto">
                  {(() => {
                    const list = keywords[selectedKeywordMarketplace] || []
                    const filtered = keywordSearch
                      ? list.filter((k) => k.toLowerCase().includes(keywordSearch.toLowerCase()))
                      : list
                    if (list.length === 0) {
                      return (
                        <div className="flex flex-col items-center justify-center h-full text-gray-400 gap-2">
                          <FileText className="w-10 h-10" />
                          <p className="text-sm">No keywords for this marketplace</p>
                        </div>
                      )
                    }
                    if (filtered.length === 0) {
                      return (
                        <div className="flex flex-col items-center justify-center h-full text-gray-400 gap-2">
                          <p className="text-sm">No keywords match your search</p>
                        </div>
                      )
                    }
                    return (
                      <div className="grid grid-cols-2 gap-0 p-3">
                        {filtered.map((keyword, index) => (
                          <div
                            key={index}
                            className="group flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-50 transition-colors min-w-0"
                            title={keyword}
                          >
                            <span className="text-xs text-gray-300 font-mono shrink-0 w-6 text-right select-none">
                              {list.indexOf(keyword) + 1}
                            </span>
                            <p className="flex-1 text-sm text-gray-800 truncate min-w-0">{keyword}</p>
                            <button
                              onClick={() => {
                                void removeKeyword(keyword)
                              }}
                              className="opacity-0 group-hover:opacity-100 shrink-0 p-1 text-gray-400 hover:text-red-500 rounded transition-all"
                              title="Remove keyword"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )
                  })()}
                </div>

                {/* Footer count */}
                <div className="px-4 py-2 border-t border-gray-200 bg-gray-50 flex items-center justify-between">
                  <span className="text-xs text-gray-500">
                    {keywordSearch
                      ? `${(keywords[selectedKeywordMarketplace] || []).filter((k) => k.toLowerCase().includes(keywordSearch.toLowerCase())).length} of ${(keywords[selectedKeywordMarketplace] || []).length} keywords`
                      : `${(keywords[selectedKeywordMarketplace] || []).length} keywords`}
                  </span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setIsKeywordsModalOpen(false)}
                      className="px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      Close
                    </button>
                    <button
                      onClick={() => setIsKeywordsModalOpen(false)}
                      className="px-3 py-1.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      Save Keywords
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
export default BrandViolationManager
