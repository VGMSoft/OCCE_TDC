# Le tour des écoles (OCCE) – Corse, Pays basque, Bretagne, Alsace, Occitanie

Jeu sérieux participatif et coopératif de découverte d'un territoire et de sa langue
régionale, d'après le [cahier des charges](docs/cahier-des-charges.md) de l'OCCE de
Corse-du-Sud.

**Site en ligne : <https://vgmsoft.github.io/OCCE_TDC/>**

Application web monopage : **Vite + React + TypeScript**, carte **MapLibre GL** avec les fonds
**MapTiler**, serveur partagé **Supabase** (facultatif).

## Les espaces

La page d'accueil présente cinq drapeaux. Chacun mène à un **espace** cloisonné :

| Espace | Adresse | Jeu | Langue |
|---|---|---|---|
| Corse | `#/corse/…` | *U giru di e scole* | corse (`co`) |
| Pays basque | `#/pays-basque/…` | *Eskolen itzulia* | basque (`eu`) |
| Bretagne | `#/bretagne/…` | *Tro ar skolioù* | breton (`br`) |
| Alsace | `#/alsace/…` | *D'Rundreis vun de Schuele* | alsacien (`gsw`) |
| Occitanie | `#/occitanie/…` | *Lo torn de las escòlas* | occitan (`oc`) |

Chaque espace a sa carte, ses villages fournis, ses écoles, ses fiches, sa progression, son tableau
de bord et ses administrateurs OCCE. Rien ne passe d'un espace à l'autre ; seul le super
administrateur est commun à tous.

**Ajouter un espace** : une entrée dans [`src/lib/regions.ts`](src/lib/regions.ts) (titres, langue,
carte, communes autorisées, couleurs), un fichier de villages, un drapeau
(`src/components/Flag.tsx`) et, pour le mode partagé, une ligne dans la table `regions`
([`1_schema.sql`](supabase/1_schema.sql), à exécuter **avant** de publier le site).

## Mode navigateur ou mode partagé

Le mode est choisi au moment du build et vaut pour tous les espaces :

| | Mode navigateur (par défaut) | Mode partagé (Supabase) |
|---|---|---|
| Activé quand | rien n'est configuré | `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` sont renseignées |
| Usage | essais, démonstration | mise en service entre écoles |
| Comptes, fiches, progression | sur l'appareil utilisé uniquement | communs à toutes les écoles de l'espace |
| Identifiant de connexion | tiré du nom de la commune | e-mail |
| Droits | contrôlés par l'application (contournables) | contrôlés par la base |
| Validation des fiches par l'OCCE | non | oui |
| Mot de passe oublié | l'OCCE en crée un nouveau | lien envoyé par e-mail |
| PDF et enregistrement audio | 1 Mo maximum | 10 Mo maximum |

Comptes fournis en mode navigateur, avec un mot de passe identique à l'identifiant : `demo`,
`admin_occe2A` (Corse), `admin_occe64` (Pays basque), `admin_occebzh` (Bretagne),
`admin_occealsace` (Alsace), `admin_occeoccitanie` (Occitanie) et `super_admin`.

> Ces mots de passe sont publics (ils sont dans ce dépôt). Ils ne donnent accès qu'aux données de
> l'appareil et n'existent pas en mode partagé.

## Le jeu

1. Une école s'inscrit comme **école lectrice** ou **école auteur** (qui est aussi lectrice) et reçoit
   un identifiant et un mot de passe, affichés une seule fois. Une école est identifiée par son
   **nom et sa commune** : deux écoles d'une même commune doivent porter des noms différents
   (comparaison sans majuscules, accents ni ponctuation).
2. Elle arrive sur la **carte de son espace** avec des punaises : une seule est active au départ.
3. En cliquant sur la punaise, elle ouvre l'**espace documentaire** du village
   (histoire, géographie, école, particularité, document audio/vidéo dans la langue régionale).
4. Quand **tous les documents ont été consultés**, le **QCM** s'active.
5. Le QCM est **auto-correctif** : il donne le nombre de bonnes réponses puis se réinitialise.
6. Quand toutes les réponses sont justes, le **village suivant** se débloque, jusqu'à épuisement des villages.
7. Le **tableau de bord** montre qui a réussi quelle épreuve, avec un lien pour contacter chaque école.

## Démarrer

```bash
npm install
cp .env.example .env   # puis renseigner VITE_MAPTILER_KEY (Windows, invite de commandes : copy)
npm run dev            # http://localhost:5173
npm run build          # build statique dans dist/
```

