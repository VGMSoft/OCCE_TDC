import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import OcceLogo from '../components/OcceLogo'
import { REMOTE } from '../lib/api'
import { useGame } from '../lib/game'
import { REGIONS } from '../lib/regions'
import { useVisibleRegions } from '../lib/useVisibleRegions'

/** Connexion à l'espace OCCE : seulement pour le super administrateur. */
export default function OcceLoginPage() {
  const { login, logout, ready, school } = useGame()
  const nav = useNavigate()
  const spaces = useVisibleRegions()
  const [l, setL] = useState('')
  const [p, setP] = useState('')
  const [err, setErr] = useState('')
  const [submitted, setSubmitted] = useState(false)

  if (ready && school?.superAdmin && !submitted) return <Navigate to="/comptes" replace />

  return (
    <div className="page narrow">
      <a className="btn outline other-space" href="#/">← Retour à l'accueil</a>
      <div className="login-head">
        <span className="occe-logo login-flag"><OcceLogo /></span>
        <div>
          <h1>Espace administrateur</h1>
        </div>
      </div>
      <form
        className="form card"
        onSubmit={async (e) => {
          e.preventDefault()
          setErr('')
          setSubmitted(true)
          // les autres comptes appartiennent à un espace : on ne les connecte pas ici
          if (!REMOTE && l.trim().toLowerCase() !== 'super_admin') return setErr('Cet espace est réservé au super administrateur. Les écoles et les admins OCCE se connectent dans leur espace.')
          try {
            const s = await login(l.trim(), p)
            if (s?.superAdmin) nav('/comptes', { replace: true })
            else {
              if (s) logout()
              setErr(s ? 'Cet espace est réservé au super administrateur.' : 'Identifiant ou mot de passe incorrect.')
            }
          } catch (x) {
            setErr((x as Error).message)
          }
        }}
      >
        <label>{REMOTE ? 'E-mail' : 'Identifiant'}<input value={l} onChange={(e) => setL(e.target.value)} autoComplete="username" required /></label>
        <label>Mot de passe<input type="password" value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" required /></label>
        {err && <p className="error">{err}</p>}
        <button className="btn big">Entrer</button>
      </form>
      <p className="muted">
        Les écoles et les admins OCCE se connectent dans leur espace{!!spaces?.length && ' : '}
        {spaces?.map((id, i) => <span key={id}>{i > 0 && ' · '}<a href={`#/${id}/connexion`}>{REGIONS[id].name}</a></span>)}.
      </p>
    </div>
  )
}
