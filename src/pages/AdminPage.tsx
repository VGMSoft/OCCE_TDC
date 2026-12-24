import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ActionMenu from '../components/ActionMenu'
import EmailForm from '../components/EmailForm'
import SchoolInfoForm from '../components/SchoolInfoForm'
import { isDemoSchool, REMOTE, createPassword, deleteAccount, getAdminRows, missingParts, requestPasswordReset, setAccountEmail, setSchoolInfo, setSchoolRights, setShowDemo, setVillageApproved, type AdminRow } from '../lib/api'
import { useGame } from '../lib/game'
import type { School } from '../lib/types'
import { region } from '../lib/regions'

type Filter = 'toutes' | 'auteur' | 'lectrice' | 'demo' | 'inactive' | 'a-valider'

const isActive = (s: School) => s.active !== false
const toApprove = ({ school, village }: AdminRow) =>
  REMOTE && isActive(school) && school.role === 'auteur' && !!village && !village.approved && !missingParts(village).length

const FILTERS: Record<Filter, { label: string; test: (r: AdminRow) => boolean }> = {
  toutes: { label: 'Toutes', test: () => true },
  auteur: { label: 'Auteurs', test: (r) => r.school.role === 'auteur' && !isDemoSchool(r.school) },
  lectrice: { label: 'Lectrices', test: (r) => r.school.role === 'lectrice' && !isDemoSchool(r.school) },
  demo: { label: 'Écoles démo', test: (r) => isDemoSchool(r.school) },
  inactive: { label: 'Inactives', test: (r) => !isActive(r.school) },
  'a-valider': { label: 'Fiches à valider', test: toApprove },
}

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export default function AdminPage() {
  const { refresh, school: me, settings } = useGame()
  const nav = useNavigate()
  const [rows, setRows] = useState<AdminRow[] | null>(null)
  const [filter, setFilter] = useState<Filter>('toutes')
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  /** École dont l'e-mail est en cours de modification. */
  const [editing, setEditing] = useState('')
  /** École dont le nom et le référent sont en cours de modification. */
  const [editingInfo, setEditingInfo] = useState('')
  /** Résultat de la dernière action du menu, affiché sur la carte de l'école. */
  const [note, setNote] = useState<{ login: string; text: string } | null>(null)

  const load = useCallback(async () => setRows(await getAdminRows()), [])
  useEffect(() => { load().catch((e: Error) => setErr(e.message)) }, [load])

  /** Applique un changement, puis relit les données pour afficher l'état réel. */
  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setErr('')
    try {
      await action()
      await Promise.all([load(), refresh()])
    } catch (e) {
      setErr((e as Error).message)
    }
    setBusy(false)
  }

  const resetPassword = (s: School) => {
    const question = REMOTE
      ? `Envoyer un lien de changement de mot de passe à ${s.email} ?`
      : `Créer un nouveau mot de passe pour ${s.name} ? L'ancien ne fonctionnera plus.`
    if (!window.confirm(question)) return
    setNote(null)
    run(async () => {
      if (REMOTE) {
        await requestPasswordReset(s.email)
        setNote({ login: s.login, text: `🔑 Lien envoyé à ${s.email}.` })
      } else {
        const c = await createPassword(s)
        setNote({ login: s.login, text: `🔑 À transmettre à l'école (affiché une seule fois) – identifiant : ${c.login}, mot de passe : ${c.password}` })
      }
    })
  }

  const saveEmail = (s: School, email: string) => {
    setNote(null)
    run(async () => {
      await setAccountEmail(s, email)
      setEditing('')
      setNote({ login: s.login, text: `E-mail modifié.${REMOTE ? ` L'école se connecte désormais avec ${email.toLowerCase()}, sans changer de mot de passe.` : ''}` })
    })
  }

  const saveInfo = (s: School, info: { name: string; teacher: string }) => {
    setNote(null)
    run(async () => {
      await setSchoolInfo(s, info)
      setEditingInfo('')
      setNote({ login: s.login, text: 'Nom et référent modifiés.' })
    })
  }

  const toggleActive = (s: School) => {
    const active = !isActive(s)
    setNote(null)
    run(async () => {
      await setSchoolRights(s, { role: s.role, active })
      setNote({ login: s.login, text: active ? 'Compte réactivé.' : 'Compte désactivé : il ne peut plus se connecter.' })
    })
  }

  const toggleApproved = (s: School, village: NonNullable<AdminRow['village']>) => {
    const approved = !village.approved
    setNote(null)
    run(async () => {
      await setVillageApproved(village.id, approved)
      setNote({ login: s.login, text: approved ? 'Fiche validée.' : "Validation retirée : la fiche n'est plus visible des autres écoles." })
    })
  }

  const remove = (s: School) => {
    const question = s.demo
      ? `Supprimer l'école démo ${s.name} ? Son village disparaît de la carte. Le super administrateur peut la rétablir dans Paramètres.`
      : `Supprimer définitivement ${s.name}, sa fiche, ses fichiers et sa progression ? Pour un retrait temporaire, désactivez plutôt le compte.`
    if (window.confirm(question))
      run(() => deleteAccount(s))
  }

  if (!rows) return <div className="page"><h1>Administration {region().occe}</h1>{err ? <p className="error" role="alert">{err}</p> : <p>Chargement…</p>}</div>

  const shown = rows.filter(
    (r) => FILTERS[filter].test(r) && plain(`${r.school.name} ${r.school.commune} ${r.school.teacher} ${r.school.email}`).includes(plain(search.trim())),
  )

  return (
    <div className="page">
      <h1>Administration {region().occe}</h1>
      {!REMOTE && <p className="notice">Mode navigateur : seules les écoles inscrites sur cet appareil apparaissent ici.</p>}
      <section className="card settings">
        <h2>Paramètres de l'espace</h2>
        <label className="check">
          <input
            type="checkbox"
            checked={settings.showDemo}
            disabled={busy}
            aria-describedby="demo-hint"
            onChange={(e) => {
              const show = e.target.checked
              if (!show && filter === 'demo') setFilter('toutes')
              run(() => setShowDemo(show))
            }}
          />
          Afficher les écoles démo
        </label>
        <p id="demo-hint" className="hint">
          Décochée, cette case masque les écoles démo et leurs villages pour tout l'espace : carte, tableau de bord et administration. Rien n'est supprimé.
        </p>
      </section>
      <div className="form">
        <label>Rechercher une école<input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nom, commune, référent…" /></label>
      </div>
      <div className="filters" role="group" aria-label="Filtrer les écoles">
        {(Object.keys(FILTERS) as Filter[]).filter((k) => (REMOTE || k !== 'a-valider') && (settings.showDemo || k !== 'demo')).map((k) => (
          <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>
            {FILTERS[k].label} ({rows.filter(FILTERS[k].test).length})
          </button>
        ))}
      </div>
      {err && <p className="error" role="alert">{err}</p>}
      {!shown.length && <p className="muted">Aucune école ne correspond.</p>}

      <ul className="admin-list with-menu">
        {shown.map((r) => {
          const { school: s, village, completed } = r
          const missing = village ? missingParts(village) : []
          const actions = [
            ...(village ? [{ label: 'Voir la fiche', onSelect: () => nav(`/village/${village.id}`) }] : []),
            ...(REMOTE && village && !s.sample ? [{ label: village.approved ? 'Retirer la validation de la fiche' : 'Valider la fiche', onSelect: () => toggleApproved(s, village) }] : []),
            ...(s.demo ? [] : [
              { label: REMOTE ? 'Envoyer un lien de mot de passe' : 'Nouveau mot de passe', onSelect: () => resetPassword(s) },
              { label: "Modifier l'e-mail", onSelect: () => setEditing(s.login) },
              { label: 'Modifier le nom et le référent', onSelect: () => setEditingInfo(s.login) },
            ]),
            ...(s.sample ? [] : [{ label: isActive(s) ? 'Désactiver le compte' : 'Réactiver le compte', onSelect: () => toggleActive(s) }]),
            ...(me?.superAdmin ? [{ label: s.demo ? "Supprimer l'école démo" : "Supprimer l'école", danger: true, onSelect: () => remove(s) }] : []),
          ]
          return (
            <li key={s.login} className={`card ${isActive(s) ? '' : 'inactive'}`}>
              <div>
                <h2>
                  {s.name}
                  {isDemoSchool(s) && <> <span className="badge demo">Démo</span></>}
                  {!s.sample && <> <span className={`badge ${isActive(s) ? 'ok' : 'off'}`}>{isActive(s) ? 'Compte actif' : 'Compte inactif'}</span></>}
                  {REMOTE && village && !s.sample && <> <span className={`badge ${village.approved ? 'ok' : 'todo'}`}>{village.approved ? 'Fiche validée' : 'Fiche non validée'}</span></>}
                </h2>
                <p>{s.commune}{s.teacher && <> · {s.teacher}</>}{s.email && <> · <a href={`mailto:${s.email}`}>{s.email}</a></>}</p>
                {editingInfo === s.login && <SchoolInfoForm name={s.name} teacher={s.teacher} disabled={busy} onSave={(v) => saveInfo(s, v)} onCancel={() => setEditingInfo('')} />}
                {editing === s.login && <EmailForm email={s.email} disabled={busy} onSave={(v) => saveEmail(s, v)} onCancel={() => setEditing('')} />}
                {s.sample ? (
                  <p className="muted">École démo : autrice d'un village fourni avec le site, sans compte de connexion.</p>
                ) : <p className="muted">
                  Inscrite le {new Date(s.createdAt).toLocaleDateString('fr-FR')} · {completed} village{completed > 1 ? 's' : ''} réussi{completed > 1 ? 's' : ''}
                </p>}
                {village && (
                  <p>
                    {s.role !== 'auteur' || !isActive(s)
                      ? '🙈 Fiche masquée'
                      : missing.length
                        ? '🚧 Fiche en préparation'
                        : REMOTE && !s.demo && !village.approved
                          ? '⏳ Fiche à valider'
                          : '✅ Fiche en ligne'}
                  </p>
                )}
                {note?.login === s.login && <p className="notice" role="status">{note.text}</p>}
              </div>
              {actions.length > 0 && <ActionMenu label={`Actions pour ${s.name}`} disabled={busy} actions={actions} />}
              {!s.sample && (
                <div className="admin-actions">
                  <label>
                    Droits
                    <select value={s.role} disabled={busy} onChange={(e) => { const role = e.target.value as School['role']; run(() => setSchoolRights(s, { role, active: isActive(s) })) }}>
                      <option value="lectrice">Lectrice</option>
                      <option value="auteur">Auteur (et lectrice)</option>
                    </select>
                  </label>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <p className="hint">
        Un compte inactif ne peut plus se connecter. La fiche d'une école inactive ou redevenue lectrice est masquée, mais conservée.
      </p>
    </div>
  )
}
