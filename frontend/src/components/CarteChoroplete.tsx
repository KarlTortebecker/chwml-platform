import { useEffect, useMemo, useState } from 'react';
import { MapContainer, GeoJSON, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import type { Layer, StyleFunction, PathOptions } from 'leaflet';
import type { Feature, Geometry, GeoJsonProperties, FeatureCollection } from 'geojson';
import { Skeleton, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import 'leaflet/dist/leaflet.css';
import { RAMPE_PRINCIPALE } from '../theme/brand';

const { Text } = Typography;

/** Centre de repli, le temps que le fond de carte soit chargé (le cadrage réel suit les polygones). */
const CENTRE_CAMEROUN: [number, number] = [5.7, 12.7];

/** Cadre la carte sur tout le territoire : un centre et un zoom fixes rognaient l'Extrême-Nord dès que la carte était petite. */
function CadrerSurTerritoire({ geojson }: { geojson: FeatureCollection }) {
  const carte = useMap();
  useEffect(() => {
    const limites = L.geoJSON(geojson).getBounds();
    if (limites.isValid()) carte.fitBounds(limites, { padding: [12, 12], animate: false });
  }, [carte, geojson]);
  return null;
}

const formater = (n: number) => (Number.isInteger(n) ? n : Math.round(n * 10) / 10).toLocaleString('fr-FR');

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

export function CarteChoroplete({ donnees, niveauGeo, isLoading, hauteur = 440, onSelectionner, unite = '' }: Props) {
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

  /** Tranches de la légende : mêmes bornes que couleurDe (cinq tranches égales entre 0 et le maximum). */
  const tranches = useMemo(() => {
    const n = NUANCES.length - 1;
    // Des effectifs entiers : bornes entières (une valeur entière est dans la tranche k si elle ne dépasse pas ⌊k·max/n⌋).
    const entieres = !unite && max >= 10;
    const borne = (k: number) => (entieres ? Math.floor((max / n) * k) : (max / n) * k);
    return Array.from({ length: n }, (_, i) => ({
      couleur: NUANCES[i + 1],
      libelle: `${i === 0 ? (entieres ? '1' : '> 0') : formater(entieres ? borne(i) + 1 : borne(i))} – ${formater(borne(i + 1))}`,
    }));
  }, [max, unite]);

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
    if (niveauGeo === 'region') {
      // Au niveau région, la valeur s'écrit sur la carte : une image reprise dans un rapport n'a pas d'infobulle.
      layer.bindTooltip(`<b>${nom}</b><br/>${formater(valeur)}${unite}`, {
        permanent: true, direction: 'center', className: 'etiquette-carte',
      });
    } else {
      layer.bindTooltip(`${nom} — ${valeur}${unite}`, { sticky: true, direction: 'top' });
    }
    if (onSelectionner) {
      layer.on('click', () => onSelectionner(nom));
    }
  };

  if (isLoading || chargementCarte) return <Skeleton active />;
  if (!geojson) return <Text type="secondary">{t('noData')}</Text>;

  return (
    <div style={{ height: hauteur, borderRadius: 8, overflow: 'hidden', position: 'relative' }}>
      <MapContainer
        center={CENTRE_CAMEROUN}
        zoom={6}
        style={{ height: '100%', width: '100%', background: '#f9fafb' }}
        scrollWheelZoom={false}
        attributionControl={false}
        preferCanvas={niveauGeo === 'aireSante'}
        zoomSnap={0.25}
      >
        <CadrerSurTerritoire geojson={geojson} />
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
      <div className="legende-carte" aria-label={t('map.legend')}>
        <div className="legende-carte__titre">{t('map.legend')}{unite ? ` (${unite.trim()})` : ''}</div>
        {tranches.map((tr, i) => (
          <div key={i} className="legende-carte__ligne">
            <span className="legende-carte__pastille" style={{ background: tr.couleur }} />
            {tr.libelle}
          </div>
        ))}
        <div className="legende-carte__ligne">
          <span className="legende-carte__pastille" style={{ background: '#f3f4f6', border: '1px solid #d1d5db' }} />
          {t('map.noValue')}
        </div>
      </div>
    </div>
  );
}
