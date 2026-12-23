# Le tour des écoles (OCCE) – Corse, Pays basque, Bretagne

Jeu sérieux participatif et coopératif de découverte d'un territoire et de sa langue
régionale, d'après le [cahier des charges](docs/cahier-des-charges.md) de l'OCCE de
Corse-du-Sud.

## Les espaces

La page d'accueil (`#/`) présente trois drapeaux. Chacun mène à la page de connexion
d'un **espace** cloisonné :

| Espace | Adresse | Jeu | Langue | Administrateur OCCE |
|---|---|---|---|---|
| Corse | `#/corse/…` | *U giru di e scole* | corse (`co`) | `admin_occe2A` |
| Pays basque | `#/pays-basque/…` | *Eskolen itzulia* | basque (`eu`) | `admin_occe64` |
| Bretagne | `#/bretagne/…` | *Tro ar skolioù* | breton (`br`) | `admin_occebzh` |

Chaque espace a sa carte, ses villages fournis (`public/data/<espace>/villages.json`), ses
écoles, ses fiches, sa progression, son tableau de bord et son administrateur OCCE. Seul le
**super administrateur** (`super_admin`) est commun aux trois espaces. Rien ne passe d'un espace à l'autre : une école inscrite en
Bretagne n'existe pas en Corse. La configuration de chaque espace (titres, langue, emprise de
la carte, communes autorisées, couleurs…) est dans [`src/lib/regions.ts`](src/lib/regions.ts) :
ajouter un espace revient à y ajouter une entrée, un fichier de villages et un drapeau
(`src/components/Flag.tsx`).

