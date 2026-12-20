# LithFX — check-list de test dans After Effects

À faire avant de partager une version. Compte environ 20 minutes.
Coche chaque ligne. Si quelque chose ne va pas, note le numéro et le message affiché (une capture suffit).

**Préparation :** un nouveau projet, une comp 1920×1080 de 10 s, avec :
- 3 calques solides (de durées différentes, décalés dans le temps)
- 2 calques texte (« Bonjour LithFX » et « Titre »)
- 1 calque avec 2 images clés de position (0 s et 2 s)

---

## 0. Installation et premier lancement
- [ ] **0.1** Fenêtre > Extensions > LithFX ouvre le panneau, avec « Connecté · nom de la comp » en bas.
- [ ] **0.2** L'écran de bienvenue s'affiche (6 onglets), puis la vérification : 3 coches vertes.
- [ ] **0.3** Si « Écriture des fichiers » était en rouge : « Activer pour moi » la passe en vert (sinon, note-le).
- [ ] **0.4** Recharger (flèche ronde) affiche « Tu as la dernière version ».

## 1. Propriétés
- [ ] **1.1** Sélectionne un solide > « Lire le calque » : les valeurs s'affichent, l'aperçu montre le calque.
- [ ] **1.2** Change l'échelle à 50 et la rotation à 45 > Appliquer : le calque change, **Ctrl/Cmd+Z annule en une fois**.
- [ ] **1.3** Avec 2 calques sélectionnés, Appliquer modifie les deux.
- [ ] **1.4** Sur le calque à images clés de position, change la position : une clé est ajoutée au temps courant.
- [ ] **1.6** ◆ sur Position : une clé apparaît au temps courant ; le losange devient plein. Re-clic : la clé disparaît.
- [ ] **1.7** Change l'échelle dans le panneau puis ◆ Échelle : la clé prend la valeur du panneau.
- [ ] **1.8** ‹ › font sauter l'indicateur de temps d'une clé à l'autre ; les champs se mettent à jour.
- [ ] **1.5** Actions rapides : Centrer l'ancrage (le calque ne bouge pas à l'écran), Centrer dans la comp, Réinitialiser, 3D, Flou de mouvement, Shy.

## 2. Texte : style
- [ ] **2.1** Sélectionne un calque texte > « Lire le calque » : police, taille, couleurs remplies.
- [ ] **2.2** Change la police (liste), la taille, la couleur > Appliquer : le texte change.
- [ ] **2.3** Écris un nouveau contenu en haut > Appliquer : le texte est remplacé.
- [ ] **2.4** « Nouveau » crée un calque texte avec ce style.
- [ ] **2.5** « ★ Enregistrer » : le style apparaît dans « Mes styles » ; un double-clic l'applique sur un autre texte.

## 3. Texte : animations
Pour chaque test : sélectionne un calque texte, applique, puis lis la timeline au début du calque.
- [ ] **3.1** Fondu aléatoire : les lettres apparaissent dans le désordre avec un fondu.
- [ ] **3.2** Pop : les lettres grossissent avec un petit rebond.
- [ ] **3.3** Zoom : les lettres arrivent en grand et floues.
- [ ] **3.4** Montée (par mot) : les mots montent un par un.
- [ ] **3.5** Machine à écrire : lettre par lettre, sans fondu.
- [ ] **3.6** Direction « Sortie » : l'animation se joue à la **fin** du calque.
- [ ] **3.7** Un animateur « LithFX · … » apparaît dans le texte ; « Retirer » le supprime.
- [ ] **3.8** Change la durée ou l'intensité, puis applique : le résultat suit les réglages.
- [ ] **3.9** Les lettres grossissent depuis leur centre (pas depuis le bas).

