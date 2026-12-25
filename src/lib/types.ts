import { region } from './regions'

/**
 * Les 5 types de documents demandés par le cahier des charges (+ documents libres).
 * « langue-corse » désigne le document dans la langue régionale de l'espace (corse, basque, breton, alsacien, occitan).
 */
export type DocKind = 'histoire' | 'geographie' | 'ecole' | 'particularite' | 'langue-corse' | 'autre'

export interface VillageDocument {
  id: string
  kind: DocKind
  title: string
  /** Langue du document (fr, co, eu, br…) : au moins un écrit doit être dans la langue régionale. */
  lang: string
  /** Paragraphes du texte (rédigés par les élèves). */
  paragraphs: string[]
  /** Photos ou dessins (chemins relatifs à /public, ex. "media/ajaccio/port.jpg"). */
  images?: { src: string; caption?: string }[]
  /** PDF déposés par l'école. */
  files?: { src: string; name: string }[]
  /** Document audio ou vidéo (obligatoire pour le document dans la langue régionale). */
  media?: { type: 'audio' | 'video'; src?: string; transcript?: string; translation?: string }
}

export interface QuizQuestion {
  question: string
  choices: string[]
  /** Index de la bonne réponse dans `choices`. */
  answer: number
}

/** Commune du référentiel officiel (geo.api.gouv.fr). */
export interface Commune {
  /** Code Insee, ex. "2A272". */
  code: string
  name: string
  postcode: string
  /** [longitude, latitude] */
  coords: [number, number]
}

export interface Village {
  id: string
  name: string
  /** Nom dans la langue régionale de l'espace (nom de champ historique). */
  nameCo: string
  /** [longitude, latitude] */
  coords: [number, number]
  /** Ordre de déblocage sur la carte (1 = premier village accessible). */
  order: number
  /** École auteur des documents. */
  authorSchool: string
  /** Vrai tant que les documents sont des exemples à remplacer par les productions des élèves. */
  demo?: boolean
  /** Identifiant de l'école propriétaire : le seul compte qui peut modifier la fiche. */
  ownerLogin?: string
  /** Code Insee de la commune. */
  communeCode?: string
  /** Faux tant que l'OCCE n'a pas validé la fiche (version avec serveur). */
  approved?: boolean
  documents: VillageDocument[]
  quiz: QuizQuestion[]
}

/** Partie de la fiche que l'école propriétaire peut modifier. */
export type VillageContent = Pick<Village, 'name' | 'nameCo' | 'coords' | 'documents' | 'quiz'>

export interface School {
  login: string
  name: string
  commune: string
  /** Code Insee de la commune, si elle a été vérifiée. */
  communeCode?: string
  teacher: string
  email: string
  role: 'lectrice' | 'auteur'
  /** Seulement dans la version sans serveur. */
  passwordHash?: string
  createdAt: string
  /** École démo : compte de démonstration ou autrice d'un village fourni. Affichée selon le paramètre de l'OCCE. */
  demo?: boolean
  /** Compte de l'OCCE, qui gère les écoles. */
  admin?: boolean
  /** Gère en plus les comptes administrateurs (`admin` est alors vrai aussi). */
  superAdmin?: boolean
  /** Faux si l'OCCE a désactivé le compte. */
  active?: boolean
  /** Vrai si l'OCCE a fixé le rôle : l'école ne peut plus redevenir auteur seule. */
  roleLocked?: boolean
  /** École démo sans compte (autrice d'un village fourni avec le site) : pas de connexion possible. */
  sample?: boolean
}

export interface QuizAttempt {
  date: string
  score: number
  total: number
}

export interface Progress {
  /** documents consultés, par village */
  consulted: Record<string, string[]>
  /** villages réussis (QCM 100 %), avec date */
  completed: Record<string, string>
  /** historique des tentatives de QCM, par village */
  attempts: Record<string, QuizAttempt[]>
}

export const DOC_LABELS: Record<DocKind, { label: string; icon: string }> = {
  histoire: { label: 'Histoire', icon: '🏰' },
  geographie: { label: 'Géographie', icon: '⛰️' },
  ecole: { label: "L'école", icon: '🏫' },
  particularite: { label: 'Particularité', icon: '⭐' },
  // nom historique « langue-corse » : c'est le document dans la langue régionale de l'espace
  get 'langue-corse'() {
    return { label: region().language.docLabel, icon: '🎧' }
  },
  autre: { label: 'Document', icon: '📄' },
}

/** Les 5 documents attendus dans chaque fiche (le 5e dans la langue régionale de l'espace). */
export const REQUIRED_DOCS: Pick<VillageDocument, 'id' | 'kind' | 'lang'>[] = [
  { id: 'histoire', kind: 'histoire', lang: 'fr' },
  { id: 'geographie', kind: 'geographie', lang: 'fr' },
  { id: 'ecole', kind: 'ecole', lang: 'fr' },
  { id: 'particularite', kind: 'particularite', lang: 'fr' },
  {
    id: 'lingua',
    kind: 'langue-corse',
    get lang() {
      return region().language.code
    },
  },
]
