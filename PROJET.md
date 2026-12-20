---
titre: LithFX
type: projet
statut: en cours
version: 4.7
dépôt: https://github.com/linor240/lithfx
mis à jour: 2026-12-19
tags: [projet, after-effects, plugin, edits-valorant, lithfx]
---

# LithFX : panneau tout-en-un pour After Effects

> [!summary] En une phrase
> Un panneau d'extension pour After Effects 2025 (Windows et Mac) qui rassemble tout ce qu'il faut pour monter des edits musicaux Valorant : propriétés, texte, courbes, effets, presets, musique (drops/BPM) et outils. Il se met à jour en un clic depuis GitHub.

- **Nom :** LithFX (« Lith » pour lithium). ⚠️ Pas « LitFX » : ce renommage a été une erreur, annulée.
- **Pour qui :** moi et mes amis monteurs, usage personnel.
- **Inspirations :** Flow (courbes), AppleFX (look « Classique »), un dashboard Nextmove (look « Lith »).
- **Dépôt :** https://github.com/linor240/lithfx
- **Téléchargement (toujours la dernière version) :** https://github.com/linor240/lithfx/releases/latest/download/LithFX.zip
- **Site de présentation :** https://linor240.github.io/lithfx (dossier `docs/`)

---

## 1. Installer et mettre à jour

### Première installation
1. Télécharger `LithFX.zip` et **extraire tout** le ZIP.
2. Windows : double-clic sur `Installer LithFX.bat`. Mac : `Installer LithFX (Mac).command`.
   - Si Windows affiche « Windows a protégé votre ordinateur » : Informations complémentaires > Exécuter quand même.
3. Relancer After Effects, puis **Fenêtre > Extensions > LithFX**.
4. Au premier lancement, un écran de bienvenue s'affiche, puis une vérification :
   - « Écriture des fichiers » doit être verte.
   - Si elle est rouge, cliquer « Activer pour moi » (Préférences > Scripts et expressions > Autoriser les scripts à écrire des fichiers).

### Mises à jour
- Bouton **Recharger** (flèche ronde en haut à droite) : il vérifie GitHub, télécharge la nouvelle version, l'installe et recharge le panneau, sans relancer AE.
- Un point bleu sur le bouton indique qu'une mise à jour est disponible.
- Le dépôt se règle dans Outils > Mises à jour (par défaut `linor240/lithfx`).

---

## 2. Fonctionnalités (par onglet)

### Propriétés
- **Transformation :** ancrage, position, échelle, rotation et opacité, avec un aperçu du calque à l'échelle de la comp.
- **Les champs suivent automatiquement le calque sélectionné** (4.1). Le bouton « Lire » ne sert plus qu'à forcer une relecture.
- Appliquer sur plusieurs calques à la fois. Un seul Ctrl+Z annule tout.
- **Images clés depuis le panneau :** ‹ ◆ › sur chaque propriété (poser / retirer une clé, aller à la précédente / suivante), plus « Clé partout ».
- **Actions rapides :** Centrer l'ancrage (fonctionne aussi sur les calques texte et forme), Centrer dans la comp, Réinitialiser, 3D, Flou de mouvement, Shy.

### Texte
- **Style :** contenu du texte (en haut), police, taille, couleurs, contour… Le calque texte sélectionné est lu tout seul quand la souris est sur le panneau.
- Aperçu à la taille réelle dans la comp. « Nouveau » crée un calque texte avec ce style.
- « Mes styles » : enregistrer un style, double-clic pour l'appliquer.
- **Animations de texte :** Fondu aléatoire, Pop, Zoom, Montée (par mot), Machine à écrire.
  - Réglages : direction Entrée / Sortie, durée, intensité, ordre.
  - Fabrication : un animateur « LithFX · … » avec un sélecteur d'expression. « Retirer » l'enlève.

### Graphes (courbes d'accélération, façon Flow)
- Presets : Easy, Expo, Back… Éditeur de courbe bezier. On les applique aux images clés sélectionnées.
- « Lire les clés » retrouve la courbe des clés sélectionnées. « Mes courbes » garde les courbes enregistrées.

### Effets
- **Recherche d'effets :** taper « gau », puis Entrée applique Flou gaussien.
  - La liste est mémorisée et chargée au démarrage (4.0). Avant, elle mettait 20 à 30 s.
  - ★ ajoute un effet aux favoris.
