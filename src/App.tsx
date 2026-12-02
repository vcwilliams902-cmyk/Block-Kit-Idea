import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Hand,
  Monitor,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import {
  PACK_CATALOG,
  PIECE_CATALOG,
  PIECE_SPEC_MAP,
  PackMode,
  PieceCategory,
  PieceId,
  PresetId,
} from './types';
import { ElevationLock, SpaceBuilderEngine } from './sceneEngine';
import { PieceIcon } from './components/PieceIcon';

type CategoryFilter = 'all' | PieceCategory;

const CATEGORY_TABS: { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: `All (${PIECE_CATALOG.length})` },
  { id: 'floors', label: 'Floors & Roofs' },
  { id: 'walls', label: 'Walls' },
  { id: 'trim', label: 'Ribs & Trim' },
  { id: 'props', label: 'Props' },
];

const PRESET_OPTIONS: { id: PresetId; label: string; suggestedPack?: PackMode }[] = [
  { id: 'outpost', label: 'Outpost', suggestedPack: 'frontier' },
  { id: 'cantina', label: 'Cantina', suggestedPack: 'coastal' },
  { id: 'street', label: 'Town Block', suggestedPack: 'mixed' },
  { id: 'corridor', label: 'Ship Deck', suggestedPack: 'corridor' },
  { id: 'empty', label: 'Empty Pad' },
];

