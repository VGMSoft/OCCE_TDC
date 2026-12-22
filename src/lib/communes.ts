/**
 * Recherche des communes de Corse dans le référentiel officiel (codes Insee),
 * via l'API publique de l'État : https://geo.api.gouv.fr (gratuite, sans clé).
 */
import type { Commune } from './types'

const API = 'https://geo.api.gouv.fr/communes'
/** Code Insee de la région Corse. */
const CORSE = '94'

type Point = { coordinates: [number, number] }
interface ApiCommune {
  nom: string
  code: string
  codesPostaux?: string[]
  centre?: Point
  mairie?: Point
}

export async function searchCommunes(text: string, signal?: AbortSignal): Promise<Commune[]> {
  const params = new URLSearchParams({
    nom: text.trim(),
    codeRegion: CORSE,
    fields: 'nom,code,codesPostaux,centre,mairie',
    boost: 'population',
    limit: '8',
  })
  const r = await fetch(`${API}?${params}`, { signal })
  if (!r.ok) throw new Error('Service des communes indisponible')
  const list = (await r.json()) as ApiCommune[]
  return list.flatMap((c) => {
    // La mairie est au cœur du village ; le centre géométrique d'une grande
    // commune corse peut tomber en pleine montagne.
    const coords = (c.mairie ?? c.centre)?.coordinates
    return coords ? [{ code: c.code, name: c.nom, postcode: c.codesPostaux?.[0] ?? '', coords }] : []
  })
}
