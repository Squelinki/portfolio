# Portfolio de Samy Thiam · code source (v11)

Site personnel d'une seule page, en anglais, pensé comme le site d'un événement dont je serais
la tête d'affiche : chaque section est un créneau du programme (09:00 Doors open, 09:30 Opening
keynote, 11:00 Featured sessions…). Charte de mon CV et de mon LinkedIn : marine, dégradé
bleu → violet → corail, Rubik pour les titres, Noto Sans pour le texte.

En ligne sur **https://samythiam.com**. Tout le contenu se modifie dans un CMS (Pages CMS,
**https://app.pagescms.org**), le site se publie tout seul sur GitHub Pages après chaque
modification, et il est préparé pour le référencement (page pré-rendue, balises Google et
LinkedIn, données structurées, sitemap avec les photos).

## 1. Modifier le site : le CMS

Le contenu est rangé dans `content/` (un fichier par section) et les photos et vidéos dans
`public/media/`. On ne touche pas à ces fichiers à la main : on passe par **Pages CMS**.

1. Ouvre **https://app.pagescms.org**, connecte-toi et choisis `Squelinki/portfolio`.
2. L'application GitHub **Pages CMS** est installée sur le compte `Squelinki`, avec accès à
   `portfolio` (« Only select repositories »). Si un jour tu changes ce réglage
   (https://github.com/settings/installations → Pages CMS → Configure), garde cochés tous les
   dépôts qui s'en servent.
3. À gauche : **Réglages** (identité, référencement, menu) et **Sections de la page** (de
   « 1 · Accueil » à « 15 · Texte du badge 3D »). Chaque champ a un nom en français et une aide.
4. **Enregistrer** = publier : le site en ligne est mis à jour environ deux minutes plus tard
   (onglet **Actions** du dépôt pour suivre).

Bon à savoir :

- mets des `*astérisques*` autour des mots à surligner dans le dégradé ;
- **photos de la roue** : section « 7 · Photos », de 3 à 24 photos, dans l'ordre de la liste
  (on les glisse pour changer l'ordre). Bouton d'ajout, puis « Photo » → envoyer un fichier : JPG,
  PNG ou WebP, de n'importe quelle taille, horizontal ou vertical (photo d'iPhone en HEIC : l'exporter
  d'abord en JPEG). À la publication, le site en fait des versions WebP légères (480 à 1600 px de
  large) et un aperçu flou affiché pendant le chargement ; chaque écran ne télécharge que la taille
  dont il a besoin, et les photos se chargent avant que la roue arrive à l'écran ;
- **pour Google Images** : nomme le fichier avec quelques mots qui décrivent la photo
  (`samy-thiam-vivatech-2026.jpg`) et, dans « Description de la photo », écris ton nom en entier
  quand tu es dessus (« Samy Thiam presents… ») ;
- **position GPS** : elle est retirée des photos du site, mais le fichier envoyé reste tel quel
  dans le dépôt GitHub, qui est public. Retire-la avant l'envoi si la photo a été prise chez toi
  (avec un outil qui retire les métadonnées, ou Options → Position au moment du partage sur iPhone) ;
- **vidéos** (section 12) : MP4 courts, lus sans le son. Seule la vidéo 2 (France Bleu) s'écoute,
  quand le visiteur appuie sur « Hear the France Bleu clip » ou sur les vidéos : elle repart du
  début, passe une fois avec le son, puis redevient muette. Hors de l'écran, les vidéos se mettent
  en pause sans couper le son choisi : elles reprennent au retour. Une vidéo envoyée par le CMS est
  publiée telle quelle : prépare-la d'abord avec `scripts/make-videos.sh` (taille, métadonnées
  retirées) ;
- **masquer sans supprimer** : « Afficher la section » (Reviews), « Afficher les vidéos »
  (Francofolies ; le lien vers les vidéos depuis la tournée disparaît avec elles) et « Afficher le
  portrait » (About ; mieux vaut le garder pour Google Images) ; les crédits du pied de page
  (section 14) sont facultatifs : vides, la ligne s'arrête après « © année Samy Thiam » ;
- **le QR code** au dos du badge suit tout seul le lien LinkedIn des Réglages ;
- **filet de sécurité** : avant chaque publication, un contrôle compare le contenu au schéma du
  CMS (texte obligatoire vidé, photo introuvable, choix invalide…). En cas d'erreur, rien n'est
  publié, le site reste sur la version précédente et le message (en français) est dans le
  journal de l'onglet Actions.

