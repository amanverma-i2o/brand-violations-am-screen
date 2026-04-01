import { GET as getCaseData } from "../app/api/case-data/route"
import { PUT as putCaseData } from "../app/api/case-data/[suspect_product_code]/route"
import { PATCH as patchEnforcement } from "../app/api/enforcement/[id]/route"
import { GET as getEnforcement, POST as postEnforcement } from "../app/api/enforcement/route"
import { GET as getKeywords } from "../app/api/keywords/route"
import { GET as getLegacyViolations } from "../app/api/legacy-violations/route"
import { GET as getNotes, POST as postNote } from "../app/api/notes/route"
import { PUT as putSingleSelection } from "../app/api/user-selections/[suspect_product_code]/route"
import { GET as getUserSelections, PUT as putBulkSelections } from "../app/api/user-selections/route"
import { GET as getViolations } from "../app/api/violations/route"
import { closePool, query } from "../lib/db"

const testCode = `PHASE2-TEST-${Date.now()}`
const secondTestCode = `${testCode}-BULK`

type TestResult = {
  name: string
  status: number
  ok: boolean
  details: Record<string, unknown>
}

async function parseJson(response: Response) {
  const text = await response.text()
  return text ? JSON.parse(text) : null
}

async function recordResult(name: string, response: Response, details: Record<string, unknown> = {}): Promise<TestResult> {
  return {
    name,
    status: response.status,
    ok: response.ok,
    details,
  }
}

async function cleanup() {
  await query(`delete from note_history where suspect_product_code in ($1, $2)`, [testCode, secondTestCode])
  await query(`delete from brand_violation_enforcement_queue where suspect_product_code in ($1, $2)`, [
    testCode,
    secondTestCode,
  ])
  await query(`delete from case_data where suspect_product_code in ($1, $2)`, [testCode, secondTestCode])
  await query(`delete from user_selections where suspect_product_code in ($1, $2)`, [testCode, secondTestCode])
}

