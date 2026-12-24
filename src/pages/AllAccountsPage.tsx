import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import ActionMenu from '../components/ActionMenu'
import EmailForm from '../components/EmailForm'
import Flag from '../components/Flag'
import SchoolInfoForm from '../components/SchoolInfoForm'
import {
  REMOTE, createAdmin, isDemoSchool, createPassword, deleteAccount, getAllAccounts, missingParts, requestPasswordReset, sameSchool, setAccountEmail, setAdminActive, setSchoolInfo, setSchoolRights,
  setVillageApproved,
  type AccountRow,
} from '../lib/api'
import type { School } from '../lib/types'
import { REGIONS, REGION_IDS, type RegionId } from '../lib/regions'

type Kind = 'tous' | 'a-valider' | 'admins' | 'auteurs' | 'lectrices' | 'demo' | 'inactifs' | 'doublons'

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const isActive = (r: AccountRow) => r.school.active !== false

/** Fiche complète qui attend la validation de l'OCCE (mode partagé). */
const toApprove = ({ school: s, village }: AccountRow) =>
  REMOTE && !s.demo && s.active !== false && s.role === 'auteur' && !!village && !village.approved && !missingParts(village).length

const typeLabel = ({ school: s }: AccountRow) =>
  s.admin ? 'Admin OCCE' : isDemoSchool(s) ? 'École démo' : s.role === 'auteur' ? 'École auteur' : 'École lectrice'

