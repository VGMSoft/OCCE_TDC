import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { canSetPassword, setNewPassword } from '../lib/api'
import { useGame } from '../lib/game'

const MIN = 8

/** Choix du nouveau mot de passe, après un clic sur le lien reçu par e-mail. */
export default function NewPasswordPage() {
  const { logout } = useGame()
  const nav = useNavigate()
  const [p, setP] = useState('')
  const [again, setAgain] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  if (!canSetPassword())
    return (
      <div className="page narrow">
        <h1>Nouveau mot de passe</h1>
        <p>Pour changer de mot de passe, ouvrez le lien reçu par e-mail. S'il a déjà servi, <Link to="/mot-de-passe-oublie">demandez-en un nouveau</Link>.</p>
      </div>
    )

  const type = show ? 'text' : 'password'
  return (
    <div className="page narrow">
      <h1>Nouveau mot de passe</h1>
      <form
        className="form card"
        onSubmit={async (e) => {
          e.preventDefault()
          if (p !== again) return setErr('Les deux mots de passe sont différents.')
          setErr('')
          setBusy(true)
          try {
            const email = await setNewPassword(p)
            // une autre école était peut-être connectée sur cet appareil
            logout()
            nav('/connexion', { replace: true, state: { login: email, message: '✅ Mot de passe changé. Vous pouvez vous connecter.' } })
          } catch (x) {
            setErr((x as Error).message)
            setBusy(false)
          }
        }}
      >
        <label>Nouveau mot de passe ({MIN} caractères minimum)<input type={type} value={p} onChange={(e) => setP(e.target.value)} minLength={MIN} autoComplete="new-password" required /></label>
        <label>Confirmer le mot de passe<input type={type} value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" required /></label>
        <label className="check"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Afficher les mots de passe</label>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn big" disabled={busy}>Enregistrer</button>
      </form>
    </div>
  )
}
