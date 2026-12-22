import { useEffect, useState } from 'react'
import { getProgress, isPlayable, listSchools } from '../lib/api'
import { useGame } from '../lib/game'
import type { Progress, School } from '../lib/types'

type Row = { school: Omit<School, 'passwordHash'>; progress: Progress }

export default function DashboardPage() {
  const { villages: all, school: me, progress: myProgress } = useGame()
  const villages = all.filter(isPlayable)
  const [rows, setRows] = useState<Row[]>([])

  useEffect(() => {
    listSchools().then(async (schools) => {
      const r = await Promise.all(schools.map(async (s) => ({ school: s, progress: await getProgress(s.login) })))
      r.sort((a, b) => Object.keys(b.progress.completed).length - Object.keys(a.progress.completed).length)
      setRows(r)
    })
  }, [myProgress])

  return (
    <div className="page">
      <h1>Tableau de bord des écoles</h1>
      <p>Qui a réussi quelle épreuve ? Contactez une autre école pour demander ou proposer de l'aide !</p>
      <div className="table-wrap">
        <table className="board">
          <thead>
            <tr>
              <th>École</th>
              {villages.map((v) => <th key={v.id} title={v.nameCo}>{v.name}</th>)}
              <th>Total</th>
              <th>Contact</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ school: s, progress: p }) => {
              const n = villages.filter((v) => p.completed[v.id]).length
              return (
                <tr key={s.login} className={s.login === me?.login ? 'me' : ''}>
                  <td>
                    <b>{s.name}</b>
                    <br /><small>{s.commune} · {s.role === 'auteur' ? 'auteur & lectrice' : 'lectrice'}</small>
                  </td>
                  {villages.map((v) => {
                    const tries = p.attempts[v.id]?.length ?? 0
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
                      <a href={`mailto:${s.email}?subject=${encodeURIComponent('Tour de Corse des écoles – entraide')}`}>✉️ Écrire</a>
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
