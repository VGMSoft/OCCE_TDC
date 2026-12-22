/**
 * Couche d'accès aux données.
 *
 * ⚠️ Version autonome : les comptes et la progression sont stockés dans le
 * localStorage du navigateur. Toutes les fonctions sont asynchrones pour qu'on
 * puisse les remplacer par des appels à un vrai serveur (Firebase, Supabase,
 * API PHP de l'OCCE…) sans toucher aux écrans. Tant que ce n'est pas fait, le
 * tableau de bord ne montre que les écoles inscrites sur ce navigateur.
 */
import type { Commune, Progress, QuizAttempt, School, Village, VillageContent, VillageDocument } from './types'
import { DOC_LABELS } from './types'

const K_SCHOOLS = 'occe-tdc:schools'
const K_VILLAGES = 'occe-tdc:villages'
const K_SESSION = 'occe-tdc:session'
const kProgress = (login: string) => `occe-tdc:progress:${login}`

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

let staticVillages: Promise<Village[]> | null = null
/** Villages fournis avec le site + fiches créées par les écoles auteurs. */
export async function getVillages(): Promise<Village[]> {
  staticVillages ??= fetch(`${import.meta.env.BASE_URL}data/villages.json`)
    .then((r) => {
      if (!r.ok) throw new Error('Impossible de charger les villages')
      return r.json() as Promise<Village[]>
    })
  return [...(await staticVillages), ...read<Village[]>(K_VILLAGES, [])].sort((a, b) => a.order - b.order)
}

const REQUIRED_DOCS: Pick<VillageDocument, 'id' | 'kind' | 'lang'>[] = [
  { id: 'histoire', kind: 'histoire', lang: 'fr' },
  { id: 'geographie', kind: 'geographie', lang: 'fr' },
  { id: 'ecole', kind: 'ecole', lang: 'fr' },
  { id: 'particularite', kind: 'particularite', lang: 'fr' },
  { id: 'lingua', kind: 'langue-corse', lang: 'co' },
]

/** Crée la fiche vide du village d'une école, placée sur la carte. */
async function addVillage(school: School, commune: Commune) {
  const all = await getVillages()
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
  write(K_VILLAGES, [...read<Village[]>(K_VILLAGES, []), village])
}

/** L'école connectée devient « école auteur » et son village est ajouté à la carte. */
export async function createMyVillage(commune: Commune): Promise<void> {
  const school = await currentSchool()
  if (!school || school.demo) throw new Error('Connectez-vous avec le compte de votre école.')
  await addVillage(school, commune)
  const schools = read<School[]>(K_SCHOOLS, [])
  write(
    K_SCHOOLS,
    schools.map((s) =>
      s.login === school.login ? { ...s, role: 'auteur', commune: commune.name, communeCode: commune.code } : s,
    ),
  )
}

export const canEdit = (village: Village, school: School | null): boolean =>
  !!school && !!village.ownerLogin && village.ownerLogin === school.login

/** Enregistre la fiche. Refusé si le compte connecté n'est pas celui de l'école propriétaire. */
export async function saveVillage(villageId: string, content: VillageContent): Promise<void> {
  const school = await currentSchool()
  const villages = read<Village[]>(K_VILLAGES, [])
  const i = villages.findIndex((v) => v.id === villageId)
  if (i < 0 || !canEdit(villages[i], school)) throw new Error("Seul le compte de l'école peut modifier cette fiche.")
  const { name, nameCo, coords, documents, quiz } = content
  villages[i] = { ...villages[i], name, nameCo, coords, documents, quiz }
  write(K_VILLAGES, villages)
}

/* ------------------------------------------------------------------- écoles */

/** Compte de démonstration, pour essayer le jeu sans s'inscrire. */
async function ensureDemoSchool() {
  const schools = read<School[]>(K_SCHOOLS, [])
  if (schools.some((s) => s.login === 'demo')) return
  schools.push({
    login: 'demo',
    name: 'École de démonstration',
    commune: 'Ajaccio',
    teacher: 'Compte de test',
    email: '',
    role: 'lectrice',
    passwordHash: await sha256('demo:demo'),
    createdAt: new Date().toISOString(),
    demo: true,
  })
  write(K_SCHOOLS, schools)
}

export async function listSchools(): Promise<Omit<School, 'passwordHash'>[]> {
  await ensureDemoSchool()
  return read<School[]>(K_SCHOOLS, []).map(({ passwordHash: _ph, ...s }) => s)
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
  const words = ['maquis', 'castagna', 'muvra', 'granitu', 'mare', 'monte', 'filetta', 'altu', 'ventu', 'sole']
  const n = crypto.getRandomValues(new Uint32Array(3))
  return `${words[n[0] % words.length]}-${words[n[1] % words.length]}-${(n[2] % 900) + 100}`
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

/** Inscrit une école et lui attribue un identifiant et un mot de passe. */
export async function registerSchool({ place, ...input }: RegisterInput): Promise<{ login: string; password: string }> {
  await ensureDemoSchool()
  const schools = read<School[]>(K_SCHOOLS, [])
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
  write(K_SCHOOLS, schools)
  if (school.role === 'auteur' && place) await addVillage(school, place)
  return { login, password }
}

export async function login(loginName: string, password: string): Promise<School | null> {
  await ensureDemoSchool()
  const l = loginName.trim().toLowerCase()
  const hash = await sha256(`${l}:${password}`)
  const school = read<School[]>(K_SCHOOLS, []).find((s) => s.login === l && s.passwordHash === hash)
  if (school) write(K_SESSION, school.login)
  return school ?? null
}

export function logout() {
  localStorage.removeItem(K_SESSION)
}

export async function currentSchool(): Promise<School | null> {
  const l = read<string | null>(K_SESSION, null)
  if (!l) return null
  return read<School[]>(K_SCHOOLS, []).find((s) => s.login === l) ?? null
}

/* --------------------------------------------------------------- progression */

export async function getProgress(login: string): Promise<Progress> {
  return { ...emptyProgress(), ...read<Progress>(kProgress(login), emptyProgress()) }
}

export async function markConsulted(login: string, villageId: string, docId: string): Promise<Progress> {
  const p = await getProgress(login)
  const list = new Set(p.consulted[villageId] ?? [])
  list.add(docId)
  p.consulted[villageId] = [...list]
  write(kProgress(login), p)
  return p
}

export async function recordAttempt(login: string, villageId: string, attempt: QuizAttempt): Promise<Progress> {
  const p = await getProgress(login)
  p.attempts[villageId] = [...(p.attempts[villageId] ?? []), attempt]
  if (attempt.score === attempt.total && !p.completed[villageId]) p.completed[villageId] = attempt.date
  write(kProgress(login), p)
  return p
}

/* ------------------------------------------------------------- règles du jeu */

export const docFilled = (d: VillageDocument): boolean =>
  !!d.title.trim() && (d.paragraphs.length > 0 || !!d.media?.src || !!d.media?.transcript)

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
export const isPlayable = (v: Village): boolean => !v.ownerLogin || missingParts(v).length === 0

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
