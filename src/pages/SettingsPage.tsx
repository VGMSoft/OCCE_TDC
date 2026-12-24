import { useEffect, useState } from 'react'
import Flag from '../components/Flag'
import { REMOTE, getVisibleRegions, setRegionVisible } from '../lib/api'
import { REGIONS, REGION_IDS, type RegionId } from '../lib/regions'

/** Paramètres du site entier, réservés au super administrateur : une carte par paramètre. */
export default function SettingsPage() {
  const [visible, setVisible] = useState<RegionId[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => { getVisibleRegions().then(setVisible).catch((e: Error) => setErr(e.message)) }, [])

  const toggle = async (id: RegionId, show: boolean) => {
    setBusy(true)
    setErr('')
    try {
      await setRegionVisible(id, show)
      setVisible(await getVisibleRegions())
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
                <input type="checkbox" checked={visible.includes(id)} disabled={busy} onChange={(e) => toggle(id, e.target.checked)} />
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
    </div>
  )
}
