/**
 * Couche d'accès aux données.
 *
 * Si Supabase est configuré et branché sur l'espace en cours (REMOTE), tout passe
 * par remote.ts. Sinon, version autonome : comptes, fiches et progression restent
 * dans le localStorage de ce navigateur.
 *
 * Chaque espace (Corse, Pays basque, Bretagne) a ses propres clés de stockage :
 * écoles, fiches, progression et comptes de l'OCCE ne se mélangent pas.
 */
import type { Commune, Progress, QuizAttempt, School, Village, VillageContent, VillageDocument } from './types'
import { DOC_LABELS, REQUIRED_DOCS } from './types'
import * as remote from './remote'
import { REMOTE, setRemoteEnabled, signIn, signOut, signUp } from './supabase'
import { region, setActiveRegion, type Region } from './regions'

export { REMOTE }
export { canSetPassword, linkExpired, requestPasswordReset, setNewPassword } from './supabase'

/** Ouvre un espace : à appeler avant d'afficher ses pages. */
export function openRegion(r: Region) {
  setActiveRegion(r)
  setRemoteEnabled(r.remote)
}

/** Clé de stockage propre à l'espace en cours. */
const key = (name: string) => `${region().storagePrefix}${name}`
const K_SCHOOLS = () => key('schools')
const K_VILLAGES = () => key('villages')
/** Comptes fournis que le super administrateur a supprimés : à ne pas recréer. */
const K_REMOVED = () => key('removed-accounts')
const K_SESSION = () => key('session')
const kProgress = (login: string) => key(`progress:${login}`)
/** Identifiants provisoires de l'OCCE (mot de passe identique), en mode navigateur uniquement. */
const SUPER_ADMIN = 'super_admin'
const ADMIN = () => region().adminLogin
/** Ancien identifiant de l'administrateur de Corse, remplacé par admin_occe2A. */
const LEGACY_ADMIN = 'admin_occe'

const read = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    throw new Error("L'espace de stockage du navigateur est plein : retirez une photo ou un enregistrement.")
  }
}

export const emptyProgress = (): Progress => ({ consulted: {}, completed: {}, attempts: {} })

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/* ------------------------------------------------------------------ villages */

const staticVillages = new Map<string, Promise<Village[]>>()
/** Villages fournis avec le site pour l'espace en cours. */
function getStaticVillages(): Promise<Village[]> {
  const { id, dataUrl } = region()
  if (!staticVillages.has(id))
    staticVillages.set(
      id,
      fetch(`${import.meta.env.BASE_URL}${dataUrl}`).then((r) => {
        if (!r.ok) throw new Error('Impossible de charger les villages')
        return r.json() as Promise<Village[]>
      }),
    )
  return staticVillages.get(id)!
}

/** Villages fournis avec le site + fiches créées par les écoles auteurs. */
export async function getVillages(): Promise<Village[]> {
  const schoolVillages = REMOTE ? await remote.getVillages() : await localVillages()
  return [...(await getStaticVillages()), ...schoolVillages].sort((a, b) => a.order - b.order)
}

/** Fiches de ce navigateur ; celles des écoles inactives ou redevenues lectrices sont masquées. */
async function localVillages(): Promise<Village[]> {
  const list = read<Village[]>(K_VILLAGES(), [])
  if ((await currentSchool())?.admin) return list
  const authors = new Set(read<School[]>(K_SCHOOLS(), []).filter((s) => s.active !== false && s.role === 'auteur').map((s) => s.login))
  return list.filter((v) => authors.has(v.ownerLogin!))
}

/** Crée la fiche vide du village d'une école, placée sur la carte. */
async function addVillage(school: School, commune: Commune) {
  const all = [...(await getVillages()), ...read<Village[]>(K_VILLAGES(), [])]
  if (all.some((v) => v.ownerLogin === school.login)) return
  const village: Village = {
    id: `ecole-${school.login}`,
    name: commune.name,
    nameCo: '',
    coords: commune.coords,
    order: Math.max(0, ...all.map((v) => v.order)) + 1,
    authorSchool: school.name,
    ownerLogin: school.login,
    communeCode: commune.code,
    documents: REQUIRED_DOCS.map((d) => ({ ...d, title: '', paragraphs: [] })),
    quiz: [],
  }
  write(K_VILLAGES(), [...read<Village[]>(K_VILLAGES(), []), village])
}

