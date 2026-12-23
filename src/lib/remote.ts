/** Version « serveur » des fonctions de api.ts. Les droits sont appliqués par la base (supabase/schema.sql). */
import * as sb from './supabase'
import { REQUIRED_DOCS, type Commune, type Progress, type School, type Village, type VillageContent } from './types'

interface SchoolRow { id: string; name: string; commune: string; commune_code: string | null; teacher: string; email: string; role: School['role']; created_at: string; admin: boolean; active: boolean; role_locked: boolean; super_admin: boolean }
interface VillageRow {
  id: string; owner: string; position: number; name: string; name_co: string; lng: number; lat: number
  commune_code: string | null; author_school: string; documents: Village['documents']; quiz: Village['quiz']; approved: boolean
}
type ProgressRow = Progress & { school: string }

const toSchool = (r: SchoolRow): School => ({
  login: r.id, name: r.name, commune: r.commune, communeCode: r.commune_code ?? undefined,
  teacher: r.teacher, email: r.email, role: r.role, createdAt: r.created_at,
  admin: r.admin, superAdmin: r.super_admin, active: r.active, roleLocked: r.role_locked,
})

const toVillage = (r: VillageRow): Village => ({
  id: r.id, name: r.name, nameCo: r.name_co, coords: [r.lng, r.lat], order: r.position,
  authorSchool: r.author_school, ownerLogin: r.owner, communeCode: r.commune_code ?? undefined, approved: r.approved,
  documents: [
    // une fiche neuve est vide en base : on propose les 5 documents attendus
    ...REQUIRED_DOCS.filter((d) => !r.documents.some((x) => x.id === d.id)).map((d) => ({ ...d, title: '', paragraphs: [] })),
    ...r.documents,
  ],
  quiz: r.quiz,
})

const eq = (column: string, value: string) => `${column}=eq.${encodeURIComponent(value)}`

export async function currentSchool(): Promise<School | null> {
  const s = await sb.getSession()
  if (!s) return null
  const [row] = await sb.select<SchoolRow>('schools', eq('id', s.userId))
  return row ? toSchool(row) : null
}

/** null si le paramètre n'est pas lisible : pas de session, ou settings.sql pas encore exécuté. */
export async function getShowDemo(): Promise<boolean | null> {
  if (!(await sb.getSession())) return null
  try {
    const [row] = await sb.select<{ value: boolean }>('settings', eq('key', 'show_demo_schools'))
    return row?.value ?? null
  } catch (e) {
    if ((e as sb.ApiError).status === 404) return null
    throw e
  }
}

export const setShowDemo = async (value: boolean) => { await sb.upsert('settings', { key: 'show_demo_schools', value }) }

export async function getVillages(): Promise<Village[]> {
  return (await sb.getSession()) ? (await sb.select<VillageRow>('villages')).map(toVillage) : []
}

export async function createMyVillage(place: Commune): Promise<void> {
  try {
    await sb.rpc('create_my_village', { place })
  } catch (e) {
    // 23505 : une autre école de cette commune porte déjà ce nom (supabase/unique-school.sql)
    if ((e as sb.ApiError).code === '23505') throw new Error(`Une autre école porte déjà ce nom à ${place.name} : demandez à l'OCCE de préciser le nom de votre école.`)
    throw e
  }
}

export const setSchoolRights = async (school_id: string, new_role: School['role'], new_active: boolean) => {
  await sb.rpc('admin_set_school', { school_id, new_role, new_active })
}

export const setVillageApproved = async (village_id: string, value: boolean) => {
  await sb.rpc('admin_set_approved', { village_id, value })
}

export const setAdminActive = async (account_id: string, new_active: boolean) => {
  await sb.rpc('super_set_admin', { account_id, new_active })
}

/** Écoles et administrateurs ont chacun leur fonction : la base vérifie qui a le droit de l'appeler. */
export async function setAccountEmail({ login, admin }: School, new_email: string): Promise<void> {
  try {
    await sb.rpc(admin ? 'super_set_admin_email' : 'admin_set_school_email', { account_id: login, new_email })
  } catch (e) {
    // 23505 : valeur déjà présente (contrainte d'unicité)
    if ((e as sb.ApiError).code === '23505') throw new Error('Un autre compte utilise déjà cette adresse e-mail.')
    throw e
  }
}

/** Réservé au super administrateur, pour les écoles comme pour les administrateurs. */
export async function deleteAccount({ login, admin }: School): Promise<void> {
  if (!admin) {
    // avant le compte : ensuite, plus rien n'indiquerait à qui sont ces fichiers
    const [village] = await sb.select<VillageRow>('villages', eq('owner', login))
    const files = storedFiles(village?.documents ?? [])
    if (files.length) await sb.removeFiles(files)
  }
  await sb.rpc('super_delete_account', { account_id: login })
}

/** Donne les droits d'administrateur au compte qui vient d'être créé avec cet e-mail. */
export async function makeAdmin(email: string): Promise<void> {
  const [row] = await sb.select<SchoolRow>('schools', eq('email', email))
  if (!row) throw new Error('Le compte créé est introuvable.')
  await setAdminActive(row.id, true)
}

const storedFiles = (docs: Village['documents']) =>
  docs.flatMap((d) => [...(d.images ?? []).map((i) => i.src), ...(d.files ?? []).map((f) => f.src), d.media?.src]).filter((s): s is string => !!s?.startsWith(sb.STORED))

export async function saveVillage(id: string, c: VillageContent): Promise<void> {
  const [before] = await sb.select<VillageRow>('villages', eq('id', id))
  const rows = await sb.update<VillageRow>('villages', eq('id', id), {
    name: c.name, name_co: c.nameCo, lng: c.coords[0], lat: c.coords[1], documents: c.documents, quiz: c.quiz,
  })
  if (!rows.length) throw new Error("Seul le compte de l'école peut modifier cette fiche.")
  // une photo retirée de la fiche est aussi effacée du serveur
  const kept = new Set(storedFiles(c.documents))
  const gone = storedFiles(before?.documents ?? []).filter((f) => !kept.has(f))
  if (gone.length) await sb.removeFiles(gone).catch(() => { throw new Error("Fiche enregistrée, mais un fichier retiré n'a pas pu être effacé du serveur.") })
}

export async function getProgress(school: string): Promise<Progress | null> {
  return (await sb.select<ProgressRow>('progress', eq('school', school)))[0] ?? null
}

export const saveProgress = async (school: string, { consulted, completed, attempts }: Progress) => {
  await sb.upsert('progress', { school, consulted, completed, attempts })
}

export async function getBoard(): Promise<{ school: School; progress: Progress | null }[]> {
  const [schools, progress] = await Promise.all([sb.select<SchoolRow>('schools'), sb.select<ProgressRow>('progress')])
  return schools.map((s) => ({ school: toSchool(s), progress: progress.find((p) => p.school === s.id) ?? null }))
}
