import { NavLink, useNavigate } from 'react-router-dom'
import { useGame } from '../lib/game'

export default function Header() {
  const { school, villages, progress, logout } = useGame()
  const nav = useNavigate()
  const done = Object.keys(progress.completed).length
  return (
    <header className="topbar">
      <NavLink to="/" className="brand">
        <span className="brand-pin">📍</span>
        <span>
          <strong>U giru di e scole</strong>
          <small>Le tour de Corse des écoles · OCCE 2A</small>
        </span>
      </NavLink>
      <nav>
        {school ? (
          <>
            <NavLink to="/" end>Carte</NavLink>
            <NavLink to="/tableau-de-bord">Tableau de bord</NavLink>
            <NavLink to="/a-propos">Le jeu</NavLink>
            <span className="who" title={`Identifiant : ${school.login}`}>
              🏫 {school.name} · <b>{done}/{villages.length}</b> villages
            </span>
            <button className="btn ghost" onClick={() => { logout(); nav('/connexion') }}>Déconnexion</button>
          </>
        ) : (
          <>
            <NavLink to="/a-propos">Le jeu</NavLink>
            <NavLink to="/connexion">Connexion</NavLink>
            <NavLink to="/inscription">Inscription</NavLink>
          </>
        )}
      </nav>
    </header>
  )
}
