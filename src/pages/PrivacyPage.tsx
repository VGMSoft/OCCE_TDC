import { useEffect } from 'react'

/** Page commune à tous les espaces. Les mentions « À COMPLÉTER » sont à remplir et à faire relire par l'OCCE. */
export default function PrivacyPage() {
  useEffect(() => { document.title = 'Mentions légales et données personnelles – OCCE' }, [])
  return (
    <div className="page narrow">
      <a className="back" href="#/">← Accueil</a>
      <h1>Mentions légales et données personnelles</h1>

      <h2>Éditeur et hébergement</h2>
      <ul>
        <li>Éditeur : [À COMPLÉTER : association, adresse, téléphone ou e-mail]</li>
        <li>Responsable de la publication : [À COMPLÉTER]</li>
        <li>Site hébergé par GitHub Pages (GitHub, Inc.) ; comptes, fiches et fichiers hébergés par Supabase [À COMPLÉTER : région du projet]</li>
      </ul>

      <h2>Données enregistrées</h2>
      <ul>
        <li>à l'inscription : nom de l'école, commune, nom de l'enseignant·e référent·e, e-mail et mot de passe (chiffré) ;</li>
        <li>pour les écoles auteurs : textes, photos, dessins, PDF et enregistrements déposés dans la fiche ;</li>
        <li>pendant le jeu : documents consultés et résultats des QCM, pour l'école entière et non par élève.</li>
      </ul>
      <p>Ces données servent à faire fonctionner le jeu et à permettre l'entraide entre écoles. Le site n'affiche pas de publicité.</p>

      <h2>Qui les voit</h2>
      <ul>
        <li>les écoles inscrites dans le même espace : nom de l'école, commune, référent·e, e-mail, résultats et fiches validées ;</li>
        <li>l'OCCE de l'espace et l'administration du site, pour gérer les comptes et relire les fiches.</li>
      </ul>
      <p>
        Les fiches sont relues par l'OCCE avant d'être visibles des autres écoles. N'indiquez pas le nom de famille des élèves, et ne
        déposez de photo ou de voix reconnaissable qu'avec l'autorisation des responsables légaux.
      </p>

      <h2>Services extérieurs</h2>
      <p>
        Le fond de carte est fourni par MapTiler et la recherche de commune par l'API Géo (geo.api.gouv.fr). Votre navigateur les contacte
        directement et leur transmet donc votre adresse IP. Une fiche peut aussi contenir un enregistrement hébergé sur un autre site.
      </p>
      <p>La connexion est gardée dans le stockage de votre navigateur, jusqu'à la déconnexion.</p>

      <h2>Durée et droits</h2>
      <p>Durée de conservation : [À COMPLÉTER]. La suppression d'un compte efface sa fiche, ses fichiers et ses résultats.</p>
      <p>
        Pour consulter, corriger ou supprimer vos données, écrivez à [À COMPLÉTER : adresse de contact]. En cas de difficulté, vous pouvez
        saisir la CNIL (<a href="https://www.cnil.fr">cnil.fr</a>).
      </p>
    </div>
  )
}
