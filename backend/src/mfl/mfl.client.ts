import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  FiltresExport,
  MflConfig,
  MflError,
  MflLoginReponse,
} from './mfl.types';

/**
 * Lit la configuration MFL dans l'environnement. Les identifiants ne sont jamais
 * versionnés : variables d'environnement ou secrets de déploiement uniquement.
 */
export function lireConfigMfl(
  lire: (cle: string) => string | undefined,
): MflConfig | null {
  const baseUrl = lire('MFL_BASE_URL')?.trim().replace(/\/+$/, '');
  const openhimUser = lire('MFL_OPENHIM_USER')?.trim();
  const openhimPassword = lire('MFL_OPENHIM_PASSWORD');
  const mflUser = lire('MFL_USER')?.trim();
  const mflPassword = lire('MFL_PASSWORD');
  if (!baseUrl || !openhimUser || !openhimPassword || !mflUser || !mflPassword)
    return null;
  const delai = Number(lire('MFL_TIMEOUT_MS'));
  return {
    baseUrl,
    openhimUser,
    openhimPassword,
    mflUser,
    mflPassword,
    timeoutMs: Number.isFinite(delai) && delai > 0 ? delai : 90_000,
    statutValidation: (lire('MFL_STATUT_VALIDATION') ?? 'Validee').trim(),
  };
}

/** Variables à renseigner, pour un message de configuration lisible. */
export const VARIABLES_MFL = [
  'MFL_BASE_URL',
  'MFL_OPENHIM_USER',
  'MFL_OPENHIM_PASSWORD',
  'MFL_USER',
  'MFL_PASSWORD',
] as const;

/**
 * Client de la MFL à travers l'OpenHIM.
 *
 * Deux autorisations à chaque appel (manuel §1.1) : `Authorization: Basic`
 * (compte OpenHIM) et `Authorization2` (jeton rendu par `POST /login`, qui lui-même
 * demande le Basic OpenHIM et le compte MFL dans son corps). La durée de vie du
 * jeton n'étant pas documentée, on le garde en mémoire et on se réauthentifie
 * une fois sur 401/403.
 */
@Injectable()
export class MflClient {
  private readonly log = new Logger(MflClient.name);
  private jeton: string | null = null;

  constructor(private readonly config: ConfigService) {}

  configuration(): MflConfig | null {
    return lireConfigMfl((cle) => this.config.get<string>(cle));
  }

  private exiger(): MflConfig {
    const cfg = this.configuration();
    if (!cfg) {
      throw new MflError(
        'CONFIGURATION',
        `Configuration MFL incomplète : renseigner ${VARIABLES_MFL.join(', ')}.`,
      );
    }
    return cfg;
  }

