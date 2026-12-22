import { useState } from 'react'
import { Link } from 'react-router-dom'
import { REMOTE, linkExpired, requestPasswordReset } from '../lib/api'

/** Demande d'un lien de réinitialisation par e-mail. */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(linkExpired() ? "Ce lien n'est plus valable. Demandez-en un nouveau ci-dessous." : '')

  return (
    <div className="page narrow">
      <h1>Mot de passe oublié</h1>
      {!REMOTE ? (
        <div className="card">
          <p>Demandez un nouveau mot de passe à l'<b>OCCE</b> : il peut en créer un depuis la page Administration.</p>
          <p className="muted">Le site ne peut pas encore envoyer d'e-mail : les comptes sont enregistrés uniquement sur cet appareil.</p>
        </div>
      ) : sent ? (
        <div className="card success" role="status">
          <p>📧 Si une école est inscrite avec l'adresse <b>{email.trim()}</b>, elle va recevoir un lien pour choisir un nouveau mot de passe.</p>
          <p>Rien reçu après quelques minutes ? Regardez dans les courriers indésirables, puis contactez l'OCCE.</p>
        </div>
      ) : (
        <form
          className="form card"
          onSubmit={async (e) => {
            e.preventDefault()
            setErr('')
            setBusy(true)
            try {
              await requestPasswordReset(email)
              setSent(true)
            } catch (x) {
              setErr((x as Error).message)
            }
            setBusy(false)
          }}
        >
          <label>E-mail de l'école<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required /></label>
          {err && <p className="error" role="alert">{err}</p>}
          <button className="btn big" disabled={busy}>Recevoir un lien</button>
        </form>
      )}
      <p><Link to="/connexion">← Retour à la connexion</Link></p>
    </div>
  )
}
