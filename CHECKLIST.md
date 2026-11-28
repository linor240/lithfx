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

## 7 bis. Apparition brûlée
- [ ] **7.9** Sur un solide ou une vidéo : « Créer » ajoute une précomp « LithFX Carte feu » masquée et 2 copies (bord feu, bord charbon) sous le calque.
- [ ] **7.10** En lisant : le calque apparaît des bords vers le centre, avec un bord orange lumineux.
- [ ] **7.11** « Disparition » : le calque brûle et disparaît à la fin du calque.
- [ ] **7.12** Déplacer les 2 images clés du Balayage en dégradé change la durée, et les bords suivent.

## 8. Panneau et confort
- [ ] **8.1** Panneau ancré étroit : la liste s'ouvre en cliquant sur le titre ▾.
- [ ] **8.2** Panneau ancré en bas : Appliquer reste visible.
- [ ] **8.3** Aucun ralentissement d'After Effects avec le panneau ouvert (lecture, rendu).
- [ ] **8.4** Sans comp ouverte, les boutons affichent un message clair au lieu d'une erreur.

---
**Version testée :** ______  **After Effects :** ______  **Windows / Mac :** ______