/** L'école connectée devient « école auteur » et son village est ajouté à la carte. */
export async function createMyVillage(commune: Commune): Promise<void> {
  if (REMOTE) return remote.createMyVillage(commune)
  const school = await currentSchool()
  if (!school || school.demo || school.admin) throw new Error('Connectez-vous avec le compte de votre école.')
  if (school.role !== 'auteur' && school.roleLocked) throw new Error("L'OCCE a retiré le droit auteur à votre école.")
  await addVillage(school, commune)
  const schools = read<School[]>(K_SCHOOLS(), [])
  write(
    K_SCHOOLS(),
    schools.map((s) =>
      s.login === school.login ? { ...s, role: 'auteur', commune: commune.name, communeCode: commune.code } : s,
    ),
  )
}

export const canEdit = (village: Village, school: School | null): boolean =>
  school?.role === 'auteur' && !!village.ownerLogin && village.ownerLogin === school.login

/** Enregistre la fiche. Refusé si le compte connecté n'est pas celui de l'école propriétaire. */
export async function saveVillage(villageId: string, content: VillageContent): Promise<void> {
  if (REMOTE) return remote.saveVillage(villageId, content)
  const school = await currentSchool()
  const villages = read<Village[]>(K_VILLAGES(), [])
  const i = villages.findIndex((v) => v.id === villageId)
  if (i < 0 || !canEdit(villages[i], school)) throw new Error("Seul le compte de l'école peut modifier cette fiche.")
  const { name, nameCo, coords, documents, quiz } = content
  villages[i] = { ...villages[i], name, nameCo, coords, documents, quiz }
  write(K_VILLAGES(), villages)
}

/* ------------------------------------------------------------------- écoles */

/** Comptes fournis en mode navigateur : la démonstration et l'administration (provisoire). */
async function ensureBuiltInAccounts() {
  let schools = read<School[]>(K_SCHOOLS(), [])
  const { adminLogin, occe, seat } = region()
  // l'ancien « admin_occe » de Corse (mot de passe provisoire inchangé) devient admin_occe2A
  const legacy = schools.find((s) => s.login === LEGACY_ADMIN && s.admin && !s.superAdmin)
  const migrate = legacy && legacy.passwordHash === (await sha256(`${LEGACY_ADMIN}:${LEGACY_ADMIN}`))
  if (migrate) schools = schools.filter((s) => s !== legacy)
  const builtIn: Pick<School, 'login' | 'name' | 'teacher' | 'demo' | 'admin' | 'superAdmin'>[] = [
    { login: SUPER_ADMIN, name: `Super administrateur ${occe}`, teacher: '', admin: true, superAdmin: true },
    { login: adminLogin, name: occe, teacher: '', admin: true },
    { login: 'demo', name: 'École de démonstration', teacher: 'Compte de test', demo: true },
  ]
  const removed = read<string[]>(K_REMOVED(), [])
  if (removed.includes(LEGACY_ADMIN)) removed.push(adminLogin)
  const missing = builtIn.filter((b) => !removed.includes(b.login) && !schools.some((s) => s.login === b.login))
  if (!missing.length) {
    if (migrate) write(K_SCHOOLS(), schools)
    return
  }
  for (const account of missing)
    schools.push({
      ...account,
      commune: seat,
      email: '',
      role: 'lectrice',
      passwordHash: await sha256(`${account.login}:${account.login}`),
      createdAt: new Date().toISOString(),
    })
  write(K_SCHOOLS(), schools)
}

/** Toutes les écoles et leur progression, pour le tableau de bord. */
export async function getBoard(): Promise<{ school: School; progress: Progress }[]> {
  return (await allSchools()).filter(({ school }) => !school.admin && school.active !== false)
}