const ELEVATION_OPTIONS: { id: ElevationLock; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 0, label: 'L1' },
  { id: 1, label: 'L2' },
  { id: 2, label: 'L3' },
];

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SpaceBuilderEngine | null>(null);

  const [packMode, setPackMode] = useState<PackMode>('frontier');
  const [hideRibsAndTrim, setHideRibsAndTrim] = useState(false);
  const [lowRes480p, setLowRes480p] = useState(false);
  const [preset, setPreset] = useState<PresetId>('outpost');

  const [selectedPiece, setSelectedPiece] = useState<PieceId | null>('wall_flat');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [rotStep, setRotStep] = useState<number>(0);
  const [elevationLock, setElevationLock] = useState<ElevationLock>('auto');
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const [pieceCount, setPieceCount] = useState(0);
  const [hoverInfo, setHoverInfo] = useState<{
    hoveredPieceName: string | null;
    snapCoords: { x: number; y: number; z: number } | null;
  }>({ hoveredPieceName: null, snapCoords: null });

  // Mount Three.js engine once inside isolated container
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new SpaceBuilderEngine(container, {
      onPieceCountChange: (count) => setPieceCount(count),
      onHoverInfoChange: (info) => setHoverInfo(info),
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync HUD state into Three.js engine
  useEffect(() => {
    engineRef.current?.setPackMode(packMode);
  }, [packMode]);

  useEffect(() => {
    engineRef.current?.setHideRibsAndTrim(hideRibsAndTrim);
  }, [hideRibsAndTrim]);

  useEffect(() => {
    engineRef.current?.setLowRes480p(lowRes480p);
  }, [lowRes480p]);

  useEffect(() => {
    engineRef.current?.setSelectedPiece(selectedPiece);
  }, [selectedPiece]);

  useEffect(() => {
    engineRef.current?.setRotStep(rotStep);
  }, [rotStep]);

  useEffect(() => {
    engineRef.current?.setElevationLock(elevationLock);
  }, [elevationLock]);

  const handlePresetChange = useCallback((nextPreset: PresetId) => {
    setPreset(nextPreset);
    const meta = PRESET_OPTIONS.find((p) => p.id === nextPreset);
    if (meta?.suggestedPack) {
      setPackMode(meta.suggestedPack);
      engineRef.current?.setPackMode(meta.suggestedPack);
    }
    engineRef.current?.loadPreset(nextPreset, true);
  }, []);

  const rotateBy = useCallback((deltaSteps: number) => {
    setRotStep((prev) => (((prev + deltaSteps) % 16) + 16) % 16);
  }, []);

  // Keyboard shortcuts: Q/E/R rotate 22.5 deg, 0-9 quick piece select, Esc orbit mode, [ / ] level, H toggle dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();

      if (key === 'q') {
        rotateBy(-1);
      } else if (key === 'e' || key === 'r') {
        rotateBy(1);
      } else if (key === 'escape') {
        setSelectedPiece(null);
      } else if (key === 'h') {
        setDockCollapsed((prev) => !prev);
      } else if (key === '[') {
        setElevationLock((prev) =>
          prev === 'auto' ? 0 : prev === 0 ? 'auto' : ((prev - 1) as ElevationLock)
        );
      } else if (key === ']') {
        setElevationLock((prev) =>
          prev === 'auto' ? 0 : prev === 2 ? 'auto' : ((prev + 1) as ElevationLock)
        );
      } else if (key >= '0' && key <= '9') {
        const match = PIECE_CATALOG.find((p) => p.hotkey === key);
        if (match) setSelectedPiece(match.id);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [rotateBy]);

  const visiblePieces = useMemo(() => {
    if (category === 'all') return PIECE_CATALOG;
    return PIECE_CATALOG.filter((p) => p.category === category);
  }, [category]);

  const activePackMeta = useMemo(
    () => PACK_CATALOG.find((p) => p.id === packMode) ?? PACK_CATALOG[0],
    [packMode]
  );

  const angleDegrees = (rotStep * 22.5).toFixed(rotStep % 2 === 0 ? 0 : 1);
  const selectedSpec = selectedPiece ? PIECE_SPEC_MAP[selectedPiece] : null;

  return (
    <div
      className={`relative w-screen h-screen overflow-hidden bg-[#9bc7e3] ${
        lowRes480p ? 'ps2-lowres' : ''
      }`}
    >
      {/* Dedicated isolated WebGL canvas mount */}
      <div ref={mountRef} className="w-full h-full cursor-crosshair" />

      {/* Top-Left Minimal Brand & Scene Readout */}
      <header className="pointer-events-none fixed top-4 left-4 z-10 flex flex-col gap-0.5 rounded-lg bg-[#16212c]/92 px-3.5 py-2.5 border border-[#e6dcc8]/15 shadow-lg">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-base font-bold tracking-tight text-[#f6f1e7] whitespace-nowrap">
            2kSpace
          </h1>
          <span className="text-xs font-medium text-[#b5c4d1] whitespace-nowrap">
            {activePackMeta.label}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-[#9ab0c2] font-mono-num whitespace-nowrap">
          <span>{pieceCount} pieces</span>
          <span aria-hidden="true">·</span>
          <span>2.0×3.75m grid</span>
          <span aria-hidden="true">·</span>
          <span>{angleDegrees}° snap</span>
        </div>
      </header>

      {/* Top-Right Instant Comparison HUD (8 Packs + Mixed, Hide Ribs & Trim, PS2 480p, 5 Presets) */}
      <aside
        aria-label="Comparison controls"
        className="pointer-events-auto fixed top-4 right-4 z-10 flex flex-col gap-2 rounded-lg bg-[#16212c]/94 p-2.5 border border-[#e6dcc8]/15 shadow-lg w-[348px] max-w-[calc(100vw-2rem)]"
      >
        {/* Row 1: Compact 3x3 Architectural Pack Switcher */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[11px] font-medium text-[#9fb2c2]">Architectural Pack</span>
            <span className="text-[11px] text-[#d9c9b2] truncate">{activePackMeta.label}</span>
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-md bg-[#0e161f] p-1 border border-[#e6dcc8]/10">
            {PACK_CATALOG.map((opt) => {
              const active = packMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.label}
                  onClick={() => setPackMode(opt.id)}
                  className={`flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#d98a2e] text-[#111922] shadow-sm'
                      : 'text-[#c2cfd9] hover:text-[#f6f1e7] hover:bg-[#1e2c3a]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex h-2.5 w-2.5 shrink-0 overflow-hidden rounded-[2px] border border-black/30"
                  >
                    <span className="w-1/2 h-full" style={{ backgroundColor: opt.swatchPrimary }} />
                    <span className="w-1/2 h-full" style={{ backgroundColor: opt.swatchAccent }} />
                  </span>
                  <span className="truncate">{opt.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 2: Instant Comparison Toggles */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setHideRibsAndTrim((prev) => !prev)}
            className={`flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              hideRibsAndTrim
                ? 'bg-[#c96d49] border-[#e89774] text-[#fffaf5]'
                : 'bg-[#1e2b38] border-[#e6dcc8]/12 text-[#d4dee6] hover:bg-[#263646]'
            }`}
          >
            {hideRibsAndTrim ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>Hide Ribs &amp; Trim</span>
          </button>

          <button
            type="button"
            onClick={() => setLowRes480p((prev) => !prev)}
            className={`flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              lowRes480p
                ? 'bg-[#2f838b] border-[#5cc0c9] text-[#f5fbfb]'
                : 'bg-[#1e2b38] border-[#e6dcc8]/12 text-[#d4dee6] hover:bg-[#263646]'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>PS2 Low-Res (480p)</span>
          </button>
        </div>

        {/* Row 3: Preset Selector */}
        <div className="flex flex-col gap-1 pt-1 border-t border-[#e6dcc8]/10">
          <span className="text-[11px] font-medium text-[#9fb2c2] px-0.5">Scene Preset</span>
          <div className="flex items-center gap-1 rounded-md bg-[#0e161f] p-0.5 border border-[#e6dcc8]/10 overflow-x-auto">
            {PRESET_OPTIONS.map((opt) => {
              const active = preset === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handlePresetChange(opt.id)}
                  className={`flex-1 px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#e6dfd1] text-[#141f29]'
                      : 'text-[#c2cfd9] hover:text-[#f6f1e7] hover:bg-[#1e2c3a]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Bottom Valheim-Style Collapsible Build Bar Dock */}
      <section
        aria-label="Modular build bar"
        className="pointer-events-none fixed bottom-3 left-1/2 -translate-x-1/2 z-10 w-[min(1120px,96vw)] flex flex-col items-center"
      >
        <button
          type="button"
          onClick={() => setDockCollapsed((prev) => !prev)}
          className="pointer-events-auto mb-1.5 flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#16212c]/92 border border-[#e6dcc8]/15 text-[11px] font-medium text-[#c5d3de] hover:text-[#f6f1e7] hover:bg-[#1e2c3a] transition-colors cursor-pointer whitespace-nowrap"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Show Build Bar (H)</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Hide Build Bar (H)</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full rounded-xl bg-[#16212c]/95 border border-[#e6dcc8]/15 shadow-2xl px-3 py-2.5 flex flex-col gap-2">
            {/* Top Utility Row: Category Tabs + Inspect Mode + Rotation + Level */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-[#e6dcc8]/10">
              <div className="flex items-center gap-1 overflow-x-auto">
                {CATEGORY_TABS.map((tab) => {
                  const active = category === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCategory(tab.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#2a3b4c] text-[#f6f1e7]'
                          : 'text-[#9ab0c2] hover:text-[#e6edf3] hover:bg-[#1e2c3a]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
                <div className="w-px h-4 bg-[#e6dcc8]/15 mx-1" />
                <button
                  type="button"
                  onClick={() => setSelectedPiece(null)}
                  className={`flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedPiece === null
                      ? 'bg-[#2f838b] text-[#f5fbfb]'
                      : 'text-[#9ab0c2] hover:text-[#e6edf3] hover:bg-[#1e2c3a]'
                  }`}
                >
                  <Hand className="w-3.5 h-3.5" />
                  <span>Orbit Only</span>
                </button>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {/* 16-Direction Rotation */}
                <div className="flex items-center gap-1 rounded-md bg-[#0e161f] p-0.5 border border-[#e6dcc8]/10">
                  <button
                    type="button"
                    onClick={() => rotateBy(-1)}
                    title="Rotate -22.5° (Q)"
                    className="p-1 rounded text-[#c5d3de] hover:text-[#f6f1e7] hover:bg-[#1e2c3a] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-1.5 text-xs font-mono-num text-[#f0c078] min-w-[44px] text-center">
                    {angleDegrees}°
                  </span>
                  <button
                    type="button"
                    onClick={() => rotateBy(1)}
                    title="Rotate +22.5° (E / R)"
                    className="p-1 rounded text-[#c5d3de] hover:text-[#f6f1e7] hover:bg-[#1e2c3a] cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Story Elevation Snap Lock */}
                <div className="flex items-center gap-1 rounded-md bg-[#0e161f] p-0.5 border border-[#e6dcc8]/10">
                  <span className="text-[11px] text-[#8fa5b8] px-1.5 whitespace-nowrap">
                    Level
                  </span>
                  {ELEVATION_OPTIONS.map((el) => {
                    const active = elevationLock === el.id;
                    return (
                      <button
                        key={String(el.id)}
                        type="button"
                        onClick={() => setElevationLock(el.id)}
                        className={`px-2 py-0.5 text-[11px] font-mono-num font-medium rounded transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#e6dfd1] text-[#141f29]'
                            : 'text-[#a5b9c9] hover:text-[#f6f1e7]'
                        }`}
                      >
                        {el.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Piece Selector Strip */}
            <div className="dock-scroll flex items-stretch gap-1.5 overflow-x-auto pb-1">
              {visiblePieces.map((spec) => {
                const active = selectedPiece === spec.id;
                return (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => setSelectedPiece(spec.id)}
                    title={`${spec.name} (${spec.dimensionsLabel})`}
                    className={`relative flex flex-col items-center justify-between gap-1 px-2 py-1.5 rounded-lg border min-w-[72px] transition-colors cursor-pointer shrink-0 ${
                      active
                        ? spec.isTrim
                          ? 'bg-[#d98a2e]/20 border-[#e8a44d] text-[#fff6e8]'
                          : 'bg-[#2f838b]/28 border-[#5cc0c9] text-[#f4fbfb]'
                        : 'bg-[#1c2936] border-[#e6dcc8]/10 text-[#c2cfd9] hover:bg-[#243445] hover:border-[#e6dcc8]/25'
                    }`}
                  >
                    {spec.hotkey && (
                      <span className="absolute top-1 right-1.5 text-[9px] font-mono-num text-[#879eb0]">
                        {spec.hotkey}
                      </span>
                    )}
                    <PieceIcon
                      id={spec.id}
                      className={`w-6 h-6 ${
                        active
                          ? spec.isTrim
                            ? 'text-[#f2b35e]'
                            : 'text-[#73d8d2]'
                          : 'text-[#c2cfd9]'
                      }`}
                    />
                    <span className="text-[11px] font-medium leading-tight text-center whitespace-nowrap">
                      {spec.shortName}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Quiet Unboxed Footer Line */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#95abbd]">
              <div className="flex items-center gap-2 whitespace-nowrap">
                {selectedSpec ? (
                  <>
                    <span className="font-medium text-[#e6dfd1]">{selectedSpec.name}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">{selectedSpec.dimensionsLabel}</span>
                    {selectedSpec.isTrim && hideRibsAndTrim && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#e89774]">Trim currently hidden</span>
                      </>
                    )}
                    {hoverInfo.snapCoords && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num text-[#7bc9c4]">
                          {hoverInfo.snapCoords.x.toFixed(1)}, {hoverInfo.snapCoords.y.toFixed(2)},{' '}
                          {hoverInfo.snapCoords.z.toFixed(1)}
                        </span>
                      </>
                    )}
                  </>
                ) : (
                  <span className="text-[#c5d3de]">
                    Orbit mode
                    {hoverInfo.hoveredPieceName ? ` · Hover: ${hoverInfo.hoveredPieceName}` : ''}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 whitespace-nowrap">
                <span>Click: Place</span>
                <span aria-hidden="true">·</span>
                <span>Right-Click: Remove</span>
                <span aria-hidden="true">·</span>
                <span>Q / E / R: Rotate 22.5°</span>
                <span aria-hidden="true">·</span>
                <span>Drag: Orbit</span>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
