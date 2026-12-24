import { useEffect, useState } from 'react'
import Flag from '../components/Flag'
import { REMOTE, getDemoRegions, getRemovedDemoCounts, getVisibleRegions, restoreRemovedDemo, setRegionVisible, setShowDemo } from '../lib/api'
import { REGIONS, REGION_IDS, type RegionId } from '../lib/regions'

/** Paramètres du site entier, réservés au super administrateur : une carte par paramètre. */
export default function SettingsPage() {
  const [visible, setVisible] = useState<RegionId[] | null>(null)
  const [demo, setDemo] = useState<RegionId[] | null>(null)
  /** Écoles démo supprimées, par espace. */
  const [removed, setRemoved] = useState<Record<RegionId, number> | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    const fail = (e: Error) => setErr(e.message)
    getVisibleRegions().then(setVisible).catch(fail)
    getDemoRegions().then(setDemo).catch(fail)
    getRemovedDemoCounts().then(setRemoved).catch(fail)
  }, [])

  /** Applique un réglage, puis relit l'état réel. */
  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setErr('')
    try {
      await action()
      setVisible(await getVisibleRegions())
      setDemo(await getDemoRegions())
      setRemoved(await getRemovedDemoCounts())
    } catch (e) {
      setErr((e as Error).message)
    }
    setBusy(false)
  }

  return (
    <div className="page">
      <h1>Paramètres</h1>
      {!REMOTE && <p className="notice">Mode navigateur : ces réglages ne s'appliquent que sur cet appareil.</p>}
      {err && <p className="error" role="alert">{err}</p>}
      {!visible ? !err && <p>Chargement…</p> : (
        <section className="card settings">
          <h2 id="spaces-title">Espaces affichés</h2>
          <div className="check-list" role="group" aria-labelledby="spaces-title" aria-describedby="spaces-hint">
            {REGION_IDS.map((id) => (
              <label key={id} className="check">
                <input type="checkbox" checked={visible.includes(id)} disabled={busy} onChange={(e) => { const show = e.target.checked; run(() => setRegionVisible(id, show)) }} />
                <span aria-hidden="true"><Flag region={id} className="mini-flag" /></span>
                {REGIONS[id].name}
              </label>
            ))}
          </div>
          <p id="spaces-hint" className="hint">
            Un espace décoché disparaît de la page d'accueil et de son menu Administration. Rien n'est supprimé : ses comptes restent
            actifs et son adresse directe fonctionne toujours.
          </p>
        </section>
      )}
      {demo && (
        <section className="card settings">
          <h2 id="demo-title">Écoles démo affichées</h2>
          <div className="check-list" role="group" aria-labelledby="demo-title" aria-describedby="demo-hint">
            {REGION_IDS.map((id) => (
              <label key={id} className="check">
                <input type="checkbox" checked={demo.includes(id)} disabled={busy} onChange={(e) => { const show = e.target.checked; run(() => setShowDemo(show, REGIONS[id])) }} />
                <span aria-hidden="true"><Flag region={id} className="mini-flag" /></span>
                {REGIONS[id].name}
              </label>
            ))}
          </div>
          <p id="demo-hint" className="hint">
            Villages d'exemple fournis avec le site. Laissez ces cases décochées si les écoles démo ont été ajoutées dans la base : chaque
            village apparaîtrait deux fois.
          </p>
          {removed && REGION_IDS.some((id) => removed[id] > 0) && (
            <div className="restore-demo">
              <h3>Écoles démo supprimées</h3>
              <ul>
                {REGION_IDS.filter((id) => removed[id] > 0).map((id) => (
                  <li key={id}>
                    <Flag region={id} className="mini-flag" /> {REGIONS[id].name} : {removed[id]} école{removed[id] > 1 ? 's' : ''}{' '}
                    <button type="button" className="btn secondary small" disabled={busy} onClick={() => run(() => restoreRemovedDemo(REGIONS[id]))}>Rétablir</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
