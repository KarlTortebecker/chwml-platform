import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { I18nContext, I18nService } from 'nestjs-i18n';
import { Incident, StatutIncident } from './incident.entity';
import {
  AccuserIncidentDto,
  CreateIncidentDto,
  ResoudreIncidentDto,
  TransmettreIncidentDto,
} from './incident.dto';
import { etatDelais, referenceIncident } from './incident.delais';

const FUSEAU = 'Africa/Douala';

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
export class IncidentsService {
  constructor(
    @InjectRepository(Incident) private readonly repo: Repository<Incident>,
    private readonly config: ConfigService,
    private readonly i18n: I18nService,
  ) {}

  /** Canal désigné pour le signalement (POS-08), fixé par l'exploitation : e-mail, système de tickets, etc. */
  canalAssistance(): { canal: string | null } {
    return {
      canal: this.config.get<string>('ASSISTANCE_CANAL')?.trim() || null,
    };
  }

  private enrichir(i: Incident, maintenant = new Date()) {
    const d = etatDelais(i, maintenant);
    return {
      ...i,
      reference: referenceIncident(i.numero, i.signaleLe),
      ...d,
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
    const saved = await this.repo.save(
      this.repo.create({
        titre: dto.titre.trim(),
        description: dto.description.trim(),
        categorie: dto.categorie,
        signalePar: dto.signalePar.trim(),
        signaleLe: dto.signaleLe ? new Date(dto.signaleLe) : new Date(),
        enregistreParId: acteurId,
      }),
    );
    return this.enrichir(saved);
  }

  private async charger(id: string): Promise<Incident> {
    const i = await this.repo.findOne({ where: { id } });
    if (!i)
      throw new NotFoundException(
        this.i18n.t('gouvernance.incidentIntrouvable', {
          lang: I18nContext.current()?.lang,
        }),
      );
    return i;
  }

  private refuser(i: Incident): never {
    throw new ConflictException(
      this.i18n.t('gouvernance.incidentTransition', {
        lang: I18nContext.current()?.lang,
        args: { statut: i.statut },
      }),
    );
  }

  /** Accusé de réception et classement critique / standard (POS-08). */
  async accuser(id: string, dto: AccuserIncidentDto) {
    const i = await this.charger(id);
    if (i.statut !== StatutIncident.SIGNALE) this.refuser(i);
    i.accuseLe = new Date();
    i.gravite = dto.gravite;
    i.statut = StatutIncident.ACCUSE;
    return this.enrichir(await this.repo.save(i));
  }

  /** Transmission au fournisseur de la plateforme, avec notification du coordinateur national (POS-08). */
  async transmettre(id: string, dto: TransmettreIncidentDto) {
    const i = await this.charger(id);
    if (i.statut !== StatutIncident.ACCUSE) this.refuser(i);
    i.transmisLe = new Date();
    i.transmisA = dto.transmisA.trim();
    i.statut = StatutIncident.TRANSMIS;
    return this.enrichir(await this.repo.save(i));
  }

  async resoudre(id: string, dto: ResoudreIncidentDto) {
    const i = await this.charger(id);
    if (
      i.statut !== StatutIncident.ACCUSE &&
      i.statut !== StatutIncident.TRANSMIS
    )
      this.refuser(i);
    i.resoluLe = new Date();
    i.resolution = dto.resolution.trim();
    i.statut = StatutIncident.RESOLU;
    return this.enrichir(await this.repo.save(i));
  }

  /** Marque l'incident comme examiné à la réunion de gouvernance trimestrielle. */
  async examiner(id: string) {
    const i = await this.charger(id);
    i.examineLe = new Date().toISOString().slice(0, 10);
    return this.enrichir(await this.repo.save(i));
  }

  /**
   * Tickets de la période au format du modèle de données du rapport mensuel de maintenance
   * (`tickets` de docs/livrables/modele-donnees-maintenance.json). Un incident non classé sort avec une gravité
   * vide : le générateur le refuse, ce qui force l'administrateur à le classer avant d'établir le rapport.
   * Une transmission au fournisseur compte comme résolution, comme dans la grille des délais.
   */
  async ticketsDeLaPeriode(du: Date, au: Date) {
    const lignes = await this.repo.find({ order: { signaleLe: 'ASC' } });
    return lignes
      .filter((i) => {
        const fin = i.resoluLe ?? i.transmisLe;
        return i.signaleLe < au && (!fin || fin >= du);
      })
      .map((i) => ({
        id: referenceIncident(i.numero, i.signaleLe),
        titre: i.titre,
        gravite: i.gravite ? i.gravite.toLowerCase() : null,
        recu: heureLocale(i.signaleLe),
        premiere_reponse: i.accuseLe ? heureLocale(i.accuseLe) : null,
        resolu: i.resoluLe
          ? heureLocale(i.resoluLe)
          : i.transmisLe
            ? heureLocale(i.transmisLe)
            : null,
      }));
  }
}
