import { useState } from 'react'
import { changeMyPassword } from '../lib/api'
import { useGame } from '../lib/game'

const MIN = 8

/** Changement de mot de passe par le compte connecté (école, admin OCCE ou super administrateur). */
export default function ChangePasswordPage() {
  const { school } = useGame()
  const [old, setOld] = useState('')
  const [p, setP] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(false)

  if (school?.demo) return <div className="page narrow"><h1>Mot de passe</h1><p>Le mot de passe du compte de démonstration ne se change pas.</p></div>
  return (
    <div className="page narrow">
      <h1>Changer mon mot de passe</h1>
      {done ? (
        <p className="card success" role="status">✅ Mot de passe changé. Il sera demandé à la prochaine connexion.</p>
      ) : (
        <form
          className="form card"
          onSubmit={async (e) => {
            e.preventDefault()
            if (p !== again) return setErr('Les deux nouveaux mots de passe sont différents.')
            setErr('')
            setBusy(true)
            try {
              await changeMyPassword(old, p)
              setDone(true)
            } catch (x) {
              setErr((x as Error).message)
            }
            setBusy(false)
          }}
        >
          <label>Mot de passe actuel<input type="password" value={old} onChange={(e) => setOld(e.target.value)} autoComplete="current-password" required /></label>
          <label>Nouveau mot de passe ({MIN} caractères minimum)<input type="password" value={p} onChange={(e) => setP(e.target.value)} minLength={MIN} autoComplete="new-password" required /></label>
          <label>Confirmer le nouveau mot de passe<input type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" required /></label>
          {err && <p className="error" role="alert">{err}</p>}
          <button className="btn big" disabled={busy}>Enregistrer</button>
        </form>
      )}
    </div>
  )
}