Le dépôt contient un workflow (`.github/workflows/deploy-pages.yml`) qui publie
le site sur **GitHub Pages** à chaque push sur `main`. Il faut activer Pages
(*Settings → Pages → Source : GitHub Actions*) et créer le secret `MAPTILER_KEY`.

| Réglage GitHub (*Secrets and variables → Actions*) | Onglet | Rôle |
|---|---|---|
| `MAPTILER_KEY` | Secrets | fond de carte |
| `SUPABASE_URL` | Variables | mode partagé (facultatif) |
| `SUPABASE_PUBLISHABLE_KEY` | Variables | mode partagé (facultatif) |

Ces valeurs sont lues pendant le build : après un changement, relancer le
workflow (*Actions → Déploiement GitHub Pages → Run workflow*).

Le build (`dist/`) est un site statique : il peut être déposé sur n'importe quel
hébergement (GitHub Pages, Netlify, serveur de l'OCCE…). La navigation utilise
des URL en `#/…`, aucune configuration serveur n'est nécessaire.

> La clé MapTiler est visible dans le navigateur (c'est normal pour une clé de
> carte). Pensez à la restreindre aux domaines autorisés dans
> *MapTiler Cloud → Account → Keys → Allowed HTTP origins*.

## Kits de déploiement

Deux kits prêts à l'emploi, avec leur mode d'emploi (`LISEZ-MOI.pdf`, créé à partir
de [`kits/guides/`](kits/guides)). Ils sont reconstruits à chaque
déploiement par [`kits/construire.sh`](kits/construire.sh) : ils correspondent toujours au site en ligne.
Ils fonctionnent sous **Windows** (`.bat`), **Mac** (`.command`) et **Linux** (`.sh`) : ces lanceurs appellent tous
[`kits/kit.mjs`](kits/kit.mjs), le seul fichier à modifier. Le workflow `kits.yml` les essaie sur les trois systèmes.

- **Démo locale** : le site sur un ordinateur, avec les villages d'exemple (JSON), sans serveur.
  Demande Node.js. **[Télécharger kit-demo-locale.zip](https://vgmsoft.github.io/OCCE_TDC/kits/kit-demo-locale.zip)**
- **Supabase** : la mise en service partagée entre écoles, avec les scripts SQL (création et mise
  à jour, contrôle, écoles démo en option) et le site à publier.
  **[Télécharger kit-supabase.zip](https://vgmsoft.github.io/OCCE_TDC/kits/kit-supabase.zip)**

## La fiche d'une école auteur

- À l'inscription, la commune est vérifiée dans le référentiel officiel
  ([geo.api.gouv.fr](https://geo.api.gouv.fr), codes Insee, sans clé), limité au territoire de l'espace
  (Corse ; Pyrénées-Atlantiques pour le Pays basque ; Bretagne ; Bas-Rhin et Haut-Rhin pour l'Alsace ; Occitanie).
  Pour une **école auteur**, le village est ajouté à la carte à la position de la mairie.
- La page **Ma fiche** permet à l'école de remplir ses documents, ses
  photos, son enregistrement et son QCM. Seul le compte de l'école peut la modifier.
- Le nom et la position peuvent être ajustés, par exemple pour un hameau ou un quartier.
- « + Ajouter un document » ouvre le choix de fichiers (photos ou PDF) ; un fichier Word est à exporter en PDF.
- Les photos sont réduites automatiquement ; une vidéo s'ajoute par l'adresse d'un fichier en ligne.
- Une école lectrice peut devenir auteur depuis cette même page.
- Tant que les 5 documents et le QCM ne sont pas complets, la punaise est
  « en préparation » et ne bloque pas la progression des autres écoles.
- Une fiche validée puis modifiée est masquée jusqu'à une nouvelle validation par l'OCCE (mode partagé).
- Une fiche complète (et validée, en mode partagé) entre dans le jeu, après les villages
  fournis avec le site et dans l'ordre de création des fiches.

## Administration (OCCE)

La page **Administration** d'un espace s'ouvre à la connexion d'un administrateur OCCE. Pour y revenir :
drapeau (accueil), puis menu « Administration ». Elle liste les écoles de l'espace, avec recherche et
filtres, et permet de :

- changer les **droits** d'une école (lectrice ou auteur) ; une école à qui l'OCCE a retiré le droit
  auteur ne peut pas le reprendre seule ;
- voir d'un coup d'œil, à côté du nom, si le compte est **actif ou inactif** et si la fiche est **validée** ;
- par le menu « … » : voir la fiche, la **valider** ou retirer la validation (mode partagé ; elle repasse à
  valider si l'école la modifie), **désactiver ou réactiver** le compte (un compte inactif ne peut plus se
  connecter), dépanner un **mot de passe**, modifier l'**e-mail**, le **nom** ou le
  **référent** ;
- **afficher ou masquer les écoles démo** et leurs villages dans tout l'espace. Rien n'est supprimé.

La fiche d'une école inactive ou redevenue lectrice est masquée, mais conservée.

### Super administrateur

Il se connecte par le menu « Administration » de l'accueil et gère **tous les espaces** depuis la page
**Tous les comptes** : mêmes actions que les administrateurs OCCE, y compris la **validation des fiches**
(filtre « Fiches à valider »), plus la **suppression** d'un compte et la création des **administrateurs OCCE** de chaque espace.

Des **cases à cocher** en tête de ligne permettent d'agir sur plusieurs comptes à la fois, par le menu
« … » de la barre de sélection : réactiver, désactiver, passer en école auteur ou lectrice, valider les
fiches, nouveaux mots de passe (ou liens de mot de passe avec Supabase), supprimer. Chaque action ne
s'applique qu'aux comptes concernés, et un bilan s'affiche au-dessus du tableau.

Les **écoles démo** fournies avec le site se suppriment aussi, une par une (menu « … ») ou en masse : leur
village disparaît de la carte de l'espace. Elles se rétablissent dans **Paramètres → Écoles démo supprimées**.
Avec Supabase, cette liste est enregistrée dans la base (colonne `regions.removed_demo_villages`).

L'onglet **Paramètres** réunit les réglages du site entier :

- **Espaces affichés** : un espace décoché disparaît de la page d'accueil et de son menu
  « Administration ». Rien n'est supprimé, ses comptes restent actifs et son adresse directe
  (`#/bretagne`…) fonctionne toujours. En mode navigateur, le réglage ne vaut que sur l'appareil.
- **Écoles démo affichées** : même réglage que dans l'administration de chaque espace. À laisser décoché
  si les écoles démo ont été ajoutées dans la base, sinon leurs villages apparaissent deux fois.

Pour ajouter un paramètre : une carte de plus dans `src/pages/SettingsPage.tsx`.

### Écoles démo

Ce sont le compte `demo` et les autrices des villages fournis avec le site, signalées par un badge
« Démo ». Les autrices ne sont pas des comptes : on ne peut ni s'y connecter ni les modifier.

## Ajouter ou modifier un village fourni avec le site

Le contenu de chaque espace est dans `public/data/<espace>/villages.json`
([Corse](public/data/corse/villages.json), [Pays basque](public/data/pays-basque/villages.json),
[Bretagne](public/data/bretagne/villages.json), [Alsace](public/data/alsace/villages.json),
[Occitanie](public/data/occitanie/villages.json)), sans code à modifier. Les photos, dessins et
enregistrements vont dans `public/media/<village>/`.

```jsonc
{
  "id": "ajaccio",                 // identifiant unique, sans espace
  "name": "Ajaccio",
  "nameCo": "Aiacciu",             // nom dans la langue régionale (corse, basque, breton, alsacien, occitan)
  "coords": [8.7386, 41.9192],     // [longitude, latitude]
  "order": 1,                      // ordre de déblocage sur la carte
  "authorSchool": "École … d'Ajaccio",
  "demo": true,                    // village démo, masquable par l'OCCE ; à retirer pour un vrai contenu
  "documents": [
    {
      "id": "histoire",
      "kind": "histoire",          // histoire | geographie | ecole | particularite | langue-corse | autre
                                   // (« langue-corse » = document dans la langue régionale de l'espace)
      "title": "…",
      "lang": "fr",                // "co", "eu", "br", "gsw" ou "oc" pour un écrit dans la langue régionale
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

Les villages fournis sont des **contenus d'exemple** (`"demo": true`) à remplacer par les
productions des écoles auteurs :

- Corse : Ajaccio, Cargèse, Bastelica, Sartène, Zonza, Bonifacio ;
- Pays basque : Bayonne, Saint-Jean-de-Luz, Ainhoa, Espelette, Saint-Jean-Pied-de-Port, Mauléon-Licharre ;
- Bretagne : Rennes, Saint-Malo, Perros-Guirec, Locronan, Quimper, Carnac ;
- Alsace : Strasbourg, Wissembourg, Obernai, Sélestat, Riquewihr, Mulhouse ;
- Occitanie : Toulouse, Albi, Millau, Nîmes, Carcassonne, Foix.

Les textes en corse, en basque, en breton, en alsacien et en occitan (titres du jeu compris) sont à faire relire par un enseignant de la langue.

## Architecture

```
src/
  Root.tsx            aiguillage : accueil (#/), espace (#/<espace>/…) ou super administration (#/occe/…)
  RegionApp.tsx       un espace : son routeur, ses couleurs, ses données
  OcceApp.tsx         super administration de tous les espaces
  lib/regions.ts      configuration des espaces
  lib/types.ts        modèle de données (village, document, QCM, école, progression)
  lib/api.ts          accès aux données (choix du mode) + règles du jeu (déblocage, QCM)
  lib/remote.ts       requêtes du mode partagé
  lib/supabase.ts     client Supabase : session, tables, fichiers
  lib/game.tsx        état global React (école connectée, villages, progression)
  lib/communes.ts     recherche de commune (geo.api.gouv.fr)
  lib/files.ts        préparation des photos, PDF et enregistrements
  components/         carte, drapeaux, choix de commune, QCM, documents, éditeurs, menus, en-tête
  pages/              une page par écran
public/data/<espace>/ villages fournis avec le site
supabase/             base du mode partagé, dans l'ordre d'exécution :
  1_schema.sql        tables, droits, fichiers ; crée la base ou la met à jour
  2_super_admin.sql   premier compte super administrateur
  3_verification.sql  contrôle de l'installation
  option_*.sql        ajouter ou retirer 30 écoles démo dans la base
kits/                 sources des kits de déploiement (démo locale, Supabase)
tests/                tests du contenu (npm test) et des règles de la base (tests/sql/lancer.sh)
```

## Installer le serveur partagé (Supabase)

Un seul projet Supabase sert tous les espaces.

### Créer la base

1. Créer un projet sur [supabase.com](https://supabase.com), dans une région de l'Union européenne.
2. **SQL Editor** : coller et exécuter [`1_schema.sql`](supabase/1_schema.sql), en entier.
3. **Authentication → SMTP** : configurer un serveur d'envoi, **Brevo** (voir
   [Envoi des e-mails](#envoi-des-e-mails-brevo)). Le service intégré n'écrit qu'aux membres
   du projet Supabase : sans SMTP, pas de lien de mot de passe, et il faut désactiver *Confirm email*
   (*Sign In / Providers → Email*) pour que les écoles puissent s'inscrire.
4. **Authentication → URL Configuration** : mettre `https://vgmsoft.github.io/OCCE_TDC/` dans *Site URL*
   et dans *Redirect URLs*.
5. **Créer le super administrateur** : *Authentication → Users → Add user*, avec un mot de passe solide,
   puis mettre son adresse dans [`2_super_admin.sql`](supabase/2_super_admin.sql) et l'exécuter dans *SQL Editor*.
   Exécuter ensuite [`3_verification.sql`](supabase/3_verification.sql) : chaque ligne doit afficher « OK ».

6. **GitHub → Settings → Secrets and variables → Actions → Variables** : ajouter `SUPABASE_URL` et
   `SUPABASE_PUBLISHABLE_KEY` (clé *publishable*, jamais la clé secrète), puis relancer le déploiement.
7. Se connecter en super administrateur et créer les administrateurs OCCE de chaque espace.
8. Vérifier avec deux écoles de test, sur deux appareils.

Les comptes et fiches créés auparavant dans un navigateur ne sont pas transférés.

### Mettre à jour la base

Le même script sert à la création et aux mises à jour. À chaque nouvelle version du site, **avant de publier** :
exécuter `1_schema.sql` en entier dans *SQL Editor*, puis `3_verification.sql`. Le script ajoute ce qui manque,
remplace les fonctions, les règles et les droits, et garde les comptes, les fiches et les réglages. En cas
d'erreur, rien n'est modifié.

Pour faire évoluer la base, modifier `1_schema.sql` seulement : une nouvelle colonne va dans `create table` et,
pour les bases existantes, dans un `alter table … add column if not exists` juste après.
`tests/sql/lancer.sh` vérifie qu'une base ancienne devient identique à une base neuve.

### Écoles démo dans la base (facultatif)

[`option_ajouter_ecoles_demo.sql`](supabase/option_ajouter_ecoles_demo.sql) ajoute 30 écoles démo, qui remplacent
les exemples du site ; [`option_retirer_ecoles_demo.sql`](supabase/option_retirer_ecoles_demo.sql) les retire.

### Envoi des e-mails (Brevo)

Le serveur SMTP cible est [Brevo](https://www.brevo.com) (offre gratuite : 300 e-mails par jour). Il n'est
pas encore configuré.

**Prérequis : un compte Brevo ouvert avec une adresse organisationnelle de l'OCCE**, et non une adresse
personnelle (Gmail, Orange, Outlook…). Cette adresse sert aussi d'expéditeur. La personne qui gère le nom de
domaine de l'OCCE doit ajouter les enregistrements DNS fournis par Brevo, pour limiter le risque de spam.

| Réglage SMTP dans Supabase | Valeur |
| --- | --- |
| Serveur | `smtp-relay.brevo.com` |
| Port | `587` |
| Identifiant | celui affiché par Brevo sur sa page SMTP |
| Mot de passe | une clé SMTP créée dans Brevo |
| Expéditeur | l'adresse de l'OCCE validée dans Brevo |

La clé SMTP est secrète : elle se colle uniquement dans Supabase, jamais dans le dépôt ni dans les variables
GitHub.

### Schéma de la base

```mermaid
erDiagram
  AUTH_USERS ||--o| ADMINS : "compte OCCE"
  AUTH_USERS ||--o| SCHOOLS : "compte école"
  REGIONS ||--o{ ADMINS : "espace"
  REGIONS ||--o{ SCHOOLS : "espace"
  SCHOOLS ||--o| VILLAGES : "fiche"
  SCHOOLS ||--o{ DOCUMENT_READS : "lectures"
  SCHOOLS ||--o{ QUIZ_ATTEMPTS : "essais"
  AUTH_USERS["auth.users (Supabase)"] {
    uuid id PK
    text email
  }
  REGIONS["regions"] {
    text id PK "corse, pays-basque, bretagne, alsace, occitanie"
    text name
    float west "limites de la carte"
    float south
    float east
    float north
    boolean show_demo_schools
    text_array removed_demo_villages "exemples retirés"
    boolean visible "affiché sur l'accueil"
  }
  ADMINS["admins"] {
    uuid id PK, FK
    text region_id FK "vide : super administrateur"
    text name
    text email
    boolean active
    timestamptz created_at
  }
  SCHOOLS["schools"] {
    uuid id PK, FK
    text region_id FK
    text name "unique dans la commune"
    text commune
    text commune_code "code Insee"
    text teacher
    text email
    text role "lectrice ou auteur"
    boolean role_locked "rôle fixé par l'OCCE"
    boolean active
    timestamptz created_at
  }
  VILLAGES["villages"] {
    uuid school_id PK, FK "une fiche par école"
    integer position "ordre dans le jeu"
    text name
    text name_regional
    float lng
    float lat
    jsonb documents
    jsonb quiz
    boolean approved "validée par l'OCCE"
  }
  DOCUMENT_READS["document_reads"] {
    uuid school_id PK, FK
    text village_id PK
    text document_id PK
    timestamptz read_at
  }
  QUIZ_ATTEMPTS["quiz_attempts"] {
    bigint id PK
    uuid school_id FK
    text village_id
    integer score
    integer total
    timestamptz created_at
  }
```

- **Cloisonnement** : l'espace n'est noté que sur `schools` et `admins` ; les autres tables en dépendent
  par leur école.
- **Progression** : on ne fait qu'ajouter des lignes. Plusieurs appareils d'une même classe peuvent jouer
  en même temps. Un village est réussi au premier essai sans faute (vue `school_results`).
- **Fiches** : documents et QCM restent en JSON, car ils se lisent et s'enregistrent d'un bloc.
- **Contenu** : la base refuse une fiche mal formée (`private.check_content`).
- **Fichiers** : le stockage privé `fiches` contient un dossier par école, à son identifiant, limité à
  100 fichiers et 50 Mo. Un fichier choisi mais jamais enregistré est effacé au premier enregistrement de la
  fiche, après un jour. Supprimer une école depuis le site efface aussi tout son dossier ; depuis Supabase, il faut les supprimer
  à la main (*Storage → fiches*).

### Qui voit quoi

- Sans compte : aucune donnée des écoles. Seuls les villages fournis avec le site et la liste des
  espaces (affichés ou masqués) sont publics.
- Une école : les écoles actives de **son espace** (nom, référent et e-mail, pour l'entraide), leurs
  résultats et les fiches validées. Elle ne modifie que sa fiche.
- Un administrateur OCCE : toutes les écoles et les fiches de **son espace**.
- Le super administrateur : tout.

L'inscription étant ouverte à tous, une nouvelle fiche n'est visible des autres qu'après sa validation
par l'OCCE. Toute modification par l'école la masque jusqu'à une nouvelle validation.

### Mentions légales

La page `#/mentions-legales` (`src/pages/PrivacyPage.tsx`) contient des mentions **« À COMPLÉTER »** : à remplir
et à faire relire par l'OCCE avant l'ouverture aux écoles.

## Pistes d'évolution

- autres langues étrangères en plus des langues régionales et du français ;
- séquences audiovisuelles, défis proposés par les enfants ;
- plusieurs années / saisons de jeu.
