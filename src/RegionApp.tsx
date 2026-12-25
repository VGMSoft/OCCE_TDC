import { useEffect, useState } from 'react'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { openRegion } from './lib/api'
import type { Region } from './lib/regions'

/**
 * Un espace (Corse, Pays basque, Bretagne, Alsace, Occitanie) : son propre routeur sous #/<id>/…
 * Il est remonté à chaque changement d'espace (key), ce qui recharge
 * entièrement l'état : rien ne passe d'un espace à l'autre.
 */
export default function RegionApp({ region }: { region: Region }) {
  // ouvre l'espace avant le premier affichage des pages
  useState(() => openRegion(region))
  useEffect(() => {
    const root = document.documentElement.style
    root.setProperty('--mer', region.colors.primary)
    root.setProperty('--terre', region.colors.accent)
    document.title = `${region.subtitle} – ${region.occe}`
    return () => {
      root.removeProperty('--mer')
      root.removeProperty('--terre')
    }
  }, [region])
  return (
    <HashRouter basename={`/${region.id}`}>
      <App />
    </HashRouter>
  )
}
