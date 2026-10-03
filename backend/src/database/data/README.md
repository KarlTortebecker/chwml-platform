# Référentiel géographique — données d'amorçage

## Ce que contient `localites-cameroun.csv`

Les **10 régions**, les **58 départements** et les **360 arrondissements** du
Cameroun, avec leur rattachement. Les arrondissements viennent du fichier de
limites administratives fourni par le client (mêmes sources que les cartes de
l'analytique) ; leurs codes (`CM-<région>-<département>-<NOM>`) sont des codes
internes lisibles, pas des codes INS. Chargés par `npm run seed:geo` (idempotent, rapprochement par
`codeSource`).

## Ce qui manque, et pourquoi

Les niveaux **district de santé, aire de santé et quartier** ne sont pas
fournis ici. Le cahier des charges (§9, champs 24 à 26) les décrit
explicitement comme « Extrait de la MFL » — la Master Facility List du
MINSANTE. Ce sont des données de référence officielles : les saisir de
mémoire produirait un découpage administratif faux dans un registre national,
ce qui est pire que leur absence, car un rattachement erroné se propage
ensuite aux fiches ASCp et aux statistiques par district.

Ils se chargent donc par import, sans développement supplémentaire.

## Importer les données officielles

Endpoint : `POST /geographie/localites/import-csv` (permission
`REFERENTIEL_MANAGE`), champ de formulaire `fichier`, paramètre `mode` à
`CREATION`, `MISE_A_JOUR` ou `UPSERT`.

Format attendu — voir `modele-import-localites.csv` :

| Colonne | Rôle |
|---|---|
| `type` | `REGION`, `DEPARTEMENT`, `DISTRICT`, `ARRONDISSEMENT`, `AIRE_DE_SANTE` ou `QUARTIER` |
| `nom` | Libellé affiché |
| `codeSource` | Code officiel MFL/INS — sert de clé de rapprochement, rend l'import rejouable |
| `parentCodeSource` | `codeSource` du niveau immédiatement supérieur |
| `validiteDebut` | Date d'entrée en vigueur (facultative) |

L'import trie les lignes par niveau hiérarchique, les parents sont donc créés
avant leurs enfants même si le fichier est en désordre. Une ligne invalide est
rejetée seule, avec son numéro et son motif, sans interrompre le reste du
fichier ; le rapport renvoie `{ crees, misAJour, ignores, rejets }`.

L'écran **Référentiel géographique** (`/admin/localites`) expose le même
import avec le rapport de rejets lisible ligne par ligne.
