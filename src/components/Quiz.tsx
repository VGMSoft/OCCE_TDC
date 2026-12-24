import { useState } from 'react'
import { shuffle } from '../lib/content'
import type { QuizQuestion } from '../lib/types'

interface Props {
  questions: QuizQuestion[]
  onSubmit: (score: number, total: number) => void
}

/**
 * QCM auto-correctif : renvoie le nombre de bonnes réponses puis se
 * réinitialise. Les bonnes réponses ne sont pas révélées : il faut retourner
 * lire les documents.
 */
export default function Quiz({ questions, onSubmit }: Props) {
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null))
  const [result, setResult] = useState<number | null>(null)
  const [round, setRound] = useState(0)
  // ordre d'affichage des choix, tiré à chaque essai : la place de la bonne réponse n'aide pas
  const mix = () => questions.map((q) => shuffle(q.choices.map((_, j) => j)))
  const [order, setOrder] = useState(mix)

  const complete = answers.every((a) => a !== null)

  const submit = () => {
    const score = answers.reduce<number>((n, a, i) => n + (a === questions[i].answer ? 1 : 0), 0)
    setResult(score)
    onSubmit(score, questions.length)
  }
  const reset = () => {
    setAnswers(questions.map(() => null))
    setResult(null)
    setOrder(mix())
    setRound((r) => r + 1)
  }

  if (result !== null) {
    const perfect = result === questions.length
    return (
      <div className={`quiz-result ${perfect ? 'success' : 'retry'}`}>
        <p className="score">{result} / {questions.length}</p>
        {perfect ? (
          <p>🎉 Bravo, toutes les réponses sont exactes ! Un nouveau village est débloqué sur la carte.</p>
        ) : (
          <>
            <p>{result} bonne{result > 1 ? 's' : ''} réponse{result > 1 ? 's' : ''}. Relisez les documents et réessayez !</p>
            <button className="btn" onClick={reset}>Recommencer le QCM</button>
          </>
        )}
      </div>
    )
  }

  return (
    <form className="quiz" onSubmit={(e) => { e.preventDefault(); if (complete) submit() }}>
      {questions.map((q, i) => (
        <fieldset key={`${round}-${i}`}>
          <legend><span className="qn">{i + 1}</span> {q.question}</legend>
          {order[i].map((j) => (
            <label key={j} className={answers[i] === j ? 'chosen' : ''}>
              <input
                type="radio"
                name={`q${round}-${i}`}
                checked={answers[i] === j}
                onChange={() => setAnswers((a) => a.map((x, k) => (k === i ? j : x)))}
              />
              {q.choices[j]}
            </label>
          ))}
        </fieldset>
      ))}
      <button className="btn big" disabled={!complete}>
        {complete ? 'Valider mes réponses' : 'Répondez à toutes les questions'}
      </button>
    </form>
  )
}
