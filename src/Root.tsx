import { useEffect, useState } from 'react'
import HomePage from './pages/HomePage'
import OcceApp from './OcceApp'
import RegionApp from './RegionApp'
import PrivacyPage from './pages/PrivacyPage'
import { REGIONS, isRegionId } from './lib/regions'

/** Pages de l'espace Corse d'avant les espaces (#/connexion…) : redirigées vers #/corse/… */
const LEGACY = ['connexion', 'inscription', 'village', 'ma-fiche', 'admin', 'super-admin', 'tableau-de-bord', 'a-propos', 'mot-de-passe-oublie', 'nouveau-mot-de-passe']

const firstSegment = () => window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]

/** Aiguillage : page d'accueil commune (#/), espace (#/corse/…, #/pays-basque/…, #/bretagne/…) ou espace OCCE (#/occe/…). */
export default function Root() {
  const [segment, setSegment] = useState(firstSegment)

  useEffect(() => {
    const update = () => setSegment(firstSegment())
    window.addEventListener('hashchange', update)
    window.addEventListener('popstate', update)
    return () => {
      window.removeEventListener('hashchange', update)
      window.removeEventListener('popstate', update)
    }
  }, [])

  if (segment === 'occe') return <OcceApp />
  if (segment === 'mentions-legales') return <PrivacyPage />
  if (isRegionId(segment)) return <RegionApp key={segment} region={REGIONS[segment]} />
  if (LEGACY.includes(segment)) {
    window.history.replaceState(null, '', `#/corse${window.location.hash.slice(1)}`)
    return <RegionApp key="corse" region={REGIONS.corse} />
  }
  if (segment) window.history.replaceState(null, '', '#/')
  return <HomePage />
}
