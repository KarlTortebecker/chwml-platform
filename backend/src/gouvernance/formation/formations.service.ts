import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { I18nContext, I18nService } from 'nestjs-i18n';
import {
  FormationUtilisateur,
  OrganisateurFormation,
  ResultatFormation,
} from './formation.entity';
import { CreateFormationDto } from './formation.dto';
import { formationAcquise, normaliserEmail } from './formation.regles';

/** Longueur minimale de la justification d'une dérogation : une phrase, pas un mot. */
export const MIN_JUSTIFICATION_DEROGATION = 15;

@Injectable()
export class FormationsService {
  constructor(
    @InjectRepository(FormationUtilisateur)
    private readonly repo: Repository<FormationUtilisateur>,
    private readonly i18n: I18nService,
  ) {}

  /** Journal complet, le plus récent d'abord ; filtrable par adresse. */
  async lister(email?: string) {
    const qb = this.repo
      .createQueryBuilder('f')
      .leftJoin('f.enregistrePar', 'u')
      .addSelect(['u.nom', 'u.prenom'])
      .orderBy('f.dateSession', 'DESC')
      .addOrderBy('f.createdAt', 'DESC');
    if (email?.trim())
      qb.where('f.email = :email', { email: normaliserEmail(email) });
    return qb.getMany();
  }

  async creer(dto: CreateFormationDto, acteurId: string) {
    return this.repo.save(
      this.repo.create({
        email: normaliserEmail(dto.email),
        nomComplet: dto.nomComplet.trim(),
        profil: dto.profil?.trim() || null,
        structure: dto.structure?.trim() || null,
        organisateur: dto.organisateur,
        dateSession: dto.dateSession.slice(0, 10),
        modules: dto.modules?.trim() || null,
        resultat: dto.resultat,
        commentaire: dto.commentaire?.trim() || null,
        enregistreParId: acteurId,
      }),
    );
  }

  async estFormee(email: string): Promise<boolean> {
    const lignes = await this.repo.find({
      where: { email: normaliserEmail(email) },
      select: { id: true, resultat: true, createdAt: true },
    });
    return formationAcquise(lignes);
  }

  /**
   * Contrôle de l'étape de création d'un compte (POS-07). Renvoie `true` si le compte ne passe que grâce à une
   * dérogation, que l'appelant doit alors consigner avec `consignerDerogation` une fois le compte créé.
   */
  async controlerAvantCreation(
    email: string,
    justificationDerogation?: string,
  ): Promise<boolean> {
    if (await this.estFormee(email)) return false;
    const lang = I18nContext.current()?.lang;
    const justification = justificationDerogation?.trim() ?? '';
    if (!justification)
      throw new BadRequestException(
        this.i18n.t('gouvernance.formationRequise', { lang }),
      );
    if (justification.length < MIN_JUSTIFICATION_DEROGATION)
      throw new BadRequestException(
        this.i18n.t('gouvernance.derogationTropCourte', {
          lang,
          args: { min: MIN_JUSTIFICATION_DEROGATION },
        }),
      );
    return true;
  }

  async consignerDerogation(
    email: string,
    nomComplet: string,
    justification: string,
    acteurId: string,
    manager?: EntityManager,
  ) {
    const repo = manager
      ? manager.getRepository(FormationUtilisateur)
      : this.repo;
    await repo.save(
      repo.create({
        email: normaliserEmail(email),
        nomComplet: nomComplet.slice(0, 200),
        profil: null,
        structure: null,
        organisateur: OrganisateurFormation.SECRETARIAT_TECHNIQUE,
        dateSession: new Date().toISOString().slice(0, 10),
        modules: null,
        resultat: ResultatFormation.DEROGATION,
        commentaire: justification.trim(),
        enregistreParId: acteurId,
      }),
    );
  }
}
