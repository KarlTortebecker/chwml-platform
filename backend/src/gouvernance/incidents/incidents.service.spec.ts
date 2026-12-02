import { BadRequestException, ConflictException } from '@nestjs/common';
import { IncidentsService } from './incidents.service';
import { corpsAlerte } from './alertes.service';
import { GraviteIncident, Incident, StatutIncident } from './incident.entity';

const base = (surcharge: Partial<Incident> = {}) =>
  ({
    id: 'i1',
    numero: 7,
    titre: 'Titre nommant KAMGA Josiane',
    description: 'Description avec un numéro 699000000',
    signalePar: 'KAMGA Josiane',
    categorie: 'CONNEXION',
    gravite: GraviteIncident.STANDARD,
    statut: StatutIncident.ACCUSE,
    signaleLe: new Date(Date.now() - 3600e3),
    accuseLe: new Date(),
    transmisLe: null,
    resoluLe: null,
    reclassements: null,
    alerteRetardLe: null,
    ...surcharge,
  }) as Incident;

function monter(depart: Incident) {
  let ligne = depart;
  const envois: string[] = [];
  const repo = {
    findOne: () => Promise.resolve(ligne),
    find: () => Promise.resolve([ligne]),
    update: (_q: unknown, champs: Partial<Incident>) => {
      ligne = { ...ligne, ...champs };
      return Promise.resolve({ affected: 1 });
    },
  };
  const alertes = {
    actives: true,
    envoyer: (motif: string) => {
      envois.push(motif);
      return Promise.resolve(true);
    },
  };
  const service = new IncidentsService(
    repo as never,
    { get: () => undefined } as never,
    { t: (c: string) => c } as never,
    alertes as never,
  );
  return { service, envois, lire: () => ligne };
}

describe('reclassement d’un incident', () => {
  const dto = {
    gravite: GraviteIncident.CRITIQUE,
    motif: 'Perte de données confirmée',
  };

  it('change la gravité, en garde la trace et alerte quand il devient critique', async () => {
    const { service, envois, lire } = monter(base());
    await service.reclasser('i1', dto, 'u9');
    expect(lire().gravite).toBe(GraviteIncident.CRITIQUE);
    expect(lire().reclassements).toEqual([
      expect.objectContaining({
        de: 'STANDARD',
        vers: 'CRITIQUE',
        motif: dto.motif,
        parId: 'u9',
      }),
    ]);
    expect(envois).toEqual(['critique']);
  });

  it('refuse la même gravité', async () => {
    const { service } = monter(base({ gravite: GraviteIncident.CRITIQUE }));
    await expect(service.reclasser('i1', dto, 'u9')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it.each([StatutIncident.SIGNALE, StatutIncident.RESOLU])(
    'refuse au statut %s',
    async (statut) => {
      const { service } = monter(base({ statut }));
      await expect(service.reclasser('i1', dto, 'u9')).rejects.toBeInstanceOf(
        ConflictException,
      );
    },
  );
});

describe('alertes du journal des incidents', () => {
  it('ne fait partir ni titre, ni description, ni déclarant', () => {
    const texte = corpsAlerte('critique', [base()]);
    expect(texte).toContain('INC-');
    expect(texte).not.toContain('KAMGA');
    expect(texte).not.toContain('699000000');
  });

  it('signale un retard une seule fois', async () => {
    const { service, envois } = monter(
      base({ signaleLe: new Date(Date.now() - 30 * 86400e3) }),
    );
    await service.alerterRetards();
    await service.alerterRetards();
    expect(envois).toEqual(['retard']);
  });
});
