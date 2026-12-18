"""Porte le code du SIG-ASC (Dr Wasnyo, DOSTS) dans le LMASC.

    python tools/geo/porter-sig-asc.py <dossier src du SIG-ASC>

Reprend ses composants tels quels (sauf En-tête, App et point d'entrée, remplacés
par la page `GeospatialPage` du LMASC) et leur applique les seules retouches
d'intégration, toujours les mêmes d'une livraison à l'autre :

  - `fetch` → `fetchSig` (données servies par l'API du LMASC, accès réservé) ; le
    raster de population non couverte est téléchargé avec le jeton ;
  - sources des couches : `urlCouverture` ;
  - charte graphique du LMASC à la place de son orange (#f6ae12) : fond jaune
    avec texte foncé, texte coloré en brun de la charte ;
  - cible de 80 % appelée SND30 ; effectifs « du registre LMASC » dans les mentions de source ;
  - panneaux placés dans la zone de contenu de la page (pas dans la fenêtre) ;
  - imports de types écrits `import { type X }` (verbatimModuleSyntax).

Après le portage : `npx tsc -b > sortie.txt` dans frontend/, puis

    python tools/geo/porter-sig-asc.py --imports-inutiles sortie.txt

retire des imports les noms que tsc signale inutilisés (TS6133) ; le reste des
erreurs, propre à chaque livraison, se corrige à la main. Puis oxlint et revue du diff.
"""
import re
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parents[2]
CIBLE = RACINE / 'frontend' / 'src' / 'geospatial' / 'sig-asc'
FICHIERS = [
    'components/CouvertureAscMap.tsx',
    'components/CouvertureAscSidePanel.tsx',
    'components/FloatingBasemapSwitcher.tsx',
    'components/GuidedTour.tsx',
    'components/Livrable3RealNeed.tsx',
    'components/Livrable3SidePanel.tsx',
    'components/Sidebar.tsx',
    'config/coverageConfig.ts',
    'data/translations.ts',
    'types.ts',
    'utils/coverageExportUtils.ts',
]
ORANGE = '#f6ae12'  # son orange ; charte LMASC : BRAND dans frontend/src/theme/brand.ts
JAUNE, JAUNE_TEXTE, ENCRE = '#eeab14', '#7a5400', '#1c1507'
TYPES = {
    'SubdivisionLevel', 'BasemapType', 'CoverageMapType', 'Language', 'ActiveModule',
    'TerritorialFilter', 'AscCategoryDef',
}


def derniere_ligne_import(lignes):
    fin = 0
    for i, l in enumerate(lignes[:120]):
        if re.match(r"^(import .+|\} from .+);\s*$", l):
            fin = i
    return fin


def ajouter_import(texte, ligne):
    lignes = texte.split('\n')
    lignes.insert(derniere_ligne_import(lignes) + 1, ligne)
    return '\n'.join(lignes)


def types_en_import(texte):
    def corrige(m):
        noms = [n.strip() for n in m.group(1).split(',') if n.strip()]
        noms = [f'type {n}' if n in TYPES and not n.startswith('type ') else n for n in noms]
        return 'import { ' + ', '.join(noms) + ' } from ' + m.group(2) + ';'
    # imports sur une ligne ou sur plusieurs
    return re.sub(r"import \{([^}]*)\} from ('\.\.?/[^']+');", corrige, texte)


def charte(texte):
    sortie = []
    for l in texte.split('\n'):
        o = l
        plein = re.search(r"(?<![:/\w-])bg-\[" + ORANGE + r"\](?!/)|hover:bg-\[" + ORANGE + r"\]|from-\[" + ORANGE + r"\]", l)
        l = re.sub(r"(?<=text-\[)" + ORANGE + r"(?=\])", JAUNE_TEXTE, l)
        l = re.sub(r"bg-\[" + ORANGE + r"\]/10", f"bg-[{JAUNE}]/15", l)
        l = l.replace(ORANGE, JAUNE)
        # dégradé de la fenêtre de bienvenue : son orange vers du vert-bleu → jaune de la charte
        l = l.replace('via-[#0f766e] to-[#0369a1]', 'via-[#f5bd3d] to-[#c98d00]')
        if plein and 'text-white' in l:
            l = l.replace('hover:text-white', f'hover:text-[{ENCRE}]').replace('text-white', f'text-[{ENCRE}]')
        # texte dessiné sur un canvas d'export (fond blanc) : brun, pas jaune
        if re.match(r"\s*ctx\.fillStyle = '" + JAUNE + "'", l):
            l = l.replace(JAUNE, JAUNE_TEXTE)
        sortie.append(l)
    return '\n'.join(sortie)


