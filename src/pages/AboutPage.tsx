import { useRegion } from '../lib/regions'

/** « La carte d'Alsace » → « la carte d'Alsace » : seule la première lettre change, pas le nom propre. */
const inSentence = (s: string) => s[0].toLowerCase() + s.slice(1)

export default function AboutPage() {
  const r = useRegion()
  return (
    <div className="page narrow">
      <h1>Le jeu</h1>
      <p>
        <b lang={r.language.code}>{r.gameTitle}</b> ({inSentence(r.subtitle)}) est un jeu sérieux participatif et
        coopératif de découverte du territoire et de sa langue, proposé par l'{r.occe}.
      </p>
      <h2>Les écoles auteurs</h2>
      <p>Les élèves créent cinq documents sur leur village ou leur quartier, illustrés de photos ou de dessins :</p>
      <ul>
        <li>🏰 l'histoire du village ;</li>
        <li>⛰️ sa géographie ;</li>
        <li>🏫 leur école ;</li>
        <li>⭐ une particularité (une personne, un lieu, une anecdote) ;</li>
        <li>🎧 un document audio ou vidéo {r.language.inLanguage} ;</li>
      </ul>
      <p>…et un QCM sur ces documents. Au moins un des écrits est {r.language.inLanguage}.</p>
      <h2>Les écoles lectrices</h2>
      <ol>
        <li>Inscrivez votre école : vous obtenez un identifiant et un mot de passe.</li>
        <li>Sur {inSentence(r.mapTitle)}, cliquez sur la punaise du village accessible.</li>
        <li>Consultez tous les documents pour activer le QCM.</li>
        <li>Le QCM est auto-correctif : il donne le nombre de bonnes réponses puis se réinitialise.</li>
        <li>Toutes les réponses sont justes ? Un nouveau village apparaît sur votre carte !</li>
      </ol>
      <p>Le tableau de bord permet de savoir qui a réussi quelle épreuve et de contacter les autres écoles pour s'entraider.</p>
      <p className="muted">Le jeu existe aussi pour d'autres territoires : <a href="#/">voir tous les espaces</a>.</p>
      <p className="muted"><a href="#/mentions-legales">Mentions légales et données personnelles</a></p>
    </div>
  )
}