  /** `POST /login` : renvoie le profil MFL (sans le jeton, gardé en mémoire). */
  async seConnecter(): Promise<Omit<MflLoginReponse, 'token'>> {
    const cfg = this.exiger();
    const { statut, corps } = await this.requete(cfg, '/login', {
      method: 'POST',
      headers: {
        Authorization: this.basic(cfg),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        Username: cfg.mflUser,
        Password: cfg.mflPassword,
      }),
    });
    if (statut === 401 || statut === 403) {
      throw new MflError(
        'AUTH_OPENHIM',
        `Connexion refusée (${statut}) : identifiants OpenHIM ou MFL invalides, ou compte non autorisé sur ce canal.`,
        statut,
      );
    }
    if (statut >= 400) {
      throw new MflError('HTTP', `Login MFL : réponse ${statut}.`, statut);
    }
    const reponse = (corps ?? {}) as Partial<MflLoginReponse>;
    if (!reponse.token) {
      throw new MflError(
        'AUTH_MFL',
        'Login MFL sans jeton dans la réponse : identifiants MFL refusés ou format inattendu.',
      );
    }
    this.jeton = reponse.token;
    const { token: _token, ...profil } = reponse as MflLoginReponse;
    void _token;
    return profil;
  }

  /** `GET /fosas/exporter/dhis` : unités d'organisation DHIS2 (hiérarchie jusqu'aux FOSA). */
  exporterDhis(filtres: FiltresExport = {}): Promise<unknown> {
    return this.exporter('/fosas/exporter/dhis', filtres);
  }

  /** `GET /fosas/exporter/fhir` : Bundle FHIR (porte les coordonnées GPS). */
  exporterFhir(filtres: FiltresExport = {}): Promise<unknown> {
    return this.exporter('/fosas/exporter/fhir', filtres);
  }

  private async exporter(
    chemin: string,
    filtres: FiltresExport,
  ): Promise<unknown> {
    const cfg = this.exiger();
    if (!this.jeton) await this.seConnecter();

    const requeteExport = () =>
      this.requete(cfg, `${chemin}${this.requeteUrl(filtres)}`, {
        method: 'GET',
        headers: {
          Authorization: this.basic(cfg),
          Authorization2: this.jeton ?? '',
          Accept: 'application/json',
        },
      });

    let reponse = await requeteExport();
    if (reponse.statut === 401 || reponse.statut === 403) {
      this.log.warn('Jeton MFL refusé : nouvelle authentification');
      this.jeton = null;
      await this.seConnecter();
      reponse = await requeteExport();
    }
    if (reponse.statut === 401 || reponse.statut === 403) {
      throw new MflError(
        'AUTH_MFL',
        `Export refusé (${reponse.statut}) : le compte MFL n'a pas accès à ${chemin} (niveau de tenant insuffisant ?).`,
        reponse.statut,
      );
    }
    if (reponse.statut >= 400) {
      throw new MflError(
        'HTTP',
        `Export ${chemin} : réponse ${reponse.statut}.`,
        reponse.statut,
      );
    }
    if (reponse.corps === null || typeof reponse.corps !== 'object') {
      throw new MflError(
        'FORMAT',
        `Export ${chemin} : la réponse n'est pas un document JSON.`,
      );
    }
    return reponse.corps;
  }

  private basic(cfg: MflConfig): string {
    return `Basic ${Buffer.from(`${cfg.openhimUser}:${cfg.openhimPassword}`).toString('base64')}`;
  }

  /** Noms de paramètres du manuel (§ B) : `IdRegion`, `StatutValidation`, `PatchDate`… */
  private requeteUrl(f: FiltresExport): string {
    const params = new URLSearchParams();
    if (f.idRegion) params.set('IdRegion', f.idRegion);
    if (f.idDistrict) params.set('IdDistrict', f.idDistrict);
    if (f.idAireSante) params.set('IdAireSante', f.idAireSante);
    if (f.statutValidation) params.set('StatutValidation', f.statutValidation);
    if (f.patchDate) params.set('PatchDate', f.patchDate);
    const texte = params.toString();
    return texte ? `?${texte}` : '';
  }

  private async requete(
    cfg: MflConfig,
    chemin: string,
    init: RequestInit,
  ): Promise<{ statut: number; corps: unknown }> {
    const controleur = new AbortController();
    const minuteur = setTimeout(() => controleur.abort(), cfg.timeoutMs);
    try {
      const reponse = await fetch(`${cfg.baseUrl}${chemin}`, {
        ...init,
        signal: controleur.signal,
      });
      const texte = await reponse.text();
      let corps: unknown = null;
      if (texte) {
        try {
          corps = JSON.parse(texte);
        } catch {
          corps = null;
        }
      }
      return { statut: reponse.status, corps };
    } catch (e) {
      if (e instanceof MflError) throw e;
      const nom = (e as { name?: string })?.name;
      if (nom === 'AbortError') {
        throw new MflError(
          'DELAI',
          `Pas de réponse de la MFL sous ${Math.round(cfg.timeoutMs / 1000)} s (${chemin.split('?')[0]}).`,
        );
      }
      // Ne jamais recopier le message brut : il peut contenir l'adresse complète ou des identifiants.
      const cause = (e as { cause?: { code?: string } })?.cause?.code;
      throw new MflError(
        'RESEAU',
        `MFL injoignable${cause ? ` (${cause})` : ''} : vérifier l'adresse, le réseau et le certificat TLS de l'OpenHIM.`,
      );
    } finally {
      clearTimeout(minuteur);
    }
  }
}
