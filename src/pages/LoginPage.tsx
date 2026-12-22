import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { REMOTE } from '../lib/api'
import { useGame } from '../lib/game'

export default function LoginPage() {
  const { login } = useGame()
  const nav = useNavigate()
  const loc = useLocation() as { state?: { from?: string; login?: string; message?: string } }
  const [l, setL] = useState(loc.state?.login ?? '')
  const [p, setP] = useState('')
  const [err, setErr] = useState('')

  return (
    <div className="page narrow">
      <h1>Connexion de l'école</h1>
      {loc.state?.message && <p className="card success" role="status">{loc.state.message}</p>}
      <form
        className="form card"
        onSubmit={async (e) => {
          e.preventDefault()
          setErr('')
          try {
            const s = await login(l, p)
            if (s) nav(s.superAdmin ? '/super-admin' : s.admin ? '/admin' : (loc.state?.from ?? '/'), { replace: true })
            else setErr('Identifiant ou mot de passe incorrect.')
          } catch (x) {
            setErr((x as Error).message)
          }
        }}
      >
        <label>{REMOTE ? "E-mail de l'école" : 'Identifiant'}<input value={l} onChange={(e) => setL(e.target.value)} autoComplete="username" required /></label>
        <label>Mot de passe<input type="password" value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" required /></label>
        {err && <p className="error">{err}</p>}
        <button className="btn big">Entrer sur la carte</button>
      </form>
      <p><Link to="/mot-de-passe-oublie">Mot de passe oublié ?</Link></p>
      <p>Pas encore inscrit ? <Link to="/inscription">Inscrire mon école comme « école lectrice »</Link></p>
      {!REMOTE && <p className="muted">Pour essayer : identifiant <code>demo</code>, mot de passe <code>demo</code>.</p>}
    </div>
  )
}
