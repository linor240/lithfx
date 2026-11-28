# LithFX

Panneau d'outils pour After Effects : propriétés, recherche d'effets, styles et animations de texte,
courbes d'animation, presets, calque d'effets calé sur la durée d'un calque, enchaînement de clips.

## Installation (Windows)
Télécharge le dépôt (Code > Download ZIP), extrais-le et lance `Installer LithFX.bat`,
puis relance After Effects : Fenêtre > Extensions > LithFX.

## Publier une mise à jour
1. Modifier les fichiers dans `LithFX/`.
2. Augmenter `version` dans `version.json` (et `VERSION` dans `LithFX/js/main.js`), lister les fichiers modifiés dans `files`,
   écrire les nouveautés dans `notes`. Mettre `"restart": true` si `CSXS/manifest.xml` change.
3. Pousser sur `main` : le bouton Recharger du panneau installe la nouvelle version.
