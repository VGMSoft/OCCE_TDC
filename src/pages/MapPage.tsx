import { useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import RegionMap, { type PinState } from '../components/RegionMap'
import { useRegion } from '../lib/regions'
import { canEdit, isPlayable, unlockedIds } from '../lib/api'
import { useGame } from '../lib/game'
import type { Village } from '../lib/types'

export default function MapPage() {
  const { villages, progress, school } = useGame()
  const nav = useNavigate()
  const unlocked = useMemo(() => unlockedIds(villages, progress), [villages, progress])
  const stateOf = useCallback(
    (v: Village): PinState => (!isPlayable(v) ? 'draft' : progress.completed[v.id] ? 'done' : unlocked.has(v.id) ? 'open' : 'locked'),
    [progress, unlocked],
  )
  const isMine = useCallback((v: Village) => canEdit(v, school), [school])
  const playable = villages.filter(isPlayable)
  const done = playable.filter((v) => progress.completed[v.id]).length
  const current = villages.find((v) => stateOf(v) === 'open')

  return (
    <div className="map-page">
      <aside className="side">
        <h1>{useRegion().mapTitle}</h1>
        <div className="progress-bar" aria-label={`${done} villages réussis sur ${playable.length}`}>
          <div style={{ width: `${playable.length ? (done / playable.length) * 100 : 0}%` }} />
        </div>
        <p className="muted">{done} / {playable.length} villages réussis</p>
        {current ? (
          <div className="card highlight">
            <p>Prochaine étape :</p>
            <h2>{current.name} <span className="co" lang={useRegion().language.code}>({current.nameCo})</span></h2>
            <button className="btn" onClick={() => nav(`/village/${current.id}`)}>Découvrir le village →</button>
          </div>
        ) : (
          playable.length > 0 && (
            <div className="card success">🏆 Bravo ! Vous avez découvert tous les villages de la carte.</div>
          )
        )}
        {!villages.length && <p className="card">Aucun village sur la carte pour l'instant.</p>}
        <ol className="village-list">
          {villages.map((v) => {
            const s = stateOf(v)
            return (
              <li key={v.id} className={`vl-${s}`}>
                {isMine(v) ? (
                  <button className="link" onClick={() => nav('/ma-fiche')}>✏️ {v.name} (notre fiche)</button>
                ) : s === 'draft' ? (
                  <span>🚧 {v.name} <small>(en préparation)</small></span>
                ) : s === 'locked' ? (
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
          <span className="dot open" /> accessible <span className="dot done" /> réussi <span className="dot locked" /> verrouillé <span className="dot draft" /> en préparation
        </p>
      </aside>
      <RegionMap villages={villages} stateOf={stateOf} isMine={isMine} onOpen={(v) => nav(`/village/${v.id}`)} onEdit={() => nav('/ma-fiche')} />
    </div>
  )
}
