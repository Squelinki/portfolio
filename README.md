# Portfolio de Samy Thiam · code source (v9)

Site personnel d'une seule page, en anglais, pensé comme le site d'un événement dont je serais
la tête d'affiche : chaque section est un créneau du programme (09:00 Doors open, 09:30 Opening
keynote, 11:00 Featured sessions…). Charte de mon CV et de mon LinkedIn : marine, dégradé
bleu → violet → corail, Rubik pour les titres, Noto Sans pour le texte.

Tout le contenu se modifie dans un CMS (Pages CMS), le site se publie tout seul sur GitHub
Pages après chaque modification, et il est préparé pour le référencement (page pré-rendue,
balises Google et LinkedIn, données structurées, sitemap).

## 1. Modifier le site : le CMS

Le contenu est rangé dans `content/` (un fichier par section) et les photos et vidéos dans
`public/media/`. On ne touche pas à ces fichiers à la main : on passe par **Pages CMS**.

1. Ouvre **https://app.pagescms.org** et connecte-toi avec GitHub (compte `squelinki`).
2. Autorise l'application Pages CMS sur le dépôt `portfolio` (une seule fois), puis ouvre-le.
3. À gauche : **Réglages** (identité, référencement, menu) et **Sections de la page** (de
   « 1 · Accueil » à « 15 · Texte du badge 3D »). Chaque champ a un nom en français et une aide.
4. **Enregistrer** = publier : le site en ligne est mis à jour environ deux minutes plus tard
   (onglet **Actions** du dépôt pour suivre).

Bon à savoir :

- mets des `*astérisques*` autour des mots à surligner dans le dégradé ;
- **photos de la roue** : section « 7 · Photos », bouton d'ajout, puis « Photo » → envoyer un
  fichier (JPG, PNG ou WebP). Les photos de téléphone sont réduites automatiquement à la
  publication (1800 px max, position GPS et date retirées) ; l'original reste dans le dépôt.
  Remplis toujours « Description de la photo » : c'est ce que Google lit ;
- **vidéos** (section 12) : MP4 courts ; le site les lit toujours **sans le son** ;
- **masquer sans supprimer** : « Afficher la section » (Reviews) et « Afficher les vidéos »
  (Francofolies) ; le lien vers les vidéos depuis la tournée disparaît avec elles ;
- **le QR code** au dos du badge suit tout seul le lien LinkedIn des Réglages ;
- **filet de sécurité** : avant chaque publication, un contrôle compare le contenu au schéma du
  CMS (texte obligatoire vidé, photo introuvable, choix invalide…). En cas d'erreur, rien n'est
  publié, le site reste sur la version précédente et le message (en français) est dans le
  journal de l'onglet Actions.

## 2. Mettre en ligne (une seule fois)

Le site est hébergé gratuitement par **GitHub Pages** dans un dépôt public `squelinki/portfolio`
(adresse : `https://squelinki.github.io/portfolio/`). Tant que ces étapes ne sont pas faites,
rien n'est public.

**Avec Scout** (le plus simple) : télécharge `portfolio-source.zip` sans l'ouvrir (il arrive dans
Téléchargements), puis envoie ce message à Scout. Il installe l'outil officiel de GitHub (`gh`)
s'il manque et te demande une seule action : saisir un code sur github.com pour relier cet outil
à ton compte.

