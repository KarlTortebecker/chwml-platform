# Référentiel géographique — données d'amorçage

## Ce que contient `localites-cameroun.csv`

Les **10 régions**, les **58 départements** et les **360 arrondissements** du
Cameroun, avec leur rattachement. Les arrondissements viennent du fichier de
limites administratives fourni par le client (mêmes sources que les cartes de
l'analytique) ; leurs codes (`CM-<région>-<département>-<NOM>`) sont des codes
internes lisibles, pas des codes INS. Chargés par `npm run seed:geo` (idempotent, rapprochement par
`codeSource`).

## Ce que contient `districts-aires-sante.csv`

Les **214 districts de santé** et les **2 239 aires de santé** du shapefile
`AIRE_SANTE_2024` remis par la DOSTS (reçu le 05/10/2026), corrigés par la liste du Dr Wasnyo
(`tools/geo/appliquer-liste-dosts.py`, qui ajoute la commune et la classification de chaque aire ;
à relancer après `convertir-aires-sante.py`, qui écrase ces apports), puis par la réponse de la DOSTS aux aires à
confirmer (`tools/geo/appliquer-retour-dosts.py`). Chaque district se
rattache à sa région, chaque aire à son district. Généré par
`tools/geo/convertir-aires-sante.py` (le shapefile de 66 Mo n'est pas versionné).

Limites à connaître, à lever avec la DOSTS ou la MFL :

- **Codes non uniques** dans la source : 8 districts créés par scission
  reprennent le `Code_DS` de leur district d'origine, et 14 aires partagent un
  `Code_AS`. Ces entités reçoivent une clé complétée du nom (`DS-<NOM>`,
  `<code>-<NOM>`) ; elles changeront quand la DOSTS corrigera ses codes.
- Un district peut s'étendre sur deux départements (ex. Mora et Waza) : il est
  donc rattaché à sa **région**, pas à un département.
- Les noms de districts sont sans accents (« Ngaoundere Urbain »).
- Le fichier est la référence **en attendant la MFL** (S16), qui doit le
  rapprocher et le corriger ; l'aire de santé n'est pas rattachée à un
  arrondissement (deux pyramides parallèles, voir `hierarchie.ts`).

## Ce qui manque, et pourquoi

Les **quartiers** ne sont pas fournis. Le cahier des charges (§9, champs 24 à 26)
décrit district, aire et quartier comme « Extrait de la MFL » — la Master
Facility List du MINSANTE. Ce sont des données de référence officielles : les
saisir de mémoire produirait un découpage faux dans un registre national, car un
rattachement erroné se propage ensuite aux fiches ASC et aux statistiques.

Ils se chargent par import, sans développement supplémentaire.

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
