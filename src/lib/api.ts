/**
 * Couche d'accès aux données.
 *
 * Si Supabase est configuré (REMOTE), tout passe par remote.ts. Sinon, version autonome : comptes, fiches et progression restent
 * dans le localStorage de ce navigateur.
 *
 * Dans les deux modes, les espaces (Corse, Pays basque, Bretagne) sont cloisonnés :
 * écoles, fiches, progression et comptes de l'OCCE ne se mélangent pas.
 */
import type { Commune, Progress, QuizAttempt, School, Village, VillageContent, VillageDocument } from './types'
import { DOC_LABELS, REQUIRED_DOCS } from './types'
import * as remote from './remote'
import { REMOTE, changePassword, signIn, signOut, signUp } from './supabase'
import { REGIONS, REGION_IDS, region, setActiveRegion, type Region, type RegionId } from './regions'

export { REMOTE }
export { canSetPassword, linkExpired, requestPasswordReset, setNewPassword } from './supabase'

/** Ouvre un espace : à appeler avant d'afficher ses pages. */
/**
 * École démo : un exemple fourni avec le site (`demo`), ou une école créée par le script SQL
 * option_ajouter_ecoles_demo.sql (adresse en @demo.example). Ces dernières sont de vrais comptes, qui
 * restent modifiables : ce repère ne sert qu'à l'affichage et aux filtres.
 */
export const isDemoSchool = (s: Pick<School, 'demo' | 'email'>) => !!s.demo || /@demo\.example$/i.test(s.email ?? '')

export function openRegion(r: Region) {
  setActiveRegion(r)
}

/** Espace OCCE neutre (super administration) : aucune donnée n'y est propre, la Corse sert de valeur par défaut. */
export function openOcceSpace() {
  setActiveRegion(REGIONS.corse)
}

/**
 * Écoles démo : une par village fourni avec le site, pour qu'elles apparaissent dans les listes
 * d'administration. Elles ne sont pas enregistrées et on ne peut pas s'y connecter.
 */
