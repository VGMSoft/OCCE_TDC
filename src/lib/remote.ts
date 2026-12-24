/** Mode partagé : requêtes vers Supabase. Les droits sont appliqués par la base (supabase/1_schema.sql). */
import * as sb from './supabase'
import { safeDocuments, safeQuiz } from './content'
import type { Region, RegionId } from './regions'
import { REQUIRED_DOCS, type Commune, type Progress, type QuizAttempt, type School, type Village, type VillageContent } from './types'

interface SchoolRow {
  id: string; region_id: RegionId; name: string; commune: string; commune_code: string | null; teacher: string; email: string
  role: School['role']; role_locked: boolean; active: boolean; created_at: string
}
/** region_id vide : super administrateur. */
interface AdminRow { id: string; region_id: RegionId | null; name: string; email: string; active: boolean; created_at: string }
interface VillageRow {
  school_id: string; position: number; name: string; name_regional: string; lng: number; lat: number
  documents: Village['documents']; quiz: Village['quiz']; approved: boolean
}
interface ReadRow { village_id: string; document_id: string }
interface AttemptRow { village_id: string; score: number; total: number; created_at: string }
interface ResultRow { school_id: string; village_id: string; tries: number; completed_at: string | null }

/** Compte connecté, avec son espace (absent pour le super administrateur). */
export type Account = School & { regionId?: RegionId }

/** Résultats d'une école : nombre d'essais et date de réussite, par village. */
export interface Results {
  tries: Record<string, number>
  completed: Record<string, string>
}

const VILLAGE_PREFIX = 'ecole-'

const toSchool = (r: SchoolRow): Account => ({
  login: r.id, regionId: r.region_id, name: r.name, commune: r.commune, communeCode: r.commune_code ?? undefined,
  teacher: r.teacher, email: r.email, role: r.role, roleLocked: r.role_locked, active: r.active, createdAt: r.created_at,
})

const adminToAccount = (r: AdminRow): Account => ({
  login: r.id, regionId: r.region_id ?? undefined, name: r.name, commune: 'OCCE', teacher: '', email: r.email, role: 'lectrice',
  active: r.active, createdAt: r.created_at, admin: true, superAdmin: r.region_id === null,
})

const toVillage = (row: VillageRow, s: SchoolRow): Village => {
  const r = { ...row, documents: safeDocuments(row.documents), quiz: safeQuiz(row.quiz) }
  return {
    id: VILLAGE_PREFIX + r.school_id, name: r.name, nameCo: r.name_regional, coords: [r.lng, r.lat], order: r.position,
    authorSchool: s.name, ownerLogin: r.school_id, communeCode: s.commune_code ?? undefined, approved: r.approved,
    documents: [
      // une fiche neuve est vide en base : on propose les 5 documents attendus
      ...REQUIRED_DOCS.filter((d) => !r.documents.some((x) => x.id === d.id)).map((d) => ({ ...d, title: '', paragraphs: [] })),
      ...r.documents,
    ],
    quiz: r.quiz,
  }
}

const eq = (column: string, value: string) => `${column}=eq.${encodeURIComponent(value)}`
const inRegion = (r?: Region) => (r ? eq('region_id', r.id) : '')

/** Remplace l'erreur d'unicité de la base (23505) par un message clair. */
async function unique<T>(action: Promise<T>, message: string): Promise<T> {
  try {
    return await action
  } catch (e) {
    if ((e as sb.ApiError).code === '23505') throw new Error(message)
    throw e
  }
}

/* ------------------------------------------------------------------- comptes */

export async function currentAccount(): Promise<Account | null> {
  const s = await sb.getSession()
  if (!s) return null
  const [school] = await sb.select<SchoolRow>('schools', eq('id', s.userId))
  if (school) return toSchool(school)
  const [admin] = await sb.select<AdminRow>('admins', eq('id', s.userId))
  return admin ? adminToAccount(admin) : null
}

