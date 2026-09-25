// Charte graphique CHWML — couleurs relevées sur le logo CSU (parapluie) et le
// flyer du Forum sur les Soins de Santé Primaires : vert, rouge, jaune, bleu.
// Source unique : le thème Ant Design (App.tsx) et les composants de marque
// en dépendent ; ne pas réintroduire de vert/violet/orange « maison » ailleurs.
export const BRAND = {
  vert: '#0c7d41',
  vertFonce: '#064d28',
  vertTeinte: '#e8f5ee',
  vertBord: '#c5e6d1',

  jaune: '#fddf1c',
  jauneFonce: '#f5c400',
  jauneTexte: '#8a6d00',
  jauneTeinte: '#fffce6',

  rouge: '#c22127',
  rougeTeinte: '#fdeced',
  rougeBord: '#f6c4c6',

  bleu: '#057ed3',
  bleuFonce: '#0b5a9e',
  bleuTeinte: '#e5f2fc',

  encre: '#111827',
} as const;

// Séries catégorielles (graphiques en barres, parts) : les 4 couleurs de la
// charte d'abord, puis leurs déclinaisons.
export const SERIE_CATEGORIELLE = [
  BRAND.vert,
  BRAND.bleu,
  BRAND.jauneFonce,
  BRAND.rouge,
  BRAND.vertFonce,
  BRAND.bleuFonce,
  '#4fae76',
  '#6db6ea',
  '#e8d15a',
  '#e58489',
] as const;

// Rampe séquentielle (carte choroplèthe) : clair → foncé.
export const RAMPE_VERTE = [
  BRAND.vertTeinte,
  BRAND.vertBord,
  '#8fcfa6',
  '#4fae76',
  BRAND.vert,
  BRAND.vertFonce,
] as const;