async function sampleRows(r: Region = region()): Promise<{ school: School; village: Village }[]> {
  const [villages, removed] = await Promise.all([getStaticVillages(r).catch(() => [] as Village[]), removedDemo(r)])
  return villages
    .filter((v) => v.demo && !removed.includes(v.id))
    .map((v) => ({
      village: v,
      school: {
        login: `${SAMPLE_PREFIX}${v.id}`,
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
const K_GLOBAL_SETTINGS = 'occe-tdc:global:settings'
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
  return REMOTE ? { showDemo: (await remote.getShowDemo(region())) ?? DEFAULT_SETTINGS.showDemo } : localSettings()
}

/** Sans `r`, l'espace en cours ; un autre espace est réservé au super administrateur. */
export async function setShowDemo(showDemo: boolean, r?: Region): Promise<void> {
  await (otherSpace(r) ? requireSuperAdmin() : requireAdmin())
  if (REMOTE) return remote.setShowDemo(r ?? region(), showDemo)
  write(K_SETTINGS(r), { ...localSettings(r), showDemo })
}

/* Écoles démo fournies avec le site, retirées d'un espace par le super administrateur. */

const SAMPLE_PREFIX = 'exemple-'
const K_REMOVED_DEMO = (r?: Region) => key('removed-demo-villages', r)

/** Identifiants des villages d'exemple retirés de cet espace. */
async function removedDemo(r: Region): Promise<string[]> {
  if (REMOTE) return remote.getRemovedDemo(r).catch(() => [])
  return read<string[]>(K_REMOVED_DEMO(r), [])
}

async function setRemovedDemo(r: Region, ids: string[]): Promise<void> {
  if (REMOTE) return remote.setRemovedDemo(r, ids)
  write(K_REMOVED_DEMO(r), ids)
}

/** Nombre d'écoles démo retirées de chaque espace (exemples du site, et en mode navigateur le compte « demo »). */
export async function getRemovedDemoCounts(): Promise<Record<RegionId, number>> {
  await requireSuperAdmin()
  const counts = await Promise.all(
    REGION_IDS.map(async (id) => {
      const r = REGIONS[id]
      const demoAccount = !REMOTE && read<string[]>(K_REMOVED(r), []).includes('demo') ? 1 : 0
      return (await removedDemo(r)).length + demoAccount
    }),
  )
  return Object.fromEntries(REGION_IDS.map((id, i) => [id, counts[i]])) as Record<RegionId, number>
}

/** Rétablit les écoles démo retirées d'un espace. */
export async function restoreRemovedDemo(r: Region): Promise<void> {
  await requireSuperAdmin()
  await setRemovedDemo(r, [])
  if (!REMOTE) {
    write(K_REMOVED(r), read<string[]>(K_REMOVED(r), []).filter((x) => x !== 'demo'))
    await ensureBuiltInAccounts(r)
  }
}

/** Espaces qui affichent les écoles démo, pour les paramètres du super administrateur. */
export async function getDemoRegions(): Promise<RegionId[]> {
  await requireSuperAdmin()
  const shown = await Promise.all(REGION_IDS.map(async (id) => (REMOTE ? await remote.getShowDemo(REGIONS[id]) : localSettings(REGIONS[id]).showDemo)))
  return REGION_IDS.filter((_, i) => shown[i] ?? DEFAULT_SETTINGS.showDemo)
}

/** Paramètres du site entier, réglés par le super administrateur. */
interface GlobalSettings {
  /** Espaces masqués : on garde ceux-là pour qu'un nouvel espace soit affiché d'office. */
  hiddenRegions: RegionId[]
}

const globalSettings = (): GlobalSettings => ({ hiddenRegions: [], ...read<Partial<GlobalSettings>>(K_GLOBAL_SETTINGS, {}) })

/** Espaces proposés sur la page d'accueil et dans son menu Administration. Lisible sans compte. */
export async function getVisibleRegions(): Promise<RegionId[]> {
  const hidden = REMOTE ? await remote.getHiddenRegions() : globalSettings().hiddenRegions
  return REGION_IDS.filter((id) => !hidden.includes(id))
}

/** Affiche ou masque un espace. Ses comptes, ses fiches et son adresse directe ne changent pas. */
export async function setRegionVisible(id: RegionId, visible: boolean): Promise<void> {
  await requireSuperAdmin()
  if (REMOTE) {
    await remote.setRegionVisible(id, visible)
    return
  }
  const s = globalSettings()
  const others = s.hiddenRegions.filter((x) => x !== id)
  write(K_GLOBAL_SETTINGS, { ...s, hiddenRegions: visible ? others : [...others, id] })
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
  const [schoolVillages, { showDemo }] = await Promise.all([REMOTE ? remote.getVillages(region()) : localVillages(), getSettings()])
  const removed = await removedDemo(region())
  const provided = (await getStaticVillages()).filter((v) => (showDemo || !v.demo) && !removed.includes(v.id))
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

export interface BoardRow {
  school: School
  results: remote.Results
}

/** Les écoles et leurs résultats, pour le tableau de bord. */
export async function getBoard(): Promise<BoardRow[]> {
  const [all, { showDemo }] = await Promise.all([allSchools(), getSettings()])
  return all.filter(({ school }) => !school.admin && school.active !== false && (showDemo || !school.demo))
}

async function allSchools(): Promise<BoardRow[]> {
  if (REMOTE) return remote.getBoard(region())
  await ensureBuiltInAccounts()
  return read<School[]>(K_SCHOOLS(), []).map((school) => {
    const { attempts, completed } = localProgress(school.login)
    return { school, results: { completed, tries: Object.fromEntries(Object.entries(attempts).map(([id, a]) => [id, a.length])) } }
  })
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
  const n = crypto.getRandomValues(new Uint32Array(5))
  const word = (i: number) => words[n[i] % words.length]
  return `${word(0)}-${word(1)}-${word(2)}-${word(3)}-${(n[4] % 900000) + 100000}`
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
    return { login: email, password, confirmEmail: await signUp(email, password, { ...data, place, region: region().id }) }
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

/** Un compte n'est connecté que dans son espace, sauf le super administrateur (partout). */
const inThisSpace = (a: remote.Account) => !!a.superAdmin || a.regionId === region().id

const INACTIVE = "Ce compte est désactivé. Contactez l'OCCE pour le réactiver."

export async function login(loginName: string, password: string): Promise<School | null> {
  const l = loginName.trim().toLowerCase()
  if (REMOTE) {
    if (!(await signIn(l, password))) return null
    const mine = await remote.currentAccount()
    if (mine && mine.active !== false && inThisSpace(mine)) return mine
    signOut()
    if (mine?.active === false) throw new Error(INACTIVE)
    if (mine) throw new Error(`Ce compte appartient à l'espace ${REGIONS[mine.regionId!].name} : connectez-vous dans cet espace.`)
    throw new Error("Ce compte n'est rattaché à aucune école. Contactez l'OCCE.")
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

/** Change le mot de passe du compte connecté. */
export async function changeMyPassword(current: string, password: string): Promise<void> {
  const me = await currentSchool()
  if (!me || me.demo) throw new Error('Connectez-vous avec votre compte.')
  if (REMOTE) return changePassword(me.email, current, password)
  if (me.passwordHash !== (await sha256(`${me.login}:${current}`))) throw new Error('Le mot de passe actuel est incorrect.')
  const passwordHash = await sha256(`${me.login}:${password}`)
  if (me.superAdmin) write(K_SUPER, { ...me, passwordHash })
  else write(K_SCHOOLS(), read<School[]>(K_SCHOOLS(), []).map((s) => (s.login === me.login ? { ...s, passwordHash } : s)))
}

export function logout() {
  visit = emptyProgress()
  if (REMOTE) return signOut()
  localStorage.removeItem(K_SESSION())
  // le super administrateur est connecté dans tous les espaces : il se déconnecte partout
  localStorage.removeItem(K_SUPER_SESSION)
}

export async function currentSchool(): Promise<School | null> {
  let school: School | null
  if (REMOTE) {
    const mine = await remote.currentAccount()
    school = mine && inThisSpace(mine) ? mine : null
  } else {
    if (read<string | null>(K_SUPER_SESSION, null)) return ensureSuperAdmin()
    const l = read<string | null>(K_SESSION(), null)
    school = read<School[]>(K_SCHOOLS(), []).find((s) => s.login === l) ?? null
  }
  if (school?.active !== false) return school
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
    .map(({ school, results }) => ({
      school,
      village: villages.find((v) => v.ownerLogin === school.login) ?? null,
      completed: Object.keys(results.completed).length,
    }))
    .sort((a, b) => b.school.createdAt.localeCompare(a.school.createdAt))
    .concat(samples.map((x) => ({ ...x, completed: 0 })))
}

/*
 * Actions sur un compte. Sans `r`, elles s'appliquent à l'espace en cours. Le super administrateur
 * peut passer un autre espace (`r`) depuis la page « Tous les comptes ».
 */

/** Agir dans un autre espace que celui en cours est réservé au super administrateur. */
const otherSpace = (r?: Region) => !!r && r.id !== region().id

export async function setSchoolRights(target: School, { role, active }: { role: School['role']; active: boolean }, r?: Region): Promise<void> {
  await (otherSpace(r) ? requireSuperAdmin() : requireAdmin())
  if (REMOTE) return remote.setSchoolRights(target.login, role, active)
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

/** Crée un administrateur de l'OCCE pour un espace. */
export async function createAdmin(name: string, email: string, r: Region = region()): Promise<Credentials> {
  await requireSuperAdmin()
  if (REMOTE) {
    const login = email.trim().toLowerCase()
    const password = randomPassword(r)
    // sans `region`, la base ne crée pas d'école ; `admin_region` sert seulement aux liens reçus par e-mail
    const confirmEmail = await signUp(login, password, { admin_region: r.id })
    await remote.addAdmin(login, name, r.id)
    return { login, password, confirmEmail }
  }
  const account = { name, email, commune: 'OCCE', teacher: name, role: 'lectrice' as const }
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
  if (REMOTE) return remote.setAdminActive(target.login, active)
  write(K_SCHOOLS(r), read<School[]>(K_SCHOOLS(r), []).map((s) => (s.login === target.login && s.admin && !s.superAdmin ? { ...s, active } : s)))
}

/** Un administrateur gère les écoles de son espace ; seul le super administrateur gère les administrateurs et les autres espaces. */
const requireRightsOn = (target: School, r?: Region) => (target.admin || otherSpace(r) ? requireSuperAdmin() : requireAdmin())
const isTarget = (s: School, target: School) => s.login === target.login && !!s.admin === !!target.admin && !s.superAdmin

export async function setAccountEmail(target: School, email: string, r?: Region): Promise<void> {
  await requireRightsOn(target, r)
  if (REMOTE) return remote.setAccountEmail(target.login, email)
  write(K_SCHOOLS(r), read<School[]>(K_SCHOOLS(r), []).map((s) => (isTarget(s, target) ? { ...s, email } : s)))
}

/**
 * Corrige le nom et le référent d'une école, par exemple pour distinguer
 * deux écoles d'une même commune. Le nom reste unique dans la commune.
 */
export async function setSchoolInfo(target: School, info: { name: string; teacher: string }, r?: Region): Promise<void> {
  await requireRightsOn(target, r)
  const name = info.name.trim()
  if (!name) throw new Error("Le nom de l'école est obligatoire.")
  if (REMOTE) return remote.setSchoolInfo(target, name, info.teacher.trim())
  const schools = read<School[]>(K_SCHOOLS(r), [])
  assertUniqueSchool(schools, name, { name: target.commune, code: target.communeCode }, target.login, true)
  write(K_SCHOOLS(r), schools.map((s) => (isTarget(s, target) ? { ...s, name, teacher: info.teacher.trim() } : s)))
  // le nom de l'école apparaît aussi sur sa fiche
  write(K_VILLAGES(r), read<Village[]>(K_VILLAGES(r), []).map((v) => (v.ownerLogin === target.login ? { ...v, authorSchool: name } : v)))
}

/** Supprime définitivement un compte, avec sa fiche, ses fichiers et sa progression. Réservé au super administrateur. */
export async function deleteAccount(target: School, r?: Region): Promise<void> {
  await requireSuperAdmin()
  const space = r ?? region()
  // école démo fournie avec le site : ce n'est pas un compte, on la retire de l'espace (rétablissable dans Paramètres)
  if (target.sample) {
    const id = target.login.slice(SAMPLE_PREFIX.length)
    const removed = await removedDemo(space)
    if (!removed.includes(id)) await setRemovedDemo(space, [...removed, id])
    return
  }
  if (REMOTE) return remote.deleteAccount(target)
  const schools = read<School[]>(K_SCHOOLS(space), [])
  if (!schools.some((s) => isTarget(s, target))) throw new Error('Compte introuvable.')
  // un compte intégré supprimé ne doit pas être recréé au prochain chargement
  if (target.login === space.adminLogin || (target.demo && target.login === 'demo'))
    write(K_REMOVED(space), [...read<string[]>(K_REMOVED(space), []), target.login])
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

/** Tous les comptes de tous les espaces : écoles, administrateurs de l'OCCE et écoles démo. */
export async function getAllAccounts(): Promise<AccountRow[]> {
  await requireSuperAdmin()
  const rows = REMOTE ? await remoteAccounts() : await localAccounts()
  for (const id of REGION_IDS) {
    const r = REGIONS[id]
    const showDemo = REMOTE ? (await remote.getShowDemo(r)) ?? DEFAULT_SETTINGS.showDemo : localSettings(r).showDemo
    for (const x of await sampleRows(r)) rows.push({ region: r, ...x, completed: 0, hidden: !showDemo })
  }
  return rows
}

async function remoteAccounts(): Promise<AccountRow[]> {
  const [board, admins, villages] = await Promise.all([remote.getBoard(), remote.getAdmins(), remote.getVillages()])
  const byOwner = new Map(villages.map((v) => [v.ownerLogin, v]))
  return [...board, ...admins.map((school) => ({ school, results: { tries: {}, completed: {} } }))].map(({ school, results }) => ({
    region: REGIONS[school.regionId!],
    school,
    village: byOwner.get(school.login) ?? null,
    completed: Object.keys(results.completed).length,
    hidden: false,
  }))
}

async function localAccounts(): Promise<AccountRow[]> {
  const rows: AccountRow[] = []
  for (const id of REGION_IDS) {
    const r = REGIONS[id]
    await ensureBuiltInAccounts(r)
    const villages = read<Village[]>(K_VILLAGES(r), [])
    const { showDemo } = localSettings(r)
    for (const school of read<School[]>(K_SCHOOLS(r), []))
      rows.push({
        region: r,
        school,
        village: villages.find((v) => v.ownerLogin === school.login) ?? null,
        completed: Object.keys(localProgress(school.login, r).completed).length,
        hidden: !!school.demo && !showDemo,
      })
  }
  return rows
}

/* --------------------------------------------------------------- progression */

const localProgress = (login: string, r?: Region): Progress => ({ ...emptyProgress(), ...read<Partial<Progress>>(kProgress(login, r), {}) })

/**
 * Mode partagé : un compte de l'OCCE relit les fiches mais n'est pas une école, ses essais ne
 * sont pas enregistrés. On les garde le temps de la visite.
 */
let visit = emptyProgress()
const isVisitor = async () => REMOTE && !!(await currentSchool())?.admin

export async function getProgress(login: string): Promise<Progress> {
  if (!REMOTE) return localProgress(login)
  return (await isVisitor()) ? structuredClone(visit) : remote.getProgress(login)
}

/** Applique un changement à la progression enregistrée dans le navigateur (ou à celle de la visite). */
async function changeProgress(login: string, change: (p: Progress) => void): Promise<Progress> {
  const p = await getProgress(login)
  change(p)
  if (REMOTE) visit = structuredClone(p)
  else write(kProgress(login), p)
  return p
}

export async function markConsulted(login: string, villageId: string, docId: string): Promise<Progress> {
  if (REMOTE && !(await isVisitor())) {
    await remote.addRead(login, villageId, docId)
    return remote.getProgress(login)
  }
  return changeProgress(login, (p) => {
    p.consulted[villageId] = [...new Set([...(p.consulted[villageId] ?? []), docId])]
  })
}

export async function recordAttempt(login: string, villageId: string, attempt: QuizAttempt): Promise<Progress> {
  if (REMOTE && !(await isVisitor())) {
    await remote.addAttempt(login, villageId, attempt)
    return remote.getProgress(login)
  }
  return changeProgress(login, (p) => {
    p.attempts[villageId] = [...(p.attempts[villageId] ?? []), attempt]
    if (attempt.score === attempt.total) p.completed[villageId] ??= attempt.date
  })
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
