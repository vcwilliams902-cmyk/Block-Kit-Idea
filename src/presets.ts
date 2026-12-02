import {
  BASE_DECK_Y,
  EffectivePack,
  PieceId,
  PlacedPieceData,
  PresetId,
  STORY_HEIGHT,
} from './types';

let uidSeq = 1;
function makePiece(
  pieceId: PieceId,
  x: number,
  y: number,
  z: number,
  rotStep: number,
  mixedPack: EffectivePack = 'frontier'
): PlacedPieceData {
  return {
    uid: `p_${uidSeq++}`,
    pieceId,
    x: Math.round(x * 100) / 100,
    y: Math.round(y * 100) / 100,
    z: Math.round(z * 100) / 100,
    rotStep: ((rotStep % 16) + 16) % 16,
    mixedPack,
  };
}

// Rotation conventions (16-direction, 22.5 deg per step):
// rotStep = 0  -> faces +Z (wall runs along X)
// rotStep = 4  -> faces +X (wall runs along Z)
// rotStep = 8  -> faces -Z (wall runs along X)
// rotStep = 12 -> faces -X (wall runs along Z)
const S = 0; // South (+Z)
const E = 4; // East (+X)
const N = 8; // North (-Z)
const W = 12; // West (-X)

const Y0 = BASE_DECK_Y; // 0.22m (Ground deck)
const Y1 = BASE_DECK_Y + STORY_HEIGHT; // 3.97m (2nd story deck)
const Y2 = BASE_DECK_Y + STORY_HEIGHT * 2; // 7.72m (Roofline)

/**
 * Preset 1 (Default): Complete 2-Story Frontier Outpost + Landing Pad + Cantina Porch
 * Assembled 100% from the 16 snapped modular kit pieces on the exact 2.0m x 3.75m grid.
 * Heavily dressed with corner ribs, horizontal fascia beams, buttresses & awnings so
 * toggling "Hide Ribs & Trim" demonstrates dramatic visual joint-hiding.
 */
