import { describe, expect, it } from 'vitest';
import {
  cleDepuisLibelle,
  conditionRemplie,
  estVide,
  libelleChamp,
  nomChamp,
  valeurAffichee,
} from '../champsPersonnalises';

describe('champs personnalisés (miroir du serveur pour l’affichage)', () => {
  it('un champ conditionnel s’affiche selon la réponse à un autre', () => {
    const condition = { cle: 'type_contrat', valeurs: ['temporaire'] };
    expect(conditionRemplie(condition, { type_contrat: 'temporaire' })).toBe(true);
    expect(conditionRemplie(condition, { type_contrat: 'permanent' })).toBe(false);
    expect(conditionRemplie(condition, {})).toBe(false);
    expect(conditionRemplie(null, {})).toBe(true);
  });

  it('compare aussi une liste multiple et un oui/non', () => {
    expect(conditionRemplie({ cle: 'themes', valeurs: ['wash'] }, { themes: ['nut', 'wash'] })).toBe(true);
    expect(conditionRemplie({ cle: 'ok', valeurs: ['true'] }, { ok: true })).toBe(true);
    expect(conditionRemplie({ cle: 'ok', valeurs: ['true'] }, { ok: false })).toBe(false);
  });

  it('distingue un champ vide d’un zéro ou d’un faux', () => {
    expect(estVide('')).toBe(true);
    expect(estVide('  ')).toBe(true);
    expect(estVide([])).toBe(true);
    expect(estVide(null)).toBe(true);
    expect(estVide(0)).toBe(false);
    expect(estVide(false)).toBe(false);
  });

  it('propose un identifiant stable à partir d’un libellé', () => {
    expect(cleDepuisLibelle('Date de la formation')).toBe('date_de_la_formation');
    expect(cleDepuisLibelle('Année de début')).toBe('annee_de_debut');
    expect(cleDepuisLibelle('2024 : bilan')).toBe('champ_2024_bilan');
    expect(cleDepuisLibelle('   ')).toBe('');
  });

  it('préfixe le nom du champ dans le formulaire pour ne jamais heurter un champ de base', () => {
    expect(nomChamp('duree')).toBe('cp_duree');
  });

  it('choisit le libellé selon la langue, avec repli sur le français', () => {
    const champ = { libelle: 'Durée', libelleEn: 'Duration' };
    expect(libelleChamp(champ, 'en')).toBe('Duration');
    expect(libelleChamp(champ, 'en-GB')).toBe('Duration');
    expect(libelleChamp(champ, 'fr')).toBe('Durée');
    expect(libelleChamp({ libelle: 'Durée', libelleEn: null }, 'en')).toBe('Durée');
  });

  it('écrit les valeurs lisiblement dans la fiche', () => {
    const options = [
      { valeur: 'plan', libelle: 'Plan International' },
      { valeur: 'jhp', libelle: 'Jhpiego', libelleEn: 'Jhpiego (EN)' },
    ];
    expect(valeurAffichee({ type: 'LISTE', options }, 'plan', 'fr', 'Oui', 'Non')).toBe('Plan International');
    expect(valeurAffichee({ type: 'LISTE', options }, 'jhp', 'en', 'Yes', 'No')).toBe('Jhpiego (EN)');
    expect(valeurAffichee({ type: 'LISTE_MULTIPLE', options }, ['plan', 'jhp'], 'fr', 'Oui', 'Non')).toBe(
      'Plan International, Jhpiego',
    );
    expect(valeurAffichee({ type: 'OUI_NON', options: [] }, false, 'fr', 'Oui', 'Non')).toBe('Non');
    expect(valeurAffichee({ type: 'DATE', options: [] }, '2024-03-09', 'fr', 'Oui', 'Non')).toBe('09/03/2024');
    expect(valeurAffichee({ type: 'TEXTE', options: [] }, '', 'fr', 'Oui', 'Non')).toBe('');
  });
});