export const setSchoolRights = async (school: string, new_role: School['role'], new_active: boolean) => {
  await sb.rpc('admin_set_school', { school, new_role, new_active })
}

export const setSchoolInfo = async ({ login, commune }: School, new_name: string, new_teacher: string) => {
  await unique(
    sb.rpc('admin_set_school_info', { school: login, new_name, new_teacher }),
    `Une autre école de ${commune} porte déjà ce nom : choisissez-en un autre.`,
  )
}

export const setAccountEmail = async (account: string, new_email: string) => {
  await unique(sb.rpc('admin_set_email', { account, new_email }), 'Un autre compte utilise déjà cette adresse e-mail.')
}

export const setAdminActive = async (account: string, value: boolean) => {
  await sb.rpc('super_set_admin_active', { account, value })
}

/** Donne les droits d'administrateur d'un espace au compte qui vient d'être créé. */
export const addAdmin = async (account_email: string, admin_name: string, region: RegionId) => {
  await sb.rpc('super_add_admin', { account_email, admin_name, region })
}

export async function deleteAccount({ login, admin }: School): Promise<void> {
  if (!admin) {
    // avant le compte : ensuite, plus rien n'indiquerait à qui sont ces fichiers
    const files = await sb.listFiles(login)
    if (files.length) await sb.removeFiles(files.map((f) => f.ref))
  }
  await sb.rpc('super_delete_account', { account: login })
}

/** Tous les administrateurs d'espace (lisibles par le super administrateur seulement). */
export const getAdmins = async (): Promise<Account[]> =>
  (await sb.select<AdminRow>('admins', 'region_id=not.is.null')).map(adminToAccount)

/* ---------------------------------------------------------------- paramètres */

export async function getShowDemo(r: Region): Promise<boolean | undefined> {
  if (!(await sb.getSession())) return undefined
  return (await sb.select<{ show_demo_schools: boolean }>('regions', eq('id', r.id)))[0]?.show_demo_schools
}

/** Villages d'exemple retirés de l'espace (identifiants des villages fournis avec le site). */
export async function getRemovedDemo(r: Region): Promise<string[]> {
  if (!(await sb.getSession())) return []
  return (await sb.select<{ removed_demo_villages: string[] | null }>('regions', eq('id', r.id)))[0]?.removed_demo_villages ?? []
}

export async function setRemovedDemo(r: Region, removed_demo_villages: string[]): Promise<void> {
  const rows = await sb.update('regions', eq('id', r.id), { removed_demo_villages })
  if (!rows.length) throw new Error("Réservé à l'OCCE de cet espace.")
}

export async function setShowDemo(r: Region, show_demo_schools: boolean): Promise<void> {
  const rows = await sb.update('regions', eq('id', r.id), { show_demo_schools })
  if (!rows.length) throw new Error("Réservé à l'OCCE de cet espace.")
}

/** Lu par la page d'accueil, donc sans compte. */
export const getHiddenRegions = async (): Promise<RegionId[]> =>
  (await sb.selectPublic<{ id: RegionId }>('regions', 'select=id&visible=is.false')).map((r) => r.id)

export const setRegionVisible = (region: RegionId, value: boolean): Promise<unknown> =>
  sb.rpc('super_set_region_visible', { region, value })

/* -------------------------------------------------------------------- fiches */

/** Fiches d'un espace, ou de tous (super administrateur). */
export async function getVillages(r?: Region): Promise<Village[]> {
  if (!(await sb.getSession())) return []
  const [schools, villages] = await Promise.all([
    sb.selectAll<SchoolRow>('schools', 'id', inRegion(r)),
    sb.selectAll<VillageRow>('villages', 'school_id'),
  ])
  const byId = new Map(schools.map((s) => [s.id, s]))
  return villages.flatMap((v) => {
    const s = byId.get(v.school_id)
    return s ? [toVillage(v, s)] : []
  })
}

