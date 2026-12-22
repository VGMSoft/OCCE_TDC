import { NavLink, useNavigate } from 'react-router-dom'
import { REMOTE, isPlayable } from '../lib/api'
import { useGame } from '../lib/game'

export default function Header() {
  const { school, villages, progress, logout } = useGame()
  const nav = useNavigate()
  const playable = villages.filter(isPlayable)
  const done = playable.filter((v) => progress.completed[v.id]).length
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
            {school.admin && <NavLink to="/admin">Administration</NavLink>}
            {school.superAdmin && <NavLink to="/super-admin">Super admin</NavLink>}
            {!school.demo && !school.admin && <NavLink to="/ma-fiche">Ma fiche</NavLink>}
            <NavLink to="/tableau-de-bord">Tableau de bord</NavLink>
            <NavLink to="/a-propos">Le jeu</NavLink>
            <span className="who" title={`Identifiant : ${REMOTE ? school.email : school.login}`}>
              🏫 {school.name} · <b>{done}/{playable.length}</b> villages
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
