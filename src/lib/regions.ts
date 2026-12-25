/**
 * Les espaces du jeu : un par territoire et par langue régionale.
 *
 * Chaque espace est cloisonné : écoles, fiches, progression et comptes de l'OCCE
 * sont rangés à part (préfixe de stockage dans le navigateur, colonne region_id
 * sur le serveur), avec ses propres villages fournis (public/data/<id>/villages.json).
 * Un nouvel espace est aussi à ajouter dans la table regions (supabase/1_schema.sql).
 */

export type RegionId = 'corse' | 'pays-basque' | 'bretagne' | 'alsace' | 'occitanie'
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
    /** « corse », « basque », « breton », « alsacien », « occitan ». */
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
  communes: { codeRegion?: string; codesDepartement?: string[]; label: string }
  /** Couleurs de l'espace (variables CSS). */
  colors: { primary: string; accent: string }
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
    communes: { codesDepartement: ['64'], label: 'des Pyrénées-Atlantiques' },
    colors: { primary: '#0f6b3a', accent: '#c8102e' },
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
  },
  alsace: {
    id: 'alsace',
    name: 'Alsace',
    mapTitle: "La carte d'Alsace",
    gameTitle: "D'Rundreis vun de Schuele",
    subtitle: "Le tour d'Alsace des écoles",
    occe: 'OCCE Alsace',
    adminLogin: 'admin_occealsace',
    seat: 'Alsace',
    language: { code: 'gsw', name: 'alsacien', inLanguage: 'en alsacien (Elsässisch)', docLabel: 'Uf Elsässisch' },
    passwordWords: ['storich', 'berri', 'wald', 'wasser', 'sunn', 'mond', 'blueme', 'vogel', 'matt', 'stern'],
    storagePrefix: 'occe-tdc:alsace:',
    dataUrl: 'data/alsace/villages.json',
    bounds: [[6.84, 47.42], [8.24, 49.08]],
    maxBounds: [[4.8, 46.4], [10.4, 50.1]],
    // l'Alsace n'est plus une région administrative : Bas-Rhin et Haut-Rhin
    communes: { codesDepartement: ['67', '68'], label: "d'Alsace" },
    colors: { primary: '#a3142a', accent: '#2f6b4a' },
  },
  occitanie: {
    id: 'occitanie',
    name: 'Occitanie',
    mapTitle: "La carte d'Occitanie",
    gameTitle: 'Lo torn de las escòlas',
    subtitle: "Le tour d'Occitanie des écoles",
    occe: 'OCCE Occitanie',
    adminLogin: 'admin_occeoccitanie',
    seat: 'Occitanie',
    language: { code: 'oc', name: 'occitan', inLanguage: "en occitan (lenga d'òc)", docLabel: 'En occitan' },
    passwordWords: ['solelh', 'montanha', 'riu', 'vent', 'flor', 'ostal', 'camin', 'pont', 'cigala', 'castel'],
    storagePrefix: 'occe-tdc:occitanie:',
    dataUrl: 'data/occitanie/villages.json',
    bounds: [[-0.33, 42.33], [4.85, 45.05]],
    maxBounds: [[-2.8, 41.0], [7.3, 46.4]],
    communes: { codeRegion: '76', label: "d'Occitanie" },
    colors: { primary: '#6b2150', accent: '#b45309' },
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
