import React, { useState } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Building2,
  Users,
  Filter,
  Globe2,
  Sliders,
  Eye,
  EyeOff,
  Layers,
  ShieldCheck,
  BookOpen,
  MapPin,
  Navigation,
  AlertTriangle,
  Wifi
} from 'lucide-react';
import { type ActiveModule, type Language, type SubdivisionLevel, type BasemapType, type CoverageMapType } from '../types';
import { TRANSLATIONS } from '../data/translations';
import { COVERAGE_CONFIG } from '../config/coverageConfig';

interface SidebarProps {
  activeModule: ActiveModule;
  setActiveModule: (mod: ActiveModule) => void;
  language: Language;
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
  ciblageLevel?: SubdivisionLevel;
  setCiblageLevel?: (level: SubdivisionLevel) => void;
  ciblageBasemap?: BasemapType;
  setCiblageBasemap?: (bm: BasemapType) => void;
  ciblageThematicOpacity?: number;
  setCiblageThematicOpacity?: (val: number) => void;
  ciblageIsThematicVisible?: boolean;
  setCiblageIsThematicVisible?: (vis: boolean) => void;
  ciblageRasterOpacity?: number;
  setCiblageRasterOpacity?: (val: number) => void;
  ciblageIsRasterVisible?: boolean;
  setCiblageIsRasterVisible?: (vis: boolean) => void;
  coverageActiveMap?: CoverageMapType;
  onCoverageActiveMapChange?: (map: CoverageMapType) => void;
  coverageCategoryField?: string;
  onCoverageCategoryFieldChange?: (field: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  setActiveModule,
  language,
  collapsed,
  setCollapsed,
  ciblageLevel = 'regions',
  setCiblageLevel,
  ciblageThematicOpacity = 0.85,
  setCiblageThematicOpacity,
  ciblageIsThematicVisible = true,
  setCiblageIsThematicVisible,
  ciblageRasterOpacity = 0.85,
  setCiblageRasterOpacity,
  ciblageIsRasterVisible = true,
  setCiblageIsRasterVisible,
  coverageActiveMap = 'map-1',
  onCoverageActiveMapChange,
  coverageCategoryField = COVERAGE_CONFIG.FIELDS.EFF_TOT_A,
  onCoverageCategoryFieldChange,
}) => {
  const t = TRANSLATIONS[language];
  const isFr = language === 'fr';
  const [ciblageCategory, setCiblageCategory] = useState<'sanitary' | 'administrative' | 'all'>('sanitary');

  // Niveaux désactivés selon la carte active
  const levelRestriction: { allowed: SubdivisionLevel[]; tooltip: string } | null =
    coverageActiveMap === 'map-prio'
      ? {
          allowed: ['aires_sante'],
          tooltip: isFr
            ? 'Cette carte est disponible uniquement au niveau des Aires de Santé. Pour explorer une région ou un district précis, utilisez les filtres de la barre horizontale.'
            : 'This map is available at Health Area level only. To explore a specific region or district, use the filters in the horizontal bar.',
        }
      : null;

  const isLevelDisabled = (lvl: SubdivisionLevel) => {
    if (levelRestriction !== null && !levelRestriction.allowed.includes(lvl)) return true;
    if (activeModule === 'couverture-asc' && lvl === 'arrondissements') return true;
    return false;
  };

  const navItems = [
    {
      id: 'couverture-asc' as ActiveModule,
      label: t.navCouvertureAsc,
      description: t.navCouvertureAscDesc,
      icon: Users,
    },
    {
      id: 'ciblage-asc' as ActiveModule,
      label: t.navCiblageAsc,
      description: t.navCiblageAscDesc,
      icon: Activity,
    },
  ];

  return (
    <aside
      className={`absolute left-0 top-0 bottom-0 ${
        collapsed ? 'w-16' : 'w-72 sm:w-80'
      } bg-white border-r border-[#f0e4c4]/40 z-40 flex flex-col justify-between shadow-[0_2px_12px_rgba(0,0,0,0.03)] transition-all duration-300 select-none`}
    >
      <div className="flex flex-col flex-1 overflow-y-auto">
        {/* Deliverables Header Bar */}
        <div className="px-3 py-2.5 border-b border-[#f0e4c4]/20 flex items-center justify-between bg-[#f8fafc]">
          {!collapsed && (
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#7a5400] font-bold flex items-center gap-1.5">
              <Globe2 className="w-3.5 h-3.5" />
              {t.modulesCarto}
            </span>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="text-[#6d7a72] hover:text-[#0f172a] p-1.5 rounded-lg hover:bg-white transition-colors ml-auto shadow-xs border border-transparent hover:border-[#cbd5e1] cursor-pointer"
            title={isFr ? (collapsed ? 'Développer le menu' : 'Réduire le menu') : (collapsed ? 'Expand menu' : 'Collapse menu')}
            type="button"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Module Navigation */}
        <nav data-tour="sidebar-nav" className="p-2 space-y-1.5 border-b border-[#f0e4c4]/20">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                data-tour={item.id === 'ciblage-asc' ? 'ciblage-tab' : item.id === 'couverture-asc' ? 'couverture-tab' : undefined}
                onClick={() => setActiveModule(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#eeab14] text-[#1c1507] font-bold shadow-sm'
                    : 'text-[#334155] hover:bg-[#f1f5f9] hover:text-[#0f172a]'
                }`}
                title={collapsed ? `${item.label} • ${item.description}` : undefined}
                type="button"
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-[#7a5400]'}`} />
                {!collapsed && (
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-bold block truncate leading-snug">{item.label}</span>
                    {item.description && (
                      <span className={`text-[10px] block truncate font-mono mt-0.5 ${isActive ? 'text-white/90 font-semibold' : 'text-[#64748b]'}`}>
                        {item.description}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </nav>

        {/* Dynamic Controls */}
        {!collapsed && (
          <div className="p-3 space-y-4">
            {/* 1. Territorial Disaggregation */}
            <div data-tour="level-selector" className="bg-[#f8fafc] border border-[#cbd5e1]/70 rounded-2xl p-3 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase font-bold text-[#475569] flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 text-[#7a5400]" />
                  <span>{t.territorialDisagg}</span>
                </span>
              </div>

              {/* Regions pivot */}
              <div>
                <button
                  onClick={() => !isLevelDisabled('regions') && setCiblageLevel && setCiblageLevel('regions')}
                  disabled={isLevelDisabled('regions')}
                  title={isLevelDisabled('regions') ? levelRestriction!.tooltip : undefined}
                  className={`w-full py-2 px-2.5 rounded-xl text-left font-semibold transition-all flex items-center justify-between ${
                    isLevelDisabled('regions')
                      ? 'opacity-35 cursor-not-allowed bg-white text-[#94a3b8] border border-[#e2e8f0]'
                      : ciblageLevel === 'regions'
                        ? 'bg-[#eeab14] text-[#1c1507] font-bold shadow-xs cursor-pointer'
                        : 'bg-white hover:bg-[#f1f5f9] text-[#1e293b] border border-[#cbd5e1] cursor-pointer'
                  }`}
                  type="button"
                >
                  <div className="flex items-center gap-2">
                    <Globe2 className={`w-4 h-4 shrink-0 ${ciblageLevel === 'regions' ? 'text-white' : 'text-[#7a5400]'}`} />
                    <div>
                      <span className="text-xs font-bold block">{t.regions10}</span>
                      <span className={`text-[10px] font-mono block ${ciblageLevel === 'regions' ? 'text-white/90' : 'text-[#64748b]'}`}>
                        {t.nationalBase}
                      </span>
                    </div>
                  </div>
                  {ciblageLevel === 'regions' && <span className="w-2 h-2 rounded-full bg-white shrink-0"></span>}
                </button>
              </div>

              {/* Category toggle */}
              <div className="space-y-2 pt-1 border-t border-[#e2e8f0]">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase font-bold text-[#64748b]">
                    {t.subdivCategories}
                  </span>
                  <div className="flex gap-1 text-[10px] font-mono">
                    <button
                      type="button"
                      onClick={() => setCiblageCategory('all')}
                      className={`px-1.5 py-0.5 rounded transition-all cursor-pointer ${
                        ciblageCategory === 'all'
                          ? 'bg-[#0f172a] text-white font-bold'
                          : 'text-[#64748b] hover:text-[#0f172a] hover:bg-[#e2e8f0]'
                      }`}
                      title={isFr ? 'Afficher toutes les catégories' : 'Show all categories'}
                    >
                      {t.all}
                    </button>
                  </div>
                </div>

                {/* Admin / Health pills */}
                <div className="grid grid-cols-2 gap-1 bg-[#f1f5f9] p-1 rounded-xl text-xs font-mono border border-[#cbd5e1]/60">
                  <button
                    type="button"
                    disabled={coverageActiveMap === 'map-prio'}
                    title={coverageActiveMap === 'map-prio' ? levelRestriction!.tooltip : undefined}
                    onClick={() => {
                      if (coverageActiveMap === 'map-prio') return;
                      setCiblageCategory('administrative');
                      if (ciblageLevel === 'districts_sante' || ciblageLevel === 'aires_sante') {
                        setCiblageLevel && setCiblageLevel('departements');
                      }
                    }}
                    className={`py-1.5 px-2 rounded-lg font-bold transition-all flex items-center justify-center gap-1.5 ${
                      coverageActiveMap === 'map-prio'
                        ? 'opacity-35 cursor-not-allowed text-[#94a3b8]'
                        : ciblageCategory === 'administrative' || (ciblageCategory !== 'all' && (ciblageLevel === 'departements' || ciblageLevel === 'arrondissements'))
                          ? 'bg-[#eeab14] text-[#1c1507] font-bold shadow-xs cursor-pointer'
                          : 'text-[#475569] hover:text-[#0f172a] cursor-pointer'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>{t.administrative}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCiblageCategory('sanitary');
                      if (ciblageLevel === 'departements' || ciblageLevel === 'arrondissements') {
                        setCiblageLevel && setCiblageLevel('districts_sante');
                      }
                    }}
                    className={`py-1.5 px-2 rounded-lg font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      ciblageCategory === 'sanitary' || (ciblageCategory !== 'all' && (ciblageLevel === 'districts_sante' || ciblageLevel === 'aires_sante'))
                        ? 'bg-[#eeab14] text-[#1c1507] font-bold shadow-xs'
                        : 'text-[#475569] hover:text-[#0f172a]'
                    }`}
                  >
                    <Activity className="w-3.5 h-3.5" />
                    <span>{t.sanitary}</span>
                  </button>
                </div>

                {/* Level list */}
                <div className="space-y-2 pt-1 font-mono text-xs">
                  {/* Administrative branch */}
                  {(ciblageCategory === 'administrative' || ciblageCategory === 'all' || ciblageLevel === 'departements' || ciblageLevel === 'arrondissements') && (
                    <div className="space-y-1">
                      {ciblageCategory === 'all' && (
                        <span className="text-[10px] font-bold text-[#475569] flex items-center gap-1 px-1">
                          <Building2 className="w-3 h-3 text-[#64748b]" />
                          <span>{t.adminSubdiv}</span>
                        </span>
                      )}
                      <div className="grid grid-cols-1 gap-1">
                        {[
                          { id: 'departements' as SubdivisionLevel, label: t.departments58 },
                          ...((activeModule !== 'couverture-asc' || COVERAGE_CONFIG.ENABLE_ARRONDISSEMENTS)
                            ? [{ id: 'arrondissements' as SubdivisionLevel, label: t.arrondissements360 }]
                            : []),
                        ].map((lvl) => {
                          const disabled = isLevelDisabled(lvl.id);
                          return (
                            <button
                              key={lvl.id}
                              onClick={() => !disabled && setCiblageLevel && setCiblageLevel(lvl.id)}
                              disabled={disabled}
                              title={disabled ? (levelRestriction?.tooltip ?? (isFr ? 'Non disponible pour ce module' : 'Not available for this module')) : undefined}
                              className={`w-full py-1.5 px-2.5 rounded-xl text-left font-semibold transition-all flex items-center justify-between ${
                                disabled
                                  ? 'opacity-35 cursor-not-allowed bg-white text-[#94a3b8] border border-[#e2e8f0]'
                                  : ciblageLevel === lvl.id
                                    ? 'bg-[#eeab14] text-[#1c1507] font-bold shadow-xs cursor-pointer'
                                    : 'bg-white hover:bg-[#f1f5f9] text-[#334155] border border-[#e2e8f0] cursor-pointer'
                              }`}
                              type="button"
                            >
                              <span className="text-xs">{lvl.label}</span>
                              {ciblageLevel === lvl.id && !disabled && <span className="w-1.5 h-1.5 rounded-full bg-[#0f172a] shrink-0"></span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Health branch */}
                  {(ciblageCategory === 'sanitary' || ciblageCategory === 'all' || ciblageLevel === 'districts_sante' || ciblageLevel === 'aires_sante') && (
                    <div className="space-y-1">
                      {ciblageCategory === 'all' && (
                        <span className="text-[10px] font-bold text-[#7a5400] flex items-center gap-1 px-1 pt-1 border-t border-[#e2e8f0]">
                          <Activity className="w-3 h-3 text-[#7a5400]" />
                          <span>{t.sanitarySubdiv}</span>
                        </span>
                      )}
                      <div className="grid grid-cols-1 gap-1">
                        {[
                          { id: 'districts_sante' as SubdivisionLevel, label: t.districtsSante211 },
                          { id: 'aires_sante' as SubdivisionLevel, label: t.airesSante1922 },
                        ].map((lvl) => {
                          const disabled = isLevelDisabled(lvl.id);
                          return (
                            <button
                              key={lvl.id}
                              onClick={() => !disabled && setCiblageLevel && setCiblageLevel(lvl.id)}
                              disabled={disabled}
                              title={disabled ? (levelRestriction?.tooltip ?? (isFr ? 'Non disponible pour ce module' : 'Not available for this module')) : undefined}
                              className={`w-full py-1.5 px-2.5 rounded-xl text-left font-semibold transition-all flex items-center justify-between ${
                                disabled
                                  ? 'opacity-35 cursor-not-allowed bg-white text-[#94a3b8] border border-[#e2e8f0]'
                                  : ciblageLevel === lvl.id
                                    ? 'bg-[#eeab14] text-[#1c1507] font-bold shadow-xs cursor-pointer'
                                    : 'bg-white hover:bg-[#f1f5f9] text-[#334155] border border-[#e2e8f0] cursor-pointer'
                              }`}
                              type="button"
                            >
                              <span className="text-xs">{lvl.label}</span>
                              {ciblageLevel === lvl.id && !disabled && <span className="w-1.5 h-1.5 rounded-full bg-[#0f172a] shrink-0"></span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 2. AccessMod + Réglage des couches (bloc fusionné, Ciblage module) */}
            {activeModule === 'ciblage-asc' && (
              <div data-tour="ciblage-layer-controls" className="bg-[#f8fafc] border border-[#cbd5e1]/70 rounded-2xl p-3 space-y-3">
                {/* Header */}
                <div className="flex items-center justify-between pb-1.5 border-b border-[#e2e8f0]">
                  <span className="font-mono text-[10px] uppercase font-bold text-[#0369a1] flex items-center gap-1.5">
                    <Navigation className="w-3.5 h-3.5 text-[#0369a1]" />
                    <span>{isFr ? 'Accessibilité géographique aux FOSA et priorité de déploiement d\'ASCp' : 'Geographic accessibility to FOSA & CHWp deployment priority'}</span>
                  </span>
                </div>

                {/* Boutons de cartes AccessMod */}
                <button
                  type="button"
                  onClick={() => { onCoverageActiveMapChange && onCoverageActiveMapChange('map-s3'); }}
                  className={`w-full py-2 px-2.5 rounded-xl text-left font-semibold transition-all flex items-center justify-between cursor-pointer ${
                    coverageActiveMap === 'map-s3'
                      ? 'bg-[#eeab14] text-[#1c1507] font-bold shadow-xs'
                      : 'bg-white hover:bg-[#f1f5f9] text-[#1e293b] border border-[#cbd5e1]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Wifi className={`w-3.5 h-3.5 shrink-0 ${coverageActiveMap === 'map-s3' ? 'text-white' : 'text-[#0369a1]'}`} />
                    <div className="truncate">
                      <span className="text-xs font-bold block truncate">{(t as any).mapS3Label}</span>
                      <span className={`text-[10px] font-mono block truncate ${coverageActiveMap === 'map-s3' ? 'text-white/90' : 'text-[#64748b]'}`}>{(t as any).mapS3Desc}</span>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onCoverageActiveMapChange && onCoverageActiveMapChange('map-s4');
                  }}
                  className={`w-full py-2 px-2.5 rounded-xl text-left font-semibold transition-all flex items-center justify-between cursor-pointer ${
                    coverageActiveMap === 'map-s4'
                      ? 'bg-[#eeab14] text-[#1c1507] font-bold shadow-xs'
                      : 'bg-white hover:bg-[#f1f5f9] text-[#1e293b] border border-[#cbd5e1]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin className={`w-3.5 h-3.5 shrink-0 ${coverageActiveMap === 'map-s4' ? 'text-white' : 'text-[#7c3aed]'}`} />
                    <div className="truncate">
                      <span className="text-xs font-bold block truncate">{(t as any).mapS4Label}</span>
                      <span className={`text-[10px] font-mono block truncate ${coverageActiveMap === 'map-s4' ? 'text-white/90' : 'text-[#64748b]'}`}>{(t as any).mapS4Desc}</span>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onCoverageActiveMapChange && onCoverageActiveMapChange('map-prio');
                    setCiblageLevel && setCiblageLevel('aires_sante');
                  }}
                  className={`w-full py-2 px-2.5 rounded-xl text-left font-semibold transition-all flex items-center justify-between cursor-pointer ${
                    coverageActiveMap === 'map-prio'
                      ? 'bg-[#eeab14] text-[#1c1507] font-bold shadow-xs'
                      : 'bg-white hover:bg-[#f1f5f9] text-[#1e293b] border border-[#cbd5e1]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertTriangle className={`w-3.5 h-3.5 shrink-0 ${coverageActiveMap === 'map-prio' ? 'text-white' : 'text-[#dc2626]'}`} />
                    <div className="truncate">
                      <span className="text-xs font-bold block truncate">{(t as any).mapPrioLabel}</span>
                      <span className={`text-[10px] font-mono block truncate ${coverageActiveMap === 'map-prio' ? 'text-white/90' : 'text-[#64748b]'}`}>{(t as any).mapPrioDesc}</span>
                    </div>
                  </div>
                </button>

                {/* Séparateur + contrôles couches — visibles uniquement si une carte AccessMod est active */}
                {['map-s3', 'map-s4', 'map-prio'].includes(coverageActiveMap) && (<>

                <div className="flex items-center gap-2 pt-1 border-t border-[#e2e8f0]">
                  <Sliders className="w-3 h-3 text-[#64748b]" />
                  <span className="font-mono text-[9px] uppercase font-bold text-[#64748b]">{t.layerSettings}</span>
                </div>

                {/* Couche thématique (carte AccessMod active) */}
                <div className="bg-white p-2.5 rounded-xl border border-[#e2e8f0] space-y-2 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-[#0f172a]">{t.thematicMapLayer}</span>
                    <button
                      type="button"
                      onClick={() => setCiblageIsThematicVisible && setCiblageIsThematicVisible(!ciblageIsThematicVisible)}
                      className={`p-1 rounded-lg transition-colors cursor-pointer flex-shrink-0 ${
                        ciblageIsThematicVisible ? 'text-[#0f172a] bg-[#eeab14]' : 'text-[#94a3b8] bg-[#f1f5f9]'
                      }`}
                      title={ciblageIsThematicVisible ? t.hideLayer : t.showLayer}
                    >
                      {ciblageIsThematicVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-mono text-[#64748b]">
                      <span>{t.opacity}</span>
                      <span className="font-bold text-[#0f172a]">{Math.round(ciblageThematicOpacity * 100)}%</span>
                    </div>
                    <input
                      type="range" min="0" max="1" step="0.05"
                      value={ciblageThematicOpacity}
                      disabled={!ciblageIsThematicVisible}
                      onChange={(e) => setCiblageThematicOpacity && setCiblageThematicOpacity(parseFloat(e.target.value))}
                      className="w-full h-1.5 bg-[#e2e8f0] rounded-lg appearance-none cursor-pointer accent-[#eeab14]"
                    />
                  </div>
                </div>

                {/* Couche raster */}
                <div className="bg-white p-2.5 rounded-xl border border-[#fecdd3]/80 space-y-2 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-bold text-xs text-[#be123c] leading-tight">
                        {isFr ? 'Distribution de la population à plus de 5 km des FOSA' : 'Population distribution > 5 km from FOSA'}
                      </span>
                      <p className="text-[9px] text-[#64748b] mt-0.5">
                        {isFr ? 'Grille raster de densité spatiale' : 'Spatial density raster grid'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCiblageIsRasterVisible && setCiblageIsRasterVisible(!ciblageIsRasterVisible)}
                      className={`p-1 rounded-lg transition-colors cursor-pointer flex-shrink-0 ${
                        ciblageIsRasterVisible ? 'text-[#e11d48] bg-[#fff1f2]' : 'text-[#94a3b8] bg-[#f1f5f9]'
                      }`}
                      title={ciblageIsRasterVisible ? t.hideRaster : t.showRaster}
                    >
                      {ciblageIsRasterVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-mono text-[#64748b]">
                      <span>{t.opacity}</span>
                      <span className="font-bold text-[#be123c]">{Math.round(ciblageRasterOpacity * 100)}%</span>
                    </div>
                    <input
                      type="range" min="0" max="1" step="0.05"
                      value={ciblageRasterOpacity}
                      disabled={!ciblageIsRasterVisible}
                      onChange={(e) => setCiblageRasterOpacity && setCiblageRasterOpacity(parseFloat(e.target.value))}
                      className="w-full h-1.5 bg-[#e2e8f0] rounded-lg appearance-none cursor-pointer accent-[#e11d48]"
                    />
                  </div>
                </div>

                </>)}
              </div>
            )}

            {/* 3. Indicators & Maps (Coverage module only) */}
            {activeModule === 'couverture-asc' && (
              <div data-tour="map-selector" className="bg-[#f8fafc] border border-[#cbd5e1]/70 rounded-2xl p-3 space-y-3">
                <div className="flex items-center justify-between pb-1.5 border-b border-[#e2e8f0]">
                  <span className="font-mono text-[10px] uppercase font-bold text-[#0f172a] flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#7a5400]" />
                    <span>{t.indicatorsMaps}</span>
                  </span>
                  <span className="text-[9px] font-mono font-bold bg-[#eeab14]/20 text-[#0f172a] px-1.5 py-0.5 rounded border border-[#eeab14]/50">
                    {t.maps5}
                  </span>
                </div>

                {/* Proportional symbols category */}
                <div data-tour="coverage-proportional" className="space-y-1.5">
                  <div className="text-[10px] font-mono uppercase font-bold text-[#0284c7] flex items-center gap-1.5 px-1">
                    <span className="w-2 h-2 rounded-full bg-[#0284c7]"></span>
                    <span>{t.propSymbols}</span>
                  </div>

                  {/* Map 1 */}
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => onCoverageActiveMapChange && onCoverageActiveMapChange('map-1')}
                      className={`w-full py-2 px-2.5 rounded-xl text-left font-semibold transition-all flex items-center justify-between cursor-pointer ${
                        coverageActiveMap === 'map-1'
                          ? 'bg-[#eeab14] text-[#1c1507] font-bold shadow-xs'
                          : 'bg-white hover:bg-[#f1f5f9] text-[#1e293b] border border-[#cbd5e1]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Users className={`w-3.5 h-3.5 shrink-0 ${coverageActiveMap === 'map-1' ? 'text-white' : 'text-[#0284c7]'}`} />
                        <div className="truncate">
                          <span className="text-xs font-bold block truncate">{t.map1Label}</span>
                          <span className={`text-[10px] font-mono block truncate ${coverageActiveMap === 'map-1' ? 'text-white/90' : 'text-[#64748b]'}`}>
                            {isFr
                              ? (COVERAGE_CONFIG.ASC_CATEGORIES.find(c => c.field === coverageCategoryField)?.shortLabel || 'Total actifs')
                              : (COVERAGE_CONFIG.ASC_CATEGORIES.find(c => c.field === coverageCategoryField)?.shortLabelEn || 'Total active')}
                          </span>
                        </div>
                      </div>
                      {coverageActiveMap === 'map-1' && <span className="w-2 h-2 rounded-full bg-white shrink-0"></span>}
                    </button>

                    {coverageActiveMap === 'map-1' && (
                      <div className="pt-1 pb-1 space-y-1 bg-white rounded-xl p-1.5 border border-[#cbd5e1]">
                        <span className="text-[9px] font-mono font-bold text-[#64748b] block px-1">
                          {t.effCategory}
                        </span>
                        <div className="grid grid-cols-1 gap-0.5">
                          {COVERAGE_CONFIG.ASC_CATEGORIES.map((cat) => {
                            const isCatActive = coverageCategoryField === cat.field;
                            return (
                              <button
                                key={cat.field}
                                type="button"
                                onClick={() => onCoverageCategoryFieldChange && onCoverageCategoryFieldChange(cat.field)}
                                className={`w-full text-left px-2 py-1.5 rounded-lg text-[10.5px] font-mono transition-all flex items-center justify-between cursor-pointer ${
                                  isCatActive
                                    ? 'bg-[#eeab14]/30 text-[#0f172a] font-bold border border-[#eeab14]'
                                    : 'text-[#475569] hover:bg-[#f1f5f9] hover:text-[#0f172a]'
                                }`}
                              >
                                <div className="flex items-center gap-1.5 truncate">
                                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                                  <span className="truncate">{isFr ? cat.shortLabel : cat.shortLabelEn}</span>
                                </div>
                                {isCatActive && <span className="text-[10px] font-bold text-[#0f172a]">✓</span>}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                </div>

                {/* Couverture en ASCp — Habitants par ASCp uniquement */}
                <div data-tour="coverage-choropleth" className="space-y-1.5 pt-2 border-t border-[#e2e8f0]">
                  <div className="text-[10px] font-mono uppercase font-bold text-[#059669] flex items-center gap-1.5 px-1">
                    <span className="w-2 h-2 rounded-full bg-[#059669]"></span>
                    <span>{t.choroMaps}</span>
                  </div>

                  {/* Habitants par ASCp (map-r1) */}
                  <button
                    type="button"
                    onClick={() => onCoverageActiveMapChange && onCoverageActiveMapChange('map-r1')}
                    className={`w-full py-2 px-2.5 rounded-xl text-left font-semibold transition-all flex items-center justify-between cursor-pointer ${
                      coverageActiveMap === 'map-r1'
                        ? 'bg-[#eeab14] text-[#1c1507] font-bold shadow-xs'
                        : 'bg-white hover:bg-[#f1f5f9] text-[#1e293b] border border-[#cbd5e1]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Users className={`w-3.5 h-3.5 shrink-0 ${coverageActiveMap === 'map-r1' ? 'text-white' : 'text-[#f59e0b]'}`} />
                      <div className="truncate">
                        <span className="text-xs font-bold block truncate">{(t as any).mapR1Label}</span>
                        <span className={`text-[10px] font-mono block truncate ${coverageActiveMap === 'map-r1' ? 'text-white/90' : 'text-[#64748b]'}`}>
                          {(t as any).mapR1Desc}
                        </span>
                      </div>
                    </div>
                    {coverageActiveMap === 'map-r1' && <span className="w-2 h-2 rounded-full bg-white shrink-0"></span>}
                  </button>

                  {/* Part d'aires bien couvertes (map-r2) — masqué au niveau aires de santé */}
                  {ciblageLevel !== 'aires_sante' && <button
                    type="button"
                    onClick={() => onCoverageActiveMapChange && onCoverageActiveMapChange('map-r2')}
                    className={`w-full py-2 px-2.5 rounded-xl text-left font-semibold transition-all flex items-center justify-between cursor-pointer ${
                      coverageActiveMap === 'map-r2'
                        ? 'bg-[#eeab14] text-[#1c1507] font-bold shadow-xs'
                        : 'bg-white hover:bg-[#f1f5f9] text-[#1e293b] border border-[#cbd5e1]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ShieldCheck className={`w-3.5 h-3.5 shrink-0 ${coverageActiveMap === 'map-r2' ? 'text-white' : 'text-[#16a34a]'}`} />
                      <div className="truncate">
                        <span className="text-xs font-bold block truncate">{(t as any).mapR2Label}</span>
                        <span className={`text-[10px] font-mono block truncate ${coverageActiveMap === 'map-r2' ? 'text-white/90' : 'text-[#64748b]'}`}>
                          {(t as any).mapR2Desc}
                        </span>
                      </div>
                    </div>
                    {coverageActiveMap === 'map-r2' && <span className="w-2 h-2 rounded-full bg-white shrink-0"></span>}
                  </button>}

                </div>
              </div>
            )}

          </div>
        )}
      </div>

      {/* Footer */}
      {!collapsed && (
        <div className="p-3 border-t border-[#f0e4c4]/20 bg-[#f8fafc] text-[10px] font-mono text-[#64748b] space-y-2">
          <div className="flex items-center justify-between">
            <span>MINSANTE • DOSTS</span>
            <span className="text-[#7a5400] font-bold">WGS 84 / UTM 32N</span>
          </div>
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem('sig_asc_tour_v2_completed');
              window.location.reload();
            }}
            className="w-full flex items-center justify-center gap-1.5 text-[10px] font-mono text-[#64748b] hover:text-[#7a5400] py-1 rounded-lg hover:bg-white transition-colors border border-transparent hover:border-[#f0e4c4]/40 cursor-pointer"
            title={isFr ? 'Relancer le tour guidé de la plateforme' : 'Restart the platform guided tour'}
          >
            <BookOpen className="w-3 h-3" />
            {isFr ? 'Revoir le tour de la plateforme' : 'Replay the platform tour'}
          </button>
        </div>
      )}
    </aside>
  );
};
