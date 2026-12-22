import type { QuizQuestion } from '../lib/types'

interface Props {
  questions: QuizQuestion[]
  onChange: (q: QuizQuestion[]) => void
}

export default function QuizEditor({ questions, onChange }: Props) {
  const patch = (i: number, p: Partial<QuizQuestion>) => onChange(questions.map((q, j) => (j === i ? { ...q, ...p } : q)))
  return (
    <>
      {questions.map((q, i) => (
        <fieldset className="card editor-question" key={i}>
          <legend>Question {i + 1}</legend>
          <div className="form">
            <label>Question<input value={q.question} onChange={(e) => patch(i, { question: e.target.value })} /></label>
            <p className="hint">Cochez la bonne réponse. Deux choix au minimum.</p>
            {q.choices.map((c, k) => (
              <div className="editor-choice" key={k}>
                <input type="radio" name={`answer-${i}`} aria-label={`Le choix ${k + 1} est la bonne réponse`} checked={q.answer === k} onChange={() => patch(i, { answer: k })} />
                <input aria-label={`Choix ${k + 1}`} placeholder={`Choix ${k + 1}`} value={c} onChange={(e) => patch(i, { choices: q.choices.map((x, m) => (m === k ? e.target.value : x)) })} />
              </div>
            ))}
            <button type="button" className="link" onClick={() => onChange(questions.filter((_, j) => j !== i))}>Supprimer la question</button>
          </div>
        </fieldset>
      ))}
      <button type="button" className="btn secondary" onClick={() => onChange([...questions, { question: '', choices: ['', '', '', ''], answer: -1 }])}>
        + Ajouter une question
      </button>
    </>
  )
}
