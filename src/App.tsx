import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useEffect, type ReactNode } from 'react'
import { GameProvider, useGame } from './lib/game'
import Header from './components/Header'
import LoginPage from './pages/LoginPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import NewPasswordPage from './pages/NewPasswordPage'
import RegisterPage from './pages/RegisterPage'
import MapPage from './pages/MapPage'
import VillagePage from './pages/VillagePage'
import MyVillagePage from './pages/MyVillagePage'
import AdminPage from './pages/AdminPage'
import DashboardPage from './pages/DashboardPage'
import AboutPage from './pages/AboutPage'
import ChangePasswordPage from './pages/ChangePasswordPage'

function Protected({ children, admin }: { children: ReactNode; admin?: boolean }) {
  const { ready, error, school } = useGame()
  const loc = useLocation()
  if (error) return <div className="loading error" role="alert">{error}</div>
  if (!ready) return <div className="loading">Chargement…</div>
  if (!school) return <Navigate to="/connexion" state={{ from: loc.pathname }} replace />
  if (admin && !school.admin) return <Navigate to="/" replace />
  return <>{children}</>
}

/** La super administration a son propre espace, neutre : #/occe/… */
function ToOcceSpace() {
  useEffect(() => { window.location.hash = '#/occe/comptes' }, [])
  return null
}

export default function App() {
  return (
    <GameProvider>
      <Header />
      <main>
        <Routes>
          <Route path="/" element={<Protected><MapPage /></Protected>} />
          <Route path="/village/:id" element={<Protected><VillagePage /></Protected>} />
          <Route path="/ma-fiche" element={<Protected><MyVillagePage /></Protected>} />
          <Route path="/admin" element={<Protected admin><AdminPage /></Protected>} />
          <Route path="/super-admin" element={<ToOcceSpace />} />
          <Route path="/comptes" element={<ToOcceSpace />} />
          <Route path="/tableau-de-bord" element={<Protected><DashboardPage /></Protected>} />
          <Route path="/mot-de-passe" element={<Protected><ChangePasswordPage /></Protected>} />
          <Route path="/connexion" element={<LoginPage />} />
          <Route path="/mot-de-passe-oublie" element={<ForgotPasswordPage />} />
          <Route path="/nouveau-mot-de-passe" element={<NewPasswordPage />} />
          <Route path="/inscription" element={<RegisterPage />} />
          <Route path="/a-propos" element={<AboutPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </GameProvider>
  )
}
