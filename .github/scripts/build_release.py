"""Construit LithFX.zip et les notes de version à partir de version.json (utilisé par GitHub Actions)."""
import json, os, zipfile

v = json.load(open("version.json", encoding="utf-8"))
ver = v["version"]
top = f"LithFX-{ver}"

z = zipfile.ZipFile("LithFX.zip", "w", zipfile.ZIP_DEFLATED)
def add(path, mode=0o644):
    info = zipfile.ZipInfo.from_file(path, f"{top}/{path}")
    info.external_attr = (0o100000 | mode) << 16  # garde le .command exécutable sur Mac
    info.compress_type = zipfile.ZIP_DEFLATED
    z.writestr(info, open(path, "rb").read())
add("Installer LithFX.bat")
add("Installer LithFX (Mac).command", 0o755)
add("LISEZMOI.txt")
for root, _, files in os.walk("LithFX"):
    for f in sorted(files):
        add(os.path.join(root, f))
z.close()

notes = [
    "## Installer LithFX", "",
    "1. Télécharge **LithFX.zip** ci-dessous et décompresse-le.",
    "2. **Windows** : double-clic sur `Installer LithFX.bat` · **Mac** : double-clic sur `Installer LithFX (Mac).command`.",
    "3. Relance After Effects : **Fenêtre > Extensions > LithFX**.", "",
    "Déjà installé ? Clique simplement sur **Recharger** dans le panneau.", "",
    f"### Nouveautés {ver}",
] + [f"- {n}" for n in v.get("notes", [])]
open("release-notes.md", "w", encoding="utf-8").write("\n".join(notes) + "\n")
open(os.environ.get("GITHUB_OUTPUT", os.devnull), "a").write(f"version={ver}\n")
print("LithFX.zip", ver)