async function allSchools(): Promise<{ school: School; progress: Progress }[]> {
  if (REMOTE) return (await remote.getBoard()).map((r) => ({ ...r, progress: r.progress ?? emptyProgress() }))
  await ensureBuiltInAccounts()
  return Promise.all(read<School[]>(K_SCHOOLS(), []).map(async (school) => ({ school, progress: await getProgress(school.login) })))
}

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 12) || 'ecole'

function randomPassword(): string {
  // mots simples + chiffres : facile à noter pour une classe
  const words = region().passwordWords
  const n = crypto.getRandomValues(new Uint32Array(4))
  const word = (i: number) => words[n[i] % words.length]
  return `${word(0)}-${word(1)}-${word(2)}-${(n[3] % 9000) + 1000}`
}

export interface RegisterInput {
  name: string
  commune: string
  teacher: string
  email: string
  role: School['role']
  /** Commune vérifiée ; absente si le service des communes n'a pas répondu. */
  place: Commune | null
}

export interface Credentials {
  login: string
  password: string
  /** L'école doit cliquer sur le lien reçu par e-mail avant de se connecter. */
  confirmEmail?: boolean
}

/** Inscrit une école et lui attribue un identifiant et un mot de passe. */
export async function registerSchool({ place, ...input }: RegisterInput): Promise<Credentials> {
  if (REMOTE) {
    const email = input.email.trim().toLowerCase()
    const password = randomPassword()
    const { email: _, ...data } = input
    return { login: email, password, confirmEmail: await signUp(email, password, { ...data, place }) }
  }
  await ensureBuiltInAccounts()
  const schools = read<School[]>(K_SCHOOLS(), [])
  const base = slug(input.commune)
  let login = base
  for (let i = 2; schools.some((s) => s.login === login); i++) login = `${base}${i}`
  const password = randomPassword()
  const school: School = {
    ...input,
    communeCode: place?.code,
    login,
    passwordHash: await sha256(`${login}:${password}`),
    createdAt: new Date().toISOString(),
  }
  schools.push(school)
  write(K_SCHOOLS(), schools)
  if (school.role === 'auteur' && place) await addVillage(school, place)
  return { login, password }
}

const INACTIVE = "Ce compte est désactivé. Contactez l'OCCE pour le réactiver."

export async function login(loginName: string, password: string): Promise<School | null> {
  const l = loginName.trim().toLowerCase()
  if (REMOTE) {
    if (!(await signIn(l, password))) return null
    const mine = await remote.currentSchool()
    if (mine?.active !== false) return mine
    signOut()
    throw new Error(INACTIVE)
  }
  await ensureBuiltInAccounts()
  // identifiant sans tenir compte des majuscules (admin_occe2A)
  const found = read<School[]>(K_SCHOOLS(), []).find((s) => s.login.toLowerCase() === l)
  const school = found && found.passwordHash === (await sha256(`${found.login}:${password}`)) ? found : undefined
  if (school?.active === false) throw new Error(INACTIVE)
  if (school) write(K_SESSION(), school.login)
  return school ?? null
}

export function logout() {
  if (REMOTE) return signOut()
  localStorage.removeItem(K_SESSION())
}

export async function currentSchool(): Promise<School | null> {
  const l = read<string | null>(K_SESSION(), null)
  const school = REMOTE ? await remote.currentSchool() : read<School[]>(K_SCHOOLS(), []).find((s) => s.login === l)
  if (school?.active !== false) return school ?? null
  logout()
  return null
}

/* ------------------------------------------------------------ administration */

export interface AdminRow {
  school: School
  village: Village | null
  /** Nombre de villages réussis. */
  completed: number
}

async function requireAdmin() {
  if (!(await currentSchool())?.admin) throw new Error("Réservé à l'OCCE.")
}

