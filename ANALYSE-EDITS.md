---
titre: Analyse de mes edits (base du montage auto)
type: analyse
projet: LithFX
date: 2026-12-19
sources: [mc v2.aep (Minecraft), middle of the night.aep (Under Arrest), ainsi bas la vida.aep]
tags: [lithfx, montage-auto, edits-valorant, analyse]
---

# Analyse de mes edits : la « recette » de mon style

> [!summary] En bref
> Mes 3 edits suivent **la même recette**, très régulière, ce qui est une excellente nouvelle pour l'automatiser :
> 1. **Un clip = un kill = un mot des paroles.** Chaque coupe tombe sur une syllabe chantée. Le mot est écrit à l'écran pendant le clip, et le **son de kill du skin** démarre pile sur la coupe.
> 2. **Chaque clip a le même speed ramp « aller, arrêt, retour »** : le clip avance en ralentissant, s'arrête net, puis **rembobine très vite** jusqu'à la coupe suivante.
> 3. **Chaque clip a un calque d'effets d'impact** (Warp + flou de mouvement Sapphire), avec des réglages presque identiques d'un clip à l'autre.
> 4. Les clips sont **courts** : 25 images en moyenne à 60 i/s (≈ 0,4 s). Pendant les passages rapides, ils durent 7 à 13 images, en rafales de durée identique.

Analyse faite à partir des fichiers « Structure du montage » exportés par LithFX (mode développeur). Les médias manquants n'empêchent pas l'analyse : tout le timing, les clés et les effets sont dans le projet.

---

## 1. Les trois edits en chiffres

| | Under Arrest (ILLIT) | Ainsi bas la vida | Minecraft (Chicago) |
|---|---|---|---|
| Style | Classique + clips de la musique (nouvelle trend) | Classique pur | Intro thème Minecraft, puis classique |
| Durée montée | 22,1 s | 15,2 s | 28 s |
| Comp | 1920×1080, 60 i/s | 1920×1080, 60 i/s | 1920×1080, 60 i/s |
| Clips de gameplay | 49 | 19 | 28 |
| Durée médiane d'un clip | **13 images** (0,22 s) | 34 images (0,57 s) | 33 images (0,55 s) |
| Clips avec speed ramp | 30 | 16 | 26 |
| Sons de kill de skin ajoutés | 44 | 14 | 31 |
| Mots de paroles à l'écran | 1 par clip (coréen + anglais) | 1 par clip | 1 par clip |

**Structure du projet** (identique dans les 3) :
- Comp principale = **1 calque d'effets global** (S_Sharpen + S_HueSatBright + RSMB, ou Looks + Sharpen + RSMB Pro), au-dessus d'une **précomp qui contient tout le montage**, avec la musique en dessous.
- Dans la précomp, chaque clip forme une **pile de 3 calques** : calque d'effets d'impact, mot des paroles, clip. Les sons de kill sont rangés tout en bas.

---

## 2. Les coupes : sur les paroles, en rafales rythmées

- **Un mot (ou une syllabe) par clip**, affiché pendant toute la durée du clip. Les coupes suivent donc **la voix**, pas seulement les kicks.
- Durées typiques à 60 i/s :
  - **7 images** (≈ 1/16 de temps) dans les rafales les plus rapides (Blade Storm, rafales de kunais) ;
  - **12-13 images** (≈ 1/8) dans les rafales rapides, souvent 4 ou 5 clips de suite **exactement de la même durée** ;
  - **20-30 images** (≈ 1/4, un temps) pour un clip normal ;
  - **40-100 images** pour les moments forts (gros kill, fin de phrase, transition vers une autre partie).
- Les rafales rapides (≤ 13 images) sont presque toujours accompagnées d'un **shake** (le Shake LithFX sur Position/Échelle/Rotation dans Under Arrest) et du **même son de kill répété** (prime.mp3 ×10, Blade Storm Shot ×5).

> [!info] Conséquence pour le montage auto
> L'analyse musicale actuelle de LithFX trouve les temps, les mesures, les temps forts et les drops. Pour reproduire mon style, il faut **en plus détecter les syllabes chantées** (les attaques de la voix). C'est faisable avec un filtre sur les fréquences de la voix (environ 300 Hz à 3 kHz) et la même méthode de détection d'attaques que pour les kicks.