- **Copier / coller les effets** d'un calque vers d'autres :
  - Options : Remplacer ou Ajouter, et timing « au début de chaque calque ».
- **Effets du calque :** les contrôles d'effets intégrés au panneau (curseurs en direct, ◆ clés, ↑ ↓ ⧉ ✕, interrupteur). Ça évite d'ouvrir le panneau Effect Controls d'AE.

### Presets
- Ajouter des `.ffx` un par un ou par dossier entier. Double-clic pour appliquer.
- Renommer, réordonner, supprimer. Exporter / importer (pour les partager entre PC).
- Les données sont dans `Folder.userData/LithFX` (les anciens presets FlowKit ont été migrés).

### Musique
- **Mes sons** (4.2) :
  - La liste montre le dossier de sons (Téléchargements par défaut), les plus récents en haut, avec une écoute ▶.
  - Un son tout juste téléchargé apparaît avec la mention « Nouveau » et il est déjà sélectionné.
  - « Mettre dans la comp » : import, rangement dans le chutier « Sons », pose en bas de la comp, puis analyse automatique.
- **Analyse et marqueurs :** BPM, temps, mesures, temps forts et drops. Une forme d'onde cliquable déplace l'indicateur de temps.
  - Bouton « Poser les marqueurs » : `♪ DROP 1`, `♪ fort`, `♪ mesure`… « Effacer ♪ » les retire.
  - Un réglage de sensibilité est disponible.
  - Résultat validé en vrai : « marche plutôt pas mal ».
- **Placer les clips :** un clip par marqueur, coupé au suivant. Options : type de marqueur, 1 sur N, ordre (pile ou sélection), à partir de l'indicateur de temps.
- **Montage auto** (4.6, visible seulement si Clip Studio est installé sur le PC) :
  1. *Coupes :* je pose un marqueur par coupe (touche * pendant la lecture, sur la syllabe choisie). « Préparer les coupes » les transforme en `♪ syllabe`. Option désactivée par défaut : combler les silences avec un `♪ temps` sur chaque temps de la musique. Les marqueurs de l'analyse musicale ne servent jamais.
  2. *Clips :* un marqueur nommé comme un dossier (« kunai », « flick », « dash » = tous les dossiers qui commencent par dash) prend un clip de ce dossier, pour mélanger les catégories (idée vue dans TaicoFX). Un marqueur sans nom prend la catégorie choisie dans le panneau : un de mes dossiers triés (`D:\Valorant\clips crop\300 fps\<flick | kunai | dash…>`, ordre chronologique ou au hasard) ou ma sélection dans la timeline. LithFX n'analyse que les clips nécessaires pour remplir les coupes.
  3. *Kills :* Clip Studio (`analyser --json`, cache partagé) donne l'instant à 0,1 s près, puis LithFX trouve l'image exacte où mon entrée apparaît dans le killfeed. Sur les clips courts (kunai surtout), LithFX lit tout le killfeed lui-même : Clip Studio y rate souvent le pseudo.
  4. *Montage :* image du kill = image de la coupe, plan jusqu'au marqueur suivant (le dernier marqueur dure l'écart habituel), un plan par kill. Clip importé dans le chutier « Montage auto · <catégorie> », plein écran comme Ctrl+Alt+F, speed ramp Signature. Vidéo trop courte : la fin est ralentie, jamais de trou. Un seul Ctrl+Z annule tout.

### Outils
- **Calque d'effets ou objet nul :** un par calque ou un seul pour toute la sélection, avec la même durée que le calque. Le nul peut être lié (parent).
- **Enchaîner les clips :** bout à bout (avec un écart en images, négatif = chevauchement) ou en cascade.
  - Options : inverser l'ordre, démarrer à l'indicateur de temps, aperçu animé.
- **Intro texte** (ma recette automatisée) :
  1. Copie du clip d'intro au-dessus du texte.
  2. Cache par le texte (track matte).
  3. Preset 1.
  4. Précomposition « Intro · … ».
  5. Preset 2.
- **Shake :** secousse fluide plus un léger dézoom, forte au début puis à zéro au bout d'environ 12 images.
  - Plusieurs shakes possibles sur le même calque (une seule expression avec une liste `hits`). « Retirer » l'enlève.
