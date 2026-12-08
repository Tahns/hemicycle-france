# DESIGN.md — Hémicycle France

Direction : journal civique clair, lisible par quelqu'un qui ne connaît rien à la politique. Les valeurs vivent dans les variables CSS de `index.html` (`:root`) ; les pages n'utilisent que les noms.

## Couleur
| Rôle | Variable | Valeur |
|---|---|---|
| Fond de page (froid, clair) | `--bg` | #F6F7FB |
| Cartes, encarts | `--bg-elevated` | #FFFFFF |
| Aplats | `--bg-elevated-2` | #E9EDF7 |
| Texte, filets forts | `--text` / `--ink` | #141A33 |
| Texte secondaire | `--text-soft` | #3A4160 |
| Texte discret (≥ 4,5:1) | `--text-faint` | #586079 |
| Action, liens, marque | `--accent` | #1B3A8C (bleu République) |
| Accent unique | `--rouge-rep` | #C8102E (boutons d'appel, marque) |
| Votes pour / contre / abstention | `--vert` `--rouge` `--ambre` | jamais seuls : le mot reste écrit |

## Typographie
Titres : Newsreader (serif), corps : Public Sans. Corps 16 px, lignes de 60 à 75 caractères. Titre d'accueil `clamp(1.6rem, 4.6vw, 2.6rem)`.

## Espacement, forme
Échelle 4/8 (`--s1` à `--s7`). Rayons 10 / 12 / 18 px (`--r-1` à `--r-3`). Une seule ombre douce, `--ombre`.

## Composants
- **Bloc d'accueil** : fond `--accent`, texte blanc, un champ de commune, un bouton rouge. Une seule action principale.
- **Bandeau des stories** : bleu `--bleu` plein cadre, texte blanc, filet rouge (`js/stories-blanc.js`).
- Boutons : plein (action), contour (secondaire), lien (discret) ; focus visible conservé.

## Langage
Mots simples : définir « député », éviter le jargon administratif dans les titres. Le titre officiel reste en petit, comme preuve.
