import { describe, expect, it } from 'vitest';
import { actionsPossibles, peutModifier, statutDe } from '../validationAscp';

const avec = (...droits: string[]) => {
  const s = new Set(droits);
  return (p: string) => s.has(p);
};

describe('chaîne de validation (miroir du serveur)', () => {
  it('le contributeur ne voit que « soumettre » sur un brouillon ou une fiche à corriger', () => {
    const contributeur = avec('ASCP_SUBMIT');
    expect(actionsPossibles('BROUILLON', contributeur)).toEqual(['soumettre']);
    expect(actionsPossibles('A_CORRIGER', contributeur)).toEqual(['soumettre']);
    expect(actionsPossibles('SOUMISE', contributeur)).toEqual([]);
  });

  it('chaque niveau n’a d’action que sur son étape', () => {
    expect(actionsPossibles('SOUMISE', avec('ASCP_REGISTER')).sort()).toEqual(['enregistrer', 'rejeter']);
    expect(actionsPossibles('ENREGISTREE', avec('ASCP_REGISTER'))).toEqual([]);
    expect(actionsPossibles('ENREGISTREE', avec('ASCP_CONFIRM')).sort()).toEqual(['confirmer', 'rejeter']);
    expect(actionsPossibles('CONFIRMEE', avec('ASCP_VALIDATE')).sort()).toEqual(['rejeter', 'valider']);
    expect(actionsPossibles('CONFIRMEE', avec('ASCP_CONFIRM'))).toEqual([]);
  });

  it('même avec tous les droits, une fiche validée n’a plus d’action', () => {
    expect(actionsPossibles('VALIDEE', avec('ASCP_SUBMIT', 'ASCP_REGISTER', 'ASCP_CONFIRM', 'ASCP_VALIDATE'))).toEqual([]);
  });

  it('une fiche en cours d’examen n’est modifiable que par les relecteurs', () => {
    expect(peutModifier('SOUMISE', avec('ASCP_UPDATE', 'ASCP_SUBMIT'))).toBe(false);
    expect(peutModifier('SOUMISE', avec('ASCP_UPDATE', 'ASCP_REGISTER'))).toBe(true);
    expect(peutModifier('BROUILLON', avec('ASCP_UPDATE'))).toBe(true);
  });

  it('une copie locale antérieure à la chaîne se lit d’après le drapeau « valide »', () => {
    expect(statutDe({ valide: true })).toBe('VALIDEE');
    expect(statutDe({ valide: false })).toBe('BROUILLON');
    expect(statutDe({ statutValidation: 'CONFIRMEE', valide: false })).toBe('CONFIRMEE');
    expect(statutDe({ statutValidation: 'inconnu', valide: false })).toBe('BROUILLON');
  });
});