function buildOutpostPreset(): PlacedPieceData[] {
  const list: PlacedPieceData[] = [];

  // =========================================================================
  // 1. MAIN 2-STORY FRONTIER OUTPOST CORE (x in [-4, 0], z in [-4, 0] -> 3x3 tiles)
  // =========================================================================
  for (const gx of [-4, -2, 0]) {
    for (const gz of [-4, -2, 0]) {
      list.push(makePiece('floor_2x2', gx, Y0, gz, S, 'frontier'));
    }
  }

  // Ground Floor Walls around Outpost Core (edges at x=-5, x=+1, z=-5, z=+1)
  // Front South facade (z = +1) facing plaza & walkway
  list.push(makePiece('wall_window', -4, Y0, 1, S, 'frontier'));
  list.push(makePiece('wall_door', -2, Y0, 1, S, 'frontier'));
  list.push(makePiece('wall_window', 0, Y0, 1, S, 'frontier'));

  // Back North facade (z = -5) — heavy canted bulkheads
  list.push(makePiece('wall_canted', -4, Y0, -5, N, 'frontier'));
  list.push(makePiece('wall_flat', -2, Y0, -5, N, 'frontier'));
  list.push(makePiece('wall_canted', 0, Y0, -5, N, 'frontier'));

  // West flank (x = -5) facing Landing Pad — canted flank + service door
  list.push(makePiece('wall_canted', -5, Y0, -4, W, 'frontier'));
  list.push(makePiece('wall_door', -5, Y0, -2, W, 'frontier'));
  list.push(makePiece('wall_canted', -5, Y0, 0, W, 'frontier'));

  // East wall shared with Cantina Porch (x = +1) — open passage & storefront window
  list.push(makePiece('wall_flat', 1, Y0, -4, E, 'frontier'));
  list.push(makePiece('wall_door', 1, Y0, -2, E, 'coastal'));
  list.push(makePiece('wall_window', 1, Y0, 0, E, 'coastal'));

  // Ground Floor Vertical Corner Ribs OVER every panel joint around Outpost Core
  const coreCornerXs = [-5, -3, -1, 1];
  const coreCornerZs = [-5, -3, -1, 1];
  for (const cx of coreCornerXs) {
    list.push(makePiece('corner_rib', cx, Y0, 1, S, 'frontier'));
    list.push(makePiece('corner_rib', cx, Y0, -5, N, 'frontier'));
  }
  for (const cz of [-3, -1]) {
    list.push(makePiece('corner_rib', -5, Y0, cz, W, 'frontier'));
    list.push(makePiece('corner_rib', 1, Y0, cz, E, 'frontier'));
  }

  // Angled Bulkhead Buttress Struts bracing the outer armored corners
  list.push(makePiece('strut_buttress', -5, Y0, -5, W, 'frontier'));
  list.push(makePiece('strut_buttress', -5, Y0, 1, W, 'frontier'));
  list.push(makePiece('strut_buttress', -4, Y0, -5, N, 'frontier'));
  list.push(makePiece('strut_buttress', 0, Y0, -5, N, 'frontier'));

  // Horizontal Fascia Beams hiding the Story 1 -> Story 2 slab seam completely!
  for (const gx of [-4, -2, 0]) {
    list.push(makePiece('beam_trim', gx, Y1 - 0.1, 1, S, 'frontier'));
    list.push(makePiece('beam_trim', gx, Y1 - 0.1, -5, N, 'frontier'));
  }
  for (const gz of [-4, -2, 0]) {
    list.push(makePiece('beam_trim', -5, Y1 - 0.1, gz, W, 'frontier'));
    list.push(makePiece('beam_trim', 1, Y1 - 0.1, gz, E, 'frontier'));
  }

  // Front entrance awning over main Outpost blast door
  list.push(makePiece('awning_louver', -2, Y0 + 2.85, 1, S, 'frontier'));

  // =========================================================================
  // 2. STORY 2 COMMAND LOFT + OBSERVATION BALCONY (Y1 = 3.97m)
  // =========================================================================
  for (const gx of [-4, -2, 0]) {
    for (const gz of [-4, -2, 0]) {
      list.push(makePiece('floor_2x2', gx, Y1, gz, S, 'frontier'));
    }
  }
  // Overhanging front observation balcony lip (Half-Floor 2x1m along z = +1.5)
  for (const gx of [-4, -2, 0]) {
    list.push(makePiece('half_floor', gx, Y1, 1.5, S, 'coastal'));
  }

  // Story 2 Enclosed Command Loft occupies rear 3x2 tiles (z in [-4, -2], front wall at z = -1)
  list.push(makePiece('wall_window', -4, Y1, -1, S, 'coastal'));
  list.push(makePiece('wall_door', -2, Y1, -1, S, 'coastal'));
  list.push(makePiece('wall_window', 0, Y1, -1, S, 'coastal'));

  // Rear & side Story 2 walls
  list.push(makePiece('wall_canted', -4, Y1, -5, N, 'frontier'));
  list.push(makePiece('wall_window', -2, Y1, -5, N, 'frontier'));
  list.push(makePiece('wall_canted', 0, Y1, -5, N, 'frontier'));

  list.push(makePiece('wall_window', -5, Y1, -4, W, 'frontier'));
  list.push(makePiece('wall_window', -5, Y1, -2, W, 'frontier'));

  list.push(makePiece('wall_flat', 1, Y1, -4, E, 'coastal'));
  list.push(makePiece('wall_window', 1, Y1, -2, E, 'coastal'));

  // Story 2 Open Terrace Parapet Half-Walls (leaving East side z=0 open for stairs landing!)
  list.push(makePiece('wall_half', -4, Y1, 2.0, S, 'coastal'));
  list.push(makePiece('wall_half', -2, Y1, 2.0, S, 'coastal'));
  list.push(makePiece('wall_half', 0, Y1, 2.0, S, 'coastal'));
  list.push(makePiece('wall_half', -5, Y1, 0, W, 'coastal'));

  // Story 2 Corner Ribs OVER every vertical joint
  for (const cx of [-5, -3, -1, 1]) {
    list.push(makePiece('corner_rib', cx, Y1, -1, S, 'frontier'));
    list.push(makePiece('corner_rib', cx, Y1, -5, N, 'frontier'));
  }
  list.push(makePiece('corner_rib', -5, Y1, -3, W, 'frontier'));
  list.push(makePiece('corner_rib', 1, Y1, -3, E, 'frontier'));

  // Story 2 Roof Fascia Beams (at Y2 = 7.72m)
  for (const gx of [-4, -2, 0]) {
    list.push(makePiece('beam_trim', gx, Y2 - 0.08, -1, S, 'frontier'));
    list.push(makePiece('beam_trim', gx, Y2 - 0.08, -5, N, 'frontier'));
  }
  for (const gz of [-4, -2]) {
    list.push(makePiece('beam_trim', -5, Y2 - 0.08, gz, W, 'frontier'));
    list.push(makePiece('beam_trim', 1, Y2 - 0.08, gz, E, 'frontier'));
  }

  // Story 2 Pitched 45-Degree Gable Roof (South slope at z=-2, North slope at z=-4 meeting at ridge z=-3)
  for (const gx of [-4, -2, 0]) {
    list.push(makePiece('roof_angled', gx, Y2, -2, S, 'frontier'));
    list.push(makePiece('roof_angled', gx, Y2, -4, N, 'frontier'));
  }
  // 45-Degree Gable Walls closing both West (x=-5) and East (x=+1) ends of the pitched roof!
  list.push(makePiece('wall_45', -5, Y2, -2, E, 'frontier'));
  list.push(makePiece('wall_45', -5, Y2, -4, W, 'frontier'));
  list.push(makePiece('wall_45', 1, Y2, -2, E, 'frontier'));
  list.push(makePiece('wall_45', 1, Y2, -4, W, 'frontier'));

  // Louvered sun canopy over the Story 2 terrace door
  list.push(makePiece('awning_louver', -2, Y1 + 2.85, -1, S, 'coastal'));

  // Story 2 Observation Deck Comm Terminal + Crate
  list.push(makePiece('prop_terminal', -4.0, Y1, 0.4, 2, 'frontier'));
  list.push(makePiece('prop_crate', -0.2, Y1, 0.8, 1, 'coastal'));

  // =========================================================================
  // 3. CANTINA PORCH WING (East side, x in [2, 6], z in [-4, 0] + veranda)
  // =========================================================================
  for (const gx of [2, 4, 6]) {
    for (const gz of [-4, -2, 0]) {
      list.push(makePiece('floor_2x2', gx, Y0, gz, S, 'coastal'));
    }
    // Warm veranda front step lip (Half-Floor 2x1m along z = +1.5)
    list.push(makePiece('half_floor', gx, Y0, 1.5, S, 'coastal'));
  }

  // Cantina Lounge Enclosed Back Room (x in [2, 6], z in [-4, -2], storefront at z = -1)
  list.push(makePiece('wall_window', 2, Y0, -1, S, 'coastal'));
  list.push(makePiece('wall_door', 4, Y0, -1, S, 'coastal'));
  list.push(makePiece('wall_window', 6, Y0, -1, S, 'coastal'));

  list.push(makePiece('wall_flat', 2, Y0, -5, N, 'coastal'));
  list.push(makePiece('wall_window', 4, Y0, -5, N, 'coastal'));
  list.push(makePiece('wall_canted', 6, Y0, -5, N, 'coastal'));

  list.push(makePiece('wall_canted', 7, Y0, -4, E, 'coastal'));
  list.push(makePiece('wall_window', 7, Y0, -2, E, 'coastal'));

  // Cantina Porch Low Half-Walls framing the breezy veranda
  list.push(makePiece('wall_half', 7, Y0, 0, E, 'coastal'));
  list.push(makePiece('wall_half', 6, Y0, 2.0, S, 'coastal'));

  // Cantina Corner Ribs & Porch Posts (supporting the overhanging veranda canopy!)
  for (const cx of [3, 5, 7]) {
    list.push(makePiece('corner_rib', cx, Y0, -1, S, 'coastal'));
    list.push(makePiece('corner_rib', cx, Y0, -5, N, 'coastal'));
  }
  list.push(makePiece('corner_rib', 7, Y0, -3, E, 'coastal'));
  // Outer veranda canopy posts at front edge z = +1
  list.push(makePiece('corner_rib', 3, Y0, 1, S, 'coastal'));
  list.push(makePiece('corner_rib', 5, Y0, 1, S, 'coastal'));
  list.push(makePiece('corner_rib', 7, Y0, 1, S, 'coastal'));

  // Cantina Pitched 45-Degree Gable Roof Deck & Fascia Beams (at Y1 = 3.97m)
  for (const gx of [2, 4, 6]) {
    list.push(makePiece('floor_2x2', gx, Y1, -4, S, 'coastal'));
    list.push(makePiece('floor_2x2', gx, Y1, -2, S, 'coastal'));
    list.push(makePiece('roof_angled', gx, Y1, -2, S, 'coastal'));
    list.push(makePiece('roof_angled', gx, Y1, -4, N, 'coastal'));

    list.push(makePiece('beam_trim', gx, Y1 - 0.1, -1, S, 'coastal'));
    list.push(makePiece('beam_trim', gx, Y1 - 0.1, -5, N, 'coastal'));
    list.push(makePiece('beam_trim', gx, Y1 - 0.1, 1, S, 'coastal'));
  }
  // 45-Degree Gable Walls closing the outer East end (x=+7) of the Cantina roof
  list.push(makePiece('wall_45', 7, Y1, -2, E, 'coastal'));
  list.push(makePiece('wall_45', 7, Y1, -4, W, 'coastal'));
  list.push(makePiece('beam_trim', 7, Y1 - 0.1, -4, E, 'coastal'));
  list.push(makePiece('beam_trim', 7, Y1 - 0.1, -2, E, 'coastal'));
  list.push(makePiece('beam_trim', 7, Y1 - 0.1, 0, E, 'coastal'));

  // Signature Nagai Storefront Louvered Awnings casting slatted shade over the Cantina Porch!
  list.push(makePiece('awning_louver', 2, Y0 + 2.85, -1, S, 'coastal'));
  list.push(makePiece('awning_louver', 4, Y0 + 2.85, -1, S, 'coastal'));
  list.push(makePiece('awning_louver', 6, Y0 + 2.85, -1, S, 'coastal'));

  // Exterior Staircase climbing from Cantina courtyard (z=+4) up to Story 2 Balcony (z=0, Y1)!
  // Stairs placed at (x=2, y=Y0, z=+3) with rotStep=S (0): bottom at z=+4, top meets z=0 at Y1!
  list.push(makePiece('floor_2x2', 2, Y1, 0, S, 'coastal'));
  list.push(makePiece('beam_trim', 2, Y1 - 0.1, 1, S, 'coastal'));
  list.push(makePiece('stairs', 2, Y0, 3, S, 'frontier'));

  // Cantina Porch Props
  list.push(makePiece('prop_terminal', 5.8, Y0, 0.2, 14, 'coastal'));
  list.push(makePiece('prop_crate', 6.1, Y0, -0.4, 0, 'coastal'));
  list.push(makePiece('prop_crate', 0.2, Y0, 2.3, 1, 'frontier'));
  list.push(makePiece('prop_crate', -0.9, Y0, 2.4, 3, 'frontier'));

  // =========================================================================
  // 4. COURTYARD WALKWAY + ELEVATED LANDING PAD (West / Front-West)
  // =========================================================================
  // Connecting plaza apron in front of Outpost entrance (x in [-4, 2], z in [2, 4])
  for (const gx of [-4, -2, 0, 2]) {
    list.push(makePiece('floor_2x2', gx, Y0, 2, S, 'frontier'));
  }
  list.push(makePiece('floor_2x2', 2, Y0, 4, S, 'frontier'));
  list.push(makePiece('half_floor', -2, Y0, 3.5, S, 'frontier'));

  // Bridge walkway from West blast door (x=-6) to Landing Pad
  list.push(makePiece('floor_2x2', -6, Y0, -2, S, 'frontier'));
  list.push(makePiece('floor_2x2', -6, Y0, 0, S, 'frontier'));
  list.push(makePiece('floor_2x2', -6, Y0, 2, S, 'frontier'));

  // Main 4x4 Starport Landing Pad (x in [-14, -8], z in [-4, 2] -> 8m x 8m deck)
  for (const gx of [-14, -12, -10, -8]) {
    for (const gz of [-4, -2, 0, 2]) {
      list.push(makePiece('floor_2x2', gx, Y0, gz, S, 'frontier'));
    }
  }
  // Chamfered / stepped Half-Floor aprons around pad edges
  for (const gx of [-12, -10]) {
    list.push(makePiece('half_floor', gx, Y0, 3.5, S, 'frontier'));
    list.push(makePiece('half_floor', gx, Y0, -5.5, N, 'frontier'));
  }
  for (const gz of [-2, 0]) {
    list.push(makePiece('half_floor', -15.5, Y0, gz, W, 'frontier'));
  }

  // Perimeter low blast-deflector Half-Walls at pad corners
  list.push(makePiece('wall_half', -14, Y0, -5, N, 'frontier'));
  list.push(makePiece('wall_half', -8, Y0, -5, N, 'frontier'));
  list.push(makePiece('wall_half', -14, Y0, 3, S, 'frontier'));
  list.push(makePiece('wall_half', -8, Y0, 3, S, 'frontier'));

  // 4 Landing Pad Beacons marking the octagonal touchdown zone corners!
  list.push(makePiece('prop_beacon', -14.4, Y0, -4.4, 2, 'frontier'));
  list.push(makePiece('prop_beacon', -7.6, Y0, -4.4, 14, 'frontier'));
  list.push(makePiece('prop_beacon', -14.4, Y0, 2.4, 6, 'frontier'));
  list.push(makePiece('prop_beacon', -7.6, Y0, 2.4, 10, 'frontier'));

  // Flight-control Comm Terminal & staged Cargo Crates beside the Landing Pad
  list.push(makePiece('prop_terminal', -6.2, Y0, -3.2, 12, 'frontier'));
  list.push(makePiece('prop_crate', -6.3, Y0, 2.2, 0, 'frontier'));
  list.push(makePiece('prop_crate', -6.3, Y0, 1.3, 1, 'frontier'));
  list.push(makePiece('prop_crate', -6.3, Y0 + 0.78, 2.15, 2, 'frontier'));

  return list;
}

