import { useCallback, useEffect, useState } from 'react'
import { REMOTE, createAdmin, createPassword, getAdmins, requestPasswordReset, setAdminActive, type Credentials } from '../lib/api'
import type { School } from '../lib/types'

const codes = (c: Credentials) => `identifiant : ${c.login}, mot de passe : ${c.password}`

/** Gestion des comptes administrateurs de l'OCCE. */
export default function SuperAdminPage() {
  const [admins, setAdmins] = useState<School[] | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')

  const load = useCallback(async () => setAdmins(await getAdmins()), [])
  useEffect(() => { load().catch((e: Error) => setErr(e.message)) }, [load])

  /** Applique un changement, affiche son résultat, puis relit la liste. */
  const run = async (action: () => Promise<string | void>) => {
    setBusy(true)
    setErr('')
    setNote('')
    try {
      setNote((await action()) ?? '')
      await load()
    } catch (e) {
      setErr((e as Error).message)
    }
    setBusy(false)
    // le résultat s'affiche en haut, le formulaire est en bas
    window.scrollTo({ top: 0 })
  }

  const resetPassword = (a: School) => {
    const question = REMOTE
      ? `Envoyer un lien de changement de mot de passe à ${a.email} ?`
      : `Créer un nouveau mot de passe pour ${a.name} ? L'ancien ne fonctionnera plus.`
    if (!window.confirm(question)) return
    run(async () => {
      if (!REMOTE) return `${a.name} – à transmettre (affiché une seule fois) – ${codes(await createPassword(a))}`
      await requestPasswordReset(a.email)
      return `Lien envoyé à ${a.email}.`
    })
  }

  return (
    <div className="page">
      <h1>Super administration</h1>
      <p>Gérez ici les comptes administrateurs de l'OCCE. Les écoles se gèrent dans « Administration ».</p>
      {!REMOTE && <p className="notice">Mode navigateur : ces comptes n'existent que sur cet appareil.</p>}
      {note && <p className="notice" role="status">🔑 {note}</p>}
      {err && <p className="error" role="alert">{err}</p>}

      <h2>Administrateurs</h2>
      {!admins && !err && <p>Chargement…</p>}
      {admins?.length === 0 && <p className="muted">Aucun administrateur pour l'instant.</p>}
      <ul className="admin-list">
        {admins?.map((a) => (
          <li key={a.login} className={`card ${a.active === false ? 'inactive' : ''}`}>
            <div>
              <h2>{a.name}</h2>
              {!REMOTE && <p>Identifiant : <code>{a.login}</code></p>}
              {a.email && <p><a href={`mailto:${a.email}`}>{a.email}</a></p>}
              <p className="muted">Créé le {new Date(a.createdAt).toLocaleDateString('fr-FR')}</p>
            </div>
            <div className="admin-actions">
              <label className="check">
                <input type="checkbox" checked={a.active !== false} disabled={busy} onChange={(e) => { const active = e.target.checked; run(() => setAdminActive(a, active)) }} />
                Compte actif
              </label>
              <button className="link" disabled={busy} onClick={() => resetPassword(a)}>
                🔑 {REMOTE ? 'Envoyer un lien de mot de passe' : 'Nouveau mot de passe'}
              </button>
            </div>
          </li>
        ))}
      </ul>

      <h2>Ajouter un administrateur</h2>
      <form
        className="form card"
        onSubmit={(e) => {
          e.preventDefault()
          run(async () => {
            const c = await createAdmin(name.trim(), email)
            setName('')
            setEmail('')
            return `Compte créé – à transmettre (affiché une seule fois) – ${codes(c)}${c.confirmEmail ? '. Il faut d\'abord cliquer sur le lien reçu par e-mail.' : ''}`
          })
        }}
      >
        <label>Nom<input value={name} onChange={(e) => setName(e.target.value)} placeholder="ex. Marie Dupont" maxLength={200} required /></label>
        <label>E-mail<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <button className="btn big" disabled={busy}>Créer le compte</button>
      </form>
    </div>
  )
}
