import { useEffect, useMemo, useState } from 'react'
import Flag from '../components/Flag'
import { getAllAccounts, sameSchool, type AccountRow } from '../lib/api'
import { REGIONS, REGION_IDS, type Region, type RegionId } from '../lib/regions'

type Kind = 'tous' | 'admins' | 'auteurs' | 'lectrices' | 'inactifs' | 'doublons'

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const isActive = (r: AccountRow) => r.school.active !== false

const typeLabel = ({ school: s }: AccountRow) =>
  s.admin ? 'Admin OCCE' : s.demo ? 'Démonstration' : s.role === 'auteur' ? 'École auteur' : 'École lectrice'

/** Vue d'ensemble du super administrateur : tous les comptes, dans tous les espaces. */
export default function AllAccountsPage() {
  const [data, setData] = useState<{ rows: AccountRow[]; remoteRegions: Region[] } | null>(null)
  const [err, setErr] = useState('')
  const [space, setSpace] = useState<RegionId | 'tous'>('tous')
  const [kind, setKind] = useState<Kind>('tous')
  const [search, setSearch] = useState('')

  useEffect(() => {
    getAllAccounts().then(setData).catch((e: Error) => setErr(e.message))
  }, [])

  /** Écoles d'un même espace portant le même nom dans la même commune (inscrites avant la règle d'unicité). */
  const twins = useMemo(() => {
    const set = new Set<string>()
    const schools = (data?.rows ?? []).filter((r) => !r.school.admin && !r.school.demo)
    for (const a of schools)
      for (const b of schools)
        if (a !== b && a.region.id === b.region.id && sameSchool(a.school, b.school)) set.add(`${a.region.id}:${a.school.login}`)
    return set
  }, [data])

  if (!data) return <div className="page"><h1>Tous les comptes</h1>{err ? <p className="error" role="alert">{err}</p> : <p>Chargement…</p>}</div>

  const KINDS: Record<Kind, { label: string; test: (r: AccountRow) => boolean }> = {
    tous: { label: 'Tous', test: () => true },
    admins: { label: 'Admins OCCE', test: (r) => !!r.school.admin },
    auteurs: { label: 'Écoles auteurs', test: (r) => !r.school.admin && r.school.role === 'auteur' },
    lectrices: { label: 'Écoles lectrices', test: (r) => !r.school.admin && r.school.role !== 'auteur' },
    inactifs: { label: 'Inactifs', test: (r) => !isActive(r) },
    doublons: { label: 'Doublons possibles', test: (r) => twins.has(`${r.region.id}:${r.school.login}`) },
  }

  const inSpace = data.rows.filter((r) => space === 'tous' || r.region.id === space)
  const shown = inSpace
    .filter((r) => KINDS[kind].test(r))
    .filter((r) => plain(`${r.school.name} ${r.school.login} ${r.school.commune} ${r.school.teacher} ${r.school.email}`).includes(plain(search.trim())))
    .sort((a, b) => REGION_IDS.indexOf(a.region.id) - REGION_IDS.indexOf(b.region.id) || Number(!!b.school.admin) - Number(!!a.school.admin) || a.school.name.localeCompare(b.school.name, 'fr'))

  return (
    <div className="page wide">
      <h1>Tous les comptes</h1>
      <p>Écoles et administrateurs de l'OCCE des trois espaces. Pour agir sur un compte, ouvrez « Gérer » : vous restez connecté en super administrateur dans chaque espace.</p>
      <p className="notice">Mode navigateur : seuls les comptes créés sur cet appareil apparaissent ici.</p>
      {data.remoteRegions.map((r) => (
        <p key={r.id} className="notice">Les comptes de l'espace {r.name} sont sur le serveur : consultez-les dans <a href={`#/${r.id}/admin`}>l'administration {r.occe}</a>.</p>
      ))}

      <div className="filters" role="group" aria-label="Filtrer par espace">
        <button aria-pressed={space === 'tous'} onClick={() => setSpace('tous')}>Tous les espaces ({data.rows.length})</button>
        {REGION_IDS.map((id) => (
          <button key={id} aria-pressed={space === id} onClick={() => setSpace(id)}>
            {REGIONS[id].name} ({data.rows.filter((r) => r.region.id === id).length})
          </button>
        ))}
      </div>
      <div className="filters" role="group" aria-label="Filtrer par type de compte">
        {(Object.keys(KINDS) as Kind[]).filter((k) => k !== 'doublons' || twins.size > 0).map((k) => (
          <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>
            {KINDS[k].label} ({inSpace.filter(KINDS[k].test).length})
          </button>
        ))}
      </div>
      <div className="form">
        <label>Rechercher<input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nom, identifiant, commune, e-mail…" /></label>
      </div>

      {!shown.length ? (
        <p className="muted">Aucun compte ne correspond.</p>
      ) : (
        <div className="table-wrap">
          <table className="board accounts">
            <thead>
              <tr>
                <th>Espace</th>
                <th>Compte</th>
                <th>Type</th>
                <th>Commune</th>
                <th>Contact</th>
                <th>Statut</th>
                <th>Villages réussis</th>
                <th><span className="sr-only">Action</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const { school: s, region } = r
                const twin = twins.has(`${region.id}:${s.login}`)
                return (
                  <tr key={`${region.id}:${s.login}`} className={isActive(r) ? '' : 'inactive'}>
                    <td className="space-cell">
                      <Flag region={region.id} className="mini-flag" /> {region.name}
                    </td>
                    <td>
                      <b>{s.name}</b>
                      <br /><code>{s.login}</code>
                      {twin && <><br /><span className="warn">⚠️ Même nom et même commune qu'une autre école</span></>}
                    </td>
                    <td>{typeLabel(r)}</td>
                    <td>{s.admin ? '–' : s.commune}</td>
                    <td>
                      {s.teacher && <>{s.teacher}<br /></>}
                      {s.email ? <a href={`mailto:${s.email}`}>{s.email}</a> : <span className="muted">–</span>}
                    </td>
                    <td>{isActive(r) ? 'Actif' : 'Inactif'}</td>
                    <td>{s.admin ? '–' : r.completed}</td>
                    <td>
                      <a href={`#/${region.id}/${s.admin ? 'super-admin' : 'admin'}`}>Gérer →</a>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