- **Speed ramp** (4.5) : le ramp « aller, arrêt, retour » de mon style, en un clic sur les clips sélectionnés.
  - Valeurs Signature mesurées sur mes edits : aller ×1,2 (lissage 39 %), arrêt (74 % / 33 %), retour sur 22 % du clip à ×4. Variantes Ralenti et Punchy, ou réglages perso.
  - Ignore les clips trop courts (≤ 8 images par défaut), étirés ou fixes, avec un message.
- **Exporter** (4.3) : enregistre le projet, puis rend la comp en **Apple ProRes 422 HQ** (ou 4444 XQ), en paramètres optimaux et avec le son.
  - Le fichier .mov va dans un dossier « Exports » à côté du projet. Il n'est jamais écrasé (_v02, _v03…).
  - Options : comp entière ou zone de travail, rendu immédiat ou simple ajout à la file de rendu, ouverture du dossier à la fin.
- **Mode développeur (caché, pour moi seulement)** (4.4) : **5 clics rapides sur le logo** pour l'afficher ou le masquer.
  - Il ajoute Outils > **Structure du montage**, qui exporte un `.json` décrivant la comp ouverte et ses précomps : clips, Time Remap, effets et clés, expressions, textes, marqueurs.
  - Ça sert à envoyer mes bons edits à Claude pour régler le futur montage automatique. Les autres utilisateurs ne voient pas ce bouton.
