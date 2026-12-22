# U giru di e scole – Le tour de Corse des écoles (OCCE 2A)

Jeu sérieux participatif et coopératif de découverte de la Corse, d'après le
[cahier des charges](docs/cahier-des-charges.md) de l'OCCE de Corse-du-Sud.

Application web monopage (SPA) : **Vite + React + TypeScript**, carte
**MapLibre GL** avec les fonds de carte **MapTiler**.

## Le jeu

1. Une école s'inscrit comme **école lectrice** et reçoit un identifiant et un mot de passe.
2. Elle arrive sur une **carte de Corse** avec des punaises : une seule est active au départ.
3. En cliquant sur la punaise, elle ouvre l'**espace documentaire** du village
   (histoire, géographie, école, particularité, document audio/vidéo en langue corse).
4. Quand **tous les documents ont été consultés**, le **QCM** s'active.
5. Le QCM est **auto-correctif** : il donne le nombre de bonnes réponses puis se réinitialise.
6. Quand toutes les réponses sont justes, le **village suivant** se débloque, jusqu'à épuisement des villages.
7. Le **tableau de bord** montre qui a réussi quelle épreuve, avec un lien pour contacter chaque école.

Compte de démonstration (version sans serveur) : identifiant `demo`, mot de passe `demo`.

## Démarrer

```bash
npm install
cp .env.example .env   # puis renseigner VITE_MAPTILER_KEY
npm run dev            # http://localhost:5173
npm run build          # build statique dans dist/
```

Le dépôt contient un workflow (`.github/workflows/deploy-pages.yml`) qui publie
le site sur **GitHub Pages** à chaque push sur `main`. Il faut activer Pages
(*Settings → Pages → Source : GitHub Actions*) et créer le secret `MAPTILER_KEY`.

Le build (`dist/`) est un site statique : il peut être déposé sur n'importe quel
hébergement (GitHub Pages, Netlify, serveur de l'OCCE…). La navigation utilise
des URL en `#/…`, aucune configuration serveur n'est nécessaire.

> La clé MapTiler est visible dans le navigateur (c'est normal pour une clé de
> carte). Pensez à la restreindre aux domaines autorisés dans
> *MapTiler Cloud → Account → Keys → Allowed HTTP origins*.

## La fiche d'une école auteur

- À l'inscription, la commune est vérifiée dans le référentiel officiel
  ([geo.api.gouv.fr](https://geo.api.gouv.fr), codes Insee, sans clé), limité à la Corse.
  Pour une **école auteur**, le village est ajouté à la carte à la position de la mairie.
- La page **Ma fiche** (`#/ma-fiche`) permet à l'école de remplir ses documents, ses
  photos, son enregistrement et son QCM. Seul le compte de l'école peut la modifier.
- Une école lectrice peut devenir auteur depuis cette même page.
- Tant que les 5 documents et le QCM ne sont pas complets, la punaise est
  « en préparation » et ne bloque pas la progression des autres écoles.

## Ajouter ou modifier un village fourni avec le site

Le contenu est dans [`public/data/villages.json`](public/data/villages.json)
(aucune recompilation nécessaire). Les photos, dessins et enregistrements vont
dans `public/media/<village>/`.

```jsonc
{
  "id": "ajaccio",                 // identifiant unique, sans espace
  "name": "Ajaccio",
  "nameCo": "Aiacciu",             // nom en langue corse
  "coords": [8.7386, 41.9192],     // [longitude, latitude]
  "order": 1,                      // ordre de déblocage sur la carte
  "authorSchool": "École … d'Ajaccio",
  "documents": [
    {
      "id": "histoire",
      "kind": "histoire",          // histoire | geographie | ecole | particularite | langue-corse | autre
      "title": "…",
      "lang": "fr",                // "co" pour un écrit en langue corse
      "paragraphs": ["…", "…"],
      "images": [{ "src": "media/ajaccio/citadelle.jpg", "caption": "Dessin de Lisa, CM1" }],
      "media": { "type": "audio", "src": "media/ajaccio/lingua.mp3", "transcript": "…", "translation": "…" }
    }
  ],
  "quiz": [
    { "question": "…", "choices": ["A", "B", "C", "D"], "answer": 0 }  // answer = index de la bonne réponse
  ]
}
```

Les six villages fournis (Ajaccio, Cargèse, Bastelica, Sartène, Zonza,
Bonifacio) sont des **contenus d'exemple** (`"sample": true`) à remplacer par les
productions des écoles auteurs. Les textes en langue corse sont à faire relire
par un enseignant de LCC.

## Architecture

```
src/
  lib/types.ts        modèle de données (village, document, QCM, école, progression)
  lib/supabase.ts     client du serveur partagé ; lib/remote.ts : ses requêtes
  lib/api.ts          accès aux données + règles du jeu (déblocage, QCM)
  lib/game.tsx        état global React (école connectée, villages, progression)
  lib/communes.ts     recherche de commune (geo.api.gouv.fr)
  lib/files.ts        réduction des photos, lecture des enregistrements
  components/         carte (CorsicaMap), choix de commune, QCM, documents, éditeurs, en-tête
  pages/              connexion, inscription, carte, village, ma fiche, tableau de bord, le jeu
public/data/          contenu des villages
```

## Serveur partagé (Supabase)

Sans configuration, tout reste dans le **navigateur** (`localStorage`) : pratique
pour essayer, mais les écoles ne voient pas les fiches des autres. Pour une mise
en service réelle :

1. Créer un projet sur [supabase.com](https://supabase.com), dans une région de l'Union européenne.
2. **SQL Editor** : coller et exécuter [`supabase/schema.sql`](supabase/schema.sql) (une seule fois).
3. **Authentication → Sign In / Providers → Email** : désactiver *Confirm email*, ou bien
   configurer un serveur SMTP. Le service d'e-mail intégré de Supabase n'écrit qu'aux
   membres du projet : sans l'un des deux, les écoles ne peuvent pas s'inscrire.
4. Copier l'adresse du projet et la clé **publishable** (jamais la clé secrète) dans `.env`,
   et dans GitHub → *Settings → Secrets and variables → Actions → Variables* :
   `SUPABASE_URL` et `SUPABASE_PUBLISHABLE_KEY`.

**Valider une fiche** : l'inscription étant ouverte à tous, une nouvelle fiche n'est
visible que de son école. L'OCCE la relit puis coche `approved` dans
*Table Editor → villages*. Les modifications suivantes sont visibles sans nouvelle validation.

**Qui voit quoi** : rien n'est lisible sans compte. Une école connectée voit le nom, le
référent et l'e-mail des autres écoles (pour l'entraide), leur progression et les fiches
validées. Seul le compte propriétaire peut modifier une fiche : c'est la base qui le
contrôle. Les photos et les sons sont dans un espace privé.

**Mot de passe perdu** : l'OCCE en attribue un nouveau depuis Supabase ; il n'y a pas
encore de page « mot de passe oublié ».

Les comptes et fiches déjà créés dans un navigateur ne sont pas transférés.

## Pistes d'évolution (cahier des charges)

- autres langues que le corse et le français ;
- séquences audiovisuelles, défis proposés par les enfants ;
- plusieurs années / saisons de jeu.