## 4. Graphes
- [ ] **4.1** Sélectionne les 2 images clés de position > le bas du panneau indique « 2 clés sélectionnées ».
- [ ] **4.2** Choisis « Expo Out » > Appliquer : dans l'éditeur de graphes d'AE, la vitesse démarre fort et finit en douceur.
- [ ] **4.3** « Back Out » : le calque dépasse légèrement puis revient.
- [ ] **4.4** « Lire les clés » sur ces clés retrouve à peu près la courbe appliquée.
- [ ] **4.5** Même test sur l'échelle ou l'opacité (propriétés non spatiales).
- [ ] **4.6** « ★ Enregistrer » une courbe modifiée : elle apparaît dans « Mes courbes ».

## 5. Effets
- [ ] **5.1** Tape « gau » : Flou gaussien apparaît ; Entrée l'applique au calque sélectionné.
- [ ] **5.2** ★ sur un effet : il passe en « Favoris » et dans l'onglet Presets.

- [ ] **5.3** Calque avec 3-4 effets (dont Courbes ou Lumetri) > « Copier les effets ». Sélectionne 2 autres clips > « Coller » : tous les effets arrivent, Courbes compris, avec les mêmes réglages.
- [ ] **5.4** Effet animé (images clés) + « Au début de chaque calque » : l'animation démarre au début de chaque clip.
- [ ] **5.5** « Remplacer » enlève d'abord les effets existants. Ctrl/Cmd+Z annule tout le collage en une fois.
- [ ] **5.6** Rien d'étrange n'apparaît dans le panneau Projet après un collage.

- [ ] **5.7** Effets > Effets du calque : les effets du calque sélectionné apparaissent avec leurs réglages ; bouger un curseur modifie l'effet en direct.
- [ ] **5.8** ◆ sur un réglage pose une clé ; ‹ › naviguent ; ↑ ↓ ⧉ ✕ et l'interrupteur agissent sur l'effet.
- [ ] **5.9** Change de calque dans la timeline : la liste se met à jour (survole le panneau).

## 6. Presets
- [ ] **6.1** « + .ffx » : ajoute un preset d'animation ; un double-clic l'applique.
- [ ] **6.2** « + Dossier » ajoute tous les .ffx d'un dossier.
- [ ] **6.3** Renommer, ↑ ↓ et Supprimer fonctionnent.
- [ ] **6.4** Ferme puis rouvre After Effects : tous les presets sont toujours là.
- [ ] **6.5** Exporter puis Importer (sur un autre PC si possible).

## 7. Outils
- [ ] **7.1** Calque d'effets, « Un par calque » : un calque d'effets juste au-dessus de chaque calque, même début et même fin.
- [ ] **7.2** « Un seul » : un calque d'effets qui couvre toute la sélection.
- [ ] **7.3** Objet nul + « Lier » : le nul est au-dessus, le calque n'a pas bougé et bouger le nul le déplace.
- [ ] **7.4** Enchaîner, bout à bout : les 3 solides se suivent sans trou.
- [ ] **7.5** Écart de 5 images : un trou de 5 images entre chaque clip. Écart de −5 : un chevauchement.
- [ ] **7.6** Cascade : chaque clip démarre 5 images après le précédent.
- [ ] **7.7** « Inverser » et « Démarrer à l'indicateur de temps » font ce que montre l'aperçu.
- [ ] **7.8** Les boutons ronds en haut (calque d'effets / nul, enchaîner) font la même chose que dans Outils.

## 7 quater. Intro texte
- [ ] **7.21** Choisis tes 2 presets, sélectionne le texte + le clip d'intro > « Créer l'intro » : copie du clip au-dessus du texte, cachée par le texte.
- [ ] **7.22** Le 1er preset est sur la copie (et seulement elle), le 2e sur la précomp « Intro · … ».
- [ ] **7.23** Le résultat est identique à ta méthode à la main. Ctrl/Cmd+Z annule tout en une fois.

## 7 bis. Shake
- [ ] **7.9** Indicateur sur une coupe, calque sélectionné > « Ajouter un shake » : secousse forte + léger dézoom, qui s'arrête au bout de 12 images.
- [ ] **7.10** Ajoute un 2e shake plus loin : les deux fonctionnent (une seule expression, « hits » contient 2 instants).
- [ ] **7.11** Les bords du calque ne se voient pas pendant la secousse (sinon augmente le dézoom).
- [ ] **7.12** « Retirer » enlève les secousses, le calque revient à sa position.

## 7 ter. Musique
- [ ] **7.13** Après la mise à jour 3.0, relance After Effects une fois.
- [ ] **7.14** Importe un MP3 dans la comp > onglet Musique > « Analyser » : la forme d'onde s'affiche avec le BPM.
- [ ] **7.15** Le BPM correspond à la musique (ou à son double / sa moitié : note-le).
- [ ] **7.16** Les DROP tombent sur les vrais drops (à 1-2 images près). Note les écarts.
- [ ] **7.17** Clic sur la forme d'onde : l'indicateur de temps d'AE va à cet endroit.
- [ ] **7.18** « Poser les marqueurs » : marqueurs « ♪ DROP 1 », « ♪ fort »… dans la comp. « Effacer ♪ » les retire.
- [ ] **7.19** Si la musique ne commence pas à 0 dans la comp, les marqueurs suivent bien la musique.
- [ ] **7.20** Placer les clips (Mesures, 1 sur 2) : chaque clip démarre sur un marqueur et s'arrête au suivant.

## 7 quinquies. Exporter
- [ ] **7.24** Outils > Exporter > « Enregistrer et exporter » : le projet est enregistré, puis un .mov ProRes 422 HQ apparaît dans « Exports » à côté du projet, avec le son.
- [ ] **7.25** Projet jamais enregistré : AE demande où l'enregistrer ; Annuler n'exporte rien.
- [ ] **7.26** 2e export : le fichier s'appelle « …_v02.mov » (rien n'est écrasé). « Zone de travail » ne rend que la zone de travail.
- [ ] **7.27** Rendu désactivé : la comp arrive dans la file de rendu avec le bon module de sortie (ProRes), sans démarrer.

