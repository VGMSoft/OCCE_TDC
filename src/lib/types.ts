/** Les 5 types de documents demandés par le cahier des charges (+ documents libres). */
export type DocKind = 'histoire' | 'geographie' | 'ecole' | 'particularite' | 'langue-corse' | 'autre'

export interface VillageDocument {
  id: string
  kind: DocKind
  title: string
  /** Langue du document : au moins un écrit doit être en langue corse. */
  lang: 'fr' | 'co' | string
  /** Paragraphes du texte (rédigés par les élèves). */
  paragraphs: string[]
  /** Photos ou dessins (chemins relatifs à /public, ex. "media/ajaccio/port.jpg"). */
  images?: { src: string; caption?: string }[]
  /** Document audio ou vidéo (obligatoire pour le document en langue corse). */
  media?: { type: 'audio' | 'video'; src?: string; transcript?: string; translation?: string }
}

export interface QuizQuestion {
  question: string
  choices: string[]
  /** Index de la bonne réponse dans `choices`. */
  answer: number
}

export interface Village {
  id: string
  name: string
  /** Nom en langue corse. */
  nameCo: string
  /** [longitude, latitude] */
  coords: [number, number]
  /** Ordre de déblocage sur la carte (1 = premier village accessible). */
  order: number
  /** École auteur des documents. */
  authorSchool: string
  /** Vrai tant que les documents sont des exemples à remplacer par les productions des élèves. */
  sample?: boolean
  documents: VillageDocument[]
  quiz: QuizQuestion[]
}

export interface School {
  login: string
  name: string
  commune: string
  teacher: string
  email: string
  role: 'lectrice' | 'auteur'
  passwordHash: string
  createdAt: string
  demo?: boolean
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
  'langue-corse': { label: 'In lingua corsa', icon: '🎧' },
  autre: { label: 'Document', icon: '📄' },
}
