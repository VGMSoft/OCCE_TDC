import { useCallback, useEffect, useState } from 'react'
import ActionMenu from '../components/ActionMenu'
import { REMOTE, createAdmin, createPassword, deleteAdmin, getAdmins, requestPasswordReset, setAdminActive, setAdminEmail, type Credentials } from '../lib/api'
import type { School } from '../lib/types'

const codes = (c: Credentials) => `identifiant : ${c.login}, mot de passe : ${c.password}`

/** Gestion des comptes administrateurs de l'OCCE. */
export default function SuperAdminPage() {
  const [admins, setAdmins] = useState<School[] | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  /** Administrateur dont l'e-mail est en cours de modification. */
  const [editing, setEditing] = useState<{ login: string; email: string } | null>(null)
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
      if (!REMOTE) return `🔑 ${a.name} – à transmettre (affiché une seule fois) – ${codes(await createPassword(a))}`
      await requestPasswordReset(a.email)
      return `🔑 Lien envoyé à ${a.email}.`
    })
  }

  const saveEmail = (a: School, newEmail: string) =>
    run(async () => {
      await setAdminEmail(a, newEmail)
      setEditing(null)
      return `E-mail de ${a.name} modifié.${REMOTE ? ` Il se connecte désormais avec ${newEmail.trim().toLowerCase()}, sans changer de mot de passe.` : ''}`
    })

  const remove = (a: School) => {
    if (!window.confirm(`Supprimer définitivement le compte de ${a.name} ? Pour un retrait temporaire, décochez plutôt « Compte actif ».`)) return
    run(async () => {
      await deleteAdmin(a)
      return `Compte de ${a.name} supprimé.`
    })
  }

  return (
    <div className="page">
      <h1>Super administration</h1>
      <p>Gérez ici les comptes administrateurs de l'OCCE. Les écoles se gèrent dans « Administration ».</p>
      {!REMOTE && <p className="notice">Mode navigateur : ces comptes n'existent que sur cet appareil.</p>}
      {note && <p className="notice" role="status">{note}</p>}
      {err && <p className="error" role="alert">{err}</p>}

      <h2>Administrateurs</h2>
      {!admins && !err && <p>Chargement…</p>}
      {admins?.length === 0 && <p className="muted">Aucun administrateur pour l'instant.</p>}
      <ul className="admin-list with-menu">
        {admins?.map((a) => (
          <li key={a.login} className={`card ${a.active === false ? 'inactive' : ''}`}>
            <div>
              <h2>{a.name}</h2>
              {!REMOTE && <p>Identifiant : <code>{a.login}</code></p>}
              {editing?.login === a.login ? (
                <form className="form email-form" onSubmit={(e) => { e.preventDefault(); saveEmail(a, editing.email) }}>
                  <label>Nouvel e-mail<input type="email" value={editing.email} onChange={(e) => setEditing({ login: a.login, email: e.target.value })} autoFocus required /></label>
                  <div>
                    <button className="btn secondary" disabled={busy}>Enregistrer</button>
                    <button type="button" className="link" onClick={() => setEditing(null)}>Annuler</button>
                  </div>
                </form>
              ) : (
                a.email && <p><a href={`mailto:${a.email}`}>{a.email}</a></p>
              )}
              <p className="muted">Créé le {new Date(a.createdAt).toLocaleDateString('fr-FR')}</p>
            </div>
            <ActionMenu
              label={`Actions pour ${a.name}`}
              disabled={busy}
              actions={[
                { label: "Modifier l'e-mail", onSelect: () => setEditing({ login: a.login, email: a.email }) },
                { label: 'Supprimer le compte', danger: true, onSelect: () => remove(a) },
              ]}
            />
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
            return `🔑 Compte créé – à transmettre (affiché une seule fois) – ${codes(c)}${c.confirmEmail ? '. Il faut d\'abord cliquer sur le lien reçu par e-mail.' : ''}`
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