## 7 sexies. Speed ramp
- [ ] **7.28** Sélectionne 3 clips coupés (≈ 15-30 images) > Outils > Speed ramp > Appliquer : chaque clip avance, s'arrête puis rembobine jusqu'à sa fin. Les débuts et fins des clips n'ont pas bougé.
- [ ] **7.29** Les clés de Time Remap ressemblent aux tiennes (3 clés : début, arrêt, fin ; lissages 39 % / 74 %-33 % / 26 %).
- [ ] **7.30** Un clip de 7 images est ignoré avec un message ; un clip « étiré » ou une image fixe aussi.
- [ ] **7.31** Ralenti et Punchy donnent un résultat visiblement différent. Ctrl+Z annule tout en une fois.

## 7 septies. Montage auto (PC avec Clip Studio seulement)
- [ ] **7.32** Sans Clip Studio, Musique ne montre pas « Montage auto ». Avec, l'entrée apparaît et « Ouvrir LithFX Auto » ouvre le panneau (ouvert par script le 19/12 ; à vérifier au clic, et chez un pote).
- [x] **7.33** 4 à 6 marqueurs posés avec * > « Préparer les coupes » : autant de `♪ syllabe`, aucun `♪ temps` (option désactivée). Testé dans AE le 19/12.
- [x] **7.34** Dossier trié « kunai » > Trouver les kills > Monter : un plan par marqueur, le dernier compris, l'image de la coupe montre l'apparition de mon entrée dans le killfeed. Testé dans AE le 19/12 (6 kunais, 6 flicks/dash).
- [x] **7.35** Clip trop court pour aller au marqueur suivant : la fin est ralentie, pas de trou noir.
- [x] **7.36** Clips en plein écran comme Ctrl+Alt+F (1280×960 → 150 × 112,5 %). Speed ramp Signature sur chaque plan.
- [x] **7.37** Un seul Ctrl+Z annule tout le montage (doubles et imports compris), les marqueurs ♪ restent.
- [x] **7.39** Marqueurs nommés « flick », « kunai », « dash », « Kunai » et un sans nom > Préparer les coupes : `♪ syllabe · flick`… ; chaque plan prend un clip du bon dossier, le sans-nom prend la catégorie du panneau. Testé dans AE le 19/12.
- [ ] **7.38** Parcours complet depuis le panneau lui-même, à la souris (onglets, tuiles, réglages, toasts).