/** Toutes les écoles inscrites, actives ou non, les plus récentes d'abord. */
export async function getAdminRows(): Promise<AdminRow[]> {
  await requireAdmin()
  const [all, villages] = await Promise.all([allSchools(), getVillages()])
  return all
    .filter(({ school }) => !school.admin)
    .map(({ school, progress }) => ({
      school,
      village: villages.find((v) => v.ownerLogin === school.login) ?? null,
      completed: Object.keys(progress.completed).length,
    }))
    .sort((a, b) => b.school.createdAt.localeCompare(a.school.createdAt))
}

export async function setSchoolRights(target: School, { role, active }: { role: School['role']; active: boolean }): Promise<void> {
  await requireAdmin()
  if (REMOTE) return remote.setSchoolRights(target.login, role, active)
  write(
    K_SCHOOLS(),
    read<School[]>(K_SCHOOLS(), []).map((s) =>
      s.login === target.login && !s.admin ? { ...s, role, active, roleLocked: s.roleLocked || s.role !== role } : s,
    ),
  )
}

async function requireSuperAdmin() {
  if (!(await currentSchool())?.superAdmin) throw new Error('Réservé au super administrateur.')
}

/** Comptes administrateurs de l'OCCE, sans les super administrateurs. */
export async function getAdmins(): Promise<School[]> {
  await requireSuperAdmin()
  const all = (await allSchools()).map((r) => r.school)
  return all.filter((s) => s.admin && !s.superAdmin).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

export async function createAdmin(name: string, email: string): Promise<Credentials> {
  await requireSuperAdmin()
  const account = { name, email, commune: 'OCCE', teacher: name, role: 'lectrice' as const }
  if (REMOTE) {
    const created = await registerSchool({ ...account, place: null })
    await remote.makeAdmin(created.login)
    return created
  }
  const schools = read<School[]>(K_SCHOOLS(), [])
  const base = `admin_${slug(name)}`
  let login = base
  for (let i = 2; schools.some((s) => s.login === login); i++) login = `${base}${i}`
  const password = randomPassword()
  const passwordHash = await sha256(`${login}:${password}`)
  write(K_SCHOOLS(), [...schools, { ...account, email: email.trim(), login, passwordHash, admin: true, createdAt: new Date().toISOString() }])
  return { login, password }
}

export async function setAdminActive(target: School, active: boolean): Promise<void> {
  await requireSuperAdmin()
  if (REMOTE) return remote.setAdminActive(target.login, active)
  write(K_SCHOOLS(), read<School[]>(K_SCHOOLS(), []).map((s) => (s.login === target.login && s.admin && !s.superAdmin ? { ...s, active } : s)))
}

/** Un administrateur gère les écoles ; seul le super administrateur gère les administrateurs. */
const requireRightsOn = (target: School) => (target.admin ? requireSuperAdmin() : requireAdmin())
const isTarget = (s: School, target: School) => s.login === target.login && !!s.admin === !!target.admin && !s.superAdmin

export async function setAccountEmail(target: School, email: string): Promise<void> {
  await requireRightsOn(target)
  if (REMOTE) return remote.setAccountEmail(target, email)
  write(K_SCHOOLS(), read<School[]>(K_SCHOOLS(), []).map((s) => (isTarget(s, target) ? { ...s, email } : s)))
}

/** Supprime définitivement un compte, avec sa fiche, ses fichiers et sa progression. Réservé au super administrateur. */
export async function deleteAccount(target: School): Promise<void> {
  await requireSuperAdmin()
  if (REMOTE) return remote.deleteAccount(target)
  const schools = read<School[]>(K_SCHOOLS(), [])
  if (!schools.some((s) => isTarget(s, target))) throw new Error('Compte introuvable.')
  if (target.login === ADMIN()) write(K_REMOVED(), [...read<string[]>(K_REMOVED(), []), ADMIN()])
  write(K_SCHOOLS(), schools.filter((s) => !isTarget(s, target)))
  write(K_VILLAGES(), read<Village[]>(K_VILLAGES(), []).filter((v) => v.ownerLogin !== target.login))
  localStorage.removeItem(kProgress(target.login))
}

/**
 * Mode navigateur seulement (pas d'e-mail possible) : crée un nouveau mot de passe à transmettre.
 * Celui d'un administrateur ne peut être changé que par le super administrateur.
 */
export async function createPassword(target: School): Promise<Credentials> {
  await requireRightsOn(target)
  const password = randomPassword()
  const passwordHash = await sha256(`${target.login}:${password}`)
  write(K_SCHOOLS(), read<School[]>(K_SCHOOLS(), []).map((s) => (isTarget(s, target) ? { ...s, passwordHash } : s)))
  return { login: target.login, password }
}

/** Mode partagé seulement : en mode navigateur, les fiches ne sont pas soumises à validation. */
export const setVillageApproved = (villageId: string, approved: boolean): Promise<void> =>
  remote.setVillageApproved(villageId, approved)

/* --------------------------------------------------------------- progression */

export async function getProgress(login: string): Promise<Progress> {
  if (REMOTE) return { ...emptyProgress(), ...(await remote.getProgress(login)) }
  return { ...emptyProgress(), ...read<Progress>(kProgress(login), emptyProgress()) }
}

async function saveProgress(login: string, p: Progress) {
  if (REMOTE) await remote.saveProgress(login, p)
  else write(kProgress(login), p)
}

export async function markConsulted(login: string, villageId: string, docId: string): Promise<Progress> {
  const p = await getProgress(login)
  const list = new Set(p.consulted[villageId] ?? [])
  list.add(docId)
  p.consulted[villageId] = [...list]
  await saveProgress(login, p)
  return p
}

export async function recordAttempt(login: string, villageId: string, attempt: QuizAttempt): Promise<Progress> {
  const p = await getProgress(login)
  p.attempts[villageId] = [...(p.attempts[villageId] ?? []), attempt]
  if (attempt.score === attempt.total && !p.completed[villageId]) p.completed[villageId] = attempt.date
  await saveProgress(login, p)
  return p
}

/* ------------------------------------------------------------- règles du jeu */

export const docFilled = (d: VillageDocument): boolean =>
  !!d.title.trim() &&
  (d.paragraphs.length > 0 ||
    !!d.files?.length ||
    // une photo seule suffit pour un document supplémentaire, pas pour les 5 documents attendus
    (d.kind === 'autre' && !!d.images?.length) ||
    !!d.media?.src || !!d.media?.transcript)

/** Ce qu'il manque à une fiche pour entrer dans le jeu (liste vide = fiche complète). */
export function missingParts(v: Pick<Village, 'documents' | 'quiz'>): string[] {
  const missing = REQUIRED_DOCS.filter((r) => !v.documents.some((d) => d.kind === r.kind && docFilled(d))).map(
    (r) => `document « ${DOC_LABELS[r.kind].label} »`,
  )
  if (v.documents.some((d) => d.kind === 'autre' && !docFilled(d))) missing.push('document supplémentaire inachevé')
  if (!v.quiz.length) missing.push('QCM (au moins une question)')
  else if (v.quiz.some((q) => !q.question.trim() || q.choices.length < 2 || !q.choices[q.answer]))
    missing.push('QCM : une question est incomplète ou sans bonne réponse')
  return missing
}

/** Une fiche en préparation est visible sur la carte mais ne bloque pas la progression. */
export const isPlayable = (v: Village): boolean => !v.ownerLogin || (v.approved !== false && missingParts(v).length === 0)

/**
 * Villages accessibles : tous les villages réussis + le premier village non
 * réussi dans l'ordre de la carte. Réussir un QCM débloque donc le suivant,
 * jusqu'à épuisement des villages.
 */
export function unlockedIds(villages: Village[], progress: Progress): Set<string> {
  const ids = new Set<string>()
  let nextFound = false
  for (const v of villages.filter(isPlayable)) {
    if (progress.completed[v.id]) ids.add(v.id)
    else if (!nextFound) {
      ids.add(v.id)
      nextFound = true
    }
  }
  return ids
}

export function allConsulted(village: Village, progress: Progress): boolean {
  const seen = new Set(progress.consulted[village.id] ?? [])
  return village.documents.every((d) => seen.has(d.id))
}
