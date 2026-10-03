// Charte graphique CHWML — couleurs relevées sur le logo « santé communautaire »
// (deux mains) : jaune de la main du bas pour la couleur principale, vert de la
// main du haut, rouge et bleu des silhouettes pour les états.
// Source unique : le thème Ant Design (App.tsx) et les composants de marque
// en dépendent ; ne pas réintroduire de couleur « maison » ailleurs.
//
// Le jaune ne tient pas un texte blanc (contraste ≈ 2:1, sous le seuil AA du
// cahier des charges) : sur fond jaune le texte est foncé (`encre`), et un texte
// coloré sur fond blanc utilise `primaireTexte`.
export const BRAND = {
  primaire: '#eeab14',
  primaireSurvol: '#f5bd3d',
  primaireActif: '#c98d00',
  primaireTexte: '#7a5400',
  primaireTeinte: '#fdf4d9',
  primaireBord: '#f6d98a',

  // Succès / actif / validé
  vert: '#2a7b41',
  vertFonce: '#1d5a2e',
  vertTeinte: '#e8f3ec',
  vertBord: '#bfe0c9',

  rouge: '#e50b0a',
  rougeTexte: '#b3090a',
  rougeTeinte: '#fdecec',
  rougeBord: '#f6c4c4',

  bleu: '#1097e9',
  bleuFonce: '#0b6fae',
  bleuTeinte: '#e6f4fd',

  // Surfaces : barre latérale et panneau de connexion, en crème chaud pour que
  // les logos (fond transparent) s'y posent sans cadre.
  creme: '#fffaf0',
  cremeFonce: '#fde9b0',
  filet: '#f0e4c4',

  encre: '#1c1507',
} as const;

// Séries catégorielles (graphiques en barres, parts) : couleurs du logo d'abord.
export const SERIE_CATEGORIELLE = [
  BRAND.primaire,
  BRAND.vert,
  BRAND.bleu,
  BRAND.rouge,
  BRAND.primaireActif,
  BRAND.vertFonce,
  BRAND.bleuFonce,
  '#f6d98a',
  '#7fbf92',
  '#7cc6f2',
] as const;

// Rampe séquentielle (carte choroplèthe) : clair → foncé.
export const RAMPE_PRINCIPALE = [
  BRAND.primaireTeinte,
  BRAND.primaireBord,
  '#f6c85c',
  BRAND.primaire,
  BRAND.primaireActif,
  BRAND.primaireTexte,
] as const;
