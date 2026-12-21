export default function AboutPage() {
  return (
    <div className="page narrow">
      <h1>Le jeu</h1>
      <p>
        <b>U giru di e scole</b> est un jeu sérieux participatif et coopératif de découverte de la Corse, proposé par
        l'OCCE de Corse-du-Sud.
      </p>
      <h2>Les écoles auteurs</h2>
      <p>Les élèves créent cinq documents sur leur village ou leur quartier, illustrés de photos ou de dessins :</p>
      <ul>
        <li>🏰 l'histoire du village ;</li>
        <li>⛰️ sa géographie ;</li>
        <li>🏫 leur école ;</li>
        <li>⭐ une particularité (une personne, un lieu, une anecdote) ;</li>
        <li>🎧 un document audio ou vidéo en langue corse ;</li>
      </ul>
      <p>…et un QCM sur ces documents. Au moins un des écrits est en langue corse.</p>
      <h2>Les écoles lectrices</h2>
      <ol>
        <li>Inscrivez votre école : vous obtenez un identifiant et un mot de passe.</li>
        <li>Sur la carte de Corse, cliquez sur la punaise du village accessible.</li>
        <li>Consultez tous les documents pour activer le QCM.</li>
        <li>Le QCM est auto-correctif : il donne le nombre de bonnes réponses puis se réinitialise.</li>
        <li>Toutes les réponses sont justes ? Un nouveau village apparaît sur votre carte !</li>
      </ol>
      <p>Le tableau de bord permet de savoir qui a réussi quelle épreuve et de contacter les autres écoles pour s'entraider.</p>
    </div>
  )
}
