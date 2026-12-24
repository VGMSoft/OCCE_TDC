import { useEffect, useState, type ReactNode } from 'react'
import { HashRouter, Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import { openOcceSpace } from './lib/api'
import { GameProvider, useGame } from './lib/game'
import OcceLogo from './components/OcceLogo'
import AllAccountsPage from './pages/AllAccountsPage'
import ChangePasswordPage from './pages/ChangePasswordPage'
import OcceLoginPage from './pages/OcceLoginPage'
import SettingsPage from './pages/SettingsPage'

/** En-tête neutre de l'espace OCCE : ni drapeau ni couleurs d'un espace. */
function OcceHeader() {
  const { school, logout } = useGame()
  const nav = useNavigate()
  return (
    <header className="topbar occe-bar">
      <div className="brand-wrap">
        <a href="#/" className="brand-home occe-logo" title="Page d'accueil (tous les espaces)"><OcceLogo title="OCCE" /></a>
        <NavLink to="/" className="brand">
          <span>
            <strong>Espace OCCE</strong>
            <small>Super administration · tous les espaces</small>
          </span>
        </NavLink>
      </div>
      {school?.superAdmin && (
        <nav>
          <NavLink to="/comptes">Tous les comptes</NavLink>
          <NavLink to="/parametres">Paramètres</NavLink>
          <NavLink to="/mot-de-passe">Mot de passe</NavLink>
          <span className="who">🛡️ {school.name}</span>
          <button className="btn ghost" onClick={() => { logout(); nav('/connexion') }}>Déconnexion</button>
        </nav>
      )}
    </header>
  )
}

function SuperAdminOnly({ children }: { children: ReactNode }) {
  const { ready, error, school } = useGame()
  if (error) return <div className="loading error" role="alert">{error}</div>
  if (!ready) return <div className="loading">Chargement…</div>
  if (!school?.superAdmin) return <Navigate to="/connexion" replace />
  return <>{children}</>
}

/** Espace OCCE neutre (#/occe/…), réservé au super administrateur. */
export default function OcceApp() {
  useState(() => openOcceSpace())
  useEffect(() => {
    const root = document.documentElement.style
    root.setProperty('--mer', '#4b5560')
    root.setProperty('--terre', '#8a939c')
    document.title = 'Espace OCCE – super administration'
    return () => {
      root.removeProperty('--mer')
      root.removeProperty('--terre')
    }
  }, [])
  return (
    <HashRouter basename="/occe">
      <GameProvider>
        <OcceHeader />
        <main>
          <Routes>
            <Route path="/connexion" element={<OcceLoginPage />} />
            <Route path="/comptes" element={<SuperAdminOnly><AllAccountsPage /></SuperAdminOnly>} />
            <Route path="/parametres" element={<SuperAdminOnly><SettingsPage /></SuperAdminOnly>} />
            <Route path="/mot-de-passe" element={<SuperAdminOnly><ChangePasswordPage /></SuperAdminOnly>} />
            <Route path="*" element={<Navigate to="/comptes" replace />} />
          </Routes>
        </main>
      </GameProvider>
    </HashRouter>
  )
}