def porter(nom, texte):
    texte = texte.replace('\r\n', '\n')
    texte = charte(texte)
    # Dans la page du LMASC, ses panneaux se placent dans la zone de contenu (et non dans la fenêtre,
    # où la barre latérale du LMASC les recouvrirait) et prennent la hauteur de cette zone.
    texte = texte.replace('fixed left-0 top-16 bottom-0', 'absolute left-0 top-0 bottom-0')
    texte = texte.replace('h-[calc(100vh-4rem)]', 'h-full').replace('[#bccac0]', '[#f0e4c4]')
    texte = texte.replace('cartographie et profilage des ASC, MINSANTE.', 'registre LMASC, MINSANTE.')
    texte = texte.replace('CHW mapping & profiling, MINSANTE.', 'LMASC registry, MINSANTE.')
    texte = (
        texte.replace('Cible OMS', 'Cible SND30').replace('cible OMS', 'cible SND30')
        .replace('WHO target', 'SND30 target')
    )
    if nom == 'config/coverageConfig.ts':
        texte = re.sub(
            r"GEOJSON_FILES: \{.*?\} as Record<SubdivisionLevel, string>,",
            "// LMASC : couches servies par l'API, effectifs calculés depuis le registre\n"
            "  // (point d'intégration prévu par la documentation de migration, §5.4).\n"
            "  GEOJSON_FILES: {\n"
            + ''.join(f"    {n}: urlCouverture('{n}'),\n" for n in
                      ('regions', 'departements', 'arrondissements', 'districts_sante', 'aires_sante'))
            + "  } as Record<SubdivisionLevel, string>,",
            texte, count=1, flags=re.S,
        )
        texte = ajouter_import(texte, "import { urlCouverture } from '../acces';")
    elif nom.startswith('components/') or nom.startswith('utils/'):
        if re.search(r"(?<![\w.])fetch\(", texte):
            texte = re.sub(r"(?<![\w.])fetch\(", 'fetchSig(', texte)
            outils = 'fetchSig'
            if nom == 'components/Livrable3RealNeed.tsx':
                outils = 'fetchSig, IMAGE_VIDE, urlImageSig'
                texte = texte.replace("L.imageOverlay('/data/pop_uncovered_raster.png', rasterBounds, {",
                                      'L.imageOverlay(IMAGE_VIDE, rasterBounds, {')
                texte = texte.replace(
                    '      rasterLayerRef.current = rasterLayer;\n',
                    '      rasterLayerRef.current = rasterLayer;\n'
                    "      // LMASC : le raster est servi par l'API (accès réservé) — téléchargé avec le jeton.\n"
                    "      urlImageSig('/data/pop_uncovered_raster.png')\n"
                    '        .then((url) => rasterLayer.setUrl(url))\n'
                    "        .catch((err) => console.error('Raster de population non couverte indisponible :', err));\n",
                    1,
                )
            texte = ajouter_import(texte, f"import {{ {outils} }} from '../acces';")
    return types_en_import(texte)


def retirer_imports_inutiles(sortie_tsc):
    """Retire des imports les noms que tsc signale inutilisés (erreur TS6133)."""
    par_fichier = {}
    for l in Path(sortie_tsc).read_text(encoding='utf-8', errors='replace').splitlines():
        m = re.match(r"(.+?)\((\d+),(\d+)\): error TS6133: '(\w+)' is declared", l)
        if m:
            par_fichier.setdefault(m.group(1), []).append((int(m.group(2)), int(m.group(3)), m.group(4)))
    for chemin, erreurs in par_fichier.items():
        f = RACINE / 'frontend' / chemin
        lignes = f.read_text(encoding='utf-8').split('\n')
        retires = 0
        for ligne, col, nom in sorted(erreurs, reverse=True):
            l = lignes[ligne - 1]
            # nom en tête de ligne d'un import multi-ligne (`  Filter,`) ou dans une accolade d'une ligne
            if re.fullmatch(r"\s*(type )?" + nom + r",?\s*", l) and any(
                x.startswith('import {') or x.startswith('import type {') for x in lignes[max(0, ligne - 80):ligne - 1] if x.strip()
            ) and not any(re.match(r"\} from ", x) for x in lignes[max(0, ligne - 80):ligne - 1][::-1][:1]):
                del lignes[ligne - 1]
                retires += 1
            elif l.lstrip().startswith('import {') or ' from ' in l:
                nouvelle = re.sub(r"(?<![\w])(type )?" + nom + r",\s*|,\s*(type )?" + nom + r"(?![\w])", '', l, count=1)
                if nouvelle != l:
                    lignes[ligne - 1] = nouvelle
                    retires += 1
        f.write_text('\n'.join(lignes), encoding='utf-8', newline='\n')
        print(f'{chemin} : {retires} import(s) retiré(s) sur {len(erreurs)} signalé(s)')


if __name__ == '__main__':
    if len(sys.argv) == 3 and sys.argv[1] == '--imports-inutiles':
        retirer_imports_inutiles(sys.argv[2])
        sys.exit(0)
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    source = Path(sys.argv[1])
    for nom in FICHIERS:
        porte = porter(nom, (source / nom).read_text(encoding='utf-8'))
        (CIBLE / nom).write_text(porte, encoding='utf-8', newline='\n')
        print('✓', nom)
