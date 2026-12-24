/** Client Supabase minimal (HTTP direct) : comptes, tables et fichiers. */
import { isRegionId, region } from './regions'

const URL_ = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/+$/, '')
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/** Vrai si un serveur est configuré au build ; sinon tout reste dans le navigateur. */
export const REMOTE = !!URL_ && !!KEY

const K_AUTH = 'occe-tdc:auth'
/** Dernier espace d'où un lien de mot de passe a été demandé. */
const K_RESET_REGION = 'occe-tdc:global:reset-region'
const BUCKET = 'fiches'
/** Préfixe des médias stockés dans l'espace privé. */
export const STORED = 'stockage:'

interface Session {
  access_token: string
  refresh_token: string
  /** Fin de validité, en ms. */
  expires: number
  userId: string
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code = '') {
    super(message)
  }
}

async function call<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const headers = new Headers(init.headers)
  // La clé publique va dans `apikey` ; `Authorization` est réservé au jeton de l'école.
  headers.set('apikey', KEY!)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (typeof init.body === 'string') headers.set('Content-Type', 'application/json')
  let r: Response
  try {
    r = await fetch(`${URL_}${path}`, { ...init, headers })
  } catch {
    throw new ApiError('Le serveur ne répond pas. Vérifiez la connexion internet et réessayez.', 0)
  }
  const text = await r.text()
  let data: any = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    // réponse non JSON (page d'erreur d'un proxy) : traitée ci-dessous
  }
  if (!r.ok) throw new ApiError(`Le serveur a refusé la demande (erreur ${r.status}).`, r.status, data?.error_code ?? data?.code ?? '')
  return data as T
}

/* ------------------------------------------------------------------ session */

const loadSession = (): Session | null => {
  try {
    return JSON.parse(localStorage.getItem(K_AUTH) ?? 'null') as Session | null
  } catch {
    return null
  }
}

function keep(d: any): Session {
  const s = { access_token: d.access_token, refresh_token: d.refresh_token, expires: Date.now() + d.expires_in * 1000, userId: d.user.id }
  localStorage.setItem(K_AUTH, JSON.stringify(s))
  return s
}

let refreshing: Promise<Session | null> | null = null

/** Session valide, renouvelée si besoin ; null si l'école n'est pas connectée. */
export async function getSession(): Promise<Session | null> {
  const s = loadSession()
  if (!s || s.expires - Date.now() > 60_000) return s
  // un jeton de renouvellement ne sert qu'une fois : un seul appel à la fois
  refreshing ??= call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: s.refresh_token }) })
    .then(keep)
    .catch((e: ApiError) => {
      if (e.status < 400 || e.status >= 500 || e.status === 429) throw e
      localStorage.removeItem(K_AUTH)
      return null
    })
    .finally(() => { refreshing = null })
  return refreshing
}

async function authed<T>(path: string, init?: RequestInit): Promise<T> {
  const s = await getSession()
  if (!s) throw new ApiError('Votre session a expiré : reconnectez-vous.', 401)
  return call<T>(path, init, s.access_token)
}

/** Crée le compte. Renvoie true si l'adresse doit d'abord être confirmée par e-mail. */
export async function signUp(email: string, password: string, data: object): Promise<boolean> {
  try {
    const r = await call<any>('/auth/v1/signup', { method: 'POST', body: JSON.stringify({ email, password, data }) })
    // Supabase masque les doublons derrière un compte sans identité
    if (!r.access_token && (r.identities ?? r.user?.identities)?.length === 0) throw new ApiError('', 422, 'user_already_exists')
    return !r.access_token
  } catch (e) {
    const code = (e as ApiError).code
    if (code === 'user_already_exists' || code === 'email_exists') throw new Error('Un compte existe déjà avec cette adresse e-mail.')
    if (code.startsWith('over_')) throw new Error("Trop d'inscriptions en peu de temps : réessayez dans quelques minutes.")
    // erreur de la base à la création de l'école : en pratique, le couple nom + commune existe déjà
    if (code === 'unexpected_failure')
      throw new Error("Inscription impossible : une école portant ce nom est sans doute déjà inscrite dans cette commune. Précisez le nom de votre école ou contactez l'OCCE.")
    throw e
  }
}

