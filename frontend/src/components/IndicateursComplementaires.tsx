import type { ReactNode } from 'react';
import { Card, Col, Row, Select, Statistic, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import { BRAND } from '../theme/brand';
import { BlocGeo, BlocGraphique } from './BlocsAnalytics';
import { useFormulaire } from '../store/formulaire.store';
import { CLE_ORGANISATION, libelleOption } from '../utils/champsPersonnalises';
import type {
  IndicateursTableauDeBord,
  PointGeoTaux,
  PointTaux,
} from '../store/analytics.store';

const { Title, Text } = Typography;

/** Éléments que l'on peut choisir pour les cartes (voir `FiltresAnalytics`). */
export type ElementCarte = 'variable' | 'module' | 'equipement' | 'intrant' | 'maladieCurative' | 'maladiePreventive';

interface Props {
  indicateurs: IndicateursTableauDeBord | null;
  isLoading: boolean;
  niveauGeo: string;
  onSelectionnerRegion: (label: string) => void;
  /** Élément choisi pour chaque carte ; à défaut, celui que le serveur a retenu. */
  choix: Partial<Record<ElementCarte, string>>;
  onChoisir: (element: ElementCarte, valeur: string | undefined) => void;
}

const pourcentage = (n: number, total: number) =>
  total > 0 ? Math.round((n / total) * 1000) / 10 : 0;

/** Pourcentage écrit selon la langue (69,4 en français, 69.4 en anglais). */
const ecrire = (valeur: number, langue: string) =>
  valeur.toLocaleString(langue.startsWith('en') ? 'en-US' : 'fr-FR', { maximumFractionDigits: 1 });

/** Valeurs affichées en barres : proportion, avec les effectifs conservés pour l'infobulle. */
const enTaux = (points: PointTaux[]) =>
  points.map((p) => ({ ...p, taux: pourcentage(p.count, p.total) }));

/** Hauteur d'un graphique de proportions : une ligne de 34 px par élément, 280 px au minimum. */
const hauteurBarres = (points: unknown[] | undefined) => Math.max(280, 40 * (points?.length ?? 0) + 50);

/** Proportion par zone, rendue sur les cartes sous forme de pourcentage. */
const geoEnTaux = (points: PointGeoTaux[] | undefined) =>
  (points ?? []).map((p) => ({ label: p.label, count: pourcentage(p.count, p.total) }));

function Section({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <>
      <Title level={4} style={{ margin: '28px 0 12px', color: '#111827' }}>
        {titre}
      </Title>
      {children}
    </>
  );
}

function Paire({ gauche, droite }: { gauche: ReactNode; droite: ReactNode }) {
  return (
    <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
      <Col xs={24} lg={12}>{gauche}</Col>
      <Col xs={24} lg={12}>{droite}</Col>
    </Row>
  );
}

/**
 * Indicateurs 5, 7 à 10 et 12 à 16 (spécifications du 14/09/2026). Les
 * proportions sont affichées en pourcentage ; chaque carte par zone porte sur
 * un seul élément (module, équipement, maladie…) que l'on choisit au-dessus.
 */
export function IndicateursComplementaires({
  indicateurs: d, isLoading, niveauGeo, onSelectionnerRegion, choix, onChoisir,
}: Props) {
  const { t, i18n } = useTranslation('analytics');
  const { t: ta } = useTranslation('ascp');
  const { t: tb } = useTranslation('dashboard');
  const niveau = t(`filters.niveauOptions.${niveauGeo}`).toLowerCase();
  const organisations = useFormulaire((e) => e.base.find((b) => b.cle === CLE_ORGANISATION)?.options);

  const nomPartenaire = (code: string) => {
    const option = organisations?.find((o) => o.valeur === code);
    return option ? libelleOption(option, i18n.language) : code;
  };
  const nomType = (code: string) => ta(`options.typeContrat.${code}`, { defaultValue: code });
  const nomSexe = (code: string) =>
    code === 'MASCULIN' ? tb('charts.male') : code === 'FEMININ' ? tb('charts.female') : tb('charts.unknownSex');

  const selecteur = (
    element: ElementCarte,
    options: string[],
    valeurServeur: string | null | undefined,
    placeholder: string,
  ) => (
    <Select
      showSearch
      style={{ width: '100%' }}
      placeholder={placeholder}
      value={choix[element] ?? valeurServeur ?? undefined}
      onChange={(v) => onChoisir(element, v)}
      options={options.map((o) => ({ value: o, label: o }))}
    />
  );

  const barresTaux = (donnees: PointTaux[] | undefined, hauteur: number) => ({
    donnees: enTaux(donnees ?? []),
    cleAxeX: 'libelle',
    barres: [{ dataKey: 'taux', nom: t('complements.tooltipTaux'), couleur: '#057ed3' }],
    hauteur,
    vertical: true,
    largeurAxe: 230,
    uneCouleur: true,
    unite: ' %',
    isLoading,
  });

  /** Paire « proportions par élément / carte de l'élément choisi » (indicateurs 10, 12, 13, 15, 16). */
  const paireParElement = (opts: {
    titre: string;
    sousTitre: string;
    donnees: PointTaux[] | undefined;
    geo: PointGeoTaux[] | undefined;
    element: ElementCarte;
    serveur: string | null | undefined;
    placeholder: string;
  }) => (
    <Paire
      gauche={
        <BlocGraphique
          titre={opts.titre}
          sousTitre={opts.sousTitre}
          {...barresTaux(opts.donnees, hauteurBarres(opts.donnees))}
        />
      }
      droite={
        <BlocGeo
          titre={t('complements.carteElement', { element: choix[opts.element] ?? opts.serveur ?? '…' })}
          sousTitre={t('complements.carteSousTitre', { niveau })}
          donnees={geoEnTaux(opts.geo)}
          niveauGeo={niveauGeo}
          isLoading={isLoading}
          unite=" %"
          hauteurCarte={hauteurBarres(opts.donnees)}
          onSelectionnerRegion={onSelectionnerRegion}
          entete={selecteur(
            opts.element,
            (opts.donnees ?? []).map((p) => p.libelle),
            opts.serveur,
            opts.placeholder,
          )}
        />
      }
    />
  );

  const ventilation = (
    titre: string,
    sousTitre: string,
    sujet: string,
    v: IndicateursTableauDeBord['echeancesContrat'] | undefined,
  ) => (
    <Paire
      gauche={
        <Row gutter={[16, 16]}>
          <Col span={24}>
            <BlocGeo
              titre={titre}
              sousTitre={sousTitre}
              donnees={v?.parGeo}
              niveauGeo={niveauGeo}
              isLoading={isLoading}
              onSelectionnerRegion={onSelectionnerRegion}
            />
          </Col>
          <Col span={24}>
            <BlocGraphique
              titre={`${sujet} : ${t('complements.parTypeContrat').toLowerCase()}`}
              sousTitre=""
              donnees={(v?.parTypeContrat ?? []).map((p) => ({ ...p, label: nomType(p.label) }))}
              cleAxeX="label"
              barres={[{ dataKey: 'count', nom: t('charts.tooltipCount'), couleur: '#057ed3' }]}
              hauteur={160}
              isLoading={isLoading}
            />
          </Col>
        </Row>
      }
      droite={
        <BlocGraphique
          titre={`${sujet} : ${t('complements.parPartenaire').toLowerCase()}`}
          sousTitre=""
          donnees={(v?.parPartenaire ?? []).map((p) => ({ ...p, label: nomPartenaire(p.label) }))}
          cleAxeX="label"
          barres={[{ dataKey: 'count', nom: t('charts.tooltipCount'), couleur: BRAND.vert }]}
          hauteur={Math.max(280, 34 * (v?.parPartenaire.length ?? 0) + 40)}
          vertical
          isLoading={isLoading}
        />
      }
    />
  );

  const variables = (d?.completude.variables ?? []).map((v) => ({
    libelle: t(`complements.variables.${v.variable}`),
    count: v.renseignes,
    total: v.total,
  }));
  const supervision = d?.supervision;

  return (
    <>
      <Section titre={t('complements.sections.demographie')}>
        <Paire
          gauche={
            <BlocGraphique
              titre={t('complements.demographie.sexe')}
              sousTitre={t('complements.indicateur', { n: 5 })}
              donnees={(d?.demographie.sexe ?? []).map((s) => ({ ...s, label: nomSexe(s.label) }))}
              cleAxeX="label"
              barres={[{ dataKey: 'count', nom: t('charts.tooltipCount') }]}
              isLoading={isLoading}
            />
          }
          droite={
            <BlocGraphique
              titre={t('complements.demographie.age')}
              sousTitre={t('complements.indicateur', { n: 5 })}
              donnees={(d?.demographie.tranches ?? []).map((x) => ({
                ...x,
                libelle: tb(`charts.ageGroups.${x.tranche}`),
              }))}
              cleAxeX="libelle"
              barres={[
                { dataKey: 'masculin', nom: tb('charts.male'), couleur: BRAND.vert },
                { dataKey: 'feminin', nom: tb('charts.female'), couleur: '#057ed3' },
              ]}
              isLoading={isLoading}
            />
          }
        />
      </Section>

      <Section titre={t('complements.sections.contrats')}>
        {ventilation(
          t('complements.echeance.title'),
          t('complements.echeance.subtitle', { niveau }),
          t('complements.echeance.court'),
          d?.echeancesContrat,
        )}
        {ventilation(
          t('complements.motivation.title'),
          t('complements.motivation.subtitle', { niveau }),
          t('complements.motivation.court'),
          d?.motivationFinanciere,
        )}
      </Section>

      <Section titre={t('complements.sections.qualite')}>
        <Paire
          gauche={
            <BlocGraphique
              titre={t('complements.completude.title')}
              sousTitre={t('complements.completude.subtitle')}
              {...barresTaux(variables, 200)}
            />
          }
          droite={
            <BlocGeo
              titre={t('complements.completude.carte', {
                variable: t(`complements.variables.${choix.variable ?? d?.completude.variable ?? 'nui'}`),
              })}
              sousTitre={t('complements.carteSousTitre', { niveau })}
              donnees={geoEnTaux(d?.completude.parGeo)}
              niveauGeo={niveauGeo}
              isLoading={isLoading}
              unite=" %"
              onSelectionnerRegion={onSelectionnerRegion}
              entete={
                <Select
                  style={{ width: '100%' }}
                  value={choix.variable ?? d?.completude.variable ?? 'nui'}
                  onChange={(v) => onChoisir('variable', v)}
                  options={['nui', 'derniereSupervision', 'gps', 'anneeEnrolement'].map((v) => ({
                    value: v,
                    label: t(`complements.variables.${v}`),
                  }))}
                />
              }
            />
          }
        />
      </Section>

      <Section titre={t('complements.sections.formation')}>
        {paireParElement({
          titre: t('complements.formation.title'),
          sousTitre: t('complements.formation.subtitle'),
          donnees: d?.formation.parModule,
          geo: d?.formation.parGeo,
          element: 'module',
          serveur: d?.formation.choix,
          placeholder: t('complements.formation.choisir'),
        })}
      </Section>

      <Section titre={t('complements.sections.dotations')}>
        {paireParElement({
          titre: t('complements.equipements.title'),
          sousTitre: t('complements.equipements.subtitle'),
          donnees: d?.equipements.parRessource,
          geo: d?.equipements.parGeo,
          element: 'equipement',
          serveur: d?.equipements.choix,
          placeholder: t('complements.equipements.choisir'),
        })}
        {paireParElement({
          titre: t('complements.intrants.title'),
          sousTitre: t('complements.intrants.subtitle'),
          donnees: d?.intrants.parRessource,
          geo: d?.intrants.parGeo,
          element: 'intrant',
          serveur: d?.intrants.choix,
          placeholder: t('complements.intrants.choisir'),
        })}
      </Section>

      <Section titre={t('complements.sections.supervision')}>
        <Paire
          gauche={
            <Card
              title={<span style={{ fontWeight: 600 }}>{t('complements.supervision.title')}</span>}
              extra={<Text type="secondary" style={{ fontSize: 12 }}>{t('complements.indicateur', { n: 14 })}</Text>}
              style={{ borderRadius: 12, border: '1px solid #f3f4f6', height: '100%' }}
            >
              <Statistic
                value={ecrire(pourcentage(supervision?.reguliers ?? 0, supervision?.total ?? 0), i18n.language)}
                suffix="%"
                styles={{ content: { color: BRAND.vert, fontWeight: 700 } }}
              />
              <Text type="secondary">
                {t('complements.supervision.detail', {
                  reguliers: ecrire(supervision?.reguliers ?? 0, i18n.language),
                  total: ecrire(supervision?.total ?? 0, i18n.language),
                })}
              </Text>
              <div style={{ marginTop: 12 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>{t('complements.supervision.regle')}</Text>
              </div>
            </Card>
          }
          droite={
            <BlocGeo
              titre={t('complements.supervision.carte')}
              sousTitre={t('complements.carteSousTitre', { niveau })}
              donnees={geoEnTaux(supervision?.parGeo)}
              niveauGeo={niveauGeo}
              isLoading={isLoading}
              unite=" %"
              onSelectionnerRegion={onSelectionnerRegion}
            />
          }
        />
      </Section>

      <Section titre={t('complements.sections.activites')}>
        {paireParElement({
          titre: t('complements.curatives.title', {
            taux: ecrire(pourcentage(d?.activitesCuratives.global.count ?? 0, d?.activitesCuratives.global.total ?? 0), i18n.language),
          }),
          sousTitre: t('complements.curatives.subtitle'),
          donnees: d?.activitesCuratives.parMaladie,
          geo: d?.activitesCuratives.parGeo,
          element: 'maladieCurative',
          serveur: d?.activitesCuratives.choix,
          placeholder: t('complements.maladie.choisir'),
        })}
        {paireParElement({
          titre: t('complements.preventives.title', {
            taux: ecrire(pourcentage(d?.activitesPreventives.global.count ?? 0, d?.activitesPreventives.global.total ?? 0), i18n.language),
          }),
          sousTitre: t('complements.preventives.subtitle'),
          donnees: d?.activitesPreventives.parMaladie,
          geo: d?.activitesPreventives.parGeo,
          element: 'maladiePreventive',
          serveur: d?.activitesPreventives.choix,
          placeholder: t('complements.maladie.choisir'),
        })}
      </Section>
    </>
  );
}
