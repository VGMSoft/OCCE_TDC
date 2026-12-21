import { useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import CorsicaMap, { type PinState } from '../components/CorsicaMap'
import { unlockedIds } from '../lib/api'
import { useGame } from '../lib/game'
import type { Village } from '../lib/types'

export default function MapPage() {
  const { villages, progress } = useGame()
  const nav = useNavigate()
  const unlocked = useMemo(() => unlockedIds(villages, progress), [villages, progress])
  const stateOf = useCallback(
    (v: Village): PinState => (progress.completed[v.id] ? 'done' : unlocked.has(v.id) ? 'open' : 'locked'),
    [progress, unlocked],
  )
  const done = villages.filter((v) => progress.completed[v.id]).length
  const current = villages.find((v) => stateOf(v) === 'open')

  return (
    <div className="map-page">
      <aside className="side">
        <h1>La carte de Corse</h1>
        <div className="progress-bar" aria-label={`${done} villages réussis sur ${villages.length}`}>
          <div style={{ width: `${villages.length ? (done / villages.length) * 100 : 0}%` }} />
        </div>
        <p className="muted">{done} / {villages.length} villages réussis</p>
        {current ? (
          <div className="card highlight">
            <p>Prochaine étape :</p>
            <h2>{current.name} <span className="co">({current.nameCo})</span></h2>
            <button className="btn" onClick={() => nav(`/village/${current.id}`)}>Découvrir le village →</button>
          </div>
        ) : (
          villages.length > 0 && (
            <div className="card success">🏆 Bravo ! Vous avez découvert tous les villages de la carte.</div>
          )
        )}
        <ol className="village-list">
          {villages.map((v) => {
            const s = stateOf(v)
            return (
              <li key={v.id} className={`vl-${s}`}>
                {s === 'locked' ? (
                  <span>🔒 {v.name}</span>
                ) : (
                  <button className="link" onClick={() => nav(`/village/${v.id}`)}>
                    {s === 'done' ? '✅' : '📍'} {v.name}
                  </button>
                )}
              </li>
            )
          })}
        </ol>
        <p className="legend">
          <span className="dot open" /> accessible <span className="dot done" /> réussi <span className="dot locked" /> verrouillé
        </p>
      </aside>
      <CorsicaMap villages={villages} stateOf={stateOf} onOpen={(v) => nav(`/village/${v.id}`)} />
    </div>
  )
}