/**
 * Preset 2: Pacifica Seaside Cantina & Starport Promenade
 * Airy Hiroshi Nagai inspired 2-level coastal lounge with wide louvered awnings,
 * glass storefront bays, exterior stair to rooftop terrace, and pier deck.
 */
function buildCantinaPreset(): PlacedPieceData[] {
  const list: PlacedPieceData[] = [];

  // Main ground boardwalk terrace (x in [-6, 6], z in [-4, 2])
  for (const gx of [-6, -4, -2, 0, 2, 4, 6]) {
    for (const gz of [-4, -2, 0, 2]) {
      list.push(makePiece('floor_2x2', gx, Y0, gz, S, 'coastal'));
    }
    list.push(makePiece('half_floor', gx, Y0, 3.5, S, 'coastal'));
  }

  // Main Ground Cantina Hall (x in [-4, 4], z in [-4, -2], storefront facing South at z = -1)
  list.push(makePiece('wall_window', -4, Y0, -1, S, 'coastal'));
  list.push(makePiece('wall_window', -2, Y0, -1, S, 'coastal'));
  list.push(makePiece('wall_door', 0, Y0, -1, S, 'coastal'));
  list.push(makePiece('wall_window', 2, Y0, -1, S, 'coastal'));
  list.push(makePiece('wall_window', 4, Y0, -1, S, 'coastal'));

  // Rear North walls
  for (const gx of [-4, -2, 0, 2, 4]) {
    list.push(makePiece(gx === 0 ? 'wall_door' : 'wall_canted', gx, Y0, -5, N, 'coastal'));
  }
  // West & East flanks
  list.push(makePiece('wall_flat', -5, Y0, -4, W, 'coastal'));
  list.push(makePiece('wall_window', -5, Y0, -2, W, 'coastal'));
  list.push(makePiece('wall_flat', 5, Y0, -4, E, 'coastal'));
  list.push(makePiece('wall_window', 5, Y0, -2, E, 'coastal'));

  // Promenade low terrace walls
  list.push(makePiece('wall_half', -6, Y0, 3.0, S, 'coastal'));
  list.push(makePiece('wall_half', -4, Y0, 3.0, S, 'coastal'));
  list.push(makePiece('wall_half', 4, Y0, 3.0, S, 'coastal'));
  list.push(makePiece('wall_half', 6, Y0, 3.0, S, 'coastal'));

  // Vertical Corner Ribs & Promenade Colonnade Posts
  for (const cx of [-5, -3, -1, 1, 3, 5]) {
    list.push(makePiece('corner_rib', cx, Y0, -1, S, 'coastal'));
    list.push(makePiece('corner_rib', cx, Y0, -5, N, 'coastal'));
  }
  list.push(makePiece('corner_rib', -5, Y0, -3, W, 'coastal'));
  list.push(makePiece('corner_rib', 5, Y0, -3, E, 'coastal'));

  // Porch colonnade posts along z = +1
  for (const cx of [-5, -1, 1, 5]) {
    list.push(makePiece('corner_rib', cx, Y0, 1, S, 'coastal'));
  }

  // Wide row of Nagai Terracotta Storefront Awnings across the entire facade!
  for (const gx of [-4, -2, 0, 2, 4]) {
    list.push(makePiece('awning_louver', gx, Y0 + 2.88, -1, S, 'coastal'));
  }

  // Fascia Beams across Story 1 -> Story 2 deck
  for (const gx of [-4, -2, 0, 2, 4]) {
    list.push(makePiece('beam_trim', gx, Y1 - 0.1, -1, S, 'coastal'));
    list.push(makePiece('beam_trim', gx, Y1 - 0.1, -5, N, 'coastal'));
    list.push(makePiece('beam_trim', gx, Y1 - 0.1, 1, S, 'coastal'));
  }
  for (const gz of [-4, -2, 0]) {
    list.push(makePiece('beam_trim', -5, Y1 - 0.1, gz, W, 'coastal'));
    list.push(makePiece('beam_trim', 5, Y1 - 0.1, gz, E, 'coastal'));
  }

  // Upper Rooftop Lounge Deck (Y1 = 3.97m)
  for (const gx of [-4, -2, 0, 2, 4]) {
    for (const gz of [-4, -2, 0]) {
      list.push(makePiece('floor_2x2', gx, Y1, gz, S, 'coastal'));
    }
  }
  // Upper Pavilion Room (center 3x2 tiles: x in [-2, 2], z in [-4, -2]) with pitched 45 deg roof
  list.push(makePiece('wall_window', -2, Y1, -1, S, 'coastal'));
  list.push(makePiece('wall_door', 0, Y1, -1, S, 'coastal'));
  list.push(makePiece('wall_window', 2, Y1, -1, S, 'coastal'));
  for (const gx of [-2, 0, 2]) {
    list.push(makePiece('wall_flat', gx, Y1, -5, N, 'coastal'));
    list.push(makePiece('roof_angled', gx, Y2, -2, S, 'coastal'));
    list.push(makePiece('roof_angled', gx, Y2, -4, N, 'coastal'));
    list.push(makePiece('beam_trim', gx, Y2 - 0.08, -1, S, 'coastal'));
    list.push(makePiece('beam_trim', gx, Y2 - 0.08, -5, N, 'coastal'));
  }
  list.push(makePiece('wall_window', -3, Y1, -4, W, 'coastal'));
  list.push(makePiece('wall_window', -3, Y1, -2, W, 'coastal'));
  list.push(makePiece('wall_window', 3, Y1, -4, E, 'coastal'));
  list.push(makePiece('wall_window', 3, Y1, -2, E, 'coastal'));
  // 45-Degree Gable Walls closing both West (x=-3) and East (x=+3) ends of the pavilion roof
  list.push(makePiece('wall_45', -3, Y2, -2, E, 'coastal'));
  list.push(makePiece('wall_45', -3, Y2, -4, W, 'coastal'));
  list.push(makePiece('wall_45', 3, Y2, -2, E, 'coastal'));
  list.push(makePiece('wall_45', 3, Y2, -4, W, 'coastal'));
  for (const cx of [-3, -1, 1, 3]) {
    list.push(makePiece('corner_rib', cx, Y1, -1, S, 'coastal'));
    list.push(makePiece('corner_rib', cx, Y1, -5, N, 'coastal'));
  }
  list.push(makePiece('corner_rib', -3, Y1, -3, W, 'coastal'));
  list.push(makePiece('corner_rib', 3, Y1, -3, E, 'coastal'));
  list.push(makePiece('awning_louver', 0, Y1 + 2.85, -1, S, 'coastal'));

  // Rooftop Lounge Perimeter Half-Walls (leaving East x=+5 open for exterior stair!)
  for (const gx of [-4, -2, 0, 2, 4]) {
    list.push(makePiece('wall_half', gx, Y1, 1, S, 'coastal'));
  }
  list.push(makePiece('wall_half', -5, Y1, -4, W, 'coastal'));
  list.push(makePiece('wall_half', -5, Y1, -2, W, 'coastal'));
  list.push(makePiece('wall_half', -5, Y1, 0, W, 'coastal'));

  // Exterior Staircase on East terrace climbing up to rooftop lounge
  list.push(makePiece('floor_2x2', 6, Y1, 0, S, 'coastal'));
  list.push(makePiece('stairs', 6, Y0, 3, S, 'frontier'));

  // Buttresses anchoring the rear North wall
  list.push(makePiece('strut_buttress', -4, Y0, -5, N, 'coastal'));
  list.push(makePiece('strut_buttress', 4, Y0, -5, N, 'coastal'));

  // Promenade & Rooftop Props
  list.push(makePiece('prop_beacon', -6.4, Y0, 2.8, 0, 'coastal'));
  list.push(makePiece('prop_beacon', 6.4, Y0, 2.8, 0, 'coastal'));
  list.push(makePiece('prop_terminal', -3.4, Y0, 0.4, 2, 'coastal'));
  list.push(makePiece('prop_terminal', 3.4, Y1, -2.0, 14, 'coastal'));
  list.push(makePiece('prop_crate', -6.2, Y0, -2.0, 1, 'coastal'));
  list.push(makePiece('prop_crate', -6.2, Y0, -3.0, 3, 'coastal'));

  return list;
}

