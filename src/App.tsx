import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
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
import SuperAdminPage from './pages/SuperAdminPage'
import AllAccountsPage from './pages/AllAccountsPage'
import DashboardPage from './pages/DashboardPage'
import AboutPage from './pages/AboutPage'

function Protected({ children, admin, superAdmin }: { children: ReactNode; admin?: boolean; superAdmin?: boolean }) {
  const { ready, error, school } = useGame()
  const loc = useLocation()
  if (error) return <div className="loading error" role="alert">{error}</div>
  if (!ready) return <div className="loading">Chargement…</div>
  if (!school) return <Navigate to="/connexion" state={{ from: loc.pathname }} replace />
  if ((admin && !school.admin) || (superAdmin && !school.superAdmin)) return <Navigate to="/" replace />
  return <>{children}</>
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
          <Route path="/super-admin" element={<Protected superAdmin><SuperAdminPage /></Protected>} />
          <Route path="/comptes" element={<Protected superAdmin><AllAccountsPage /></Protected>} />
          <Route path="/tableau-de-bord" element={<Protected><DashboardPage /></Protected>} />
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
