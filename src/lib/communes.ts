/**
 * Recherche des communes de l'espace en cours dans le référentiel officiel (codes Insee),
 * via l'API publique de l'État : https://geo.api.gouv.fr (gratuite, sans clé).
 */
import { region } from './regions'
import type { Commune } from './types'

const API = 'https://geo.api.gouv.fr/communes'

/** Nombre de communes proposées. */
const MAX = 8

type Point = { coordinates: [number, number] }
interface ApiCommune {
  nom: string
  code: string
  codesPostaux?: string[]
  centre?: Point
  mairie?: Point
  _score?: number
}

export async function searchCommunes(text: string, signal?: AbortSignal): Promise<Commune[]> {
  const { codeRegion, codesDepartement } = region().communes
  // le service n'accepte qu'un département par recherche : une requête par département
  const zones: Record<string, string>[] = codesDepartement ? codesDepartement.map((codeDepartement) => ({ codeDepartement })) : codeRegion ? [{ codeRegion }] : [{}]
  const lists = await Promise.all(
    zones.map(async (zone) => {
      const params = new URLSearchParams({
        nom: text.trim(),
        ...zone,
        fields: 'nom,code,codesPostaux,centre,mairie',
        boost: 'population',
        limit: String(MAX),
      })
      const r = await fetch(`${API}?${params}`, { signal })
      if (!r.ok) throw new Error('Service des communes indisponible')
      return (await r.json()) as ApiCommune[]
    }),
  )
  const best = lists.flat().sort((a, b) => (b._score ?? 0) - (a._score ?? 0)).slice(0, MAX)
  return best.flatMap((c) => {
    // La mairie est au cœur du village ; le centre géométrique d'une grande
    // commune de montagne peut tomber en pleine montagne.
    const coords = (c.mairie ?? c.centre)?.coordinates
    return coords ? [{ code: c.code, name: c.nom, postcode: c.codesPostaux?.[0] ?? '', coords }] : []
  })
}
