import 'reflect-metadata';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'fs';
import { join, relative, sep } from 'path';
import { DataSource } from 'typeorm';
import type { ColumnMetadata } from 'typeorm/metadata/ColumnMetadata';

/**
 * Exporte le modèle de données (tables, colonnes, types, clés, index) tel que TypeORM le déduit des entités, avec les
 * commentaires de code des entités comme descriptions. Sert de source au dictionnaire de données (livrable D7) :
 * `npm run dictionnaire -- ../docs/livrables/dictionnaire-donnees.json`, puis
 * `python tools/livrables/dictionnaire-donnees.py`. Aucune connexion à la base n'est ouverte.
 */

const RACINE = join(__dirname, '..');

function fichiersEntites(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return fichiersEntites(chemin);
    return /\.(entity|embeddable)\.ts$/.test(nom) ? [chemin] : [];
  });
}

// Commentaire (bloc JSDoc ou lignes `//`) qui précède immédiatement une ligne donnée.
function commentaireAvant(lignes: string[], index: number): string {
  let i = index - 1;
  // Les décorateurs (`@Column(...)`, parfois sur plusieurs lignes) séparent le commentaire de la propriété.
  while (i >= 0) {
    const t = lignes[i].trim();
    if (t.startsWith('@')) {
      i--;
    } else if (/^[})\]]+[,;]?$|\)\s*$/.test(t) && !/^(\/\/|\*|\/\*)/.test(t)) {
      while (i >= 0 && !lignes[i].trim().startsWith('@')) i--;
      i--;
    } else break;
  }
  const bloc: string[] = [];
  if (i >= 0 && /\*\/\s*$/.test(lignes[i])) {
    while (i >= 0) {
      bloc.unshift(lignes[i]);
      if (/\/\*\*?/.test(lignes[i])) break;
      i--;
    }
  } else {
    while (i >= 0 && /^\s*\/\//.test(lignes[i])) bloc.unshift(lignes[i--]);
  }
  return bloc
    .map((l) =>
      l
        .replace(/^\s*(\/\*\*?|\*\/|\*|\/\/)\s?/, '')
        .replace(/\*\/\s*$/, '')
        .trim(),
    )
    .filter((l) => l && !/^TODO/.test(l))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface Commentaires {
  classes: Map<string, string>;
  proprietes: Map<string, string>;
  domaines: Map<string, string>;
}

function lireCommentaires(): Commentaires {
  const classes = new Map<string, string>();
  const proprietes = new Map<string, string>();
  const domaines = new Map<string, string>();
  for (const fichier of fichiersEntites(RACINE)) {
    const lignes = readFileSync(fichier, 'utf8').split(/\r?\n/);
    let classe = '';
    lignes.forEach((ligne, index) => {
      const c = /^export class (\w+)/.exec(ligne);
      if (c) {
        classe = c[1];
        domaines.set(classe, relative(RACINE, fichier).split(sep)[0]);
        // Le commentaire de classe précède `@Entity(...)`.
        let j = index - 1;
        while (j >= 0 && /^\s*@/.test(lignes[j])) j--;
        const texte = commentaireAvant(lignes, j + 1);
        if (texte) classes.set(classe, texte);
        return;
      }
      const p = /^ {2}(?:readonly )?(\w+)[?!]?\s*:/.exec(ligne);
      if (p && classe) {
        const texte = commentaireAvant(lignes, index);
        if (texte) proprietes.set(`${classe}.${p[1]}`, texte);
      }
    });
  }
  return { classes, proprietes, domaines };
}

async function main() {
  const sortie = process.argv[2];
  if (!sortie)
    throw new Error('Usage : npm run dictionnaire -- <fichier.json>');
  const source = new DataSource({
    type: 'postgres',
    entities: [join(RACINE, '**', '*.entity.ts')],
    synchronize: false,
  });
  // Construit les métadonnées sans ouvrir de connexion.
  await (
    source as unknown as { buildMetadatas(): Promise<void> }
  ).buildMetadatas();
  const { classes, proprietes, domaines } = lireCommentaires();

  const type = (col: ColumnMetadata): string =>
    String(source.driver.normalizeType(col)).toLowerCase();

  const tables = source.entityMetadatas
    .filter((m) => m.tableType === 'regular')
    .map((m) => ({
      table: m.tableName,
      entite: m.name,
      domaine: domaines.get(m.name) ?? '',
      description: classes.get(m.name) ?? '',
      colonnes: m.columns.map((c) => {
        const classeProprietaire = c.embeddedMetadata?.type
          ? (c.embeddedMetadata.type as unknown as { name: string }).name
          : m.name;
        const cle = `${classeProprietaire}.${c.propertyName}`;
        const enumeration = Array.isArray(c.enum) ? c.enum.map(String) : null;
        return {
          nom: c.databaseName,
          type: type(c),
          longueur: c.length || null,
          obligatoire: !c.isNullable,
          defaut:
            typeof c.default === 'function'
              ? String((c.default as () => unknown)())
              : (c.default ?? null),
          cle_primaire: c.isPrimary,
          genere: c.isGenerated ? c.generationStrategy : null,
          unique: m.uniques.some(
            (u) => u.columns.length === 1 && u.columns[0] === c,
          ),
          valeurs: enumeration,
          description: proprietes.get(cle) ?? '',
        };
      }),
      cles_etrangeres: m.foreignKeys.map((f) => ({
        colonnes: f.columnNames,
        table_referencee: f.referencedTablePath,
        colonnes_referencees: f.referencedColumnNames,
        suppression: f.onDelete ?? 'NO ACTION',
      })),
      index: m.indices.map((i) => ({
        nom: i.name ?? '',
        colonnes: i.columns.map((c) => c.databaseName),
        unique: i.isUnique,
      })),
    }))
    .sort(
      (a, b) =>
        a.domaine.localeCompare(b.domaine) || a.table.localeCompare(b.table),
    );

  writeFileSync(
    sortie,
    JSON.stringify(
      { genere_le: new Date().toISOString().slice(0, 10), tables },
      null,
      2,
    ) + '\n',
  );
  console.log(
    `${tables.length} tables, ${tables.reduce((n, t) => n + t.colonnes.length, 0)} colonnes -> ${sortie}`,
  );
}

void main();
