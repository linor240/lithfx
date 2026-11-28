#!/bin/bash
# Installateur LithFX pour macOS
cd "$(dirname "$0")" || exit 1
SRC="$(pwd)/LithFX"
EXT="$HOME/Library/Application Support/Adobe/CEP/extensions"
DEST="$EXT/LithFX"
echo ""
echo "  =============================="
echo "     Installation de LithFX"
echo "  =============================="
echo ""
if [ ! -f "$SRC/CSXS/manifest.xml" ]; then
  echo "  ERREUR : le dossier « LithFX » doit être à côté de ce fichier."
  echo "  Pense à décompresser tout le ZIP avant de lancer l'installation."
  read -n1 -r -p "  Appuie sur une touche pour fermer…"; exit 1
fi
echo "  1/3  Autorisation des extensions (mode développeur CEP)…"
for v in 9 10 11 12 13 14; do defaults write "com.adobe.CSXS.$v" PlayerDebugMode 1; done
echo "  2/3  Suppression de l'ancienne extension FlowKit si présente…"
rm -rf "$EXT/FlowKit"
echo "  3/3  Copie de LithFX…"
mkdir -p "$DEST"
cp -R "$SRC/" "$DEST/"
xattr -dr com.apple.quarantine "$DEST" 2>/dev/null
echo ""
echo "  Terminé !"
echo "  Relance After Effects, puis : Fenêtre > Extensions > LithFX"
echo ""
read -n1 -r -p "  Appuie sur une touche pour fermer…"