---

## 3. Le speed ramp « aller, arrêt, retour » (signature de mon style)

Sur **59 des 72 clips** qui ont un Time Remap, c'est **exactement le même schéma**, avec des clés posées au même endroit :

```
vitesse
  ▲  1,2× ╲                         (aller : ralentit en douceur)
  │        ╲___
  │            ╲___
  0 ───────────────●  arrêt net
  │                 ╲
  │                  ╲  −4× (retour rapide, en arrière)
  └─────────────────────╲──────▶ temps
  coupe (son du kill)      coupe suivante
```

| Paramètre | Valeur typique (médiane) | Plage observée |
|---|---|---|
| Clé 1 | **pile sur le début du clip** (52 clips sur 59) | — |
| Aller : vitesse moyenne | **×1,2** | ×0,6 à ×1,5 (×0,35 à ×0,6 pour les ralentis) |
| Aller : durée | **≈ 75-80 % du clip** | — |
| Clé d'arrêt | vitesse 0. Lissage entrant **74 %**, sortant **33 %** | très constant |
| Lissage sortant de la clé 1 | **39 %** (parfois 59 % ou 13 %) | — |
| Retour (rembobinage) : durée | **6 images** (≈ 20-25 % du clip, minimum 2) | 1 à 13 images |
| Retour : vitesse moyenne | **×−4** | ×−1,4 à ×−7,6 |
| Retour : quantité rembobinée | **≈ 0,33 s de source** | 0,08 à 0,8 s |
| Fin du retour | **pile sur la fin du clip** (58 clips sur 59) | — |

Règle simple qui reproduit mes clés : **retour = 20-25 % de la durée du clip (au moins 2 images), aller = le reste**. Vitesse d'aller ×1,2 avec un lissage de sortie de 39 %, arrêt avec des lissages 74 % / 33 %.

Les 13 autres clips utilisent des variantes : ralenti simple (×0,3-0,7) sur un gros moment, ramp « lent puis rapide » (×0,6 puis ×3) avant un drop, ou pas de ramp du tout pour les clips de 7 images.

**Les clips sont préparés avant le montage :** chaque fichier est déjà coupé autour du kill (nom du type `…-00.00.55.732-00.00.57.486…`) puis **interpolé ×4 ou ×5 avec RIFE** (sources à 240 ou 300 i/s), pour que les ralentis et les retours restent fluides. 76 clips sur 96 sont interpolés.

---

## 4. L'impact sur chaque clip (calque d'effets)

Deux recettes reviennent en boucle, toujours dans un calque d'effets de la durée du clip, juste au-dessus :

**A. « Arrivée » (début du clip)** : Warp + S_BlurMoCurves
- Warp (style 12, axe horizontal) : **Courbure −50 → 0** en 19 images (lissage 13 % / 87 %).
- S_BlurMoCurves : **Z Dist 0,9 → 1** (petit dézoom qui se pose), sur les mêmes 19 images, avec le flou de mouvement.

**B. « Coupe forte » (fin du clip, vers le suivant)** : Transform + Warp + S_BlurMoCurves
- Transform : **Échelle hauteur 100 → 110-116** jusqu'à la coupe, puis retour à 100 l'image d'après (étirement).
- Warp : **Courbure 0 → −70** jusqu'à la coupe, puis 0.
- S_BlurMoCurves au moment de la coupe :
  - **Luminosité 1 → 3,24** (flash) qui redescend en ≈ 25 images ;
  - **Z Dist 0,9 → 1** ;
  - petit **wiggle de rotation 0 / 1 / 0 / −1 / 0** sur ≈ 12 images.

