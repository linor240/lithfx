# LithFX

Panneau d'outils pour **After Effects** (2021 et plus récent, Windows et Mac) : propriétés,
recherche d'effets, styles et **animations de texte**, **courbes de vitesse**, presets,
calque d'effets ou nul calé sur la durée d'un calque, **enchaînement de clips**, **shake**,
et **analyse musicale** (BPM, temps forts, drops) avec placement automatique des clips sur le rythme.

🌐 **Site : https://linor240.github.io/lithfx**

## ⬇️ Télécharger

**[Télécharger LithFX (ZIP)](https://github.com/linor240/lithfx/releases/latest/download/LithFX.zip)**

### Windows
1. Décompresse le ZIP (clic droit > *Extraire tout*).
2. Double-clique sur **`Installer LithFX.bat`**.
   Si Windows affiche *« Windows a protégé votre ordinateur »* : *Informations complémentaires* > *Exécuter quand même*.
3. Relance After Effects : **Fenêtre > Extensions > LithFX**.

### Mac
1. Décompresse le ZIP.
2. Double-clique sur **`Installer LithFX (Mac).command`**.
   Si macOS bloque (*développeur non identifié*) : *Réglages Système > Confidentialité et sécurité* > *Ouvrir quand même*.
3. Relance After Effects : **Fenêtre > Extensions > LithFX**.

Au premier lancement, LithFX présente ses onglets et vérifie l'installation
(dont l'option *« Autoriser les scripts à écrire des fichiers »*, activable en un clic).

## Mises à jour
Bouton **Recharger** (flèche ronde en haut à droite) : la nouvelle version s'installe toute seule.
Un point bleu signale une mise à jour disponible. Les presets ne sont jamais effacés.

## Pour publier une version (mainteneur)
1. Modifier `LithFX/`, augmenter `VERSION` dans `LithFX/js/main.js` et `version` dans `version.json`
   (lister les fichiers modifiés dans `files`, les nouveautés dans `notes`, `"restart": true` si `CSXS/manifest.xml` change).
2. Tester avec [CHECKLIST.md](CHECKLIST.md), pousser sur `main`, puis créer la Release avec le ZIP `LithFX.zip`.
