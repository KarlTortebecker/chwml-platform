import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { In, Repository } from 'typeorm';
import { I18nContext, I18nService } from 'nestjs-i18n';
import { GraviteIncident, Incident, StatutIncident } from './incident.entity';
import { AlertesService } from './alertes.service';
import {
  AccuserIncidentDto,
  CreateIncidentDto,
  ReclasserIncidentDto,
  ResoudreIncidentDto,
  TransmettreIncidentDto,
} from './incident.dto';
import {
  dateTraitement,
  etatDelais,
  referenceIncident,
} from './incident.delais';

const FUSEAU = 'Africa/Douala';
/** Tolérance sur l'horloge d'un poste client qui avance un peu : une date de réception plus lointaine est refusée. */
const TOLERANCE_FUTUR_MS = 5 * 60_000;

/** « 2026-12-03T14:30 », à l'heure du Cameroun, comme l'attend le rapport mensuel de maintenance. */
function heureLocale(d: Date): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: FUSEAU,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
    .format(d)
    .replace(' ', 'T');
}

@Injectable()
export class IncidentsService implements OnModuleInit, OnModuleDestroy {
  private minuterie?: NodeJS.Timeout;

  constructor(
    @InjectRepository(Incident) private readonly repo: Repository<Incident>,
    private readonly config: ConfigService,
    private readonly i18n: I18nService,
    private readonly alertes: AlertesService,
  ) {}

