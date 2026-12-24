import { useEffect, useRef } from 'react'
import Flag from '../components/Flag'
import OcceLogo from '../components/OcceLogo'
import { REGIONS, type RegionId } from '../lib/regions'
import { useVisibleRegions } from '../lib/useVisibleRegions'

/** Menu « Administration » : espace OCCE (super admin) et administration de chaque espace affiché. */
function AdminMenu({ spaces }: { spaces: RegionId[] }) {
  const menu = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const close = (e: Event) => {
      const d = menu.current
      if (d?.open && (e.type === 'keydown' ? (e as KeyboardEvent).key === 'Escape' : !d.contains(e.target as Node))) d.open = false
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [])
  return (
    <details className="home-admin" ref={menu}>
      <summary>Administration</summary>
      <ul>
        <li><a href="#/occe/connexion"><span className="occe-logo mini-logo"><OcceLogo /></span><span><b>Espace administrateur</b><small>Administration globale</small></span></a></li>
        {spaces.map((id) => (
          <li key={id}>
            <a href={`#/${id}/connexion`}>
              <Flag region={id} className="mini-flag" />
              <span><b>{REGIONS[id].occe}</b><small>Administration · {REGIONS[id].name}</small></span>
            </a>
          </li>
        ))}
      </ul>
    </details>
  )
}

/** Page d'accueil commune : un drapeau par espace, qui mène à sa page de connexion. */
export default function HomePage() {
  const spaces = useVisibleRegions()
  useEffect(() => {
    document.title = 'Le tour des écoles – OCCE'
  }, [])
  return (
    <div className="home">
      <AdminMenu spaces={spaces ?? []} />
      <header className="home-head">
        <p className="home-kicker">OCCE · jeu sérieux coopératif</p>
        <h1>Le tour des écoles</h1>
        <p>Découvrez les villages, leur histoire et leur langue régionale, d'école en école.</p>
      </header>
      <p className="home-choose">{!spaces ? 'Chargement…' : spaces.length ? 'Choisissez votre espace' : "Aucun espace n'est ouvert pour le moment"}</p>
      <ul className="home-flags">
        {spaces?.map((id) => {
          const r = REGIONS[id]
          return (
            <li key={id}>
              <a className="flag-card" href={`#/${id}/connexion`} style={{ '--accent': r.colors.accent } as React.CSSProperties}>
                <Flag region={id} className="flag" />
                <span className="flag-text">
                  <span className="flag-name">{r.name}</span>
                  <span className="flag-title"><i lang={r.language.code}>{r.gameTitle}</i> · {r.occe}</span>
                </span>
                <span className="flag-go" aria-hidden="true">Entrer →</span>
              </a>
            </li>
          )
        })}
      </ul>
      <p className="home-foot">Chaque espace a ses écoles, sa carte, sa langue et son équipe OCCE.<br /><a href="#/mentions-legales">Mentions légales et données personnelles</a></p>
    </div>
  )
}