> Mets en ligne mon portfolio sur GitHub Pages. Tu peux installer `gh` avec Homebrew s'il manque,
> rien d'autre. Ne modifie aucun fichier du zip, jamais de `--force` ni de `mv`, ne change pas la
> configuration globale de git. Si une vérification ne donne pas le résultat attendu ou si une
> commande échoue, arrête-toi et montre-moi la commande et l'erreur.
> 1. Zip : `portfolio-source*.zip` dans `~/Downloads` (ou le fichier que je t'ai joint).
>    `~/portfolio-site` ne doit pas exister.
> 2. Outils : `git --version` doit répondre ; si `gh` est absent, `brew install gh`.
> 3. Connexion : si `gh auth status` ne montre pas le compte `squelinki` avec le scope `workflow`
>    (indispensable pour envoyer `.github/workflows/deploy.yml`), lance
>    `nohup gh auth login -h github.com -p https -w -s workflow < /dev/null > /tmp/gh-login.log 2>&1 &`,
>    lis le code à usage unique dans `/tmp/gh-login.log`, donne-le-moi et attends que je te dise
>    « c'est fait » (je le saisis sur https://github.com/login/device). Vérifie de nouveau
>    `gh auth status`, puis lance `gh auth setup-git`. Déjà connecté sans `workflow` :
>    `gh auth refresh -h github.com -s workflow`.
> 4. `gh repo view squelinki/portfolio` doit répondre que le dépôt n'existe pas (s'il existe, ne
>    touche à rien).
> 5. `mkdir ~/portfolio-site && cd ~/portfolio-site && unzip -q <zip> && cd portfolio`, puis
>    `git init -b main`, `git config user.name "Samy Thiam"`,
>    `git config user.email "$(gh api user --jq '"\(.id)+\(.login)@users.noreply.github.com"')"`
>    et `git add -A && git commit -m "Portfolio v9"`.
> 6. `gh repo create squelinki/portfolio --public --description "Samy Thiam · portfolio" --source=. --remote=origin`,
>    puis `gh api --method POST repos/squelinki/portfolio/pages -f build_type=workflow` (si c'est
>    refusé tant que le dépôt est vide, refais-le juste après le push), puis `git push -u origin main`.
> 7. Publication : attends 15 secondes, puis
>    `RUN=$(gh run list --repo squelinki/portfolio --workflow deploy.yml --limit 1 --json databaseId --jq '.[0].databaseId')`
>    et `gh run watch "$RUN" --repo squelinki/portfolio --exit-status`. Un échec à l'étape
>    « Setup Pages » (Not Found) au tout premier passage est normal : vérifie que Pages est activé
>    (étape 6), relance avec `gh run rerun "$RUN" --repo squelinki/portfolio`, attends 10 secondes
>    et suis-le de nouveau. Tout autre échec : stop, envoie-moi
>    `gh run view "$RUN" --repo squelinki/portfolio --log-failed | tail -n 40`.
> 8. Vérifie le site : `URL=$(gh api repos/squelinki/portfolio/pages --jq .html_url)`, avec un `/`
>    final. L'adresse, `sitemap.xml`, `robots.txt` et `media/site/og-image.jpg` doivent répondre
>    200 (si c'est 404, attends une minute et réessaie) ; la page contient « working on demand
>    generation » et son lien canonical est cette adresse. Puis
>    `gh repo edit squelinki/portfolio --homepage "$URL"`.
> 9. Donne-moi l'adresse, le résultat du passage et les codes HTTP.

**À la main** : crée le dépôt public `portfolio` sur GitHub, envoie tous les fichiers du zip
(attention, les deux fichiers cachés `.pages.yml` et `.github/workflows/deploy.yml` sont
indispensables : le Finder du Mac les masque), puis **Settings → Pages → Source : GitHub
Actions**.

Adresse personnalisée (conseillé pour le référencement sur ton nom, environ 10 € par an) : un
domaine comme `samythiam.com`, déclaré dans **Settings → Pages → Custom domain**. Le site
s'adapte tout seul (adresse canonique, sitemap, cartes de partage).

## 3. Référencement (SEO)

Déjà fait dans le site :

- **page pré-rendue** : tout le texte (environ 3 000 mots), les titres et les descriptions des
  photos sont dans le HTML, lisibles sans JavaScript par Google, Bing, les assistants IA et les
  aperçus de liens ; le site s'anime ensuite comme avant ;
- **titre et description** pour Google, réglables dans « Identité et référencement » ;
- **carte de partage** (LinkedIn, WhatsApp, X…) : image 1200 × 630 aux couleurs du CV
  (`public/media/site/og-image.jpg`, remplaçable dans le CMS) ;
- **données structurées** schema.org : page de profil, personne (poste, entreprise, écoles,
  langues, compétences, certifications, lien LinkedIn) ;
- adresse canonique, `sitemap.xml`, `robots.txt`, icônes (onglet, iPhone, Android), page 404 ;
- performances : la 3D (Three.js) se charge à part, après l'affichage ; polices préchargées ;
  photos et vidéos chargées seulement quand on s'en approche.

À faire après la mise en ligne :

1. **Google Search Console** (https://search.google.com/search-console) : propriété « Préfixe
   de l'URL » avec l'adresse du site, méthode « Balise HTML » → colle le code (ou la balise entière) dans
   le champ « Code Google Search Console » du CMS, enregistre, attends la publication, puis « Valider ».
   Envoie ensuite le sitemap : `https://squelinki.github.io/portfolio/sitemap.xml`.
2. **Bing Webmaster Tools** : importe le site depuis Search Console (ou le champ Bing du CMS).
3. **Liens vers le site** (ce qui aide le plus) : LinkedIn (Coordonnées → Site web, et la
   section Sélection), ton CV, ta signature d'e-mail. Après le premier partage sur LinkedIn,
   https://www.linkedin.com/post-inspector/ rafraîchit l'aperçu si besoin.

Google met de quelques jours à quelques semaines à indexer un nouveau site ; personne ne peut
garantir une position, mais une recherche sur ton nom devrait le faire remonter.

## 4. Règles pour un site public

- pas de numéro de téléphone ni de montant de budget ; aucun chiffre interne d'entreprise ;
- photos d'événements publics seulement, avec l'accord des personnes reconnaissables ;
- recommandations : extraits cités avec le nom et l'accord de leurs auteurs ; « … » et « […] »
  marquent les coupures ;
- vidéos sans son et sans métadonnées, avec l'accord de leur auteur.

## 5. Les sections

- **Accueil** : fond marine animé comme le bandeau du CV, mon nom, et mon badge d'accès en 3D
  (Three.js) qu'on attrape et qu'on lance ; un clic le retourne (QR code vers LinkedIn au dos).
- **About**, **Six tracks** (mes six métiers : demand gen & e-mail, web & SEO, contenu, événements,
  data, IA & tech), **How I work**.
- **Selected work** : 8 réalisations en billets, défilement horizontal sur ordinateur.
- **Photos** : 11 photos sur une roue 3D qui ne s'arrête plus sous la souris. On l'attrape et on la
  lance dans n'importe quel sens (elle continue dans ce sens en ralentissant), un glissement vertical
  à la souris l'incline puis elle revient, un glissement à deux doigts sur le pavé tactile la fait
  aussi tourner, au doigt sur téléphone. Clic : la photo s'ouvre en grand. Clavier : flèches ;
  boutons précédent, suivant et pause.
- **Experience** : la tournée en accordéon, Francofolies comprises (avec un lien vers les
  vidéos), puis les « Opening acts » (premières expériences).
- **Reviews** : extraits de mes recommandations LinkedIn ; celle de Dorian se retourne pour lire
  l'original en français.
- **Education** : le double diplôme GEM (dont le MSc Digital Marketing, Data Analytics & AI), le
  programme, les projets, puis les formations précédentes (ESIEA en « plan d'ingénieur »).
- **Skills**, **Off stage** (les deux vidéos des Francofolies, muettes, puis mes centres
  d'intérêt), **Contact**, et Paris la nuit en pied de page.

## 6. Développeurs

```bash
npm install
npm run dev            # serveur de développement (recharge quand content/ change)
npm run check          # contrôle du contenu contre .pages.yml
npm run typecheck      # vérification TypeScript
npm run build          # site publié : dist/, pré-rendu (BASE_PATH et SITE_URL facultatifs)
npm run build:preview  # aperçu en un seul fichier : dist-preview/index.html
```

- `content/*.json` : le texte ; `src/content.ts` lui donne ses types (les composants importent
  `hero`, `about`… comme avant) ; `.pages.yml` : le schéma du CMS (chaque clé y est décrite,
  `npm run check` le vérifie, sinon le CMS effacerait les clés inconnues) ;
- `scripts/vite-site.mjs` : contrôle du contenu, modules générés `virtual:media` (adresse et taille
  de chaque média) et `virtual:qr`, balises du `<head>` et données structurées ; aperçu en un fichier ;
- `scripts/prerender.mjs` : pré-rendu React (`src/entry-server.tsx`), 404, robots, sitemap,
  manifeste ; le navigateur reprend la page (`hydrateRoot` dans `src/main.tsx`) ;
- `scripts/optimize-media.py` : allègement des photos sur GitHub (Pillow) ;
- `.github/workflows/deploy.yml` : photos → contrôle → build → pré-rendu → GitHub Pages ;
- `scripts/make-photos.py` et `scripts/make-videos.sh` : préparation soignée de photos (3:2) et
  des vidéos (muettes) à partir des originaux, facultatif ;
- badge 3D : `src/three/` ; Paris la nuit : `src/lib/skyline.ts` ; couleurs et polices : `@theme`
  en haut de `src/index.css`, licences des polices dans `src/assets/fonts/FONTS.md`.

Technique : React 19 + TypeScript, Vite 7, Tailwind CSS 4, Three.js, GSAP 3.13 + ScrollTrigger
(CDN jsDelivr, version figée ; sans lui le site s'affiche, sans ces animations-là). Mode sombre et
« moins d'animations » respectés ; navigation au clavier ; textes alternatifs.