## 2. Mise en ligne et adresse

Le site est hébergé gratuitement par **GitHub Pages** (dépôt public `Squelinki/portfolio`) et
répond sur **https://samythiam.com** ; l'ancienne adresse `https://squelinki.github.io/portfolio/`
y renvoie toute seule. Chaque enregistrement dans le CMS, comme chaque envoi de code, relance la
publication (onglet **Actions**, « Publish the portfolio », environ une minute).

**Le domaine** `samythiam.com` est enregistré chez Cloudflare, avec renouvellement automatique.
Ses enregistrements DNS, chez Cloudflare, sont tous en « DNS only » (nuage gris) : avec le nuage
orange, GitHub ne peut pas créer le certificat HTTPS.

| Type | Nom | Valeur |
| --- | --- | --- |
| A (4 lignes) | `@` | `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` |
| CNAME | `www` | `squelinki.github.io` (sans le nom du dépôt) |
| TXT | `_github-pages-challenge-Squelinki` | code de vérification de GitHub, à garder |
| TXT | `@` | `google-site-verification=…` (Search Console), à garder |

Côté GitHub, le domaine est vérifié dans les réglages du compte (photo de profil → **Settings →
Pages**), ce qui empêche un autre compte de s'en servir, et déclaré dans le dépôt (**Settings →
Pages → Custom domain**, avec **Enforce HTTPS**). Si l'adresse change un jour, l'ordre compte :
déclarer le domaine, attendre qu'**Enforce HTTPS** puisse être coché et le cocher, puis relancer la
publication (**Actions → Publish the portfolio → Run workflow**). L'adresse canonique, le sitemap et
les cartes de partage prennent alors la nouvelle adresse, en https.

