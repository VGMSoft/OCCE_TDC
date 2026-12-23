import { useEffect, useRef } from 'react'
import Flag from '../components/Flag'
import OcceLogo from '../components/OcceLogo'
import { REGIONS, REGION_IDS } from '../lib/regions'

/** Menu « Administration » : espace OCCE (super admin) et administration de chaque espace. */
function AdminMenu() {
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
        <li><a href="#/occe/connexion"><span className="occe-logo mini-logo"><OcceLogo /></span><span><b>Espace OCCE</b><small>Super administration · tous les espaces</small></span></a></li>
        {REGION_IDS.map((id) => (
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
  useEffect(() => {
    document.title = 'Le tour des écoles – OCCE'
  }, [])
  return (
    <div className="home">
      <AdminMenu />
      <header className="home-head">
        <p className="home-kicker">OCCE · jeu sérieux coopératif</p>
        <h1>Le tour des écoles</h1>
        <p>Découvrez les villages, leur histoire et leur langue régionale, d'école en école.</p>
      </header>
      <p className="home-choose">Choisissez votre espace</p>
      <ul className="home-flags">
        {REGION_IDS.map((id) => {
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
      <p className="home-foot">Chaque espace a ses écoles, sa carte, sa langue et son équipe OCCE.</p>
    </div>
  )
}
