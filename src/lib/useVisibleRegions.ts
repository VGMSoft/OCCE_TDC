import { useEffect, useState } from 'react'
import { getVisibleRegions } from './api'
import { REGION_IDS, type RegionId } from './regions'

/**
 * Espaces affichés sur l'accueil ; null pendant la lecture. Si le serveur ne répond pas,
 * tous sont proposés : mieux vaut un espace de trop qu'un accueil vide.
 */
export function useVisibleRegions(): RegionId[] | null {
  const [ids, setIds] = useState<RegionId[] | null>(null)
  useEffect(() => { getVisibleRegions().catch(() => REGION_IDS).then(setIds) }, [])
  return ids
}
