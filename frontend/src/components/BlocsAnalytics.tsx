import type { ReactNode } from 'react';
import { Card, Skeleton, Typography } from 'antd';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, Legend, LabelList,
} from 'recharts';
import { useTranslation } from 'react-i18next';
import { SERIE_CATEGORIELLE } from '../theme/brand';
import { CarteChoroplete, carteDisponiblePour } from './CarteChoroplete';

const { Text } = Typography;
const COULEURS = SERIE_CATEGORIELLE;

/** Options d'affichage communes aux graphiques en barres. */
interface OptionsBarres {
  hauteur?: number;
  /** Barres horizontales : un libellé par ligne, à gauche. */
  vertical?: boolean;
  /** Largeur réservée aux libellés des barres horizontales. */
  largeurAxe?: number;
  /** Une seule couleur pour toutes les barres (proportions) plutôt qu'une couleur par barre. */
  uneCouleur?: boolean;
  /** Unité écrite après la valeur au bout des barres (« % » pour les taux). */
  unite?: string;
}

/** Bloc générique graphique en barres + repli skeleton/vide, pour ne pas répéter la même charpente 5 fois. */
export function BlocGraphique({
  titre, sousTitre, donnees, cleAxeX, barres, isLoading, ...options
}: {
  titre: string;
  sousTitre: string;
  donnees: unknown[] | undefined;
  cleAxeX: string;
  barres: { dataKey: string; nom: string; couleur?: string }[];
  isLoading: boolean;
} & OptionsBarres) {
  return (
    <Card
      title={<span style={{ fontWeight: 600 }}>{titre}</span>}
      extra={<Text type="secondary" style={{ fontSize: 12 }}>{sousTitre}</Text>}
      style={{ borderRadius: 12, border: '1px solid #f3f4f6', height: '100%' }}
    >
      <BlocGraphiqueContenu donnees={donnees} cleAxeX={cleAxeX} barres={barres} isLoading={isLoading} {...options} />
    </Card>
  );
}

/**
 * Bloc géo (indicateurs 1, 2, 6) : carte choroplèthe quand le fond de carte
 * existe pour `niveauGeo` (région, département — voir CarteChoroplete),
 * sinon repli en barres (district/arrondissement/aire de santé, sans
 * polygones disponibles dans ce dépôt).
 */
export function BlocGeo({
  titre, sousTitre, donnees, niveauGeo, isLoading, onSelectionnerRegion, entete, unite, hauteurCarte,
}: {
  titre: string;
  sousTitre: string;
  donnees: { label: string; count: number }[] | undefined;
  niveauGeo: string;
  isLoading: boolean;
  onSelectionnerRegion?: (label: string) => void;
  /** Contrôle affiché au-dessus de la carte (choix de l'élément cartographié). */
  entete?: ReactNode;
  /** Unité ajoutée aux valeurs dans l'infobulle de la carte (%). */
  unite?: string;
  /** Hauteur de la carte, pour qu'elle suive celle du graphique voisin. */
  hauteurCarte?: number;
}) {
  const { t } = useTranslation('analytics');
  return (
    <Card
      title={<span style={{ fontWeight: 600 }}>{titre}</span>}
      extra={<Text type="secondary" style={{ fontSize: 12 }}>{sousTitre}</Text>}
      style={{ borderRadius: 12, border: '1px solid #f3f4f6', height: '100%' }}
    >
      {entete && <div style={{ marginBottom: 12 }}>{entete}</div>}
      {carteDisponiblePour(niveauGeo) ? (
        <CarteChoroplete
          donnees={donnees}
          niveauGeo={niveauGeo}
          isLoading={isLoading}
          unite={unite}
          hauteur={hauteurCarte}
          onSelectionner={niveauGeo === 'region' ? onSelectionnerRegion : undefined}
        />
      ) : (
        <BlocGraphiqueContenu donnees={donnees} cleAxeX="label" barres={[{ dataKey: 'count', nom: t('charts.tooltipCount') }]} isLoading={isLoading} />
      )}
    </Card>
  );
}

/** Contenu seul de BlocGraphique (sans la Card), réutilisé par BlocGeo pour le repli sans fond de carte. */
export function BlocGraphiqueContenu({
  donnees, cleAxeX, barres, hauteur = 240, vertical = false, largeurAxe = 160, uneCouleur = false, unite = '', isLoading,
}: {
  donnees: unknown[] | undefined;
  cleAxeX: string;
  barres: { dataKey: string; nom: string; couleur?: string }[];
  isLoading: boolean;
} & OptionsBarres) {
  const { t } = useTranslation('analytics');
  if (isLoading) return <Skeleton active />;
  if (!donnees || donnees.length === 0) {
    return <div style={{ padding: '32px 0', textAlign: 'center', color: '#9ca3af' }}>{t('noData')}</div>;
  }
  return (
    <ResponsiveContainer width="100%" height={hauteur}>
      <BarChart
        data={donnees}
        layout={vertical ? 'vertical' : 'horizontal'}
        // Marges de droite et du haut : la valeur écrite au bout des barres ne doit pas être rognée.
        margin={{ top: vertical ? 0 : 16, right: vertical ? 48 : 12, left: vertical ? (largeurAxe === 160 ? 80 : 0) : -20, bottom: 0 }}
      >
        {vertical ? (
          <>
            <XAxis type="number" tick={{ fontSize: 11 }} />
            <YAxis
              type="category"
              dataKey={cleAxeX}
              tick={{ fontSize: 11 }}
              width={largeurAxe}
              interval={0}
              tickFormatter={(v: string) => {
                // ~5,6 px par caractère à 11 px, sur deux lignes : au-delà, le libellé déborde sur la barre voisine.
                const max = Math.floor((largeurAxe / 5.6) * 2) - 6;
                return v.length > max ? `${v.slice(0, max - 1)}…` : v;
              }}
            />
          </>
        ) : (
          <>
            <XAxis dataKey={cleAxeX} tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
          </>
        )}
        <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e5e7eb', fontSize: 12 }} />
        {barres.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
        {barres.map((b, i) => (
          <Bar key={b.dataKey} dataKey={b.dataKey} name={b.nom} radius={[4, 4, 0, 0]} fill={b.couleur ?? COULEURS[i]} isAnimationActive={false}>
            {barres.length === 1 && !uneCouleur && (donnees as Record<string, unknown>[]).map((_, idx) => (
              <Cell key={idx} fill={COULEURS[idx % COULEURS.length]} />
            ))}
            <LabelList
              dataKey={b.dataKey}
              position={vertical ? 'right' : 'top'}
              style={{ fontSize: 10, fill: '#374151' }}
              formatter={(v: unknown) => (typeof v === 'number' ? `${v.toLocaleString('fr-FR')}${unite}` : String(v ?? ''))}
            />
          </Bar>
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