**Moments spéciaux** (gros drops, début de partie) : pile complète « Adjustment 2/3/4 », avec Transform, Warp, S_BlurMoCurves, Exposure (flash 0 → 3), S_Shake, Warp 2 (−100), Transform 2 (échelle jusqu'à 388 %), Optics Compensation (FOV 157), Minimax.

**Autres éléments récurrents :**
- **Solide blanc** à 100 % → 0 en 9 à 28 images (flash) sur les gros moments.
- **Solide noir** 0 → 100 % en 10 images à la toute fin (fondu au noir).
- **Null** avec Échelle 135 → 100 sur le dernier clip (zoom de fin), plus un calque d'effets avec un décalage de flou (Shift X/Y).
- **Green screens** (ult de Jett, Reyna Dismiss, flash de Phoenix) passés au Keylight, avec un **son dédié**.

---

## 5. Les paroles à l'écran

- Un calque texte par mot ou par syllabe, **calé exactement sur le clip** (même début et même fin).
- Effets **Bevel Alpha** (épaisseur 4, intensité 0,5) + **Glow** (seuil 153, rayon 85, intensité 1), avec un mode de fusion additif.
- Animation :
  - *Ainsi bas la vida / Minecraft* : **Échelle 100 → 150 %** et **Opacité 100 → 0** sur toute la durée du clip (le mot grossit en s'effaçant).
  - *Under Arrest* : mot centré automatiquement par expression, avec un « pop » d'échelle de 94 → 100 % en 0,3 s à chaque nouveau mot.
- **Intro** : un mot géant qui sert de cache (track matte) sur le premier clip, traité en Find Edges + Tint + Glow (effet contour lumineux), plus la version normale en dessous avec S_DissolveLuma.

---

## 6. Le son

- **Un son de kill de skin sur chaque clip, posé pile sur la coupe** : 68 sons sur 89 sont à 0 image de décalage, quelques-uns à 1 image. Le kill tombe donc **sur la coupe**.
- Les sons utilisés : prime, sovereign, primordium, protocol, aemondir, overdrive, kuronami, singularity, magepunk vandal, champion 2021, gaia vandal, chronovoid, neo frontière, prélude du chaos, plus Blade Storm (Shot / Equip), Updraft, Camera Shutter.
- Durées : ≈ 2 s pour les sons d'arme, 0,92 s pour prime, 0,48 s pour Blade Storm Shot.
- Le son d'origine des clips n'est pas utilisé. Tout le son = **musique + sons de kill ajoutés**.

---

## 7. Ce que ça change pour le « montage auto » de LithFX

Mon style est **très régulier**, donc automatisable proprement. Plan révisé :

1. **Préparer les clips** (déjà fait à la main aujourd'hui) : coupe autour du kill, puis RIFE. LithFX doit savoir **où est le kill dans chaque clip**. Comme les clips sont déjà coupés autour du kill, la détection est plus simple : chercher le son de kill dans un fichier court.
2. **Analyse musicale + syllabes** : ajouter la détection des **attaques de la voix** aux temps, temps forts et drops déjà détectés.
3. **Placement** : un clip par syllabe ou temps choisi, **kill pile sur la coupe**, durées arrondies à l'image.
4. ✅ **Speed ramp automatique** (fait en 4.5 : Outils > Speed ramp) avec mes valeurs : aller ×1,2 (lissage 39 %), arrêt (74 % / 33 %), retour sur 20-25 % du clip jusqu'à la coupe suivante. Variantes « ralenti » et « lent puis rapide » pour les moments forts.
5. **Impact automatique** : recette A ou B dans un calque d'effets par clip. Si Sapphire n'est pas installé, utiliser des effets natifs équivalents (Transformer + Warp + flou de mouvement).
6. **Son de kill** : poser le son du skin choisi pile sur chaque coupe, depuis un dossier de sons de skins.
7. **Paroles** : un calque texte par clip avec mon style (Bevel + Glow, échelle 100 → 150, opacité 100 → 0). Le texte est à taper, ou à importer depuis un fichier de paroles.
8. **Rafales** : passages rapides en 1/8 ou 1/16, avec shake et son répété.
9. **Finitions** : calque d'effets global, flash blanc sur les drops, fondu au noir final, zoom de fin.

> [!check] Réponses (19/12)
> - **Coupes** : sur les syllabes quand il y a des paroles. Quand il n'y a pas de mot mais que la musique continue, je coupe sur le tempo pour combler les trous.
> - **Kill** : il se voit **dès la première image du clip**, pile au moment du son de kill. Règle du montage auto : **image du kill = image de la coupe**.
> - **Préparation des clips** : coupe avec mon add-on maison dans l'explorateur de fichiers (avant : LosslessCut), puis **Flowframes** pour l'interpolation. Automatiser Flowframes depuis LithFX serait utile, pas LosslessCut.