export async function signIn(email: string, password: string): Promise<boolean> {
  try {
    keep(await call('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email, password }) }))
    return true
  } catch (e) {
    const { code } = e as ApiError
    if (code === 'invalid_credentials') return false
    if (code === 'email_not_confirmed') throw new Error("Confirmez d'abord votre adresse : un lien vous a été envoyé par e-mail.")
    if (code.startsWith('over_')) throw new Error('Trop de tentatives : réessayez dans quelques minutes.')
    throw e
  }
}

export function signOut() {
  const s = loadSession()
  localStorage.removeItem(K_AUTH)
  signed.clear()
  if (s) call('/auth/v1/logout?scope=local', { method: 'POST' }, s.access_token).catch(() => {})
}

/* -------------------------------------------------------- mot de passe oublié */

/** Jeton reçu par e-mail : gardé en mémoire seulement, il ne sert qu'à changer le mot de passe. */
let recoveryToken: string | null = null
let expiredLink = false

export const canSetPassword = () => !!recoveryToken
export const linkExpired = () => expiredLink

/** Espace du compte, lu dans le jeton du lien (le serveur, lui, vérifie le jeton). */
function tokenRegion(token: string): string | undefined {
  try {
    const { user_metadata: m } = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return m?.region ?? m?.admin_region
  } catch {
    return undefined
  }
}

/**
 * Les liens envoyés par e-mail ramènent au site avec leur résultat après le `#`,
 * là où le routeur attend une page. À appeler avant le premier affichage.
 */
export function readEmailLink() {
  if (!REMOTE) return
  const h = new URLSearchParams(window.location.hash.slice(1))
  const token = h.get('access_token')
  let page = ''
  let space: string | null | undefined
  if (h.has('error') || h.has('error_code')) {
    expiredLink = true
    page = 'mot-de-passe-oublie'
    space = localStorage.getItem(K_RESET_REGION)
  } else if (token) {
    if (h.get('type') === 'recovery') recoveryToken = token
    page = recoveryToken ? 'nouveau-mot-de-passe' : 'connexion'
    space = tokenRegion(token)
  }
  // efface aussi le jeton de l'adresse et de l'historique
  if (page) window.history.replaceState(null, '', `#/${isRegionId(space ?? undefined) ? space : 'corse'}/${page}`)
}

export async function requestPasswordReset(email: string): Promise<void> {
  const back = encodeURIComponent(window.location.origin + window.location.pathname)
  try {
    await call(`/auth/v1/recover?redirect_to=${back}`, { method: 'POST', body: JSON.stringify({ email: email.trim().toLowerCase() }) })
    expiredLink = false
    localStorage.setItem(K_RESET_REGION, region().id)
  } catch (e) {
    const { code } = e as ApiError
    if (code.startsWith('over_')) throw new Error('Trop de demandes : réessayez plus tard.')
    if (code === 'email_address_not_authorized') throw new Error("L'envoi d'e-mails n'est pas encore configuré. Contactez l'OCCE.")
    throw e
  }
}

/** Enregistre le nouveau mot de passe et renvoie l'e-mail du compte. */
export async function setNewPassword(password: string): Promise<string> {
  const token = recoveryToken
  if (!token) throw new Error("Ce lien n'est plus valable : demandez-en un nouveau.")
  try {
    const user = await call<{ email: string }>('/auth/v1/user', { method: 'PUT', body: JSON.stringify({ password }) }, token)
    recoveryToken = null
    // déconnecte tous les appareils qui utilisaient l'ancien mot de passe
    await call('/auth/v1/logout?scope=global', { method: 'POST' }, token).catch(() => {})
    return user.email
  } catch (e) {
    const { code, status } = e as ApiError
    if (code === 'same_password') throw new Error("Choisissez un mot de passe différent de l'ancien.")
    if (code === 'weak_password') throw new Error('Ce mot de passe est trop simple : choisissez-en un plus long.')
    if (status === 401 || status === 403) throw new Error("Ce lien n'est plus valable : demandez-en un nouveau.")
    throw e
  }
}

/** Change le mot de passe du compte connecté, après vérification de l'actuel. */
export async function changePassword(email: string, current: string, password: string): Promise<void> {
  if (!(await signIn(email, current))) throw new Error('Le mot de passe actuel est incorrect.')
  const s = await getSession()
  try {
    await call('/auth/v1/user', { method: 'PUT', body: JSON.stringify({ password, current_password: current }) }, s!.access_token)
  } catch (e) {
    const { code } = e as ApiError
    if (code === 'same_password') throw new Error("Choisissez un mot de passe différent de l'ancien.")
    if (code === 'weak_password') throw new Error('Ce mot de passe est trop simple : choisissez-en un plus long.')
    throw e
  }
  // déconnecte les autres appareils
  await call('/auth/v1/logout?scope=others', { method: 'POST' }, s!.access_token).catch(() => {})
}

/* ------------------------------------------------------------------- tables */

export const select = <T,>(table: string, query = 'select=*') => authed<T[]>(`/rest/v1/${table}?${query}`)

/** Lecture sans compte : seulement ce que la base ouvre au public. */
export const selectPublic = <T,>(table: string, query: string) => call<T[]>(`/rest/v1/${table}?${query}`)

/** Le serveur ne renvoie pas plus de 1 000 lignes à la fois. */
const PAGE = 1000

/** Toutes les lignes, page par page, dans un ordre stable (`order` : colonnes d'une clé unique). */
export async function selectAll<T>(table: string, order: string, filter = ''): Promise<T[]> {
  const all: T[] = []
  for (;;) {
    const page = await select<T>(table, `${filter ? `${filter}&` : ''}order=${order}&limit=${PAGE}&offset=${all.length}`)
    all.push(...page)
    if (page.length < PAGE) return all
  }
}

/** Renvoie les lignes réellement modifiées (aucune si les droits l'interdisent). */
export const update = <T,>(table: string, query: string, row: object) =>
  authed<T[]>(`/rest/v1/${table}?${query}`, { method: 'PATCH', body: JSON.stringify(row), headers: { Prefer: 'return=representation' } })

/** Ajoute une ligne. Avec `ignore`, une ligne déjà présente n'est pas une erreur. */
export const insert = (table: string, row: object, ignore = false) =>
  authed<null>(`/rest/v1/${table}`, {
    method: 'POST',
    body: JSON.stringify(row),
    headers: { Prefer: `${ignore ? 'resolution=ignore-duplicates,' : ''}return=minimal` },
  })

export const rpc = (fn: string, args: object) => authed<null>(`/rest/v1/rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) })

/* ----------------------------------------------------------------- fichiers */

const SIGNED_SECONDS = 3600
const signed = new Map<string, { url: Promise<string>; until: number }>()

/** Dépose un fichier dans le dossier de l'école et renvoie sa référence. */
export async function upload(blob: Blob): Promise<string> {
  const s = await getSession()
  if (!s) throw new ApiError('Votre session a expiré : reconnectez-vous.', 401)
  const path = `${s.userId}/${crypto.randomUUID()}`
  try {
    await authed(`/storage/v1/object/${BUCKET}/${path}`, { method: 'POST', body: blob, headers: { 'Content-Type': blob.type } })
  } catch (e) {
    // le stockage répond 400 ou 403 quand la limite par école est atteinte (private.has_room)
    if (e instanceof ApiError && (e.status === 400 || e.status === 403))
      throw new Error("Ce fichier a été refusé : la limite par école (100 fichiers, 50 Mo) est peut-être atteinte. Retirez des fichiers et enregistrez la fiche, ou contactez l'OCCE.")
    throw e
  }
  return STORED + path
}

export const removeFiles = (refs: string[]) =>
  authed(`/storage/v1/object/${BUCKET}`, { method: 'DELETE', body: JSON.stringify({ prefixes: refs.map((r) => r.slice(STORED.length)) }) })

/** Tous les fichiers du dossier d'une école, enregistrés dans sa fiche ou non. */
export async function listFiles(school: string): Promise<{ ref: string; created: number }[]> {
  const all: { ref: string; created: number }[] = []
  for (;;) {
    const page = await authed<{ name: string; created_at: string }[]>(`/storage/v1/object/list/${BUCKET}`, {
      method: 'POST',
      body: JSON.stringify({ prefix: school, limit: 100, offset: all.length, sortBy: { column: 'name', order: 'asc' } }),
    })
    all.push(...page.map((f) => ({ ref: `${STORED}${school}/${f.name}`, created: Date.parse(f.created_at) })))
    if (page.length < 100) return all
  }
}

/** Adresse temporaire d'un fichier privé. */
export function signedUrl(ref: string): Promise<string> {
  const hit = signed.get(ref)
  if (hit && hit.until > Date.now()) return hit.url
  const url = authed<{ signedURL: string }>(`/storage/v1/object/sign/${BUCKET}/${ref.slice(STORED.length)}`, {
    method: 'POST',
    body: JSON.stringify({ expiresIn: SIGNED_SECONDS }),
  }).then((r) => `${URL_}/storage/v1${r.signedURL}`)
  url.catch(() => signed.delete(ref))
  signed.set(ref, { url, until: Date.now() + (SIGNED_SECONDS - 300) * 1000 })
  return url
}
