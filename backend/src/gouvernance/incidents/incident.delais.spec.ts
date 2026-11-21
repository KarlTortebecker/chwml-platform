import { etatDelais, referenceIncident } from './incident.delais';
import { GraviteIncident, StatutIncident } from './incident.entity';

const h = (base: Date, heures: number) =>
  new Date(base.getTime() + heures * 3_600_000);
const base = new Date('2026-12-01T08:00:00Z');
const vide = {
  accuseLe: null,
  transmisLe: null,
  resoluLe: null,
  gravite: null,
  statut: StatutIncident.SIGNALE,
};

describe('délais du journal des incidents (POS-08)', () => {
  it('l’accusé de réception est dû sous 72 heures', () => {
    expect(
      etatDelais({ ...vide, signaleLe: base }, h(base, 71)).accuseEnRetard,
    ).toBe(false);
    expect(
      etatDelais({ ...vide, signaleLe: base }, h(base, 73)).accuseEnRetard,
    ).toBe(true);
  });

  it('un accusé de réception tardif reste compté en retard après coup', () => {
    const e = etatDelais(
      {
        ...vide,
        signaleLe: base,
        accuseLe: h(base, 80),
        gravite: GraviteIncident.STANDARD,
        statut: StatutIncident.ACCUSE,
      },
      h(base, 81),
    );
    expect(e.accuseEnRetard).toBe(true);
  });

  it('un incident critique doit être résolu ou transmis sous 72 heures', () => {
    const critique = {
      ...vide,
      signaleLe: base,
      accuseLe: h(base, 2),
      gravite: GraviteIncident.CRITIQUE,
      statut: StatutIncident.ACCUSE,
    };
    expect(etatDelais(critique, h(base, 60)).resolutionEnRetard).toBe(false);
    expect(etatDelais(critique, h(base, 80)).resolutionEnRetard).toBe(true);
    expect(
      etatDelais(
        {
          ...critique,
          transmisLe: h(base, 50),
          statut: StatutIncident.TRANSMIS,
        },
        h(base, 200),
      ).resolutionEnRetard,
    ).toBe(false);
  });

  it('un incident standard dispose de 5 jours', () => {
    const standard = {
      ...vide,
      signaleLe: base,
      accuseLe: h(base, 2),
      gravite: GraviteIncident.STANDARD,
      statut: StatutIncident.ACCUSE,
    };
    const e = etatDelais(standard, h(base, 100));
    expect(e.resolutionEnRetard).toBe(false);
    expect(e.echeanceResolution?.toISOString()).toBe(
      '2026-12-06T08:00:00.000Z',
    );
    expect(etatDelais(standard, h(base, 125)).resolutionEnRetard).toBe(true);
  });

  it('formate la référence', () => {
    expect(referenceIncident(7, base)).toBe('INC-2026-0007');
  });
});
