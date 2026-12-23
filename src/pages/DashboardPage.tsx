import { useEffect, useState } from 'react'
import { getBoard, isPlayable, type BoardRow } from '../lib/api'
import { useGame } from '../lib/game'
import { region } from '../lib/regions'

export default function DashboardPage() {
  const { villages: all, school: me, progress: myProgress } = useGame()
  const villages = all.filter(isPlayable)
  const [rows, setRows] = useState<BoardRow[]>([])
  const [err, setErr] = useState('')

  useEffect(() => {
    getBoard().then((r) => {
      r.sort((a, b) => Object.keys(b.results.completed).length - Object.keys(a.results.completed).length)
      setRows(r)
    }).catch((e: Error) => setErr(e.message))
  }, [myProgress])

  return (
    <div className="page">
      <h1>Tableau de bord des écoles</h1>
      <p>Qui a réussi quelle épreuve ? Contactez une autre école pour demander ou proposer de l'aide !</p>
      {err && <p className="error" role="alert">{err}</p>}
      <div className="table-wrap">
        <table className="board">
          <thead>
            <tr>
              <th className="fixed-col">École</th>
              {villages.map((v) => <th key={v.id} title={v.nameCo}>{v.name}</th>)}
              <th>Total</th>
              <th>Contact</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ school: s, results: p }) => {
              const n = villages.filter((v) => p.completed[v.id]).length
              return (
                <tr key={s.login} className={s.login === me?.login ? 'me' : ''}>
                  <td className="fixed-col">
                    <b>{s.name}</b>
                    <br /><small>{s.commune} · {s.role === 'auteur' ? 'auteur & lectrice' : 'lectrice'}</small>
                  </td>
                  {villages.map((v) => {
                    const tries = p.tries[v.id] ?? 0
                    return (
                      <td key={v.id} className="cell">
                        {p.completed[v.id] ? (
                          <span title={`Réussi le ${new Date(p.completed[v.id]).toLocaleDateString('fr-FR')}`}>✅</span>
                        ) : tries ? (
                          <span title={`${tries} tentative(s)`}>⏳</span>
                        ) : (
                          <span className="muted">·</span>
                        )}
                      </td>
                    )
                  })}
                  <td><b>{n}</b>/{villages.length}</td>
                  <td>
                    {s.email && s.login !== me?.login ? (
                      <a className="mail-icon" href={`mailto:${s.email}?subject=${encodeURIComponent(`${region().subtitle} – entraide`)}`} aria-label={`Écrire à ${s.name}`} title={`Écrire à ${s.name}`}>✉️</a>
                    ) : (
                      <span className="muted">–</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="muted">✅ réussi · ⏳ en cours (QCM tenté) · « · » pas encore commencé</p>
    </div>
  )
}
