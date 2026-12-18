import { useState } from 'react';
import { Button, Grid, Tooltip } from 'antd';
import { PrinterOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { Sidebar } from '../geospatial/sig-asc/components/Sidebar';
import { CiblageAscMap } from '../geospatial/sig-asc/components/Livrable3RealNeed';
import { CouvertureAscMap } from '../geospatial/sig-asc/components/CouvertureAscMap';
import { GuidedTour } from '../geospatial/sig-asc/components/GuidedTour';
import { COVERAGE_CONFIG } from '../geospatial/sig-asc/config/coverageConfig';
import type {
  ActiveModule,
  BasemapType,
  CoverageMapType,
  Language,
  SubdivisionLevel,
} from '../geospatial/sig-asc/types';
import { BRAND } from '../theme/brand';
import '../geospatial/sig-asc/sig-asc.css';

const { useBreakpoint } = Grid;

/**
 * Analyse géospatiale : le SIG-ASC du Dr Wasnyo (DOSTS) intégré au LMASC
 * (réunion DOSTS du 09/10/2026 — section dédiée, charte harmonisée, accès
 * réservé aux utilisateurs connectés). Reprend l'état et la composition de son
 * `App.tsx` ; l'en-tête d'origine est remplacé par celui du LMASC (langue,
 * session) et par la barre ci-dessous (titre, export).
 */
export function GeospatialPage() {
  const { t, i18n } = useTranslation('layout');
  const screens = useBreakpoint();
  const language: Language = i18n.language?.startsWith('en') ? 'en' : 'fr';

  const [activeModule, setActiveModule] = useState<ActiveModule>('couverture-asc');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => window.innerWidth < 1200);
  const [spatialLevel, setSpatialLevel] = useState<SubdivisionLevel>('regions');
  const [activeBasemap, setActiveBasemap] = useState<BasemapType>('hot');

  const [ciblageThematicOpacity, setCiblageThematicOpacity] = useState<number>(0.85);
  const [ciblageIsThematicVisible, setCiblageIsThematicVisible] = useState<boolean>(true);
  const [ciblageRasterOpacity, setCiblageRasterOpacity] = useState<number>(0.85);
  const [ciblageIsRasterVisible, setCiblageIsRasterVisible] = useState<boolean>(true);

  const [coverageActiveMap, setCoverageActiveMap] = useState<CoverageMapType>('map-r1');
  const [coverageCategoryField, setCoverageCategoryField] = useState<string>(
    COVERAGE_CONFIG.FIELDS.EFF_TOT_A,
  );

  // Les cartes d'accessibilité (map-s3, s4, prio) se lisent dans le module « Ciblage » mais s'affichent avec la carte de couverture.
  const cartesAccessibilite: CoverageMapType[] = ['map-s3', 'map-s4', 'map-prio'];
  const ciblageSeul = activeModule === 'ciblage-asc' && !cartesAccessibilite.includes(coverageActiveMap);
  const changerModule = (module: ActiveModule) => {
    if (module === 'ciblage-asc') setCoverageActiveMap('map-s3');
    if (module === 'couverture-asc') setCoverageActiveMap('map-r1');
    setActiveModule(module);
  };

  const [coverageExportTrigger, setCoverageExportTrigger] = useState<number>(0);
  const [ciblageExportTrigger, setCiblageExportTrigger] = useState<number>(0);

  // La page occupe toute la zone de contenu : on annule la marge intérieure du layout.
  const marge = screens.md ? 24 : 12;

  return (
    <div
      className="sig-asc"
      style={{
        margin: -marge,
        height: 'calc(100vh - 64px)',
        display: 'flex',
        flexDirection: 'column',
        background: '#f8fafc',
      }}
    >
      <GuidedTour
        language={language}
        onNavigate={changerModule}
        onLanguageChange={(l) => void i18n.changeLanguage(l)}
      />

      <div
        style={{
          height: 48,
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '0 16px',
          background: '#fff',
          borderBottom: `1px solid ${BRAND.filet}`,
        }}
      >
        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <span style={{ fontWeight: 600, fontSize: 15, color: BRAND.encre, whiteSpace: 'nowrap' }}>
            {t('geospatial.titre')}
          </span>
          {screens.lg && (
            <span style={{ fontSize: 12, color: '#6b7280', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {t('geospatial.credit')}
            </span>
          )}
        </div>
        <Tooltip title={t('geospatial.exporterAide')}>
          <Button
            data-tour="export-btn"
            icon={<PrinterOutlined />}
            onClick={() =>
              ciblageSeul
                ? setCiblageExportTrigger((n) => n + 1)
                : setCoverageExportTrigger((n) => n + 1)
            }
          >
            {screens.sm ? t('geospatial.exporter') : null}
          </Button>
        </Tooltip>
      </div>

      <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex' }}>
        <Sidebar
          activeModule={activeModule}
          setActiveModule={changerModule}
          language={language}
          collapsed={sidebarCollapsed}
          setCollapsed={setSidebarCollapsed}
          ciblageLevel={spatialLevel}
          setCiblageLevel={setSpatialLevel}
          ciblageThematicOpacity={ciblageThematicOpacity}
          setCiblageThematicOpacity={setCiblageThematicOpacity}
          ciblageIsThematicVisible={ciblageIsThematicVisible}
          setCiblageIsThematicVisible={setCiblageIsThematicVisible}
          ciblageRasterOpacity={ciblageRasterOpacity}
          setCiblageRasterOpacity={setCiblageRasterOpacity}
          ciblageIsRasterVisible={ciblageIsRasterVisible}
          setCiblageIsRasterVisible={setCiblageIsRasterVisible}
          coverageActiveMap={coverageActiveMap}
          onCoverageActiveMapChange={setCoverageActiveMap}
          coverageCategoryField={coverageCategoryField}
          onCoverageCategoryFieldChange={setCoverageCategoryField}
        />

        <main
          className={`flex-1 h-full transition-all duration-300 ${
            sidebarCollapsed ? 'ml-16' : 'ml-72 sm:ml-80'
          } overflow-hidden relative`}
        >
          {ciblageSeul && (
            <CiblageAscMap
              language={language}
              level={spatialLevel}
              onLevelChange={setSpatialLevel}
              basemap={activeBasemap}
              onBasemapChange={setActiveBasemap}
              thematicOpacity={ciblageThematicOpacity}
              onThematicOpacityChange={setCiblageThematicOpacity}
              isThematicVisible={ciblageIsThematicVisible}
              onIsThematicVisibleChange={setCiblageIsThematicVisible}
              rasterOpacity={ciblageRasterOpacity}
              onRasterOpacityChange={setCiblageRasterOpacity}
              isRasterVisible={ciblageIsRasterVisible}
              onIsRasterVisibleChange={setCiblageIsRasterVisible}
              exportTrigger={ciblageExportTrigger}
            />
          )}
          {!ciblageSeul && (
            <CouvertureAscMap
              language={language}
              level={spatialLevel}
              onLevelChange={setSpatialLevel}
              basemap={activeBasemap}
              onBasemapChange={setActiveBasemap}
              exportTrigger={coverageExportTrigger}
              activeMap={coverageActiveMap}
              onActiveMapChange={setCoverageActiveMap}
              selectedCategoryField={coverageCategoryField}
              onSelectedCategoryFieldChange={setCoverageCategoryField}
              thematicOpacity={ciblageThematicOpacity}
              isThematicVisible={ciblageIsThematicVisible}
              rasterOpacity={ciblageRasterOpacity}
              isRasterVisible={ciblageIsRasterVisible}
            />
          )}
        </main>
      </div>
    </div>
  );
}