async function main() {
  const results: TestResult[] = []

  await cleanup()

  const violationsResponse = await getViolations()
  const violations = (await parseJson(violationsResponse)) as Array<Record<string, unknown>>
  results.push(
    await recordResult("GET /api/violations", violationsResponse, {
      rowCount: violations.length,
      hasLostSalesKey: Object.prototype.hasOwnProperty.call(violations[0] ?? {}, "lost sales"),
      firstHistoryLength: Array.isArray(violations[0]?.product_status_history)
        ? (violations[0].product_status_history as unknown[]).length
        : null,
    }),
  )

  const legacyResponse = await getLegacyViolations()
  const legacy = (await parseJson(legacyResponse)) as Array<Record<string, unknown>>
  results.push(
    await recordResult("GET /api/legacy-violations", legacyResponse, {
      rowCount: legacy.length,
    }),
  )

  const missingKeywordsResponse = await getKeywords(new Request("http://localhost/api/keywords"))
  const missingKeywordsPayload = await parseJson(missingKeywordsResponse)
  results.push(
    await recordResult("GET /api/keywords missing org_name", missingKeywordsResponse, {
      error: missingKeywordsPayload?.error ?? null,
    }),
  )

  const sampleOrgName = String(violations[0]?.org_name ?? "")
  const keywordsResponse = await getKeywords(
    new Request(`http://localhost/api/keywords?org_name=${encodeURIComponent(sampleOrgName)}`),
  )
  const keywords = (await parseJson(keywordsResponse)) as Array<Record<string, unknown>>
  results.push(
    await recordResult("GET /api/keywords", keywordsResponse, {
      orgName: sampleOrgName,
      rowCount: keywords.length,
      samplePlatforms: Array.from(new Set(keywords.slice(0, 5).map((row) => row.platform))),
    }),
  )

  const putCaseDataResponse = await putCaseData(
    new Request("http://localhost/api/case-data/test", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        caseStatus: "Under Review",
        caseId: "CASE-123",
        infringementTypes: ["Trademark"],
        trademarkNumber: "TM-555",
        complaintVerbiage: "Test complaint verbiage",
        caseNotes: "Initial note",
        status: "open",
        violationTypes: ["Bundle"],
        masterProductUrl: "https://example.com/master",
      }),
    }),
    { params: Promise.resolve({ suspect_product_code: testCode }) },
  )
  const putCaseDataPayload = await parseJson(putCaseDataResponse)
  results.push(
    await recordResult("PUT /api/case-data/[suspect_product_code]", putCaseDataResponse, {
      caseStatus: putCaseDataPayload?.data?.caseStatus ?? null,
      caseId: putCaseDataPayload?.data?.caseId ?? null,
    }),
  )

  const caseDataResponse = await getCaseData()
  const caseData = (await parseJson(caseDataResponse)) as Record<string, Record<string, unknown>>
  results.push(
    await recordResult("GET /api/case-data", caseDataResponse, {
      containsTestCode: Boolean(caseData[testCode]),
      savedCaseStatus: caseData[testCode]?.caseStatus ?? null,
    }),
  )

  const putSingleSelectionResponse = await putSingleSelection(
    new Request("http://localhost/api/user-selections/test", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        violationTypes: ["Multipack", "Image"],
        wrongMaster: false,
        masterRank: 2,
        actionTaken: true,
        customMasterUrl: "https://example.com/custom-master",
        partialMatch: true,
      }),
    }),
    { params: Promise.resolve({ suspect_product_code: testCode }) },
  )
  const putSingleSelectionPayload = await parseJson(putSingleSelectionResponse)
  results.push(
    await recordResult("PUT /api/user-selections/[suspect_product_code]", putSingleSelectionResponse, {
      savedViolationTypes: putSingleSelectionPayload?.data?.violationTypes ?? [],
    }),
  )

  const putBulkSelectionsResponse = await putBulkSelections(
    new Request("http://localhost/api/user-selections", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        selections: {
          [secondTestCode]: {
            violationTypes: ["Trademark"],
            wrongMaster: true,
            masterRank: 1,
            actionTaken: false,
            customMasterUrl: "",
            partialMatch: false,
          },
        },
      }),
    }),
  )
  const putBulkSelectionsPayload = await parseJson(putBulkSelectionsResponse)
  results.push(
    await recordResult("PUT /api/user-selections", putBulkSelectionsResponse, {
      updated: putBulkSelectionsPayload?.updated ?? null,
    }),
  )

  const userSelectionsResponse = await getUserSelections()
  const userSelections = (await parseJson(userSelectionsResponse)) as Record<string, Record<string, unknown>>
  results.push(
    await recordResult("GET /api/user-selections", userSelectionsResponse, {
      containsPrimaryTestCode: Boolean(userSelections[testCode]),
      containsBulkTestCode: Boolean(userSelections[secondTestCode]),
      primaryMasterRank: userSelections[testCode]?.masterRank ?? null,
    }),
  )

  const missingNotesResponse = await getNotes(new Request("http://localhost/api/notes"))
  const missingNotesPayload = await parseJson(missingNotesResponse)
  results.push(
    await recordResult("GET /api/notes missing code", missingNotesResponse, {
      error: missingNotesPayload?.error ?? null,
    }),
  )

  const postNoteResponse = await postNote(
    new Request("http://localhost/api/notes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        suspectProductCode: testCode,
        note: "Route test note",
        user: "codex",
      }),
    }),
  )
  const postNotePayload = await parseJson(postNoteResponse)
  results.push(
    await recordResult("POST /api/notes", postNoteResponse, {
      note: postNotePayload?.entry?.note ?? null,
    }),
  )

  const notesResponse = await getNotes(
    new Request(`http://localhost/api/notes?code=${encodeURIComponent(testCode)}`),
  )
  const notes = (await parseJson(notesResponse)) as Array<Record<string, unknown>>
  results.push(
    await recordResult("GET /api/notes", notesResponse, {
      rowCount: notes.length,
      latestNote: notes[0]?.note ?? null,
    }),
  )

  const postEnforcementResponse = await postEnforcement(
    new Request("http://localhost/api/enforcement", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        suspectProductCode: testCode,
        resellerName: "Phase 2 Reseller",
        platform: "Amazon",
        region: "US",
        productCode: "MASTER-001",
        submittedBy: "codex",
      }),
    }),
  )
  const postEnforcementPayload = await parseJson(postEnforcementResponse)
  results.push(
    await recordResult("POST /api/enforcement", postEnforcementResponse, {
      enforcementId: postEnforcementPayload?.data?.id ?? null,
      status: postEnforcementPayload?.data?.status ?? null,
    }),
  )

  const enforcementResponse = await getEnforcement()
  const enforcement = (await parseJson(enforcementResponse)) as Record<string, Record<string, unknown>>
  results.push(
    await recordResult("GET /api/enforcement", enforcementResponse, {
      containsTestCode: Boolean(enforcement[testCode]),
      status: enforcement[testCode]?.status ?? null,
    }),
  )

  const enforcementId = Number(postEnforcementPayload?.data?.id)
  const patchEnforcementResponse = await patchEnforcement(
    new Request(`http://localhost/api/enforcement/${enforcementId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        status: "completed",
      }),
    }),
    { params: Promise.resolve({ id: String(enforcementId) }) },
  )
  const patchEnforcementPayload = await parseJson(patchEnforcementResponse)
  results.push(
    await recordResult("PATCH /api/enforcement/[id]", patchEnforcementResponse, {
      status: patchEnforcementPayload?.data?.status ?? null,
    }),
  )

  await cleanup()
  await closePool()

  console.log(JSON.stringify(results, null, 2))
}

main().catch(async (error) => {
  console.error(error)
  await cleanup().catch(() => undefined)
  await closePool().catch(() => undefined)
  process.exit(1)
})
