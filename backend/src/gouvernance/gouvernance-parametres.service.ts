import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { I18nService, I18nContext } from 'nestjs-i18n';
import { EntiteCible } from './entities/demande-modification.entity';
import {
  ModeGouvernance,
  ParametreGouvernance,
} from './entities/parametre-gouvernance.entity';

/**
 * Attributs verrouillés en `INTERDIT`, quel que soit le paramétrage en base.
 *
 * Ce sont les colonnes de gouvernance : la validation d'une fiche, son
 * identifiant national (§10 — « générer un identifiant unique et empêcher les
 * doublons »), et la traçabilité de qui a créé ou validé. Les rendre
 * modifiables — même sous approbation — permettrait à un porteur de
 * DEMANDE_CREATE + DEMANDE_REVIEW de valider une fiche sans ASCP_VALIDATE.
 * Le paramétrage ne peut donc que durcir la règle, jamais l'assouplir.
 */
const ATTRIBUTS_VERROUILLES = new Set([
  'id',
  'createdAt',
  'updatedAt',
  'valide',
  'valideParId',
  'statutValidation',
  'motifRejet',
  'statutDepuis',
  'creeParId',
  'codeAscp',
  'referenceExterne',
  // Appliqués sans demande (voir AscpService.update) : jamais soumis au régime d'approbation.
  'champsPersonnalises',
  'versionFormulaire',
  'cheminHierarchique',
]);

/**
 * Régime appliqué à un attribut non paramétré. `APPROBATION` : sur une fiche
 * validée, toute modification passe par une demande — c'est la lecture stricte
 * du §10, et le comportement le plus sûr par défaut.
 */
const MODE_PAR_DEFAUT = ModeGouvernance.APPROBATION;

@Injectable()
export class GouvernanceParametresService {
  /**
   * Cache mémoire : `modeDe()` est appelé à chaque attribut de chaque PATCH.
   * Le paramétrage change rarement (acte d'administration) et toute écriture
   * passe par ce service, qui invalide alors le cache — pas de risque de
   * divergence en dehors d'un déploiement multi-instances, où le cache se
   * réaligne au redémarrage.
   */
  private cache: Map<string, ModeGouvernance> | null = null;

  constructor(
    @InjectRepository(ParametreGouvernance)
    private readonly repo: Repository<ParametreGouvernance>,
    private readonly i18n: I18nService,
  ) {}

  private static cle(entiteType: EntiteCible, attribut: string): string {
    return `${entiteType}::${attribut}`;
  }

  static estVerrouille(attribut: string): boolean {
    return ATTRIBUTS_VERROUILLES.has(attribut);
  }

  private async charger(): Promise<Map<string, ModeGouvernance>> {
    if (this.cache) return this.cache;
    const lignes = await this.repo.find();
    this.cache = new Map(
      lignes.map((l) => [
        GouvernanceParametresService.cle(l.entiteType, l.attribut),
        l.mode,
      ]),
    );
    return this.cache;
  }

  /** Régime effectif d'un attribut : verrou en dur, puis base, puis défaut. */
  async modeDe(
    entiteType: EntiteCible,
    attribut: string,
  ): Promise<ModeGouvernance> {
    if (ATTRIBUTS_VERROUILLES.has(attribut)) return ModeGouvernance.INTERDIT;
    const cache = await this.charger();
    return (
      cache.get(GouvernanceParametresService.cle(entiteType, attribut)) ??
      MODE_PAR_DEFAUT
    );
  }

  /**
   * Paramétrage complet, verrous compris — l'écran d'administration doit
   * montrer les attributs verrouillés comme tels plutôt que les taire, sinon
   * l'administrateur croit pouvoir les paramétrer.
   */
  async lister(): Promise<{
    parametres: ParametreGouvernance[];
    verrouilles: string[];
    modeParDefaut: ModeGouvernance;
  }> {
    const parametres = await this.repo.find({
      order: { entiteType: 'ASC', attribut: 'ASC' },
    });
    return {
      parametres,
      verrouilles: [...ATTRIBUTS_VERROUILLES],
      modeParDefaut: MODE_PAR_DEFAUT,
    };
  }

  /** Crée ou met à jour le régime d'un attribut (idempotent). */
  async definir(
    entiteType: EntiteCible,
    attribut: string,
    mode: ModeGouvernance,
    modifieParId: string,
    justification?: string,
  ): Promise<ParametreGouvernance> {
    if (ATTRIBUTS_VERROUILLES.has(attribut)) {
      const lang = I18nContext.current()?.lang;
      throw new BadRequestException(
        this.i18n.t('gouvernance.attributVerrouille', {
          lang,
          args: { attribut },
        }),
      );
    }

    const existant = await this.repo.findOne({
      where: { entiteType, attribut },
    });
    const parametre = existant ?? this.repo.create({ entiteType, attribut });
    parametre.mode = mode;
    parametre.modifieParId = modifieParId;
    parametre.justification = justification ?? null;

    const enregistre = await this.repo.save(parametre);
    this.cache = null;
    return enregistre;
  }

  /** Retire un paramétrage : l'attribut revient au régime par défaut. */
  async supprimer(entiteType: EntiteCible, attribut: string): Promise<void> {
    await this.repo.delete({ entiteType, attribut });
    this.cache = null;
  }
}
