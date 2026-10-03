import {
  PERMISSIONS,
  ROLE_PERMISSIONS_MATRIX,
} from '../acces/constants/permissions.constants';
import { RoleCode } from '../acces/entities/role.entity';
import { StatutValidation as S } from './entities/ascp.entity';
import {
  actionsPossibles,
  decider,
  peutModifier,
  STATUTS_VERROUILLES,
} from './validation-workflow';

const droits = (role: RoleCode) =>
  new Set<string>(ROLE_PERMISSIONS_MATRIX[role]);

const TOUS = new Set<string>([
  PERMISSIONS.ASCP_SUBMIT,
  PERMISSIONS.ASCP_REGISTER,
  PERMISSIONS.ASCP_CONFIRM,
  PERMISSIONS.ASCP_VALIDATE,
]);

const transitionImpossible = { ok: false, raison: 'transition' };
const permissionManquante = { ok: false, raison: 'permission' };

describe('chaîne de validation — réponse DOSTS du 03/10/2026', () => {
  it('une fiche suit obligatoirement trois étapes : district, région, DOSTS', () => {
    let statut = S.BROUILLON;
    for (const action of [
      'soumettre',
      'enregistrer',
      'confirmer',
      'valider',
    ] as const) {
      const d = decider(statut, action, TOUS);
      expect(d.ok).toBe(true);
      if (d.ok) statut = d.vers;
    }
    expect(statut).toBe(S.VALIDEE);
  });

  it('aucune étape ne peut être sautée, même avec tous les droits', () => {
    expect(decider(S.BROUILLON, 'valider', TOUS)).toEqual(transitionImpossible);
    expect(decider(S.BROUILLON, 'enregistrer', TOUS)).toEqual(
      transitionImpossible,
    );
    expect(decider(S.SOUMISE, 'confirmer', TOUS)).toEqual(transitionImpossible);
    expect(decider(S.SOUMISE, 'valider', TOUS)).toEqual(transitionImpossible);
    expect(decider(S.ENREGISTREE, 'valider', TOUS)).toEqual(
      transitionImpossible,
    );
  });

  it('chaque étape exige sa propre permission', () => {
    expect(decider(S.BROUILLON, 'soumettre', new Set())).toEqual(
      permissionManquante,
    );
    expect(
      decider(S.SOUMISE, 'enregistrer', droits(RoleCode.POINT_FOCAL_REGIONAL)),
    ).toEqual(permissionManquante);
    expect(
      decider(
        S.ENREGISTREE,
        'confirmer',
        droits(RoleCode.EQUIPE_CADRE_DISTRICT),
      ),
    ).toEqual(permissionManquante);
    expect(
      decider(S.CONFIRMEE, 'valider', droits(RoleCode.POINT_FOCAL_REGIONAL)),
    ).toEqual(permissionManquante);
  });

  it('chaque niveau fait exactement son étape', () => {
    expect(
      decider(S.BROUILLON, 'soumettre', droits(RoleCode.RESPONSABLE_FOSA)).ok,
    ).toBe(true);
    expect(
      decider(S.SOUMISE, 'enregistrer', droits(RoleCode.EQUIPE_CADRE_DISTRICT))
        .ok,
    ).toBe(true);
    expect(
      decider(S.ENREGISTREE, 'confirmer', droits(RoleCode.POINT_FOCAL_REGIONAL))
        .ok,
    ).toBe(true);
    expect(
      decider(S.CONFIRMEE, 'valider', droits(RoleCode.ADMIN_NATIONAL)).ok,
    ).toBe(true);
  });

  it('seul le gestionnaire national valide à la DOSTS', () => {
    const habilites = Object.values(RoleCode).filter((r) =>
      droits(r).has(PERMISSIONS.ASCP_VALIDATE),
    );
    expect(habilites).toEqual([RoleCode.ADMIN_NATIONAL]);
  });

  it('le contributeur ne peut ni enregistrer, ni confirmer, ni valider', () => {
    const d = droits(RoleCode.RESPONSABLE_FOSA);
    expect(d.has(PERMISSIONS.ASCP_REGISTER)).toBe(false);
    expect(d.has(PERMISSIONS.ASCP_CONFIRM)).toBe(false);
    expect(d.has(PERMISSIONS.ASCP_VALIDATE)).toBe(false);
  });

  describe('rejet', () => {
    it('est possible à l’étape où la fiche attend, par le niveau concerné', () => {
      const renvoi = { ok: true, vers: S.A_CORRIGER };
      expect(
        decider(S.SOUMISE, 'rejeter', droits(RoleCode.EQUIPE_CADRE_DISTRICT)),
      ).toEqual(renvoi);
      expect(
        decider(
          S.ENREGISTREE,
          'rejeter',
          droits(RoleCode.POINT_FOCAL_REGIONAL),
        ),
      ).toEqual(renvoi);
      expect(
        decider(S.CONFIRMEE, 'rejeter', droits(RoleCode.ADMIN_NATIONAL)),
      ).toEqual(renvoi);
    });

    it('un niveau ne rejette pas une fiche qui n’est pas à son étape', () => {
      expect(
        decider(
          S.ENREGISTREE,
          'rejeter',
          droits(RoleCode.EQUIPE_CADRE_DISTRICT),
        ),
      ).toEqual(permissionManquante);
      expect(
        decider(S.CONFIRMEE, 'rejeter', droits(RoleCode.POINT_FOCAL_REGIONAL)),
      ).toEqual(permissionManquante);
    });

    it('ne s’applique ni à un brouillon, ni à une fiche à corriger, ni à une fiche validée', () => {
      for (const s of [S.BROUILLON, S.A_CORRIGER, S.VALIDEE])
        expect(decider(s, 'rejeter', TOUS)).toEqual(transitionImpossible);
    });

    it('la fiche rejetée est resoumise pour repartir de l’étape district', () => {
      expect(decider(S.A_CORRIGER, 'soumettre', TOUS)).toEqual({
        ok: true,
        vers: S.SOUMISE,
      });
    });
  });

  it('une fiche validée est terminale : la suite passe par une demande de modification', () => {
    for (const a of [
      'soumettre',
      'enregistrer',
      'confirmer',
      'valider',
      'rejeter',
    ] as const)
      expect(decider(S.VALIDEE, a, TOUS).ok).toBe(false);
  });

  it('actionsPossibles ne propose que ce qui est permis', () => {
    expect(
      actionsPossibles(
        S.SOUMISE,
        droits(RoleCode.EQUIPE_CADRE_DISTRICT),
      ).sort(),
    ).toEqual(['enregistrer', 'rejeter']);
    expect(
      actionsPossibles(S.BROUILLON, droits(RoleCode.RESPONSABLE_FOSA)),
    ).toEqual(['soumettre']);
    expect(
      actionsPossibles(S.SOUMISE, droits(RoleCode.RESPONSABLE_FOSA)),
    ).toEqual([]);
  });

  describe('verrouillage pendant l’examen', () => {
    it('l’auteur ne modifie plus une fiche soumise, enregistrée ou confirmée', () => {
      const auteur = droits(RoleCode.RESPONSABLE_FOSA);
      for (const s of STATUTS_VERROUILLES)
        expect(peutModifier(s, auteur)).toBe(false);
      expect(peutModifier(S.BROUILLON, auteur)).toBe(true);
      expect(peutModifier(S.A_CORRIGER, auteur)).toBe(true);
    });

    it('un relecteur peut corriger une fiche en cours d’examen', () => {
      for (const r of [
        RoleCode.EQUIPE_CADRE_DISTRICT,
        RoleCode.POINT_FOCAL_REGIONAL,
        RoleCode.ADMIN_NATIONAL,
      ])
        expect(peutModifier(S.SOUMISE, droits(r))).toBe(true);
    });
  });
});
