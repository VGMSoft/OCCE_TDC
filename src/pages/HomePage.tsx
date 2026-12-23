import { useEffect } from 'react'
import Flag from '../components/Flag'
import { REGIONS, REGION_IDS } from '../lib/regions'

/** Page d'accueil commune : un drapeau par espace, qui mène à sa page de connexion. */
export default function HomePage() {
  useEffect(() => {
    document.title = 'Le tour des écoles – OCCE'
  }, [])
  return (
    <div className="home">
      <header className="home-head">
        <h1>Le tour des écoles</h1>
        <p>Un jeu sérieux coopératif de l'OCCE pour découvrir les villages, l'histoire et les langues régionales, d'école en école.</p>
      </header>
      <ul className="home-flags">
        {REGION_IDS.map((id) => {
          const r = REGIONS[id]
          return (
            <li key={id}>
              <a className="flag-card" href={`#/${id}/connexion`} style={{ '--accent': r.colors.accent } as React.CSSProperties}>
                <Flag region={id} className="flag" />
                <span className="flag-name">{r.name}</span>
                <span className="flag-title" lang={r.language.code}>{r.gameTitle}</span>
                <span className="muted">{r.occe}</span>
                <span className="btn">Entrer →</span>
              </a>
            </li>
          )
        })}
      </ul>
      <p className="muted center">Chaque espace a ses écoles, sa carte, sa langue et son équipe OCCE.</p>
    </div>
  )
}