### LithFX Auto (panneau à part)
- [x] **7.40** « Montage complet » sur 6 marqueurs (flick, kunai, dash, Kunai, sans nom) : 5 plans, 5 impacts dont 3 shake (kunai + plans courts), 5 sons (son par catégorie), 5 mots, flash/zoom/fondu. Lancé depuis le panneau dans AE le 19/12 (≈ 9 min, surtout la recherche des kills).
- [x] **7.41** Relancer une étape (ex. Impacts) remplace ses calques au lieu d'empiler ; « Retirer » enlève tout ce qui est étiqueté « LithFX auto » (tests).
- [x] **7.42** Un seul Ctrl+Z annule le montage complet : vérifié dans AE le 20/12 (calques identiques avant / après annulation).
- [x] **7.44** Sons : icône du skin + nom + ▶ ; Blade Storm sur les kunais, démarre pile sur la coupe (1,600 / 2,900 / 4,400 dans AE le 20/12) ; prime avancé de 10 ms ; chaque son s'arrête à la fin de son plan.
- [ ] **7.45** À l'oreille : le Blade Storm sonne bien en démarrant sur la coupe.
- [ ] **7.43** Rendu à juger à l'œil : force du flash, taille des paroles, shake, zoom de fin.
- [x] **7.46** Favoris ★ des sons : en tête de liste, filtre « Favoris », gardés par nom de fichier (vérifié dans le panneau le 20/12).
- [x] **7.47** Dossier principal : LithFX crée flick, kunai, dash left, dash right (essai sur un dossier de test : 3 créés, existants gardés) ; icônes couteau / Blade Storm / Tailwind (retourné pour la gauche).
- [x] **7.48** Bouton + : choix parmi les 180 couteaux (recherche), crée le sous-dossier et l'ouvre ; icône du skin sur chaque sous-dossier ; clic = n'utiliser que ce couteau.
- [x] **7.49** Dash : « dash » sans côté alterne droite / gauche (tests + montage réel : 2,30 s dash right, 3,70 s dash left).
- [x] **7.50** Sons d'armes fournis (sounds/weapons, 56 mp3, 13 Mo) ; téléchargés depuis GitHub s'ils manquent après une mise à jour par le panneau (assets.json). À vérifier après publication chez un pote.
- [x] **7.51** Corrigé : la recherche des kills pouvait rester bloquée sur un clip (rappels asynchrones de Node dans CEP) → appels synchrones ; montage complet réel de 6 plans le 20/12.