/**
 * Preset 3: Clean Starter Landing Pad (6x6 snapped deck + 4 corner beacons)
 * Ideal clean slate for testing custom Valheim-style snapping and 22.5 deg builds.
 */
function buildEmptyPadPreset(): PlacedPieceData[] {
  const list: PlacedPieceData[] = [];
  for (const gx of [-4, -2, 0, 2, 4]) {
    for (const gz of [-4, -2, 0, 2, 4]) {
      list.push(makePiece('floor_2x2', gx, Y0, gz, S, 'frontier'));
    }
  }
  // Corner pad beacons & one flight terminal
  list.push(makePiece('prop_beacon', -4.5, Y0, -4.5, 2, 'frontier'));
  list.push(makePiece('prop_beacon', 4.5, Y0, -4.5, 14, 'frontier'));
  list.push(makePiece('prop_beacon', -4.5, Y0, 4.5, 6, 'frontier'));
  list.push(makePiece('prop_beacon', 4.5, Y0, 4.5, 10, 'frontier'));
  list.push(makePiece('prop_terminal', 0, Y0, -4.2, 0, 'frontier'));
  return list;
}

export function getPresetPieces(preset: PresetId): PlacedPieceData[] {
  uidSeq = 1;
  switch (preset) {
    case 'outpost':
      return buildOutpostPreset();
    case 'cantina':
      return buildCantinaPreset();
    case 'empty':
      return buildEmptyPadPreset();
  }
}

export function getPresetCamera(preset: PresetId): {
  position: [number, number, number];
  target: [number, number, number];
} {
  switch (preset) {
    case 'outpost':
      return {
        position: [15.5, 11.5, 17.5],
        target: [-2.8, 2.6, -1.0],
      };
    case 'cantina':
      return {
        position: [12.5, 9.8, 15.5],
        target: [0.0, 2.5, -1.0],
      };
    case 'empty':
      return {
        position: [11.5, 9.5, 12.5],
        target: [0.0, 0.8, 0.0],
      };
  }
}
