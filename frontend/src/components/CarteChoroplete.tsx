import { useEffect, useMemo, useState } from 'react';
import { MapContainer, GeoJSON, TileLayer } from 'react-leaflet';
import type { Layer, StyleFunction, PathOptions } from 'leaflet';
import type { Feature, Geometry, GeoJsonProperties, FeatureCollection } from 'geojson';
import { Skeleton, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import 'leaflet/dist/leaflet.css';
import { RAMPE_PRINCIPALE } from '../theme/brand';

const { Text } = Typography;

/** Centré et zoomé pour couvrir le Cameroun sans le fond de carte réel (pas de clé nécessaire). */
const CENTRE_CAMEROUN: [number, number] = [5.7, 12.7];

// Dégradé de la couleur principale de l'appli, du plus clair (peu d'ASC) au plus
// foncé (beaucoup) — pas d'échelle divergente : tous les indicateurs cartographiés
// ici sont des comptages, jamais des écarts positif/négatif.
const NUANCES = RAMPE_PRINCIPALE;

/** Fichiers statiques précalculés (dérivés de GeoJSON et du shapefile des aires de santé fournis
 * par le client, simplifiés — voir tools/geo/convertir-aires-sante.py pour les deux derniers). */
const SOURCES_GEOJSON: Record<string, string> = {
  region: '/geo/regions.geojson',
  departement: '/geo/departements.geojson',
  arrondissement: '/geo/arrondissements.geojson',
  district: '/geo/districts.geojson',
  aireSante: '/geo/aires-sante.geojson',
};

const CLE_PROPRIETE: Record<string, string> = {
  region: 'region',
  departement: 'departement',
  arrondissement: 'arrondissement',
  district: 'district',
  aireSante: 'aire',
};

/** Insensible aux accents/casse : les libellés viennent de deux sources de données distinctes. */
function normaliser(texte: string | null | undefined): string {
  return (texte ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[\s-]+/g, ' ')
    .trim();
}

interface Props {
  donnees: { label: string; count: number }[] | undefined;
  niveauGeo: string;
  isLoading: boolean;
  hauteur?: number;
  onSelectionner?: (label: string) => void;
  /** Unité affichée après la valeur dans l'infobulle (par exemple « % »). */
  unite?: string;
}

/** true si ce niveau géo a un fond de carte disponible (voir SOURCES_GEOJSON). */
export function carteDisponiblePour(niveauGeo: string): boolean {
  return niveauGeo in SOURCES_GEOJSON;
}

export function CarteChoroplete({ donnees, niveauGeo, isLoading, hauteur = 320, onSelectionner, unite = '' }: Props) {
  const { t } = useTranslation('analytics');
  const [geojson, setGeojson] = useState<FeatureCollection | null>(null);
  const [chargementCarte, setChargementCarte] = useState(true);

  useEffect(() => {
    const source = SOURCES_GEOJSON[niveauGeo];
    if (!source) return;
    setChargementCarte(true);
    fetch(source)
      .then((r) => r.json())
      .then((data: FeatureCollection) => setGeojson(data))
      .finally(() => setChargementCarte(false));
  }, [niveauGeo]);

  const parLabel = useMemo(() => {
    const map = new Map<string, number>();
    (donnees ?? []).forEach((d) => map.set(normaliser(d.label), d.count));
    return map;
  }, [donnees]);

  const max = useMemo(
    () => Math.max(1, ...(donnees ?? []).map((d) => d.count)),
    [donnees],
  );

  const cleProp = CLE_PROPRIETE[niveauGeo];

  const couleurDe = (valeur: number | undefined): string => {
    if (!valeur) return '#f3f4f6';
    const part = Math.min(NUANCES.length - 1, Math.ceil((valeur / max) * (NUANCES.length - 1)));
    return NUANCES[Math.max(1, part)];
  };

  const style: StyleFunction<GeoJsonProperties> = (feature) => {
    const nom = feature?.properties?.[cleProp] as string | undefined;
    const valeur = parLabel.get(normaliser(nom));
    // Aux niveaux fins, les polygones sont minuscules : un contour blanc les ferait disparaître
    // sur le fond de carte, surtout quand il n'y a encore aucune donnée.
    const fin = niveauGeo === 'aireSante' || niveauGeo === 'district';
    return {
      fillColor: couleurDe(valeur),
      fillOpacity: 0.85,
      color: fin ? '#9ca3af' : '#ffffff',
      weight: niveauGeo === 'aireSante' ? 0.5 : fin ? 0.8 : 1,
    } satisfies PathOptions;
  };

  const onEachFeature = (feature: Feature<Geometry, GeoJsonProperties>, layer: Layer) => {
    const nom = (feature.properties?.[cleProp] as string) ?? '';
    const valeur = parLabel.get(normaliser(nom)) ?? 0;
    layer.bindTooltip(`${nom} — ${valeur}${unite}`, { sticky: true, direction: 'top' });
    if (onSelectionner) {
      layer.on('click', () => onSelectionner(nom));
    }
  };

  if (isLoading || chargementCarte) return <Skeleton active />;
  if (!geojson) return <Text type="secondary">{t('noData')}</Text>;

  return (
    <div style={{ height: hauteur, borderRadius: 8, overflow: 'hidden' }}>
      <MapContainer
        center={CENTRE_CAMEROUN}
        zoom={6}
        style={{ height: '100%', width: '100%', background: '#f9fafb' }}
        scrollWheelZoom={false}
        attributionControl={false}
        preferCanvas={niveauGeo === 'aireSante'}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <GeoJSON
          // Le style est figé à la création de la couche : sans les données dans la clé, un changement de niveau
          // dessinait les polygones avant l'arrivée des effectifs et les laissait gris.
          key={`${niveauGeo}|${geojson.features.length}|${parLabel.size}|${max}`}
          data={geojson}
          style={style}
          onEachFeature={onEachFeature}
        />
      </MapContainer>
    </div>
  );
}
