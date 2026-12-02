import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport } from 'nodemailer';
import { Incident } from './incident.entity';
import { referenceIncident } from './incident.delais';

export type MotifAlerte =
  'signalement' | 'critique' | 'transmission' | 'retard';

const OBJET: Record<MotifAlerte, string> = {
  signalement: 'Nouvel incident à accuser réception',
  critique: 'Incident critique',
  transmission: 'Incident transmis au fournisseur',
  retard: 'Incidents en retard',
};

/**
 * Texte d'une alerte. Seules des données de suivi partent par courriel : ni titre, ni description, ni déclarant, qui
 * sont saisis librement et peuvent nommer des personnes. Le détail se lit dans la plateforme, après connexion.
 */
export function corpsAlerte(motif: MotifAlerte, incidents: Incident[]): string {
  const lignes = incidents.map(
    (i) =>
      `- ${referenceIncident(i.numero, i.signaleLe)} : ${i.categorie}, ${i.gravite ?? 'à classer'}, ${i.statut}`,
  );
  return [
    OBJET[motif],
    '',
    ...lignes,
    '',
    'Détail : plateforme LMASC, menu « Journal des incidents ».',
  ].join('\n');
}

/**
 * Alertes par courriel du journal des incidents. Actives seulement si SMTP_URL (exemple :
 * smtp://compte:motdepasse@serveur:587) et ALERTES_INCIDENTS (adresses séparées par des virgules) sont renseignés.
 */
@Injectable()
export class AlertesService {
  private readonly logger = new Logger(AlertesService.name);

  constructor(private readonly config: ConfigService) {}

  private reglages() {
    const smtp = this.config.get<string>('SMTP_URL')?.trim();
    const a = this.config.get<string>('ALERTES_INCIDENTS')?.trim();
    const de =
      this.config.get<string>('ALERTES_DE')?.trim() || 'lmasc@localhost';
    return smtp && a ? { smtp, a, de } : null;
  }

  get actives(): boolean {
    return this.reglages() !== null;
  }

  /** Envoie l'alerte ; renvoie faux si les alertes sont inactives ou l'envoi impossible. Ne lève jamais. */
  async envoyer(motif: MotifAlerte, incidents: Incident[]): Promise<boolean> {
    const r = this.reglages();
    if (!r || !incidents.length) return false;
    try {
      await createTransport(r.smtp).sendMail({
        from: r.de,
        to: r.a,
        subject: `[LMASC] ${OBJET[motif]}`,
        text: corpsAlerte(motif, incidents),
      });
      return true;
    } catch (e: unknown) {
      this.logger.warn(`Alerte « ${motif} » non envoyée : ${String(e)}`);
      return false;
    }
  }
}
