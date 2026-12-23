import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { REMOTE } from '../lib/api'
import { useGame } from '../lib/game'
import { useRegion } from '../lib/regions'
import Flag from '../components/Flag'

export default function LoginPage() {
  const { login, ready, school } = useGame()
  const nav = useNavigate()
  const loc = useLocation() as { state?: { from?: string; login?: string; message?: string } }
  const [l, setL] = useState(loc.state?.login ?? '')
  const [p, setP] = useState('')
  const [err, setErr] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const r = useRegion()

  // admin déjà connecté, venu du menu « Administration » de l'accueil : pas de mot de passe à retaper
  if (ready && school?.admin && !submitted) return <Navigate to="/admin" replace />

  return (
    <div className="page narrow">
      <a className="btn outline other-space" href="#/">← Choisir un autre espace</a>
      <div className="login-head">
        <Flag region={r.id} className="login-flag" />
        <div>
          <h1>Connexion · {r.name}</h1>
          <p className="muted"><span lang={r.language.code}>{r.gameTitle}</span> – {r.occe}</p>
        </div>
      </div>
      {loc.state?.message && <p className="card success" role="status">{loc.state.message}</p>}
      <form
        className="form card"
        onSubmit={async (e) => {
          e.preventDefault()
          setErr('')
          setSubmitted(true)
          try {
            const s = await login(l, p)
            if (s?.superAdmin) window.location.hash = '#/occe/comptes'
            else if (s) nav(s.admin ? '/admin' : (loc.state?.from ?? '/'), { replace: true })
            else setErr('Identifiant ou mot de passe incorrect.')
          } catch (x) {
            setErr((x as Error).message)
          }
        }}
      >
        <label>{REMOTE ? "E-mail de l'école" : 'Identifiant'}<input value={l} onChange={(e) => setL(e.target.value)} autoComplete="username" required /></label>
        <label>Mot de passe<input type="password" value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" required /></label>
        {err && <p className="error" role="alert">{err}</p>}
        <div className="login-actions">
          <Link className="btn big outline" to="/inscription">S'inscrire</Link>
          <button className="btn big">Se connecter</button>
        </div>
        <Link className="forgot" to="/mot-de-passe-oublie">Mot de passe oublié ?</Link>
      </form>
    </div>
  )
}
