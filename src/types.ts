export type EffectivePack =
  | 'frontier'
  | 'coastal'
  | 'office'
  | 'brick'
  | 'suburban'
  | 'industrial'
  | 'medieval'
  | 'corridor';

export type PackMode = EffectivePack | 'mixed';
export type PresetId = 'outpost' | 'cantina' | 'street' | 'corridor' | 'empty';

export type PieceCategory = 'floors' | 'walls' | 'trim' | 'props';

export type PieceId =
  // Floors & Roofs (4)
  | 'floor_2x2'
  | 'half_floor'
  | 'roof_angled'
  | 'stairs'
  // Walls & Panels (6)
  | 'wall_flat'
  | 'wall_half'
  | 'wall_door'
  | 'wall_window'
  | 'wall_canted'
  | 'wall_45'
  // Structural Ribs, Trim & Overhangs (4)
  | 'corner_rib'
  | 'beam_trim'
  | 'strut_buttress'
  | 'awning_louver'
  // Prop Accents (3)
  | 'prop_crate'
  | 'prop_terminal'
  | 'prop_beacon';

export interface PackMeta {
  id: PackMode;
  label: string;
  shortLabel: string;
  swatchPrimary: string;
  swatchAccent: string;
}

export const PACK_CATALOG: PackMeta[] = [
  {
    id: 'frontier',
    label: 'Frontier Sci-Fi',
    shortLabel: 'Frontier',
    swatchPrimary: '#e2dacb',
    swatchAccent: '#d98a2e',
  },
  {
    id: 'coastal',
    label: 'Coastal Contemporary',
    shortLabel: 'Coastal',
    swatchPrimary: '#f2ece1',
    swatchAccent: '#c96d49',
  },
  {
    id: 'office',
    label: 'Modern Office',
    shortLabel: 'Office',
    swatchPrimary: '#d8e0e6',
    swatchAccent: '#48708a',
  },
  {
    id: 'brick',
    label: 'Brick Building',
    shortLabel: 'Brick',
    swatchPrimary: '#9d4f3d',
    swatchAccent: '#d7cdb9',
  },
  {
    id: 'suburban',
    label: 'Suburban',
    shortLabel: 'Suburban',
    swatchPrimary: '#e9e4d7',
    swatchAccent: '#5c7a67',
  },
  {
    id: 'industrial',
    label: 'Industrial',
    shortLabel: 'Industrial',
    swatchPrimary: '#7d8890',
    swatchAccent: '#d49b2a',
  },
  {
    id: 'medieval',
    label: 'Medieval / European',
    shortLabel: 'Medieval',
    swatchPrimary: '#dfd4bc',
    swatchAccent: '#5a3f2b',
  },
  {
    id: 'corridor',
    label: 'Space Ship Corridor',
    shortLabel: 'Ship Deck',
    swatchPrimary: '#bfc8d1',
    swatchAccent: '#4fb6c4',
  },
  {
    id: 'mixed',
    label: 'Mixed',
    shortLabel: 'Mixed',
    swatchPrimary: '#c96d49',
    swatchAccent: '#4fb6c4',
  },
];

export interface PieceSpec {
  id: PieceId;
  name: string;
  shortName: string;
  category: PieceCategory;
  dimensionsLabel: string;
  isTrim: boolean;
  /** Snap behavior hint for Valheim-style placement */
  snapKind: 'tile' | 'half_tile' | 'wall' | 'corner' | 'beam' | 'prop' | 'stairs';
  /** Local vertical offset from deck level when snapped */
  defaultYOffset: number;
  hotkey?: string;
}

export interface PlacedPieceData {
  uid: string;
  pieceId: PieceId;
  x: number;
  y: number;
  z: number;
  /** Integer 0..15 representing rotation in 22.5 degree steps (rotStep * Math.PI / 8) */
  rotStep: number;
  /** Pack used when in 'mixed' mode */
  mixedPack: EffectivePack;
}

export const GRID_XZ = 2.0;
export const HALF_GRID_XZ = 1.0;
export const STORY_HEIGHT = 3.75;
export const BASE_DECK_Y = 0.22;
export const ROT_STEP_RAD = Math.PI / 8; // 22.5 degrees (16 directions)