export const createMyVillage = async (place: Commune) => {
  await unique(
    sb.rpc('create_my_village', { place }),
    `Une autre école porte déjà ce nom à ${place.name} : demandez à l'OCCE de préciser le nom de votre école.`,
  )
}

export const setVillageApproved = async (villageId: string, value: boolean) => {
  await sb.rpc('admin_set_approved', { school: villageId.slice(VILLAGE_PREFIX.length), value })
}

const storedFiles = (docs: unknown) =>
  safeDocuments(docs)
    .flatMap((d) => [...(d.images ?? []).map((i) => i.src), ...(d.files ?? []).map((f) => f.src), d.media?.src])
    .filter((s): s is string => !!s?.startsWith(sb.STORED))

export async function saveVillage(villageId: string, c: VillageContent): Promise<void> {
  const filter = eq('school_id', villageId.slice(VILLAGE_PREFIX.length))
  const [before] = await sb.select<VillageRow>('villages', filter)
  const rows = await sb.update('villages', filter, {
    name: c.name, name_regional: c.nameCo, lng: c.coords[0], lat: c.coords[1], documents: c.documents, quiz: c.quiz,
  })
  if (!rows.length) throw new Error("Seul le compte de l'école peut modifier cette fiche.")
  // une photo retirée de la fiche est aussi effacée du serveur
  const kept = new Set(storedFiles(c.documents))
  const gone = storedFiles(before?.documents ?? []).filter((f) => !kept.has(f))
  // et un fichier choisi puis jamais enregistré, au bout d'un jour : un autre appareil peut être en train de remplir la fiche
  const dayAgo = Date.now() - 24 * 3600 * 1000
  const all = await sb.listFiles(villageId.slice(VILLAGE_PREFIX.length)).catch(() => [])
  for (const f of all) if (!kept.has(f.ref) && !gone.includes(f.ref) && f.created < dayAgo) gone.push(f.ref)
  if (gone.length) await sb.removeFiles(gone).catch(() => { throw new Error("Fiche enregistrée, mais un fichier retiré n'a pas pu être effacé du serveur.") })
}

/* --------------------------------------------------------------- progression */

export async function getProgress(school: string): Promise<Progress> {
  const [reads, attempts] = await Promise.all([
    sb.selectAll<ReadRow>('document_reads', 'village_id,document_id', eq('school_id', school)),
    sb.selectAll<AttemptRow>('quiz_attempts', 'id', eq('school_id', school)),
  ])
  const p: Progress = { consulted: {}, completed: {}, attempts: {} }
  for (const r of reads) (p.consulted[r.village_id] ??= []).push(r.document_id)
  for (const { village_id, score, total, created_at } of attempts) {
    ;(p.attempts[village_id] ??= []).push({ date: created_at, score, total })
    if (score === total) p.completed[village_id] ??= created_at
  }
  return p
}

export const addRead = (school_id: string, village_id: string, document_id: string) =>
  sb.insert('document_reads', { school_id, village_id, document_id }, true)

/** La date est mise par le serveur. */
export const addAttempt = (school_id: string, village_id: string, { score, total }: QuizAttempt) =>
  sb.insert('quiz_attempts', { school_id, village_id, score, total })

/** Écoles d'un espace, ou de tous (super administrateur), avec leurs résultats. */
export async function getBoard(r?: Region): Promise<{ school: Account; results: Results }[]> {
  const [schools, rows] = await Promise.all([
    sb.selectAll<SchoolRow>('schools', 'id', inRegion(r)),
    sb.selectAll<ResultRow>('school_results', 'school_id,village_id'),
  ])
  const bySchool = new Map<string, Results>(schools.map((s) => [s.id, { tries: {}, completed: {} }]))
  for (const { school_id, village_id, tries, completed_at } of rows) {
    const results = bySchool.get(school_id)
    if (!results) continue
    results.tries[village_id] = tries
    if (completed_at) results.completed[village_id] = completed_at
  }
  return schools.map((s) => ({ school: toSchool(s), results: bySchool.get(s.id)! }))
}