Les anciennes adresses (`#/connexion`, `#/village/…`) mènent à l'espace Corse, et les données
Corse déjà enregistrées dans un navigateur sont conservées. L'ancien compte `admin_occe` devient
`admin_occe2A` (s'il avait gardé son mot de passe provisoire).

Application web monopage (SPA) : **Vite + React + TypeScript**, carte
**MapLibre GL** avec les fonds de carte **MapTiler**, serveur partagé facultatif
avec **Supabase**.

**Site en ligne : <https://vgmsoft.github.io/OCCE_TDC/>**

Le site fonctionne dans l'un de ces deux modes, choisi au moment du build :

| | Mode navigateur (par défaut) | Mode partagé (Supabase) |
|---|---|---|
| Activé quand | rien n'est configuré | `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` sont renseignées |
| Usage | essais, démonstration | mise en service entre écoles |
| Comptes, fiches, progression | sur l'appareil utilisé uniquement | communs à toutes les écoles |
| Identifiant de connexion | tiré du nom de la commune | e-mail de l'école |
| Compte `demo` / `demo` | oui | non |
| « Seule l'école modifie sa fiche » | contrôlé par l'application (contournable) | contrôlé par la base |
| Administrateur de l'OCCE | `admin_occe2A`, `admin_occe64`, `admin_occebzh` (mot de passe provisoire identique) | comptes créés par le super admin |
| Super administrateur | `super_admin` / `super_admin`, espace OCCE ou n'importe quel espace (provisoire) | un compte désigné dans la base |
| Espaces concernés | les trois | **Corse uniquement** pour l'instant (voir plus bas) |
| Validation des fiches par l'OCCE | non | oui |
| PDF et enregistrement audio | 1 Mo maximum | 10 Mo maximum |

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
cp .env.example .env   # puis renseigner VITE_MAPTILER_KEY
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

## La fiche d'une école auteur

- À l'inscription, la commune est vérifiée dans le référentiel officiel
  ([geo.api.gouv.fr](https://geo.api.gouv.fr), codes Insee, sans clé), limité au territoire de l'espace
  (Corse ; Pyrénées-Atlantiques pour le Pays basque ; Bretagne).
  Pour une **école auteur**, le village est ajouté à la carte à la position de la mairie.
- La page **Ma fiche** (`#/ma-fiche`) permet à l'école de remplir ses documents, ses
  photos, son enregistrement et son QCM. Seul le compte de l'école peut la modifier.
- Le nom et la position peuvent être ajustés, par exemple pour un hameau ou un quartier.
- « + Ajouter un document » ouvre le choix de fichiers (photos ou PDF) ; un fichier Word est à exporter en PDF.
- Les photos sont réduites automatiquement ; une vidéo s'ajoute par l'adresse d'un fichier en ligne.
- Une école lectrice peut devenir auteur depuis cette même page.
- Tant que les 5 documents et le QCM ne sont pas complets, la punaise est
  « en préparation » et ne bloque pas la progression des autres écoles.
- Une fiche complète (et validée, en mode partagé) entre dans le jeu, après les villages
  fournis avec le site et dans l'ordre de création des fiches.

## Administration (OCCE)

La page **Administration** (`#/admin`) est réservée aux comptes de l'OCCE. Elle s'ouvre à la connexion ; pour y
revenir, passer par le drapeau (accueil) puis le menu « Administration », sans retaper le mot de passe. Elle liste les écoles
inscrites, avec recherche et filtres, et permet de :

- changer les **droits** d'une école (lectrice ou auteur). Une école dont l'OCCE a retiré le
  droit auteur ne peut pas le reprendre seule ;
- rendre un compte **actif ou inactif** : un compte inactif ne peut plus se connecter ;
- relire une fiche et la **valider** (mode partagé) ;
- dépanner un **mot de passe oublié** : envoi d'un lien par e-mail (mode partagé) ou création
  d'un nouveau mot de passe à transmettre à l'école (mode navigateur) ;
- modifier l'**e-mail** d'une école, ou son **nom et son référent** (mode navigateur), par le menu
  « … » : utile pour distinguer deux écoles d'une même commune, le nom restant unique dans la commune.

La fiche d'une école inactive ou redevenue lectrice est masquée, mais conservée.

### Super administrateur

Le super administrateur est **commun aux trois espaces** et dispose d'un **espace OCCE neutre**
(`#/occe/…`, en gris, sans drapeau), accessible par le menu « Administration » en haut de la page d'accueil.
Il s'y connecte avec `super_admin` ; s'il se connecte depuis un espace, il y est envoyé directement.
Les autres comptes ne peuvent pas entrer dans l'espace OCCE.

Sa page **Tous les comptes** (`#/occe/comptes`) rassemble les écoles et les administrateurs OCCE de tous
les espaces, avec filtres par espace et par type de compte et recherche. Le menu « … » de chaque compte
permet de voir la fiche (écoles), d'ouvrir l'espace (administrateurs OCCE) et, sans en changer : **nouveau mot de passe**, modification de l'e-mail, du nom et du référent
(écoles), passage en école auteur ou lectrice, désactivation ou réactivation, suppression. Un formulaire
en bas de page crée un **admin OCCE** dans l'espace choisi. La page signale aussi les **doublons
possibles** (même nom, même commune) inscrits avant la règle d'unicité.

Les liens Corse, Pays basque et Bretagne de son en-tête ouvrent l'Administration de chaque espace, où il
reste connecté ; lui seul peut y **supprimer une école**. Dans un espace, son menu propose « Espace OCCE »
pour revenir.

Les **écoles démo** sont le compte de démonstration (`demo`) et les autrices des villages fournis avec
le site. Un indicateur `demo` (vrai ou faux) les signale, et un badge « Démo » les accompagne dans
l'Administration de chaque espace et dans Tous les comptes. Les autrices ne sont pas des comptes : on ne
peut ni s'y connecter ni les modifier.

### Paramètre « Afficher les écoles démo »

Chaque administration OCCE a ce réglage, propre à son espace et coché par défaut. Décoché, il masque les
écoles démo **et leurs villages** pour tout l'espace : carte, progression, tableau de bord et
Administration. Rien n'est supprimé, et la progression déjà faite revient si on le recoche. Le super
administrateur continue de voir ces écoles dans Tous les comptes, avec le statut « Masquée ».

Il est enregistré dans le navigateur, ou dans la table `settings` (clé `show_demo_schools`) en mode partagé.

En mode navigateur, l'ancien `super_admin` de l'espace Corse est repris (avec son mot de passe, s'il avait
été changé) ; ceux créés dans les autres espaces disparaissent.

> Les mots de passe provisoires des comptes `admin_occe2A`, `admin_occe64`, `admin_occebzh` et
> `super_admin` sont publics (ils sont dans ce dépôt). Ils n'existent qu'en mode navigateur, où
> ils ne donnent accès qu'aux données de l'appareil.

## Ajouter ou modifier un village fourni avec le site

Le contenu de chaque espace est dans `public/data/<espace>/villages.json`
([Corse](public/data/corse/villages.json), [Pays basque](public/data/pays-basque/villages.json),
[Bretagne](public/data/bretagne/villages.json)), sans code à modifier. Les photos, dessins et
enregistrements vont dans `public/media/<village>/`.

```jsonc
{
  "id": "ajaccio",                 // identifiant unique, sans espace
  "name": "Ajaccio",
  "nameCo": "Aiacciu",             // nom dans la langue régionale (corse, basque, breton)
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
      "lang": "fr",                // "co", "eu" ou "br" pour un écrit dans la langue régionale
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
- Bretagne : Rennes, Saint-Malo, Perros-Guirec, Locronan, Quimper, Carnac.

Les textes en corse, en basque et en breton sont à faire relire par un enseignant de la langue.

## Architecture

```
src/
  Root.tsx            aiguillage : page d'accueil (#/) ou espace (#/<espace>/…)
  RegionApp.tsx       un espace : son routeur, ses couleurs, ses données
  OcceApp.tsx         espace OCCE neutre (#/occe) : super administration de tous les espaces
  lib/regions.ts      configuration des espaces (Corse, Pays basque, Bretagne)
  lib/types.ts        modèle de données (village, document, QCM, école, progression)
  lib/api.ts          accès aux données (choix du mode) + règles du jeu (déblocage, QCM)
  lib/remote.ts       requêtes du mode partagé
  lib/supabase.ts     client Supabase : session, tables, fichiers
  lib/game.tsx        état global React (école connectée, villages, progression)
  lib/communes.ts     recherche de commune (geo.api.gouv.fr)
  lib/files.ts        préparation des photos et des enregistrements
  lib/useMediaUrl.ts  adresse affichable d'un média
  components/         carte (RegionMap), drapeaux, choix de commune, QCM, documents, éditeurs, en-tête
  pages/              accueil (drapeaux), tous les comptes et connexion de l'espace OCCE (super admin), connexion, inscription, carte, village, ma fiche, tableau de bord, administration, mot de passe, le jeu
public/data/<espace>/ contenu des villages fournis avec le site
supabase/             base du mode partagé : schema.sql (tables, droits, fichiers), admin.sql et super-admin.sql (OCCE), unique-school.sql (école unique par commune), settings.sql (paramètres)
```

## Serveur partagé (Supabase)

> **Pour l'instant, seul l'espace Corse utilise le serveur** quand il est configuré
> (`remote: true` dans `src/lib/regions.ts`). Le Pays basque et la Bretagne restent en mode
> navigateur : la base n'a pas encore de colonne « espace » pour séparer leurs données.
> C'est la prochaine étape (une colonne `region` sur `schools`, `villages` et `progress`, et
> des règles d'accès par espace).

Pour passer du mode navigateur au mode partagé :

1. Créer un projet sur [supabase.com](https://supabase.com), dans une région de l'Union européenne.
2. **SQL Editor** : coller et exécuter [`supabase/schema.sql`](supabase/schema.sql),
   puis [`supabase/admin.sql`](supabase/admin.sql), puis
   [`supabase/super-admin.sql`](supabase/super-admin.sql), puis
   [`supabase/unique-school.sql`](supabase/unique-school.sql), puis
   [`supabase/settings.sql`](supabase/settings.sql) (une seule fois chacun, dans cet ordre).
   `unique-school.sql` interdit deux écoles de même nom dans la même commune ; sur une base existante, il
   échoue tant que des doublons existent.
3. **Authentication → Sign In / Providers → Email** : désactiver *Confirm email*, ou bien
   configurer un serveur SMTP. Le service d'e-mail intégré de Supabase n'écrit qu'aux
   membres du projet : sans l'un des deux, les écoles ne peuvent pas s'inscrire.
4. Copier l'adresse du projet et la clé **publishable** (jamais la clé secrète) dans `.env`,
   et dans GitHub → *Settings → Secrets and variables → Actions → Variables* :
   `SUPABASE_URL` et `SUPABASE_PUBLISHABLE_KEY`.
5. Relancer le déploiement. Pour créer le super administrateur, l'inscrire sur le site comme une
   école lectrice, puis cocher `admin` et `super_admin` sur sa ligne
   dans *Table Editor → schools*. Il crée ensuite les autres administrateurs depuis le site.
6. Vérifier avec deux écoles de test sur deux appareils.

### Schéma de la base

```mermaid
erDiagram
  AUTH_USERS ||--o| SCHOOLS : "compte"
  SCHOOLS ||--o| VILLAGES : "fiche"
  SCHOOLS ||--o| PROGRESS : "progression"
  VILLAGES ||..o{ FICHIERS : "dossier"
  AUTH_USERS["auth.users (Supabase)"] {
    uuid id PK
    text email
  }
  SCHOOLS["schools"] {
    uuid id PK, FK
    text name
    text commune
    text commune_code "code Insee"
    text teacher
    text email
    text role "lectrice ou auteur"
    timestamptz created_at
    boolean active
    boolean role_locked "rôle fixé par l'OCCE"
    boolean admin
    boolean super_admin
  }
  VILLAGES["villages"] {
    text id PK
    uuid owner FK, UK "une fiche par école"
    integer position "ordre dans le jeu"
    text name
    text name_co "nom en corse"
    float lng
    float lat
    text commune_code
    text author_school
    jsonb documents
    jsonb quiz
    boolean approved "validée par l'OCCE"
  }
  PROGRESS["progress"] {
    uuid school PK, FK
    jsonb consulted "documents lus"
    jsonb completed "villages réussis"
    jsonb attempts "essais au QCM"
  }
  SETTINGS["settings"] {
    text key PK "show_demo_schools"
    jsonb value
  }
  FICHIERS["stockage : fiches"] {
    text dossier_ecole
    text fichier
  }
```

- `schools` contient une ligne par compte, administrateurs compris.
- `settings` contient les paramètres réglés par l'OCCE, sans lien avec les autres tables.
- Le stockage `fiches` (photos, PDF, sons) n'est pas une table : chaque école y a un dossier
  qui porte son identifiant.
- Supprimer une école depuis le site (super administrateur) efface aussi sa fiche, sa progression et ses
  fichiers. Un compte supprimé directement dans Supabase laisse **ses fichiers** : ils sont à
  supprimer dans *Storage → fiches*.

### Règles d'accès et entretien

**Valider une fiche** : l'inscription étant ouverte à tous, une nouvelle fiche n'est
visible que de son école. L'OCCE la relit puis coche « Fiche validée » dans
la page Administration. Les modifications suivantes sont visibles sans nouvelle validation.

**Qui voit quoi** : aucune donnée des écoles n'est lisible sans compte (seuls les villages
fournis avec le site, dans `public/`, sont publics). Une école connectée voit le nom, le
référent et l'e-mail des autres écoles (pour l'entraide), leur progression et les fiches
validées. Seul le compte propriétaire peut modifier une fiche : c'est la base qui le
contrôle. Les photos, les PDF et les sons sont dans un espace privé.

**Mot de passe oublié** : l'école demande un lien par e-mail depuis la page de connexion
(ou l'OCCE le lui envoie depuis Administration), puis choisit un nouveau mot de passe. Deux
réglages sont **indispensables** dans Supabase :

- *Authentication → URL Configuration* : mettre l'adresse du site
  (`https://vgmsoft.github.io/OCCE_TDC/`) dans *Site URL* et dans *Redirect URLs* (les liens
  ramènent à l'espace Corse) ;
- *Authentication → SMTP* : configurer un serveur d'envoi. Sans lui, Supabase n'écrit qu'aux
  membres du projet et les écoles ne reçoivent rien.

Les comptes et fiches déjà créés dans un navigateur ne sont pas transférés.

## Pistes d'évolution

- serveur partagé pour les espaces Pays basque et Bretagne ;
- autres langues étrangères en plus des langues régionales et du français ;
- séquences audiovisuelles, défis proposés par les enfants ;
- plusieurs années / saisons de jeu.