/** Vue d'ensemble du super administrateur : tous les comptes, dans tous les espaces. */
export default function AllAccountsPage() {
  const [data, setData] = useState<AccountRow[] | null>(null)
  const [err, setErr] = useState('')
  const [space, setSpace] = useState<RegionId | 'tous'>('tous')
  const [kind, setKind] = useState<Kind>('tous')
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  /** Compte en cours de modification : e-mail ou nom et référent. */
  const [editing, setEditing] = useState<{ id: string; what: 'email' | 'info' } | null>(null)
  /** Résultat de la dernière action, affiché sous la ligne du compte. */
  const [note, setNote] = useState<{ id: string; text: string } | null>(null)
  /** Comptes cochés pour une action groupée (identifiants « espace:login »). */
  const [selected, setSelected] = useState<Set<string>>(new Set())
  /** Résultat de la dernière action groupée, affiché au-dessus du tableau. */
  const [bulkNote, setBulkNote] = useState<string[] | null>(null)
  /** Nouvel administrateur OCCE : espace, nom, e-mail. */
  const [newAdmin, setNewAdmin] = useState<{ region: RegionId; name: string; email: string }>({ region: 'corse', name: '', email: '' })

  const load = useCallback(async () => setData(await getAllAccounts()), [])

  // la barre d'actions groupées reste visible sous l'en-tête, qui est lui aussi fixé en haut
  useEffect(() => {
    const bar = document.querySelector<HTMLElement>('.topbar')
    if (!bar) return
    const set = () => document.documentElement.style.setProperty('--topbar-h', `${bar.offsetHeight}px`)
    set()
    const watch = new ResizeObserver(set)
    watch.observe(bar)
    return () => watch.disconnect()
  }, [])
  useEffect(() => { load().catch((e: Error) => setErr(e.message)) }, [load])

  /** Applique une action sur un compte, affiche son résultat sous la ligne, puis relit les comptes. */
  const run = async (id: string, action: () => Promise<string>) => {
    setBusy(true)
    setErr('')
    setNote(null)
    try {
      const text = await action()
      setEditing(null)
      setNote({ id, text })
      await load()
    } catch (e) {
      setNote({ id, text: `⚠️ ${(e as Error).message}` })
    }
    setBusy(false)
  }

  /**
   * Applique une action à chaque compte coché, l'un après l'autre. Un échec n'arrête pas les autres :
   * le bilan liste les réussites et les erreurs.
   */
  const runBulk = async (rows: AccountRow[], verb: string, action: (r: AccountRow) => Promise<string | void>) => {
    setBusy(true)
    setErr('')
    setNote(null)
    setBulkNote(null)
    const done: string[] = []
    const failed: string[] = []
    for (const r of rows) {
      try {
        const extra = await action(r)
        done.push(extra ? `${r.school.name} (${r.region.name}) – ${extra}` : '')
      } catch (e) {
        failed.push(`⚠️ ${r.school.name} (${r.region.name}) : ${(e as Error).message}`)
      }
    }
    const n = done.length
    setBulkNote([`${n ? '✅' : '⚠️'} ${verb} : ${n} compte${n > 1 ? 's' : ''} sur ${rows.length}.`, ...done.filter(Boolean), ...failed])
    setSelected(new Set())
    await load().catch((e: Error) => setErr(e.message))
    setBusy(false)
  }

  /** Les actions du menu « … » groupé, limitées aux comptes concernés par chacune. */
  const bulkActions = (all: AccountRow[]) => {
    // les écoles démo fournies avec le site ne se modifient pas : seule la suppression les concerne
    const rows = all.filter((r) => !r.school.demo)
    const schools = rows.filter((r) => !r.school.admin)
    const ask = (question: string) => window.confirm(question)
    const count = (list: AccountRow[]) => `${list.length} compte${list.length > 1 ? 's' : ''}`
    const list: { label: string; danger?: boolean; onSelect: () => void }[] = []
    const inactive = rows.filter((r) => !isActive(r))
    const active = rows.filter(isActive)
    if (inactive.length)
      list.push({
        label: `Réactiver (${inactive.length})`,
        onSelect: () => runBulk(inactive, 'Réactivés', async ({ school: s, region: r }) => {
          if (s.admin) await setAdminActive(s, true, r)
          else await setSchoolRights(s, { role: s.role, active: true }, r)
        }),
      })
    if (active.length)
      list.push({
        label: `Désactiver (${active.length})`,
        onSelect: () => {
          if (!ask(`Désactiver ${count(active)} ? Ils ne pourront plus se connecter.`)) return
          runBulk(active, 'Désactivés', async ({ school: s, region: r }) => {
            if (s.admin) await setAdminActive(s, false, r)
            else await setSchoolRights(s, { role: s.role, active: false }, r)
          })
        },
      })
    const toAuthor = schools.filter((r) => r.school.role !== 'auteur')
    const toReader = schools.filter((r) => r.school.role === 'auteur')
    if (toAuthor.length)
      list.push({
        label: `Passer en école auteur (${toAuthor.length})`,
        onSelect: () => runBulk(toAuthor, 'Passées en école auteur', ({ school: s, region: r }) => setSchoolRights(s, { role: 'auteur', active: s.active !== false }, r)),
      })
    if (toReader.length)
      list.push({
        label: `Passer en école lectrice (${toReader.length})`,
        onSelect: () => {
          if (!ask(`Passer ${count(toReader)} en école lectrice ? Leur fiche sera masquée, mais conservée.`)) return
          runBulk(toReader, 'Passées en école lectrice', ({ school: s, region: r }) => setSchoolRights(s, { role: 'lectrice', active: s.active !== false }, r))
        },
      })
    const approvable = rows.filter(toApprove)
    if (approvable.length)
      list.push({
        label: `Valider les fiches (${approvable.length})`,
        onSelect: () => runBulk(approvable, 'Fiches validées', (r) => setVillageApproved(r.village!.id, true)),
      })
    const withEmail = REMOTE ? rows.filter((r) => r.school.email) : rows
    if (withEmail.length)
      list.push({
        label: REMOTE ? `Envoyer un lien de mot de passe (${withEmail.length})` : `Nouveaux mots de passe (${withEmail.length})`,
        onSelect: () => {
          if (!ask(REMOTE ? `Envoyer un lien de changement de mot de passe à ${count(withEmail)} ?` : `Créer un nouveau mot de passe pour ${count(withEmail)} ? Les anciens ne fonctionneront plus.`)) return
          runBulk(withEmail, REMOTE ? 'Liens envoyés' : 'Nouveaux mots de passe (affichés une seule fois, à transmettre)', async ({ school: s, region: r }) => {
            if (REMOTE) return void (await requestPasswordReset(s.email))
            const c = await createPassword(s, r)
            return `identifiant : ${c.login}, mot de passe : ${c.password}`
          })
        },
      })
    const demos = all.length - rows.length
    list.push({
      label: `Supprimer (${all.length})`,
      danger: true,
      onSelect: () => {
        const parts = [
          rows.length ? `${count(rows)} définitivement, avec ${rows.length > 1 ? 'leur fiche et leur progression' : 'sa fiche et sa progression'} (irréversible : pour un retrait temporaire, ${rows.length > 1 ? 'désactivez-les' : 'désactivez-le'} plutôt)` : '',
          demos ? `${demos} école${demos > 1 ? 's' : ''} démo, rétablissable${demos > 1 ? 's' : ''} dans Paramètres` : '',
        ].filter(Boolean)
        if (!ask(`Supprimer ${parts.join(', et ')} ?`)) return
        runBulk(all, 'Supprimés', ({ school: s, region: r }) => deleteAccount(s, r))
      },
    })
    return list
  }

  /** Les actions du menu « … », selon le type de compte. */
  const actionsFor = (row: AccountRow, id: string) => {
    const { school: s, region: r } = row
    const who = `${s.name} (${r.name})`
    const active = s.active !== false
    const goTo = (path: string) => () => { window.location.hash = `#/${r.id}${path}` }
    const openSpace = { label: `Ouvrir l'espace ${r.name}`, onSelect: goTo('/admin') }
    // la fiche d'une école démo masquée n'est pas consultable dans son espace
    const sheet = row.village && !row.hidden ? [{ label: 'Voir la fiche', onSelect: goTo(`/village/${row.village.id}`) }] : []
    if (s.demo)
      return [...sheet, {
        label: "Supprimer l'école démo",
        danger: true,
        onSelect: () => {
          if (!window.confirm(`Supprimer l'école démo ${who} ? Son village disparaît de la carte de l'espace. Vous pourrez la rétablir dans Paramètres.`)) return
          run(id, async () => {
            await deleteAccount(s, r)
            return `${s.name} supprimée.`
          })
        },
      }]
    const password = {
      label: REMOTE ? 'Envoyer un lien de mot de passe' : 'Nouveau mot de passe',
      onSelect: () => {
        if (!window.confirm(REMOTE ? `Envoyer un lien de changement de mot de passe à ${s.email} ?` : `Créer un nouveau mot de passe pour ${who} ? L'ancien ne fonctionnera plus.`)) return
        run(id, async () => {
          if (REMOTE) {
            await requestPasswordReset(s.email)
            return `🔑 Lien envoyé à ${s.email}.`
          }
          const c = await createPassword(s, r)
          return `🔑 À transmettre (affiché une seule fois) – identifiant : ${c.login}, mot de passe : ${c.password}`
        })
      },
    }
    const email = { label: "Modifier l'e-mail", onSelect: () => setEditing({ id, what: 'email' }) }
    const toggle = {
      label: active ? 'Désactiver le compte' : 'Réactiver le compte',
      onSelect: () =>
        run(id, async () => {
          if (s.admin) await setAdminActive(s, !active, r)
          else await setSchoolRights(s, { role: s.role, active: !active }, r)
          return active ? 'Compte désactivé : il ne peut plus se connecter.' : 'Compte réactivé.'
        }),
    }
    const remove = {
      label: s.admin ? "Supprimer l'administrateur" : "Supprimer l'école",
      danger: true,
      onSelect: () => {
        const what = s.admin ? `le compte de ${who}` : `${who}, sa fiche et sa progression`
        if (!window.confirm(`Supprimer définitivement ${what} ? Pour un retrait temporaire, désactivez plutôt le compte.`)) return
        run(id, async () => {
          await deleteAccount(s, r)
          return `${s.name} supprimé.`
        })
      },
    }
    if (s.admin) return [openSpace, password, email, toggle, remove]
    const role = {
      label: s.role === 'auteur' ? 'Passer en école lectrice' : 'Passer en école auteur',
      onSelect: () =>
        run(id, async () => {
          const next: School['role'] = s.role === 'auteur' ? 'lectrice' : 'auteur'
          await setSchoolRights(s, { role: next, active }, r)
          return next === 'auteur' ? 'Droits : école auteur (et lectrice).' : 'Droits : école lectrice. Sa fiche est masquée, mais conservée.'
        }),
    }
    const village = row.village
    const approve = REMOTE && village && (village.approved || toApprove(row)) ? [{
      label: village.approved ? 'Retirer la validation de la fiche' : 'Valider la fiche',
      onSelect: () =>
        run(id, async () => {
          await setVillageApproved(village.id, !village.approved)
          return village.approved ? "Validation retirée : la fiche n'est plus visible des autres écoles." : '✅ Fiche validée : elle est visible des autres écoles.'
        }),
    }] : []
    return [...sheet, ...approve, password, email, { label: 'Modifier le nom et le référent', onSelect: () => setEditing({ id, what: 'info' }) }, role, toggle, remove]
  }

  /** Écoles d'un même espace portant le même nom dans la même commune (inscrites avant la règle d'unicité). */
  const twins = useMemo(() => {
    const set = new Set<string>()
    const schools = (data ?? []).filter((r) => !r.school.admin && !isDemoSchool(r.school))
    for (const a of schools)
      for (const b of schools)
        if (a !== b && a.region.id === b.region.id && sameSchool(a.school, b.school)) set.add(`${a.region.id}:${a.school.login}`)
    return set
  }, [data])

  if (!data) return <div className="page"><h1>Tous les comptes</h1>{err ? <p className="error" role="alert">{err}</p> : <p>Chargement…</p>}</div>

  const KINDS: Record<Kind, { label: string; test: (r: AccountRow) => boolean }> = {
    tous: { label: 'Tous', test: () => true },
    'a-valider': { label: 'Fiches à valider', test: toApprove },
    admins: { label: 'Admins OCCE', test: (r) => !!r.school.admin },
    auteurs: { label: 'Écoles auteurs', test: (r) => !r.school.admin && !isDemoSchool(r.school) && r.school.role === 'auteur' },
    lectrices: { label: 'Écoles lectrices', test: (r) => !r.school.admin && !isDemoSchool(r.school) && r.school.role !== 'auteur' },
    demo: { label: 'Écoles démo', test: (r) => isDemoSchool(r.school) },
    inactifs: { label: 'Inactifs', test: (r) => !isActive(r) },
    doublons: { label: 'Doublons possibles', test: (r) => twins.has(`${r.region.id}:${r.school.login}`) },
  }

  const inSpace = data.filter((r) => space === 'tous' || r.region.id === space)
  const shown = inSpace
    .filter((r) => KINDS[kind].test(r))
    .filter((r) => plain(`${r.school.name} ${r.school.login} ${r.school.commune} ${r.school.teacher} ${r.school.email}`).includes(plain(search.trim())))
    .sort((a, b) => REGION_IDS.indexOf(a.region.id) - REGION_IDS.indexOf(b.region.id) || Number(!!b.school.admin) - Number(!!a.school.admin) || a.school.name.localeCompare(b.school.name, 'fr'))

  const rowId = (r: AccountRow) => `${r.region.id}:${r.school.login}`
  // tous les comptes se cochent ; pour les écoles démo du site, seule la suppression s'applique
  const choosable = shown
  // seuls les comptes cochés encore visibles avec les filtres en cours sont concernés
  const picked = choosable.filter((r) => selected.has(rowId(r)))
  const allPicked = choosable.length > 0 && picked.length === choosable.length
  const toggle = (id: string, on: boolean) => {
    const next = new Set(selected)
    if (on) next.add(id)
    else next.delete(id)
    setSelected(next)
  }

  return (
    <div className="page wide">
      <h1>Tous les comptes</h1>
      {!REMOTE && <p className="notice">Mode navigateur : seuls les comptes créés sur cet appareil apparaissent ici.</p>}
      <p className="notice">Les écoles démo restent listées ici même si l'administration d'un espace a choisi de ne pas les afficher (« Masquée »).</p>

      <div className="filters" role="group" aria-label="Filtrer par espace">
        <button aria-pressed={space === 'tous'} onClick={() => setSpace('tous')}>Tous les espaces ({data.length})</button>
        {REGION_IDS.map((id) => (
          <button key={id} aria-pressed={space === id} onClick={() => setSpace(id)}>
            {REGIONS[id].name} ({data.filter((r) => r.region.id === id).length})
          </button>
        ))}
      </div>
      <div className="filters" role="group" aria-label="Filtrer par type de compte">
        {(Object.keys(KINDS) as Kind[]).filter((k) => (k !== 'doublons' || twins.size > 0) && (REMOTE || k !== 'a-valider')).map((k) => (
          <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>
            {KINDS[k].label} ({inSpace.filter(KINDS[k].test).length})
          </button>
        ))}
      </div>
      <div className="form">
        <label>Rechercher<input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nom, identifiant, commune, e-mail…" /></label>
      </div>

      {bulkNote && (
        <div className="notice bulk-note" role="status">
          {bulkNote.map((line, i) => <p key={i}>{line}</p>)}
          <button type="button" className="link" onClick={() => setBulkNote(null)}>Fermer</button>
        </div>
      )}
      {picked.length > 0 && (
        <div className="bulk-bar" role="region" aria-label="Actions groupées">
          <span><b>{picked.length}</b> compte{picked.length > 1 ? 's' : ''} sélectionné{picked.length > 1 ? 's' : ''}</span>
          <ActionMenu label={`Actions pour les ${picked.length} comptes sélectionnés`} disabled={busy} actions={bulkActions(picked)} />
          <button type="button" className="link" onClick={() => setSelected(new Set())}>Tout désélectionner</button>
        </div>
      )}

      {!shown.length ? (
        <p className="muted">Aucun compte ne correspond.</p>
      ) : (
        <div className="table-wrap accounts-wrap">
          <table className="board accounts">
            <thead>
              <tr>
                <th className="check-cell">
                  <input
                    type="checkbox"
                    aria-label="Sélectionner tous les comptes affichés"
                    checked={allPicked}
                    ref={(el) => { if (el) el.indeterminate = picked.length > 0 && !allPicked }}
                    disabled={busy || !choosable.length}
                    onChange={(e) => setSelected(e.target.checked ? new Set([...selected, ...choosable.map(rowId)]) : new Set([...selected].filter((x) => !choosable.some((r) => rowId(r) === x))))}
                  />
                </th>
                <th>Espace</th>
                <th className="fixed-col">Compte</th>
                <th>Type</th>
                <th>Commune</th>
                <th>Contact</th>
                <th>Statut</th>
                <th>Villages réussis</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const { school: s, region } = r
                const id = `${region.id}:${s.login}`
                const twin = twins.has(id)
                const open = editing?.id === id || note?.id === id
                const actions = actionsFor(r, id)
                return (
                  <Fragment key={id}>
                  <tr className={`${isActive(r) ? '' : 'inactive'} ${open ? 'has-detail' : ''} ${selected.has(id) ? 'picked' : ''}`}>
                    <td className="check-cell">
                      <input type="checkbox" aria-label={`Sélectionner ${s.name} (${region.name})`} checked={selected.has(id)} disabled={busy} onChange={(e) => toggle(id, e.target.checked)} />
                    </td>
                    <td className="space-cell" title={region.name}>
                      <Flag region={region.id} className="mini-flag" />
                      <span className="sr-only">{region.name}</span>
                    </td>
                    <td className="fixed-col">
                      <b>{s.name}</b> {isDemoSchool(s) && <span className="badge demo">Démo</span>}
                      {!s.sample && !REMOTE && <><br /><code>{s.login}</code></>}
                      {twin && <><br /><span className="warn">⚠️ Même nom et même commune qu'une autre école</span></>}
                    </td>
                    <td>{typeLabel(r)}</td>
                    <td>{s.admin ? '–' : s.commune}</td>
                    <td>
                      {s.teacher && <>{s.teacher}<br /></>}
                      {s.email ? <a href={`mailto:${s.email}`}>{s.email}</a> : <span className="muted">–</span>}
                    </td>
                    <td>
                      <span className="chips">
                        {r.hidden ? <span className="badge masked">Masquée</span>
                          : s.sample ? <span className="badge info">Contenu fourni</span>
                          : isActive(r) ? <span className="badge ok">Actif</span>
                          : <span className="badge off">Inactif</span>}
                        {toApprove(r) && <span className="badge todo">Fiche à valider</span>}
                      </span>
                    </td>
                    <td>{s.admin || s.sample ? '–' : r.completed}</td>
                    <td className="actions-cell">
                      {actions.length > 0 && <ActionMenu label={`Actions pour ${s.name} (${region.name})`} disabled={busy} actions={actions} />}
                    </td>
                  </tr>
                  {open && (
                    <tr className="detail-row">
                      <td colSpan={9}>
                        {editing?.id === id && editing.what === 'email' && (
                          <EmailForm email={s.email} disabled={busy} onSave={(v) => run(id, async () => { await setAccountEmail(s, v, region); return REMOTE ? `E-mail modifié : le compte se connecte désormais avec ${v.toLowerCase()}, sans changer de mot de passe.` : 'E-mail modifié.' })} onCancel={() => setEditing(null)} />
                        )}
                        {editing?.id === id && editing.what === 'info' && (
                          <SchoolInfoForm name={s.name} teacher={s.teacher} disabled={busy} onSave={(v) => run(id, async () => { await setSchoolInfo(s, v, region); return 'Nom et référent modifiés.' })} onCancel={() => setEditing(null)} />
                        )}
                        {note?.id === id && <p className="notice" role="status">{note.text}</p>}
                      </td>
                    </tr>
                  )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <h2>Ajouter un admin OCCE</h2>
      {note?.id === 'nouvel-admin' && <p className="notice" role="status">{note.text}</p>}
      <form
        className="form card new-admin"
        onSubmit={(e) => {
          e.preventDefault()
          const r = REGIONS[newAdmin.region]
          run('nouvel-admin', async () => {
            const c = await createAdmin(newAdmin.name.trim(), newAdmin.email.trim(), r)
            setNewAdmin({ ...newAdmin, name: '', email: '' })
            return `🔑 Admin ${r.occe} créé – à transmettre (affiché une seule fois) – identifiant : ${c.login}, mot de passe : ${c.password}${c.confirmEmail ? ". Il faut d'abord cliquer sur le lien reçu par e-mail." : ''}`
          })
        }}
      >
        <label>
          Espace
          <select value={newAdmin.region} onChange={(e) => setNewAdmin({ ...newAdmin, region: e.target.value as RegionId })}>
            {REGION_IDS.map((id) => (
              <option key={id} value={id}>{REGIONS[id].name} · {REGIONS[id].occe}</option>
            ))}
          </select>
        </label>
        <label>Nom<input value={newAdmin.name} onChange={(e) => setNewAdmin({ ...newAdmin, name: e.target.value })} placeholder="ex. Marie Dupont" maxLength={200} required /></label>
        <label>E-mail<input type="email" value={newAdmin.email} onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })} required /></label>
        <button className="btn big" disabled={busy}>Créer le compte</button>
      </form>
    </div>
  )
}
