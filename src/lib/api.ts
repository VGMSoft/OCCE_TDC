/**
 * Couche d'accès aux données.
 *
 * ⚠️ Version autonome : les comptes et la progression sont stockés dans le
 * localStorage du navigateur. Toutes les fonctions sont asynchrones pour qu'on
 * puisse les remplacer par des appels à un vrai serveur (Firebase, Supabase,
 * API PHP de l'OCCE…) sans toucher aux écrans. Tant que ce n'est pas fait, le
 * tableau de bord ne montre que les écoles inscrites sur ce navigateur.
 */
import type { Progress, QuizAttempt, School, Village } from './types'

const K_SCHOOLS = 'occe-tdc:schools'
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
const write = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value))

export const emptyProgress = (): Progress => ({ consulted: {}, completed: {}, attempts: {} })

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/* ------------------------------------------------------------------ villages */

let villagesCache: Promise<Village[]> | null = null
export function getVillages(): Promise<Village[]> {
  villagesCache ??= fetch(`${import.meta.env.BASE_URL}data/villages.json`)
    .then((r) => {
      if (!r.ok) throw new Error('Impossible de charger les villages')
      return r.json() as Promise<Village[]>
    })
    .then((list) => [...list].sort((a, b) => a.order - b.order))
  return villagesCache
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
}

/** Inscrit une école et lui attribue un identifiant et un mot de passe. */
export async function registerSchool(input: RegisterInput): Promise<{ login: string; password: string }> {
  await ensureDemoSchool()
  const schools = read<School[]>(K_SCHOOLS, [])
  const base = slug(input.commune)
  let login = base
  for (let i = 2; schools.some((s) => s.login === login); i++) login = `${base}${i}`
  const password = randomPassword()
  schools.push({
    ...input,
    login,
    passwordHash: await sha256(`${login}:${password}`),
    createdAt: new Date().toISOString(),
  })
  write(K_SCHOOLS, schools)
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

/**
 * Villages accessibles : tous les villages réussis + le premier village non
 * réussi dans l'ordre de la carte. Réussir un QCM débloque donc le suivant,
 * jusqu'à épuisement des villages.
 */
export function unlockedIds(villages: Village[], progress: Progress): Set<string> {
  const ids = new Set<string>()
  for (const v of villages) {
    ids.add(v.id)
    if (!progress.completed[v.id]) break
  }
  return ids
}

export function allConsulted(village: Village, progress: Progress): boolean {
  const seen = new Set(progress.consulted[village.id] ?? [])
  return village.documents.every((d) => seen.has(d.id))
}