  // shortcut: minuterie dans le processus de l'API, à remplacer par une tâche planifiée si l'API tourne en plusieurs exemplaires.
  onModuleInit(): void {
    if (!this.alertes.actives) return;
    this.minuterie = setInterval(() => void this.alerterRetards(), 3600_000);
    this.minuterie.unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.minuterie);
  }

  /** Une seule alerte par incident resté ouvert au-delà d'une échéance de la POS-08. */
  async alerterRetards(maintenant: Date = new Date()): Promise<void> {
    const retards = (await this.repo.find()).filter(
      (i) =>
        i.statut !== StatutIncident.RESOLU &&
        !i.alerteRetardLe &&
        etatDelais(i, maintenant).enRetard,
    );
    if (!retards.length) return;
    if (!(await this.alertes.envoyer('retard', retards))) return;
    await this.repo.update(
      { id: In(retards.map((i) => i.id)) },
      { alerteRetardLe: maintenant },
    );
  }

  /** Change la gravité d'un incident classé et non résolu ; les échéances sont recalculées depuis le signalement. */
  async reclasser(id: string, dto: ReclasserIncidentDto, acteurId: string) {
    const i = await this.charger(id);
    const ouverts = [StatutIncident.ACCUSE, StatutIncident.TRANSMIS];
    if (!ouverts.includes(i.statut)) this.refuser(i.statut);
    if (!i.gravite || i.gravite === dto.gravite)
      throw new BadRequestException(
        this.i18n.t('gouvernance.incidentMemeGravite', { lang: this.lang }),
      );
    const r = await this.repo.update(
      { id, statut: In(ouverts), gravite: i.gravite },
      {
        gravite: dto.gravite,
        reclassements: [
          ...(i.reclassements ?? []),
          {
            de: i.gravite,
            vers: dto.gravite,
            motif: dto.motif.trim(),
            parId: acteurId,
            le: new Date().toISOString(),
          },
        ],
        // Les nouvelles échéances peuvent rouvrir un retard : il sera signalé de nouveau.
        alerteRetardLe: null,
      },
    );
    if (!r.affected) this.refuser((await this.charger(id)).statut);
    const apres = await this.charger(id);
    if (dto.gravite === GraviteIncident.CRITIQUE)
      void this.alertes.envoyer('critique', [apres]);
    return this.enrichir(apres);
  }

  private get lang() {
    return I18nContext.current()?.lang;
  }

  /** Canal désigné pour le signalement (POS-08), fixé par l'exploitation : e-mail, système de tickets, etc. */
  canalAssistance(): { canal: string | null; alertesActives: boolean } {
    return {
      canal: this.config.get<string>('ASSISTANCE_CANAL')?.trim() || null,
      alertesActives: this.alertes.actives,
    };
  }

  private enrichir(i: Incident, maintenant = new Date()) {
    return {
      ...i,
      reference: referenceIncident(i.numero, i.signaleLe),
      ...etatDelais(i, maintenant),
    };
  }

  async lister() {
    const lignes = await this.repo
      .createQueryBuilder('i')
      .leftJoin('i.enregistrePar', 'u')
      .addSelect(['u.nom', 'u.prenom'])
      .orderBy('i.signaleLe', 'DESC')
      .getMany();
    const maintenant = new Date();
    const incidents = lignes.map((i) => this.enrichir(i, maintenant));
    return {
      incidents,
      resume: {
        total: incidents.length,
        ouverts: incidents.filter((i) => i.statut !== StatutIncident.RESOLU)
          .length,
        enRetard: incidents.filter(
          (i) => i.statut !== StatutIncident.RESOLU && i.enRetard,
        ).length,
        aExaminer: incidents.filter((i) => !i.examineLe).length,
      },
    };
  }

  async creer(dto: CreateIncidentDto, acteurId: string) {
    const signaleLe = dto.signaleLe ? new Date(dto.signaleLe) : new Date();
    // Le délai court depuis la réception du signalement : une date à venir ne le ferait jamais échoir.
    if (signaleLe.getTime() > Date.now() + TOLERANCE_FUTUR_MS)
      throw new BadRequestException(
        this.i18n.t('gouvernance.incidentDateFuture', { lang: this.lang }),
      );
    const saved = await this.repo.save(
      this.repo.create({
        titre: dto.titre.trim(),
        description: dto.description.trim(),
        categorie: dto.categorie,
        signalePar: dto.signalePar.trim(),
        signaleLe,
        enregistreParId: acteurId,
      }),
    );
    void this.alertes.envoyer('signalement', [saved]);
    return this.enrichir(saved);
  }

  private async charger(id: string): Promise<Incident> {
    const i = await this.repo.findOne({ where: { id } });
    if (!i)
      throw new NotFoundException(
        this.i18n.t('gouvernance.incidentIntrouvable', { lang: this.lang }),
      );
    return i;
  }

  private refuser(statut: StatutIncident): never {
    throw new ConflictException(
      this.i18n.t('gouvernance.incidentTransition', {
        lang: this.lang,
        args: {
          statut: this.i18n.t(`gouvernance.statutsIncident.${statut}`, {
            lang: this.lang,
          }),
        },
      }),
    );
  }

  /**
   * Applique une transition seulement si l'incident est toujours dans un statut de départ attendu : deux
   * administrateurs qui agissent en même temps ne s'écrasent pas (le second est refusé), et l'accusé de réception
   * comme le classement ne peuvent pas être réécrits après coup.
   */
  private async transiter(
    id: string,
    depuis: StatutIncident[],
    champs: Partial<Incident>,
  ) {
    const i = await this.charger(id);
    if (!depuis.includes(i.statut)) this.refuser(i.statut);
    const r = await this.repo.update({ id, statut: In(depuis) }, champs);
    if (!r.affected) this.refuser((await this.charger(id)).statut);
    return this.enrichir(await this.charger(id));
  }

  /** Accusé de réception et classement critique / standard (POS-08). */
  async accuser(id: string, dto: AccuserIncidentDto) {
    const apres = await this.transiter(id, [StatutIncident.SIGNALE], {
      accuseLe: new Date(),
      gravite: dto.gravite,
      statut: StatutIncident.ACCUSE,
    });
    if (dto.gravite === GraviteIncident.CRITIQUE)
      void this.alertes.envoyer('critique', [apres]);
    return apres;
  }

  /** Transmission au fournisseur de la plateforme ; le coordinateur national en est informé hors plateforme (POS-08). */
  async transmettre(id: string, dto: TransmettreIncidentDto) {
    const apres = await this.transiter(id, [StatutIncident.ACCUSE], {
      transmisLe: new Date(),
      transmisA: dto.transmisA.trim(),
      statut: StatutIncident.TRANSMIS,
    });
    void this.alertes.envoyer('transmission', [apres]);
    return apres;
  }

  resoudre(id: string, dto: ResoudreIncidentDto) {
    return this.transiter(
      id,
      [StatutIncident.ACCUSE, StatutIncident.TRANSMIS],
      {
        resoluLe: new Date(),
        resolution: dto.resolution.trim(),
        statut: StatutIncident.RESOLU,
      },
    );
  }

  /** Marque l'incident comme examiné à la réunion de gouvernance trimestrielle (la première date est conservée). */
  async examiner(id: string) {
    const i = await this.charger(id);
    if (!i.examineLe) {
      await this.repo.update(
        { id },
        { examineLe: new Date().toISOString().slice(0, 10) },
      );
    }
    return this.enrichir(await this.charger(id));
  }

  /**
   * Tickets de la période au format du modèle de données du rapport mensuel de maintenance
   * (`tickets` de docs/livrables/modele-donnees-maintenance.json). Un incident non classé sort avec une gravité
   * vide : le générateur le refuse, ce qui force l'administrateur à le classer avant d'établir le rapport.
   * `resolu` suit la grille des délais : pour un incident critique, la transmission au fournisseur compte
   * (première date entre transmission et résolution) ; pour un incident standard, seule la résolution compte.
   */
  async ticketsDeLaPeriode(du: Date, au: Date) {
    const lignes = await this.repo.find({ order: { signaleLe: 'ASC' } });
    return lignes
      .map((i) => ({ i, fin: dateTraitement(i) }))
      .filter(({ i, fin }) => i.signaleLe < au && (!fin || fin >= du))
      .map(({ i, fin }) => ({
        id: referenceIncident(i.numero, i.signaleLe),
        titre: i.titre,
        gravite: i.gravite ? i.gravite.toLowerCase() : null,
        recu: heureLocale(i.signaleLe),
        premiere_reponse: i.accuseLe ? heureLocale(i.accuseLe) : null,
        resolu: fin ? heureLocale(fin) : null,
      }));
  }
}
