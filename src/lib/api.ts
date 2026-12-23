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
import { CONFIGURED, REMOTE, setRemoteEnabled, signIn, signOut, signUp } from './supabase'
import { REGIONS, REGION_IDS, region, setActiveRegion, type Region } from './regions'

export { REMOTE }
export { canSetPassword, linkExpired, requestPasswordReset, setNewPassword } from './supabase'

/** Ouvre un espace : à appeler avant d'afficher ses pages. */
export function openRegion(r: Region) {
  setActiveRegion(r)
  setRemoteEnabled(r.remote)
}

/** Espace OCCE neutre (super administration) : il lit les données de chaque espace dans le navigateur. */
export function openOcceSpace() {
  setActiveRegion(REGIONS.corse)
  setRemoteEnabled(false)
}

/**
 * Écoles démo : une par village fourni avec le site, pour qu'elles apparaissent dans les listes
 * d'administration. Elles ne sont pas enregistrées et on ne peut pas s'y connecter.
 */
async function sampleRows(r: Region = region()): Promise<{ school: School; village: Village }[]> {
  const villages = await getStaticVillages(r).catch(() => [] as Village[])
  return villages
    .filter((v) => v.demo)
    .map((v) => ({
      village: v,
      school: {
        login: `exemple-${v.id}`,
        name: v.authorSchool.replace(/\s*\(contenu d'exemple\)\s*$/i, ''),
        commune: v.name,
        teacher: '',
        email: '',
        role: 'auteur' as const,
        createdAt: '',
        demo: true,
        sample: true,
      },
    }))
}

/** Clé de stockage propre à l'espace en cours. */
const key = (name: string, r: Region = region()) => `${r.storagePrefix}${name}`
const K_SCHOOLS = (r?: Region) => key('schools', r)
const K_VILLAGES = (r?: Region) => key('villages', r)
/** Comptes fournis que le super administrateur a supprimés : à ne pas recréer. */
const K_REMOVED = (r?: Region) => key('removed-accounts', r)
const K_SETTINGS = (r?: Region) => key('settings', r)
const K_SESSION = () => key('session')
const kProgress = (login: string, r?: Region) => key(`progress:${login}`, r)
/** Super administrateur commun à tous les espaces (mode navigateur) et sa session. */
const K_SUPER = 'occe-tdc:global:super-admin'
const K_SUPER_SESSION = 'occe-tdc:global:session'
/** Identifiants provisoires de l'OCCE (mot de passe identique), en mode navigateur uniquement. */
const SUPER_ADMIN = 'super_admin'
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

/* ---------------------------------------------------------------- paramètres */

/** Paramètres d'un espace, réglés par l'OCCE. */
export interface Settings {
  /** Affiche les écoles démo et leurs villages (carte, tableau de bord, administration). */
  showDemo: boolean
}

const DEFAULT_SETTINGS: Settings = { showDemo: true }
const localSettings = (r?: Region): Settings => ({ ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(K_SETTINGS(r), {}) })

export async function getSettings(): Promise<Settings> {
  return REMOTE ? { showDemo: (await remote.getShowDemo()) ?? DEFAULT_SETTINGS.showDemo } : localSettings()
}

export async function setShowDemo(showDemo: boolean): Promise<void> {
  await requireAdmin()
  if (REMOTE) return remote.setShowDemo(showDemo)
  write(K_SETTINGS(), { ...localSettings(), showDemo })
}

/* ------------------------------------------------------------------ villages */

const staticVillages = new Map<string, Promise<Village[]>>()
/** Villages fournis avec le site pour l'espace en cours. */
function getStaticVillages(r: Region = region()): Promise<Village[]> {
  const { id, dataUrl } = r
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
  const [schoolVillages, { showDemo }] = await Promise.all([REMOTE ? remote.getVillages() : localVillages(), getSettings()])
  const provided = (await getStaticVillages()).filter((v) => showDemo || !v.demo)
  return [...provided, ...schoolVillages].sort((a, b) => a.order - b.order)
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
  // villages démo compris, même masqués : leur rang dans le jeu reste réservé
  const all = [...(await getStaticVillages()), ...read<Village[]>(K_VILLAGES(), [])]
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
  const schools = read<School[]>(K_SCHOOLS(), [])
  assertUniqueSchool(schools, school.name, commune, school.login)
  await addVillage(school, commune)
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
async function ensureBuiltInAccounts(r: Region = region()) {
  await ensureSuperAdmin()
  // le super administrateur n'appartient plus à un espace : il est commun (voir ensureSuperAdmin)
  let schools = read<School[]>(K_SCHOOLS(r), []).filter((s) => !s.superAdmin)
  const before = read<School[]>(K_SCHOOLS(r), []).length
  const { adminLogin, occe, seat } = r
  // l'ancien « admin_occe » de Corse (mot de passe provisoire inchangé) devient admin_occe2A
  const legacy = schools.find((s) => s.login === LEGACY_ADMIN && s.admin && !s.superAdmin)
  const migrate = legacy && legacy.passwordHash === (await sha256(`${LEGACY_ADMIN}:${LEGACY_ADMIN}`))
  if (migrate) schools = schools.filter((s) => s !== legacy)
  const builtIn: Pick<School, 'login' | 'name' | 'teacher' | 'demo' | 'admin'>[] = [
    { login: adminLogin, name: occe, teacher: '', admin: true },
    { login: 'demo', name: 'École de démonstration', teacher: 'Compte de test', demo: true },
  ]
  const removed = read<string[]>(K_REMOVED(r), [])
  if (removed.includes(LEGACY_ADMIN)) removed.push(adminLogin)
  const missing = builtIn.filter((b) => !removed.includes(b.login) && !schools.some((s) => s.login === b.login))
  if (!missing.length) {
    if (schools.length !== before) write(K_SCHOOLS(r), schools)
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
  write(K_SCHOOLS(r), schools)
}

/**
 * Super administrateur commun aux espaces. Créé une seule fois, en reprenant le compte
 * `super_admin` de l'espace Corse s'il existe (pour garder un mot de passe déjà changé).
 */
async function ensureSuperAdmin(): Promise<School> {
  const existing = read<School | null>(K_SUPER, null)
  if (existing) return existing
  const corse = read<School[]>(K_SCHOOLS(REGIONS.corse), []).find((s) => s.login === SUPER_ADMIN && s.superAdmin)
  const account: School = {
    login: SUPER_ADMIN,
    name: 'Super administrateur OCCE',
    commune: 'OCCE',
    teacher: '',
    email: corse?.email ?? '',
    role: 'lectrice',
    admin: true,
    superAdmin: true,
    passwordHash: corse?.passwordHash ?? (await sha256(`${SUPER_ADMIN}:${SUPER_ADMIN}`)),
    createdAt: corse?.createdAt ?? new Date().toISOString(),
  }
  write(K_SUPER, account)
  return account
}

/** Toutes les écoles et leur progression, pour le tableau de bord. */
export async function getBoard(): Promise<{ school: School; progress: Progress }[]> {
  const [all, { showDemo }] = await Promise.all([allSchools(), getSettings()])
  return all.filter(({ school }) => !school.admin && school.active !== false && (showDemo || !school.demo))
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

function randomPassword(r: Region = region()): string {
  // mots simples + chiffres : facile à noter pour une classe
  const words = r.passwordWords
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
  assertUniqueSchool(schools, input.name, { name: input.commune, code: place?.code })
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
  if (l === SUPER_ADMIN) {
    const sa = await ensureSuperAdmin()
    if (sa.passwordHash !== (await sha256(`${SUPER_ADMIN}:${password}`))) return null
    localStorage.removeItem(K_SESSION())
    write(K_SUPER_SESSION, SUPER_ADMIN)
    return sa
  }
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
  // le super administrateur est connecté dans tous les espaces : il se déconnecte partout
  localStorage.removeItem(K_SUPER_SESSION)
}

export async function currentSchool(): Promise<School | null> {
  if (!REMOTE && read<string | null>(K_SUPER_SESSION, null)) return ensureSuperAdmin()
  const l = read<string | null>(K_SESSION(), null)
  const school = REMOTE ? await remote.currentSchool() : read<School[]>(K_SCHOOLS(), []).find((s) => s.login === l)
  if (school?.active !== false) return school ?? null
  logout()
  return null
}

/* ------------------------------------------------------- unicité des écoles */

/** Nom ou commune comparables : sans accents, majuscules, ponctuation ni espaces en trop. */
const normalize = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/** Vrai si les deux écoles portent le même nom dans la même commune (code Insee, sinon nom de commune). */
export function sameSchool(a: { name: string; commune: string; communeCode?: string }, b: { name: string; commune: string; communeCode?: string }): boolean {
  if (normalize(a.name) !== normalize(b.name)) return false
  return a.communeCode && b.communeCode ? a.communeCode === b.communeCode : normalize(a.commune) === normalize(b.commune)
}

/**
 * Une école est identifiée par son nom et sa commune : deux écoles d'une même commune
 * doivent avoir des noms différents (« École du Centre », « École des Cannes »…).
 */
function assertUniqueSchool(schools: School[], name: string, commune: { name: string; code?: string }, self?: string, byOcce = false) {
  const twin = schools.find(
    (s) => !s.admin && !s.demo && s.login !== self && sameSchool(s, { name, commune: commune.name, communeCode: commune.code }),
  )
  if (twin && byOcce) throw new Error(`Une autre école de ${twin.commune} s'appelle déjà « ${twin.name} » : choisissez un autre nom.`)
  if (twin)
    throw new Error(
      `Une école « ${twin.name} » est déjà inscrite à ${twin.commune}. Si c'est la vôtre, connectez-vous ` +
        "(ou demandez un nouveau mot de passe à l'OCCE) ; sinon, précisez le nom de votre école.",
    )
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

/** Toutes les écoles inscrites, actives ou non, les plus récentes d'abord, puis les écoles démo si elles sont affichées. */
export async function getAdminRows(): Promise<AdminRow[]> {
  await requireAdmin()
  const [all, villages, { showDemo }] = await Promise.all([allSchools(), getVillages(), getSettings()])
  const samples = showDemo ? await sampleRows() : []
  return all
    .filter(({ school }) => !school.admin && (showDemo || !school.demo))
    .map(({ school, progress }) => ({
      school,
      village: villages.find((v) => v.ownerLogin === school.login) ?? null,
      completed: Object.keys(progress.completed).length,
    }))
    .sort((a, b) => b.school.createdAt.localeCompare(a.school.createdAt))
    .concat(samples.map((x) => ({ ...x, completed: 0 })))
}

/*
 * Actions sur un compte. Sans `r`, elles s'appliquent à l'espace en cours. Le super administrateur
 * peut passer un autre espace (`r`) depuis la page « Tous les comptes ».
 */

/** Vrai si l'espace utilise le serveur (sinon : données du navigateur). */
const remoteIn = (r?: Region) => (r ? r.remote && CONFIGURED : REMOTE)
/** Agir dans un autre espace que celui en cours est réservé au super administrateur. */
const otherSpace = (r?: Region) => !!r && r.id !== region().id

export async function setSchoolRights(target: School, { role, active }: { role: School['role']; active: boolean }, r?: Region): Promise<void> {
  await (otherSpace(r) ? requireSuperAdmin() : requireAdmin())
  if (remoteIn(r)) return remote.setSchoolRights(target.login, role, active)
  write(
    K_SCHOOLS(r),
    read<School[]>(K_SCHOOLS(r), []).map((s) =>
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

export async function createAdmin(name: string, email: string, r?: Region): Promise<Credentials> {
  await requireSuperAdmin()
  const account = { name, email, commune: 'OCCE', teacher: name, role: 'lectrice' as const }
  if (remoteIn(r)) {
    const created = await registerSchool({ ...account, place: null })
    await remote.makeAdmin(created.login)
    return created
  }
  await ensureBuiltInAccounts(r)
  const schools = read<School[]>(K_SCHOOLS(r), [])
  const base = `admin_${slug(name)}`
  let login = base
  for (let i = 2; schools.some((s) => s.login === login); i++) login = `${base}${i}`
  const password = randomPassword(r)
  const passwordHash = await sha256(`${login}:${password}`)
  write(K_SCHOOLS(r), [...schools, { ...account, email: email.trim(), login, passwordHash, admin: true, createdAt: new Date().toISOString() }])
  return { login, password }
}

export async function setAdminActive(target: School, active: boolean, r?: Region): Promise<void> {
  await requireSuperAdmin()
  if (remoteIn(r)) return remote.setAdminActive(target.login, active)
  write(K_SCHOOLS(r), read<School[]>(K_SCHOOLS(r), []).map((s) => (s.login === target.login && s.admin && !s.superAdmin ? { ...s, active } : s)))
}

/** Un administrateur gère les écoles de son espace ; seul le super administrateur gère les administrateurs et les autres espaces. */
const requireRightsOn = (target: School, r?: Region) => (target.admin || otherSpace(r) ? requireSuperAdmin() : requireAdmin())
const isTarget = (s: School, target: School) => s.login === target.login && !!s.admin === !!target.admin && !s.superAdmin

export async function setAccountEmail(target: School, email: string, r?: Region): Promise<void> {
  await requireRightsOn(target, r)
  if (remoteIn(r)) return remote.setAccountEmail(target, email)
  write(K_SCHOOLS(r), read<School[]>(K_SCHOOLS(r), []).map((s) => (isTarget(s, target) ? { ...s, email } : s)))
}

/**
 * Corrige le nom et le référent d'une école (mode navigateur), par exemple pour distinguer
 * deux écoles d'une même commune. Le nom reste unique dans la commune.
 */
export async function setSchoolInfo(target: School, info: { name: string; teacher: string }, r?: Region): Promise<void> {
  await requireRightsOn(target, r)
  if (remoteIn(r)) throw new Error("Avec le serveur partagé, le nom d'une école se corrige dans Supabase (Table Editor → schools).")
  const name = info.name.trim()
  if (!name) throw new Error("Le nom de l'école est obligatoire.")
  const schools = read<School[]>(K_SCHOOLS(r), [])
  assertUniqueSchool(schools, name, { name: target.commune, code: target.communeCode }, target.login, true)
  write(K_SCHOOLS(r), schools.map((s) => (isTarget(s, target) ? { ...s, name, teacher: info.teacher.trim() } : s)))
  // le nom de l'école apparaît aussi sur sa fiche
  write(K_VILLAGES(r), read<Village[]>(K_VILLAGES(r), []).map((v) => (v.ownerLogin === target.login ? { ...v, authorSchool: name } : v)))
}

/** Supprime définitivement un compte, avec sa fiche, ses fichiers et sa progression. Réservé au super administrateur. */
export async function deleteAccount(target: School, r?: Region): Promise<void> {
  await requireSuperAdmin()
  if (remoteIn(r)) return remote.deleteAccount(target)
  const space = r ?? region()
  const schools = read<School[]>(K_SCHOOLS(space), [])
  if (!schools.some((s) => isTarget(s, target))) throw new Error('Compte introuvable.')
  if (target.login === space.adminLogin) write(K_REMOVED(space), [...read<string[]>(K_REMOVED(space), []), space.adminLogin])
  write(K_SCHOOLS(space), schools.filter((s) => !isTarget(s, target)))
  write(K_VILLAGES(space), read<Village[]>(K_VILLAGES(space), []).filter((v) => v.ownerLogin !== target.login))
  localStorage.removeItem(kProgress(target.login, space))
}

/**
 * Mode navigateur seulement (pas d'e-mail possible) : crée un nouveau mot de passe à transmettre.
 * Celui d'un administrateur ne peut être changé que par le super administrateur.
 */
export async function createPassword(target: School, r?: Region): Promise<Credentials> {
  await requireRightsOn(target, r)
  const schools = read<School[]>(K_SCHOOLS(r), [])
  if (!schools.some((s) => isTarget(s, target))) throw new Error('Compte introuvable.')
  const password = randomPassword(r)
  const passwordHash = await sha256(`${target.login}:${password}`)
  write(K_SCHOOLS(r), schools.map((s) => (isTarget(s, target) ? { ...s, passwordHash } : s)))
  return { login: target.login, password }
}

/** Mode partagé seulement : en mode navigateur, les fiches ne sont pas soumises à validation. */
export const setVillageApproved = (villageId: string, approved: boolean): Promise<void> =>
  remote.setVillageApproved(villageId, approved)

/** Un compte, avec son espace, pour la vue d'ensemble du super administrateur. */
export interface AccountRow {
  region: Region
  school: School
  village: Village | null
  completed: number
  /** École démo que l'OCCE a choisi de ne pas afficher dans son espace. */
  hidden: boolean
}

/**
 * Tous les comptes de tous les espaces (écoles et administrateurs de l'OCCE), en mode navigateur.
 * Un espace branché sur le serveur n'est pas lu ici : ses comptes se consultent dans l'espace.
 */
export async function getAllAccounts(): Promise<{ rows: AccountRow[]; remoteRegions: Region[] }> {
  await requireSuperAdmin()
  const rows: AccountRow[] = []
  const remoteRegions: Region[] = []
  for (const id of REGION_IDS) {
    const r = REGIONS[id]
    if (r.remote && CONFIGURED) {
      remoteRegions.push(r)
      continue
    }
    await ensureBuiltInAccounts(r)
    const villages = read<Village[]>(K_VILLAGES(r), [])
    const { showDemo } = localSettings(r)
    for (const school of read<School[]>(K_SCHOOLS(r), [])) {
      const progress = read<Progress>(kProgress(school.login, r), emptyProgress())
      rows.push({
        region: r,
        school,
        village: villages.find((v) => v.ownerLogin === school.login) ?? null,
        completed: Object.keys(progress.completed ?? {}).length,
        hidden: !!school.demo && !showDemo,
      })
    }
    for (const x of await sampleRows(r)) rows.push({ region: r, ...x, completed: 0, hidden: !showDemo })
  }
  return { rows, remoteRegions }
}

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