- **Mises à jour, Apparence, Guide.**
- Les boutons ronds en haut (calque d'effets / nul, enchaîner) sont des raccourcis vers ces outils.

### Apparence et confort
- **Deux looks :**
  - **Classique :** style Apple, bleu.
  - **Lith :** sombre, panneau intérieur arrondi, élément actif en pastille avec une barre néon magenta `#ff3ea5`. Deux variantes : **Opaque** ou **Glace** (liquid glass).
- Transitions douces : la sélection glisse d'un bouton à l'autre et le contenu apparaît en fondu. Elles sont indépendantes du réglage d'animations de Windows, avec un interrupteur Animations dans LithFX.
- **Mise en page adaptative selon la taille du panneau ancré :**
  - étroit : la liste devient un menu ▾ sur le titre ;
  - bas : Appliquer reste visible ;
  - large : l'aperçu est à gauche.

---

## 3. Comment c'est construit (pour reprendre le code)

| Fichier | Rôle |
|---|---|
| `LithFX/CSXS/manifest.xml` | Déclaration de l'extension CEP (id `com.lithfx.panel`, AE 18.0+, Node activé) |
| `LithFX/index.html` | Squelette du panneau, thème appliqué dès le chargement |
| `LithFX/js/main.js` | Toute l'interface (onglets = `VIEWS.*`), l'analyse musicale et la mise à jour. `const VERSION` = version affichée |
| `LithFX/js/auto.js` | Montage auto : calculs purs (coupes, image exacte du kill dans le killfeed, plan) et appels Node à Clip Studio / ffmpeg. Chargé avant `main.js`, testé par `tests/auto.test.js` |
| `LithFX/jsx/host.jsx` | Côté After Effects (ExtendScript) : toutes les actions `API.*`. Enregistré **en UTF-8 avec BOM** |
| `LithFX/css/style.css` | Styles, thèmes Classique / Lith / Glace, mise en page adaptative |
| `version.json` | Version publiée, notes et liste des fichiers que la mise à jour doit télécharger |
| `.github/workflows/release.yml` + `.github/scripts/build_release.py` | Quand `version.json` change : fabrique `LithFX.zip` et la Release GitHub |
| `docs/` | Site de présentation (GitHub Pages) |
| `CHECKLIST.md` | Check-list de test dans AE avant de partager une version |
| `Installer LithFX.bat` / `.command` | Installateurs (copie + mode debug CEP, car l'extension n'est pas signée) |

**Principes techniques**
- Le panneau appelle AE avec `evalScript("FK.run(nom, args JSON)")`. AE répond en JSON `{ok, data | msg}`.
- **Mise à jour automatique :**
  1. L'API GitHub donne le dernier commit de `main`.
  2. Le panneau lit `version.json` à ce commit et télécharge les fichiers listés.
  3. `API.writeFiles` les écrit (fichiers `.new` puis renommage).
  4. Le panneau se recharge.
- **Pour publier une version :**
  1. Monter `VERSION` dans `main.js`, `Version` dans `manifest.xml` et `version` dans `version.json`.
  2. Lister les fichiers modifiés dans `version.json`.
  3. Commit et push sur `main`.
  4. La Release se fait toute seule.
- **Interrogation d'AE :**
  - État complet uniquement quand la souris est sur le panneau ou qu'il a le focus. Ça évite une erreur d'AE pendant la saisie en coréen (IME).
  - Sinon, un état « léger » toutes les 1,2 s (comp, sélection, calque) pour suivre le calque sélectionné.
- **Analyse musicale (dans le panneau, Web Audio) :**
  1. Les basses sont isolées par un filtre passe-bas à 140 Hz.
  2. L'énergie est découpée en tranches de 10 ms, d'où une enveloppe d'attaques.
  3. Le tempo est trouvé par autocorrélation (préférence autour de 130 BPM), puis les temps sont calés sur les kicks.
  4. Mesures et temps forts : variation d'énergie des basses.
  5. Drops : 2 s après comparées à 2 s avant, seuil de volume, calage sur le kick.

---

## 4. Historique des versions

| Version | Date | Nouveautés |
|---|---|---|
| ≤ 2.1 | 2026-11 | Ancien « FlowKit » (ScriptUI), puis passage en panneau HTML style Apple. Propriétés, effets, texte, presets, calque d'effets, enchaîner, Recharger, molette |
| 2.2 | 28/11 | Mises à jour automatiques depuis GitHub |
| 2.3 | 28/11 | Numéros des clips centrés dans l'aperçu Enchaîner |
| 2.4 | 28/11 | Mise en page adaptée à la taille du panneau |
| 2.5 | 28/11 | Choix calque d'effets / objet nul |
| 2.6 | 28/11 | Premier lancement, vérification, installateur Mac, check-list. Release automatique du ZIP |
| 2.7 | 28/11 | Effet « Apparition brûlée », **retiré en 2.8** (ne marchait pas) |
| 2.8 | 28/11 | Shake (secousse + dézoom) |
| 2.9 | 28/11 | Correctif : erreur AE en écrivant du texte en coréen |
| 2.10 | 28/11 | Correctif : Centrer l'ancrage sur texte / forme |
| 3.0 | 28/11 | Onglet Musique (BPM, drops, temps forts, marqueurs, placement) |
| 3.1 | 28/11 | Copier / coller les effets |
| 3.2 | 28/11 | Intro texte automatisée |
| 3.3 | 28/11 | Apparences (renommage LitFX, erreur) |
| 3.4 | 28/11 | Retour à LithFX, look Lith refait (néon magenta) |
| 3.5–3.6 | 28/11 | Transitions douces, indépendantes de Windows |
| 3.7 | 28/11 | Images clés depuis le panneau |
| 3.8 | 29/11 | Mise en page pour largeur moyenne |
| 3.9 | 29/11 | Effets du calque (contrôles d'effets intégrés) |
| 4.0 | 29/11 | Liste des effets mémorisée (chargement rapide), site de présentation |
| 4.1 | 29/11 | Suivi automatique du calque sélectionné (plus besoin de « Lire ») |
| 4.2 | 29/11 | Musique > Mes sons (dossier vers la comp en un clic, puis analyse) |
| 4.3 | 03/12 | Outils > Exporter (enregistrer + rendu ProRes qualité max) |
| 4.4 | 19/12 | Mode développeur caché : export de la structure d'un montage (JSON) |
| 4.5 | 19/12 | Outils > Speed ramp (aller, arrêt, retour) avec les valeurs mesurées sur mes edits |
| 4.6 | 19/12 | Musique > Montage auto (avec Clip Studio) : kills de mes dossiers triés calés à l'image sur mes coupes, plein écran, speed ramp ; correctif du speed ramp sur un clip sans Time Remap |
| 4.7 | 19/12 | Panneau à part « LithFX Auto » (auto.html, js/autopanel.js) : Montage complet en un clic (clips, impacts, sons de kill, paroles, finitions, un seul Ctrl+Z) ; marqueurs nommés « kunai » / « flick » / « dash » ; kills calés à l'image source près ; LithAuto exposé sur window (l'entrée Montage auto n'apparaissait pas en 4.6) ; dossier principal (structure créée par LithFX), sous-dossiers par couteau avec icônes, dash alternés droite/gauche, sons d'armes fournis (sounds/weapons + assets.json), ★ favoris |
| 4.8 | 20/12 | LithFX Auto : kills gardés sur le disque (kills.json), analyse en arrière-plan avec bouton Arrêter, « Préparer tout », choix du clip par coupe avec aperçus et 📌, boutons « Poser un marqueur » (+ dash auto), icône de son choisie à la main ; corrigé : premier clic perdu après la timeline |
| 5.0 | 20/12 | LithFX Auto « premium » : identité (cristal holo, badge AUTO), piste maîtresse (forme d'onde, miniatures, indicateur de temps en direct), écran « Montage prêt » (Lire / Annuler), vitrine dans LithFX ; autocritique : vocabulaire coupe / clip, état unique, pastilles « à faire », carte Pour commencer, dossiers masquables, lisibilité, fondu du bas pleine largeur |

---

## 5. Décisions prises

- **Effet burn :** abandonné, il ne rendait rien de bon dans AE.
- **Sous-titres SRT et autres idées génériques :** pas utiles pour mon usage (edits Valo).
- **Spotify / YouTube vers MP3 :** on ne le fait pas (contournement de protection et droits d'auteur).
  - À la place : « Mes sons » importe en un clic les sons obtenus légalement (achat, free downloads d'artistes, NCS, bibliothèque audio YouTube, Epidemic / Artlist).
- **Export pour Topaz :** exporter en intermédiaire de qualité (QuickTime ProRes, par exemple) plutôt qu'en H.264 avant l'upscale.

---

## 6. À faire / à vérifier

- [ ] **Activer GitHub Pages** pour le site : dépôt > Settings > Pages > Deploy from a branch > `main` / `/docs`.
- [ ] Faire la **check-list complète dans AE** (`CHECKLIST.md`). Pas encore vérifiés en conditions réelles :
  - animations de texte
  - courbes
  - mise à jour automatique (`writeFiles`)
  - coller les effets
  - précomposition de l'Intro texte
  - Effets du calque
  - images clés
  - installateur Mac
  - « Activer pour moi » sans redémarrer
  - Mes sons (import et écoute ▶)
  - Exporter (modèle ProRes trouvé, son présent)
- [ ] Tester sur le PC d'un ami (installation depuis zéro).
- [ ] **Projet « montage auto »** (analyse de mon style : [[ANALYSE-EDITS]]) (gros chantier, objectif : zéro erreur bête). Étapes, chacune validée avant la suivante :
  1. ~~Exporter la structure de 3 ou 4 de mes meilleurs edits et les envoyer à Claude.~~ Fait le 19/12 (Minecraft, Under Arrest, Ainsi bas la vida). Voir [[ANALYSE-EDITS]].
  2. Lui envoyer 5 à 10 clips Valo (différentes armes, un skin avec un son de kill spécial) et 2 ou 3 musiques.
  3. ~~Détection des kills.~~ Fait en 4.6 avec Clip Studio (réservé à mon PC). Mesuré sur mes clips : Clip Studio est en retard de 2 à 6 images (jusqu'à 1,65 s avec un effet d'écran) et rate 7 kunais découpés sur 11. D'où le calage par le killfeed (`refineKill`) et la lecture complète des clips courts (`scanKills`) : 17 kills sur 18 exacts à l'image sur l'échantillon flick/dash, 11 kunais sur 11.
     - Piste pour mes potes : `scanKills` n'a besoin que de ffmpeg (pas de Python ni de Clip Studio). Il pourrait servir seul sur des clips découpés.
     - Détection automatique des syllabes testée puis abandonnée : 43 % des coupes d'Under Arrest retrouvées, autant que le hasard. Les coupes viennent de marqueurs posés à la main.
  4. ~~Kill calé sur une coupe + speed ramp.~~ Fait en 4.6. Reste : impacts (shakes), puis montage complet.
  5. Garde-fous : travail dans une copie de la comp, aperçu avant d'appliquer, un seul Ctrl+Z, tests automatiques sur mes fichiers.
- [ ] Idée non faite, proposée en option : afficher ma playlist Spotify dans le panneau (titres seulement) avec un ✓ pour les morceaux déjà présents dans mon dossier de sons.

---

## 7. Reprendre le projet plus tard

1. Ouvrir une session Claude Code sur le dépôt `linor240/lithfx`.
2. Lui donner ce fichier (`PROJET.md`) comme contexte : il résume tout.
3. Décrire le problème ou l'idée. Chaque nouvelle version est publiée sur `main`, puis **Recharger** dans le panneau.
