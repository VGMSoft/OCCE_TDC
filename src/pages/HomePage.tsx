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
      <p className="home-occe"><a href="#/occe/connexion">Espace OCCE · super administration</a></p>
    </div>
  )
}
