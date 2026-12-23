import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { REMOTE, isPlayable } from '../lib/api'
import { useGame } from '../lib/game'
import { useRegion } from '../lib/regions'
import Flag from './Flag'

export default function Header() {
  const { school, villages, progress, logout } = useGame()
  const nav = useNavigate()
  const { pathname } = useLocation()
  const r = useRegion()
  const playable = villages.filter(isPlayable)
  const done = playable.filter((v) => progress.completed[v.id]).length
  return (
    <header className="topbar">
      <div className="brand-wrap">
        <a href="#/" className="brand-home" title="Tous les espaces (Corse, Pays basque, Bretagne)">
          <Flag region={r.id} className="brand-flag" />
        </a>
        <NavLink to="/" className="brand">
          <span>
            <strong lang={r.language.code}>{r.gameTitle}</strong>
            <small>{r.subtitle} · {r.occe}</small>
          </span>
        </NavLink>
      </div>
      <nav>
        {school ? (
          <>
            <NavLink to="/" end>Carte</NavLink>
            {school.admin && <NavLink to="/admin">Administration</NavLink>}
            {school.superAdmin && <a href="#/occe/comptes" title="Super administration, tous les espaces">Espace OCCE</a>}
            {!school.demo && !school.admin && <NavLink to="/ma-fiche">Ma fiche</NavLink>}
            <NavLink to="/tableau-de-bord">Tableau de bord</NavLink>
            <NavLink to="/a-propos">Le jeu</NavLink>
            <span className="who" title={`Identifiant : ${REMOTE ? school.email : school.login}`}>
              {school.admin ? '🛡️' : '🏫'} {school.name}{!school.admin && <> · <b>{done}/{playable.length}</b> villages</>}
            </span>
            <button className="btn ghost" onClick={() => { logout(); nav('/connexion') }}>Déconnexion</button>
          </>
        ) : (
          <>
            <NavLink to="/a-propos">Le jeu</NavLink>
            {/* la page de connexion a déjà ses boutons « S'inscrire » et « Se connecter » */}
            {pathname !== '/connexion' && <NavLink to="/connexion">Connexion</NavLink>}
          </>
        )}
      </nav>
    </header>
  )
}