### Prochaine version (pas encore publiée)
- [x] **7.52** Kills gardés sur le disque (%APPDATA%/LithFX/kills.json, refaits si le clip change) : recherche des kills 11 s au lieu de ~10 min, piste remplie dès l'ouverture.
- [x] **7.53** Analyse en arrière-plan (Clip Studio / ffmpeg à part, fin sondée) : le panneau ne se fige plus ; bouton « ■ Arrêter » (testé : arrêt immédiat, clips faits gardés).
- [x] **7.54** Choisir le clip d'une coupe : clic sur un plan (piste ou liste des plans) → aperçus à l'image du kill, dossier ou tous les dossiers ; 📌 gardé par comp ; « Automatique » pour enlever (testé dans AE).
- [x] **7.55** « Préparer tout » : analyse une fois tous les clips des dossiers (75 clips ≈ 12 min, reprend où il s'est arrêté).
- [x] **7.56** Icône d'un son choisie à la main (clic sur l'icône) : skin, « Sans icône » ou « Automatique ».
- [x] **7.57** Boutons « Poser un marqueur » (Coupes et Montage) : un par dossier + « dash auto » ; marqueur nommé à l'indicateur de temps (coupe directe si les coupes sont prêtes), un Ctrl+Z l'enlève (testé).
- [x] **7.58** Piste : « à remplir » au lieu de « ? », 📌 sur les plans choisis, aide sous la piste.
- [x] **7.60** Corrigé : le premier clic dans le panneau après la timeline était perdu (relecture de la comp au focus, pendant l'appui) → relecture après le relâchement. Reproduit puis vérifié par clic simulé (appui + focus + relâchement) le 20/12.

### Autocritique ergonomie / prise en main / esthétique (pas encore publié)
- [x] **7.61** Deux mots seulement : coupe (le moment) et clip (ce qu'on y met) ; « plan », « syllabe », « marqueur » retirés des textes du panneau.
- [x] **7.62** Même état partout (Montage et Clips) : « Prêt · 6 clips pour 6 coupes » ou « il en manque N, cherchés au lancement ».
- [x] **7.63** Onglets : pastille orange seulement quand il manque quelque chose (dossier, clips à préparer, son, paroles), avec la raison au survol.
- [x] **7.64** Tuiles Impacts / Sons / Paroles / Finitions : case cochée visible et titre « Ajouter au montage ».
- [x] **7.65** « Montage complet » une seule fois à l'écran (titre = nom de la comp, toast « Fait : … »).
- [x] **7.66** Noms de clips courts (« 4k kunai »), nom complet au survol.
- [x] **7.67** Carte « Pour commencer » (dossier, rangement, préparation, coupes) tant que tout n'est pas prêt ; ensuite une ligne « N clips jamais analysés · Préparer ~M min ».
- [x] **7.68** « Préparer N clips · ~M min » proposé dans l'état de l'onglet Clips.
- [x] **7.69** Masquer un dossier (œil) : il ne sert plus aux coupes ni aux boutons, réaffichable en bas de la liste.
- [x] **7.70** Piste : plus rien ne dépasse du cadre ; place pour la dernière coupe sans clip.
- [x] **7.71** Textes secondaires plus lisibles (gris plus clairs, tailles +0,5 px).
- [x] **7.72** Boutons de coupe compacts sur Montage (pleine taille dans Coupes).
- [x] **7.73** Rose réservé à l'action principale et à l'onglet actif ; sélections en blanc neutre.
- [ ] **7.74** À juger par L1NOR à l'usage (vérifié dans AE par captures, clic réel sur les boutons et masquage d'un dossier).

### LithFX Auto « premium » (pas encore publié)
- [x] **7.75** Identité propre : cristal holographique animé, badge AUTO, « studio de montage », accent holo (magenta → violet → bleu) réservé au logo, au badge et au bouton principal, grain léger + lueur.
- [x] **7.76** Piste maîtresse en tête : forme d'onde de la musique (calque audio le plus long, hors sons du montage ; ffmpeg, gardée dans %APPDATA%/LithFX/waves), miniature du clip dans chaque bloc, indicateur de temps d'AE en direct (300 ms).
- [x] **7.77** Mouvement : les blocs se remplissent un par un, balayage de la piste pendant le travail, cases qui « pop », boutons qui réagissent au clic, reflet sur le gros bouton.
- [x] **7.78** Écran de fin « Montage prêt » : récap (clips, impacts, sons, mots, durée), Lire (aperçu dans AE), Annuler (le Ctrl+Z du montage), Fermer.
- [x] **7.79** Vitrine dans LithFX > Musique > Montage auto : cristal, badge AUTO, mini-piste animée.
- [ ] **7.80** Pas testé dans AE : « Lire » et « Annuler » de l'écran de fin sur un vrai montage, forme d'onde sur une comp avec musique (vérifiée avec une musique simulée).
- [ ] **7.59** À faire par L1NOR : « Préparer tout » une fois sur ses dossiers, puis juger le choix des clips à l'usage.

## 8. Panneau et confort
- [ ] **8.1** Panneau ancré étroit : la liste s'ouvre en cliquant sur le titre ▾.
- [ ] **8.2** Panneau ancré en bas : Appliquer reste visible.
- [ ] **8.3** Aucun ralentissement d'After Effects avec le panneau ouvert (lecture, rendu).
- [ ] **8.4** Sans comp ouverte, les boutons affichent un message clair au lieu d'une erreur.

---
**Version testée :** ______  **After Effects :** ______  **Windows / Mac :** ______