**Mettre à jour le code** (rare, par Scout) : partir du dépôt en ligne, puisque les modifications
du CMS y sont, et vérifier que chaque fichier à remplacer est encore celui de la version
précédente (sinon, s'arrêter). `gh` doit être connecté au compte `Squelinki` avec le scope
`workflow`. L'envoi se fait sans toucher à la configuration globale de git :
`git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push origin main`.

## 3. Référencement (SEO)

Déjà fait dans le site :

- **page pré-rendue** : tout le texte (environ 3 000 mots), les titres et les descriptions des
  photos sont dans le HTML, lisibles sans JavaScript par Google, Bing, les assistants IA et les
  aperçus de liens ; le site s'anime ensuite comme avant ;
- **titre et description** pour Google, réglables dans « Identité et référencement » ;
- **carte de partage** (LinkedIn, WhatsApp, X…) : image 1200 × 630 aux couleurs du CV
  (`public/media/site/samy-thiam-portfolio.jpg`, remplaçable dans le CMS) ;
- **données structurées** schema.org : page de profil, personne (poste, entreprise, écoles,
  langues, compétences, certifications, lien LinkedIn) et son portrait ;
- **photos pour Google Images** : le portrait est une vraie image de la page (section About, texte
  « Portrait of Samy Thiam ») et plus seulement la texture du badge 3D, que Google ne voit pas ; les
  photos où je suis portent mon nom dans leur description et dans leur nom de fichier
  (`samy-thiam-…`) ; le `sitemap.xml` liste toutes les photos de la page ; la balise robots autorise
  les grands aperçus d'images ;
- **Bing** est prévenu à chaque publication (IndexNow, étape « Notify Bing » de l'onglet Actions ;
  la clé est le fichier public `public/0d9b1b5da20ec240d3bb6dc8168d75b6.txt`, à laisser en place) ;
- adresse canonique, `sitemap.xml`, `robots.txt`, icônes (onglet, iPhone, Android), page 404 ;
- performances : la 3D (Three.js) se charge à part, après l'affichage ; polices préchargées ;
  photos en WebP à la bonne taille pour chaque écran ; vidéos chargées quand on s'en approche.

À faire une fois le site sur son adresse :

1. **Google Search Console** (https://search.google.com/search-console) : propriété **Domaine**
   `samythiam.com` (elle couvre http, https et www), vérifiée par l'enregistrement TXT
   `google-site-verification=…` chez Cloudflare (choisir « Any DNS provider » plutôt que la
   connexion automatique, qui donnerait à Google l'accès à tout le DNS du compte). Envoie ensuite
   le sitemap `https://samythiam.com/sitemap.xml`, puis « Inspection de l'URL » →
   `https://samythiam.com/` → « Demander une indexation ». Les champs « Code Google Search
   Console » et Bing du CMS restent possibles (propriété « Préfixe de l'URL »), mais ne servent
   plus avec la vérification DNS.
2. **Bing Webmaster Tools** : importe le site depuis Search Console.
3. **Liens vers le site** (ce qui aide le plus) : LinkedIn (Coordonnées → Site web, et la
   section Sélection), ton CV, ta signature d'e-mail. Après le premier partage sur LinkedIn,
   https://www.linkedin.com/post-inspector/ rafraîchit l'aperçu si besoin.

Google met de quelques jours à quelques semaines à indexer un nouveau site, et ses photos encore un
peu plus. Personne ne peut garantir une position ni que les photos sortent en premier, mais une
recherche sur ton nom devrait faire remonter le site et ses photos ; les liens depuis LinkedIn et
ton CV sont ce qui accélère le plus.

## 4. Règles pour un site public

- pas de numéro de téléphone ni de montant de budget ; aucun chiffre interne d'entreprise ;
- photos d'événements publics seulement, avec l'accord des personnes reconnaissables ;
- recommandations : extraits cités avec le nom et l'accord de leurs auteurs ; « … » et « […] »
  marquent les coupures ;
- vidéos sans métadonnées, avec l'accord de leur auteur et des personnes reconnaissables ; le son
  seulement pour la vidéo France Bleu, et seulement quand le visiteur le demande.

## 5. Les sections

- **Accueil** : fond marine animé comme le bandeau du CV, mon nom, et mon badge d'accès en 3D
  (Three.js) qu'on attrape et qu'on lance ; un clic le retourne (QR code vers LinkedIn au dos).
- **About** (avec mon portrait en badge, masquable dans le CMS), **Six tracks** (mes six métiers : demand gen & e-mail, web & SEO, contenu, événements,
  data, IA & tech), **How I work**.
- **Selected work** : 8 réalisations en billets, défilement horizontal sur ordinateur.
- **Photos** : 11 photos (jusqu'à 24) sur une roue 3D qui ne s'arrête plus sous la souris. Elles se
  chargent quand la section est encore à deux écrans et demi, avec un aperçu flou en attendant. On l'attrape et on la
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
- **Skills**, **Off stage** (les deux vidéos des Francofolies, lues sans le son ; le bouton
  « Hear the France Bleu clip », ou un clic sur les vidéos, fait entendre celle de France Bleu, et
  le voyant ON AIR bat plus vite pendant l'écoute ; hors de l'écran elles se mettent en pause et
  reprennent au retour, avec le son s'il était activé ; bouton pause seulement au clavier ; puis mes
  centres d'intérêt), **Contact**, et Paris la nuit en pied de page.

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
  de chaque média, `picture()` pour les versions web) et `virtual:qr`, balises du `<head>` et données
  structurées ; aperçu en un fichier ;
- `scripts/prerender.mjs` : pré-rendu React (`src/entry-server.tsx`), 404, robots, sitemap (avec les
  photos de la page), manifeste ; le navigateur reprend la page (`hydrateRoot` dans `src/main.tsx`) ;
- `scripts/optimize-media.py` : allègement des originaux sur GitHub (Pillow) ;
- `scripts/web-images.py` : versions WebP 480 à 1600 px, aperçus flous et
  `public/media/web/manifest.json` (dossier généré, ignoré par git). Sans lui, le site affiche les
  originaux. En local : `python3 scripts/web-images.py` avant `npm run build` ;
- `.github/workflows/deploy.yml` : photos → versions web → contrôle → build → pré-rendu → GitHub
  Pages → IndexNow ;
- `scripts/make-photos.py` et `scripts/make-videos.sh` : préparation soignée de photos (3:2) et
  des deux vidéos à partir des originaux (sans métadonnées ; le son est gardé pour France Bleu
  seulement) ;
- badge 3D : `src/three/` ; Paris la nuit : `src/lib/skyline.ts` ; couleurs et polices : `@theme`
  en haut de `src/index.css`, licences des polices dans `src/assets/fonts/FONTS.md`.

Technique : React 19 + TypeScript, Vite 7, Tailwind CSS 4, Three.js, GSAP 3.13 + ScrollTrigger
(CDN jsDelivr, version figée ; sans lui le site s'affiche, sans ces animations-là). Mode sombre et
« moins d'animations » respectés ; navigation au clavier ; textes alternatifs.
