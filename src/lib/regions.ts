/**
 * Les espaces du jeu : un par territoire et par langue régionale.
 *
 * Chaque espace est cloisonné : ses écoles, ses fiches, sa progression et ses
 * comptes de l'OCCE sont rangés à part dans le navigateur (préfixe de stockage),
 * avec ses propres villages fournis (public/data/<id>/villages.json).
 */

export type RegionId = 'corse' | 'pays-basque' | 'bretagne'
type Bounds = [[number, number], [number, number]]

export interface Region {
  id: RegionId
  /** « Corse », « Pays basque »… */
  name: string
  /** « la carte de Corse », « la carte du Pays basque »… */
  mapTitle: string
  /** Titre du jeu dans la langue régionale. */
  gameTitle: string
  /** Sous-titre en français. */
  subtitle: string
  /** Association départementale ou régionale de l'OCCE. */
  occe: string
  /** Identifiant de l'administrateur fourni (mot de passe provisoire identique en mode navigateur). */
  adminLogin: string
  /** Commune affichée pour les comptes de l'OCCE. */
  seat: string
  language: {
    /** Code BCP 47 (attribut lang). */
    code: string
    /** « corse », « basque », « breton ». */
    name: string
    /** « en langue corse », « en basque »… */
    inLanguage: string
    /** Nom du document audio/vidéo obligatoire, dans la langue. */
    docLabel: string
  }
  /** Mots courts de la langue pour fabriquer des mots de passe faciles à noter. */
  passwordWords: string[]
  /** Préfixe des clés du localStorage. Celui de la Corse est l'historique, pour garder les données existantes. */
  storagePrefix: string
  /** Fichier des villages fournis avec le site, relatif à la racine. */
  dataUrl: string
  /** Emprise affichée au chargement de la carte [ouest, sud] / [est, nord]. */
  bounds: Bounds
  /** Limite de déplacement de la carte. */
  maxBounds: Bounds
  /** Filtre du référentiel des communes (geo.api.gouv.fr). */
  communes: { codeRegion?: string; codeDepartement?: string; label: string }
  /** Couleurs de l'espace (variables CSS). */
  colors: { primary: string; accent: string }
  /** Le serveur partagé (Supabase) n'est branché que sur cet espace pour l'instant. */
  remote: boolean
}

export const REGIONS: Record<RegionId, Region> = {
  corse: {
    id: 'corse',
    name: 'Corse',
    mapTitle: 'La carte de Corse',
    gameTitle: 'U giru di e scole',
    subtitle: 'Le tour de Corse des écoles',
    occe: 'OCCE 2A',
    adminLogin: 'admin_occe2A',
    seat: 'Ajaccio',
    language: { code: 'co', name: 'corse', inLanguage: 'en langue corse', docLabel: 'In lingua corsa' },
    passwordWords: ['maquis', 'castagna', 'muvra', 'granitu', 'mare', 'monte', 'filetta', 'altu', 'ventu', 'sole'],
    storagePrefix: 'occe-tdc:',
    dataUrl: 'data/corse/villages.json',
    bounds: [[8.45, 41.3], [9.65, 43.05]],
    maxBounds: [[6.5, 40.5], [11.5, 43.9]],
    communes: { codeRegion: '94', label: 'de Corse' },
    colors: { primary: '#0b5d7a', accent: '#c8553d' },
    remote: true,
  },
  'pays-basque': {
    id: 'pays-basque',
    name: 'Pays basque',
    mapTitle: 'La carte du Pays basque',
    gameTitle: 'Eskolen itzulia',
    subtitle: 'Le tour du Pays basque des écoles',
    occe: 'OCCE 64',
    adminLogin: 'admin_occe64',
    seat: 'Pyrénées-Atlantiques',
    language: { code: 'eu', name: 'basque', inLanguage: 'en basque (euskara)', docLabel: 'Euskaraz' },
    passwordWords: ['mendi', 'itsaso', 'etxe', 'ibai', 'zuhaitz', 'eguzki', 'haize', 'lore', 'harri', 'txori'],
    storagePrefix: 'occe-tdc:pays-basque:',
    dataUrl: 'data/pays-basque/villages.json',
    bounds: [[-1.82, 42.95], [-0.72, 43.6]],
    maxBounds: [[-3.6, 42.2], [1.0, 44.4]],
    communes: { codeDepartement: '64', label: 'des Pyrénées-Atlantiques' },
    colors: { primary: '#0f6b3a', accent: '#c8102e' },
    remote: false,
  },
  bretagne: {
    id: 'bretagne',
    name: 'Bretagne',
    mapTitle: 'La carte de Bretagne',
    gameTitle: 'Tro ar skolioù',
    subtitle: 'Le tour de Bretagne des écoles',
    occe: 'OCCE Bretagne',
    adminLogin: 'admin_occebzh',
    seat: 'Bretagne',
    language: { code: 'br', name: 'breton', inLanguage: 'en breton (brezhoneg)', docLabel: 'E brezhoneg' },
    passwordWords: ['mor', 'maen', 'koad', 'avel', 'heol', 'enez', 'stered', 'bag', 'menez', 'glav'],
    storagePrefix: 'occe-tdc:bretagne:',
    dataUrl: 'data/bretagne/villages.json',
    bounds: [[-5.2, 47.25], [-1.0, 48.9]],
    maxBounds: [[-7.5, 46.3], [1.2, 49.8]],
    communes: { codeRegion: '53', label: 'de Bretagne' },
    colors: { primary: '#1f2933', accent: '#2a6fb0' },
    remote: false,
  },
}

export const REGION_IDS = Object.keys(REGIONS) as RegionId[]
export const isRegionId = (s: string | undefined): s is RegionId => !!s && s in REGIONS

let active: Region = REGIONS.corse

/** Espace en cours. Fixé par RegionApp avant l'affichage de ses pages. */
export const region = (): Region => active
export const setActiveRegion = (r: Region) => {
  active = r
}

/** Pour les composants : l'espace ne change jamais pendant leur vie (l'application est remontée). */
export const useRegion = region
