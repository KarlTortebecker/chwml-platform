import { createServer, Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { ConfigService } from '@nestjs/config';
import { MflClient, lireConfigMfl } from './mfl.client';
import { MflError } from './mfl.types';

const OPENHIM = { user: 'oh', password: 'oh-secret' };
const MFL = { user: 'mfl', password: 'mfl-secret' };

describe('configuration', () => {
  const base = {
    MFL_BASE_URL: 'https://openhim.example.org:4443/',
    MFL_OPENHIM_USER: 'a',
    MFL_OPENHIM_PASSWORD: 'b',
    MFL_USER: 'c',
    MFL_PASSWORD: 'd',
  } as Record<string, string>;

  it('retire la barre finale et applique les valeurs par défaut', () => {
    const cfg = lireConfigMfl((k) => base[k]);
    expect(cfg?.baseUrl).toBe('https://openhim.example.org:4443');
    expect(cfg?.statutValidation).toBe('Validee');
    expect(cfg?.timeoutMs).toBe(90_000);
  });

  it('est absente dès qu’une variable manque', () => {
    expect(
      lireConfigMfl((k) => (k === 'MFL_PASSWORD' ? undefined : base[k])),
    ).toBeNull();
    expect(lireConfigMfl(() => undefined)).toBeNull();
  });

  it('laisse vider le filtre de validation', () => {
    expect(
      lireConfigMfl((k) => (k === 'MFL_STATUT_VALIDATION' ? '' : base[k]))
        ?.statutValidation,
    ).toBe('');
  });
});

describe('client de la MFL (contre un faux serveur HTTP)', () => {
  let serveur: Server;
  let url: string;
  let appels: string[];
  let jetonValide: string;
  let delaiLogin = 0;

  const client = (surcharge: Record<string, string> = {}) => {
    const env: Record<string, string> = {
      MFL_BASE_URL: url,
      MFL_OPENHIM_USER: OPENHIM.user,
      MFL_OPENHIM_PASSWORD: OPENHIM.password,
      MFL_USER: MFL.user,
      MFL_PASSWORD: MFL.password,
      ...surcharge,
    };
    return new MflClient({
      get: (k: string) => env[k],
    } as unknown as ConfigService);
  };

  beforeAll(async () => {
    serveur = createServer((req, res) => {
      const morceaux: Buffer[] = [];
      req.on('data', (m: Buffer) => morceaux.push(m));
      req.on('end', () => {
        appels.push(`${req.method} ${req.url}`);
        const basic = `Basic ${Buffer.from(`${OPENHIM.user}:${OPENHIM.password}`).toString('base64')}`;
        const repondre = (statut: number, corps?: unknown) => {
          res.writeHead(statut, { 'Content-Type': 'application/json' });
          res.end(corps === undefined ? '' : JSON.stringify(corps));
        };
        if (req.headers.authorization !== basic)
          return repondre(401, { message: 'openhim' });
        if (req.url === '/login') {
          const c = JSON.parse(Buffer.concat(morceaux).toString()) as {
            Username: string;
            Password: string;
          };
          if (c.Username !== MFL.user || c.Password !== MFL.password)
            return repondre(400, { message: 'mfl' });
          return setTimeout(
            () =>
              repondre(200, {
                token: jetonValide,
                username: MFL.user,
                tenants: [
                  {
                    code: 'CENTRAL',
                    nom: 'Niveau Central',
                    readOnlyValue: true,
                  },
                ],
                urls: ['/fosas/exporter/dhis'],
                roles: [{ name: 'INTEROP' }],
              }),
            delaiLogin,
          );
        }
        if (req.url?.startsWith('/fosas/exporter/dhis')) {
          if (req.headers.authorization2 !== jetonValide)
            return repondre(401, { message: 'jeton' });
          return repondre(200, { organisationUnits: [], url: req.url });
        }
        if (req.url?.startsWith('/fosas/exporter/texte')) {
          res.writeHead(200);
          return res.end('pas du json');
        }
        repondre(404);
      });
    });
    await new Promise<void>((ok) => serveur.listen(0, '127.0.0.1', ok));
    url = `http://127.0.0.1:${(serveur.address() as AddressInfo).port}`;
  });

  afterAll(() => new Promise<void>((ok) => serveur.close(() => ok())));

  beforeEach(() => {
    appels = [];
    jetonValide = 'jeton-1';
    delaiLogin = 0;
  });

  it('se connecte avec le Basic OpenHIM puis les identifiants MFL, sans exposer le jeton', async () => {
    const profil = await client().seConnecter();
    expect(profil.username).toBe('mfl');
    expect(profil.urls).toEqual(['/fosas/exporter/dhis']);
    expect(profil).not.toHaveProperty('token');
  });

  it('envoie les deux autorisations et les filtres du manuel à l’export', async () => {
    const reponse = (await client().exporterDhis({
      statutValidation: 'Validee',
      patchDate: '2026-10-01T00:00:00.000Z',
      idRegion: 'abc',
    })) as { url: string };
    expect(reponse.url).toContain('StatutValidation=Validee');
    expect(reponse.url).toContain('PatchDate=2026-10-01T00%3A00%3A00.000Z');
    expect(reponse.url).toContain('IdRegion=abc');
    expect(appels[0]).toBe('POST /login');
  });

  it('ne se reconnecte pas à chaque appel', async () => {
    const c = client();
    await c.exporterDhis();
    await c.exporterDhis();
    expect(appels.filter((a) => a === 'POST /login')).toHaveLength(1);
  });

  it('se réauthentifie une fois quand le jeton est refusé', async () => {
    const c = client();
    await c.exporterDhis();
    jetonValide = 'jeton-2';
    await expect(c.exporterDhis()).resolves.toBeDefined();
    expect(appels.filter((a) => a === 'POST /login')).toHaveLength(2);
  });

  it('distingue un compte OpenHIM refusé d’un compte MFL refusé', async () => {
    await expect(
      client({ MFL_OPENHIM_PASSWORD: 'faux' }).seConnecter(),
    ).rejects.toMatchObject({
      code: 'AUTH_OPENHIM',
    });
    await expect(
      client({ MFL_PASSWORD: 'faux' }).seConnecter(),
    ).rejects.toMatchObject({ code: 'HTTP' });
  });

  it('signale une configuration incomplète sans rien appeler', async () => {
    await expect(client({ MFL_USER: '' }).seConnecter()).rejects.toMatchObject({
      code: 'CONFIGURATION',
    });
    expect(appels).toHaveLength(0);
  });

  it('abandonne au délai configuré', async () => {
    delaiLogin = 400;
    await expect(
      client({ MFL_TIMEOUT_MS: '100' }).seConnecter(),
    ).rejects.toMatchObject({ code: 'DELAI' });
  });

  it('rend une erreur réseau lisible, sans recopier l’adresse ni les identifiants', async () => {
    const erreur = await client({ MFL_BASE_URL: 'http://127.0.0.1:1' })
      .seConnecter()
      .catch((e: MflError) => e);
    expect(erreur).toBeInstanceOf(MflError);
    expect((erreur as MflError).code).toBe('RESEAU');
    expect((erreur as MflError).message).not.toContain('127.0.0.1');
    expect((erreur as MflError).message).not.toContain(OPENHIM.password);
  });
});