export const PIECE_CATALOG: PieceSpec[] = [
  // Floors & Roofs
  {
    id: 'floor_2x2',
    name: 'Floor 2×2m',
    shortName: 'Floor',
    category: 'floors',
    dimensionsLabel: '2.0 × 2.0m',
    isTrim: false,
    snapKind: 'tile',
    defaultYOffset: 0,
    hotkey: '1',
  },
  {
    id: 'half_floor',
    name: 'Half-Floor 2×1m',
    shortName: 'Half Floor',
    category: 'floors',
    dimensionsLabel: '2.0 × 1.0m',
    isTrim: false,
    snapKind: 'half_tile',
    defaultYOffset: 0,
    hotkey: '2',
  },
  {
    id: 'roof_angled',
    name: 'Angled Roof 2×2m',
    shortName: '45° Roof',
    category: 'floors',
    dimensionsLabel: '2.0 × 2.0m',
    isTrim: false,
    snapKind: 'tile',
    defaultYOffset: 0,
    hotkey: '3',
  },
  {
    id: 'stairs',
    name: 'Stairs 2×3.75m',
    shortName: 'Stairs',
    category: 'floors',
    dimensionsLabel: '2.0 × 3.75m',
    isTrim: false,
    snapKind: 'stairs',
    defaultYOffset: 0,
    hotkey: '4',
  },
  // Walls & Panels
  {
    id: 'wall_flat',
    name: 'Flat Wall 2×3.75m',
    shortName: 'Flat Wall',
    category: 'walls',
    dimensionsLabel: '2.0 × 3.75m',
    isTrim: false,
    snapKind: 'wall',
    defaultYOffset: 0,
    hotkey: '5',
  },
  {
    id: 'wall_half',
    name: 'Half-Wall 2×1.2m',
    shortName: 'Half Wall',
    category: 'walls',
    dimensionsLabel: '2.0 × 1.2m',
    isTrim: false,
    snapKind: 'wall',
    defaultYOffset: 0,
    hotkey: '6',
  },
  {
    id: 'wall_door',
    name: 'Doorway Cutout Wall',
    shortName: 'Door Wall',
    category: 'walls',
    dimensionsLabel: '2.0 × 3.75m',
    isTrim: false,
    snapKind: 'wall',
    defaultYOffset: 0,
    hotkey: '7',
  },
  {
    id: 'wall_window',
    name: 'Window Cutout Wall',
    shortName: 'Window Wall',
    category: 'walls',
    dimensionsLabel: '2.0 × 3.75m',
    isTrim: false,
    snapKind: 'wall',
    defaultYOffset: 0,
    hotkey: '8',
  },
  {
    id: 'wall_canted',
    name: 'Canted Bulkhead Wall',
    shortName: 'Canted Wall',
    category: 'walls',
    dimensionsLabel: '2.0 × 3.75m',
    isTrim: false,
    snapKind: 'wall',
    defaultYOffset: 0,
    hotkey: '9',
  },
  {
    id: 'wall_45',
    name: '45° Roof Wall (Gable)',
    shortName: '45° Wall',
    category: 'walls',
    dimensionsLabel: '2.0 × 2.0m',
    isTrim: false,
    snapKind: 'wall',
    defaultYOffset: 0,
    hotkey: '0',
  },
  // Structural Ribs, Trim & Overhangs
  {
    id: 'corner_rib',
    name: 'Corner Rib / Post',
    shortName: 'Corner Rib',
    category: 'trim',
    dimensionsLabel: '0.32 × 3.85m',
    isTrim: true,
    snapKind: 'corner',
    defaultYOffset: 0,
  },
  {
    id: 'beam_trim',
    name: 'Horizontal Fascia Beam',
    shortName: 'Fascia Beam',
    category: 'trim',
    dimensionsLabel: '2.06 × 0.30m',
    isTrim: true,
    snapKind: 'beam',
    defaultYOffset: 0,
  },
  {
    id: 'strut_buttress',
    name: 'Angled Strut / Buttress',
    shortName: 'Buttress',
    category: 'trim',
    dimensionsLabel: '0.34 × 3.75m',
    isTrim: true,
    snapKind: 'corner',
    defaultYOffset: 0,
  },
  {
    id: 'awning_louver',
    name: 'Storefront Awning / Louver',
    shortName: 'Awning',
    category: 'trim',
    dimensionsLabel: '2.0 × 1.25m',
    isTrim: true,
    snapKind: 'beam',
    defaultYOffset: 2.65,
  },
  // Prop Accents
  {
    id: 'prop_crate',
    name: 'Cargo Crate',
    shortName: 'Cargo Crate',
    category: 'props',
    dimensionsLabel: '0.96 × 0.78m',
    isTrim: false,
    snapKind: 'prop',
    defaultYOffset: 0,
  },
  {
    id: 'prop_terminal',
    name: 'Comm Terminal',
    shortName: 'Terminal',
    category: 'props',
    dimensionsLabel: '0.78 × 1.85m',
    isTrim: false,
    snapKind: 'prop',
    defaultYOffset: 0,
  },
  {
    id: 'prop_beacon',
    name: 'Landing Pad Beacon',
    shortName: 'Pad Beacon',
    category: 'props',
    dimensionsLabel: '0.56 × 1.15m',
    isTrim: false,
    snapKind: 'prop',
    defaultYOffset: 0,
  },
];

export const PIECE_SPEC_MAP: Record<PieceId, PieceSpec> = PIECE_CATALOG.reduce(
  (acc, spec) => {
    acc[spec.id] = spec;
    return acc;
  },
  {} as Record<PieceId, PieceSpec>
);
