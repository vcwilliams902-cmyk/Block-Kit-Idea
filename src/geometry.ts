import * as THREE from 'three';
import { EffectivePack, PieceId, STORY_HEIGHT } from './types';
import { PackMaterialSet } from './textures';

interface AOOptions {
  /** World-like local height range for bottom/top corner darkening */
  minY?: number;
  maxY?: number;
  bottomStrength?: number;
  topStrength?: number;
  /** Optional X span for subtle vertical joint darkening */
  halfWidthX?: number;
  edgeStrength?: number;
  /** Uniform base brightness multiplier */
  base?: number;
}

/**
 * Applies baked Dreamcast/PS2-style vertex-color Ambient Occlusion at floor/wall corners
 * and panel edges. Always guarantees a valid 'color' attribute for vertexColors: true materials.
 */
function applyVertexAO(geom: THREE.BufferGeometry, opts: AOOptions = {}): THREE.BufferGeometry {
  const pos = geom.attributes.position;
  const count = pos.count;
  const colors = new Float32Array(count * 3);

  geom.computeBoundingBox();
  const bb = geom.boundingBox!;
  const minY = opts.minY ?? bb.min.y;
  const maxY = opts.maxY ?? bb.max.y;
  const spanY = Math.max(0.001, maxY - minY);
  const botStr = opts.bottomStrength ?? 0.2;
  const topStr = opts.topStrength ?? 0.09;
  const halfW = opts.halfWidthX ?? 0;
  const edgeStr = opts.edgeStrength ?? 0;
  const base = opts.base ?? 1.0;

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);

    const tY = THREE.MathUtils.clamp((y - minY) / spanY, 0, 1);
    // Strongest subtle AO right at floor contact (tY near 0), gentle darkening at ceiling (tY near 1)
    const botDark = Math.pow(1 - tY, 2.6) * botStr;
    const topDark = Math.pow(tY, 3.0) * topStr;

    let edgeDark = 0;
    if (halfW > 0 && edgeStr > 0) {
      const tX = THREE.MathUtils.clamp(Math.abs(x) / halfW, 0, 1);
      edgeDark = Math.pow(tX, 3.2) * edgeStr;
    }

    const shade = THREE.MathUtils.clamp(base - botDark - topDark - edgeDark, 0.58, 1.0);
    // Very slight cool-slate tint in occluded corners for crisp coastal depth
    colors[i * 3] = shade * 0.99;
    colors[i * 3 + 1] = shade;
    colors[i * 3 + 2] = Math.min(1.0, shade * 1.015);
  }

  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geom;
}

function makeBox(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  aoOpts?: AOOptions,
  segs: [number, number, number] = [1, 1, 1]
): THREE.Mesh {
  const g = new THREE.BoxGeometry(w, h, d, segs[0], segs[1], segs[2]);
  if (aoOpts !== undefined) {
    applyVertexAO(g, aoOpts);
  } else {
    applyVertexAO(g, { bottomStrength: 0.14, topStrength: 0.05 });
  }
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/**
 * Builds a complete composite procedural 3D group for any of the 16 modular kit pieces
 * tailored to either Frontier Sci-Fi or Coastal Contemporary while sharing the exact
 * same 2.0m x 3.75m grid footprint.
 */
export function buildPieceGroup(
  pieceId: PieceId,
  pack: EffectivePack,
  mats: PackMaterialSet,
  overrideMaterial?: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  const M = (mat: THREE.Material) => overrideMaterial ?? mat;
  const isCoastal = pack === 'coastal';
  const H = STORY_HEIGHT; // 3.75m

  switch (pieceId) {
    // 1. Floor 2x2m (top flush at y = 0, bottom at y = -0.22)
    case 'floor_2x2': {
      group.add(
        makeBox(
          2.0,
          0.14,
          2.0,
          M(mats.floor),
          0,
          -0.07,
          0,
          { bottomStrength: 0.16, topStrength: 0.04, halfWidthX: 1.0, edgeStrength: 0.07 },
          [2, 1, 2]
        )
      );
      // Structural underside sub-slab / chamfered trim lip
      group.add(
        makeBox(1.94, 0.09, 1.94, M(mats.trim), 0, -0.175, 0, {
          bottomStrength: 0.22,
          topStrength: 0.06,
        })
      );
      // Subtle edge trim strips on two opposite edges for tactile tile read
      group.add(
        makeBox(2.0, 0.04, 0.08, M(isCoastal ? mats.panelAlt : mats.trimDark), 0, -0.025, 0.96, {
          bottomStrength: 0.12,
          topStrength: 0.04,
        })
      );
      group.add(
        makeBox(2.0, 0.04, 0.08, M(isCoastal ? mats.panelAlt : mats.trimDark), 0, -0.025, -0.96, {
          bottomStrength: 0.12,
          topStrength: 0.04,
        })
      );
      break;
    }

    // 2. Half-Floor 2x1m (top flush at y = 0, spans z in [-0.5, 0.5])
    case 'half_floor': {
      group.add(
        makeBox(
          2.0,
          0.14,
          1.0,
          M(mats.floor),
          0,
          -0.07,
          0,
          { bottomStrength: 0.16, topStrength: 0.04, halfWidthX: 1.0, edgeStrength: 0.07 },
          [2, 1, 1]
        )
      );
      group.add(
        makeBox(1.94, 0.09, 0.94, M(mats.trim), 0, -0.175, 0, {
          bottomStrength: 0.22,
          topStrength: 0.06,
        })
      );
      // Front edge nosing strip
      group.add(
        makeBox(2.0, 0.05, 0.1, M(isCoastal ? mats.woodOrBulkhead : mats.accent), 0, -0.03, 0.46, {
          bottomStrength: 0.1,
          topStrength: 0.04,
        })
      );
      break;
    }

    // 3. Angled Roof / Canopy 2x2m (true 45 deg pitch: y=0 at z=+1 rising to y=2.0 at z=-1)
    case 'roof_angled': {
      const slopeAngle = Math.PI / 4; // Exact 45 degrees (2.0m rise over 2.0m run)
      const baseDiag = Math.SQRT2 * 2.0; // 2.8284m
      const eaveOverhang = 0.22;
      const slopeLen = baseDiag + eaveOverhang;

      // Center of the bottom surface along y = 1.0 - z, shifted slightly forward for eave overhang
      const roofGroup = new THREE.Group();
      const shiftFwd = eaveOverhang * 0.5;
      roofGroup.position.set(
        0,
        1.0 - shiftFwd * Math.SQRT1_2 + 0.08 * Math.SQRT1_2,
        shiftFwd * Math.SQRT1_2 + 0.08 * Math.SQRT1_2
      );
      roofGroup.rotation.x = slopeAngle;

      // Primary 45-degree roof deck panel
      roofGroup.add(
        makeBox(
          2.02,
          0.14,
          slopeLen,
          M(mats.panelAlt),
          0,
          0.02,
          0,
          { bottomStrength: 0.2, topStrength: 0.04, halfWidthX: 1.0, edgeStrength: 0.08 },
          [2, 1, 2]
        )
      );
      // Standing-seam structural ribs running down the 45-degree slope
      for (const rx of [-0.94, -0.32, 0.32, 0.94]) {
        roofGroup.add(
          makeBox(0.08, 0.075, slopeLen + 0.02, M(mats.trim), rx, 0.11, 0, {
            bottomStrength: 0.12,
            topStrength: 0.04,
          })
        );
      }
      // Underside purlins
      for (const rz of [-0.95, 0.0, 0.95]) {
        roofGroup.add(
          makeBox(
            1.94,
            0.12,
            0.12,
            M(isCoastal ? mats.woodOrBulkhead : mats.trimDark),
            0,
            -0.1,
            rz,
            { bottomStrength: 0.22, topStrength: 0.08 }
          )
        );
      }
      // Crisp front eave fascia lip
      roofGroup.add(
        makeBox(2.04, 0.22, 0.1, M(mats.trim), 0, -0.02, slopeLen / 2 + 0.02, {
          bottomStrength: 0.16,
          topStrength: 0.04,
        })
      );
      group.add(roofGroup);

      // Clean ridge cap beam at peak (z = -0.98, y = 2.02) so opposing 45 deg roofs join seamlessly
      group.add(
        makeBox(2.04, 0.16, 0.22, M(mats.trim), 0, 2.02, -0.98, {
          bottomStrength: 0.14,
          topStrength: 0.04,
        })
      );
      break;
    }

    // 4. Stairs 2x3.75m (starts at z=+1.0 y=0.0, climbs to z=-3.0 y=3.75)
    case 'stairs': {
      const steps = 12;
      const run = 4.0;
      const stepD = run / steps;
      const stepH = H / steps;

      // 12 individual treads with anti-slip nosing
      for (let i = 0; i < steps; i++) {
        const tz = 1.0 - (i + 0.5) * stepD;
        const ty = (i + 1) * stepH - 0.055;
        group.add(
          makeBox(1.86, 0.11, stepD + 0.04, M(mats.floor), 0, ty, tz, {
            bottomStrength: 0.22,
            topStrength: 0.04,
          })
        );
        // Subtle front nosing accent bar
        group.add(
          makeBox(
            1.86,
            0.035,
            0.045,
            M(isCoastal ? mats.woodOrBulkhead : mats.trimDark),
            0,
            ty + 0.045,
            tz + stepD * 0.48,
            { bottomStrength: 0.1, topStrength: 0.04 }
          )
        );
      }

      // Twin diagonal side stringers
      const diagLen = Math.hypot(run, H);
      const diagAngle = Math.atan2(H, run);
      for (const sx of [-0.94, 0.94]) {
        const stringer = makeBox(0.14, 0.34, diagLen + 0.12, M(mats.trim), sx, H * 0.5 - 0.14, -1.0, {
          bottomStrength: 0.24,
          topStrength: 0.08,
        });
        stringer.rotation.x = diagAngle;
        group.add(stringer);

        // Handrail top bar
        const rail = makeBox(
          0.07,
          0.07,
          diagLen + 0.16,
          M(isCoastal ? mats.woodOrBulkhead : mats.trimDark),
          sx,
          H * 0.5 + 0.88,
          -1.0,
          { bottomStrength: 0.1, topStrength: 0.04 }
        );
        rail.rotation.x = diagAngle;
        group.add(rail);

        // Handrail balusters
        for (let p = 0; p <= 3; p++) {
          const frac = p / 3;
          const pz = 0.88 - frac * 3.76;
          const py = frac * H + 0.45;
          group.add(
            makeBox(0.06, 0.92, 0.06, M(mats.trim), sx, py, pz, {
              bottomStrength: 0.18,
              topStrength: 0.05,
            })
          );
        }
      }
      break;
    }

    // 5. Flat Wall 2x3.75m
    case 'wall_flat': {
      // Main composite / stucco slab (subdivided vertically for crisp vertex-AO gradient)
      group.add(
        makeBox(
          2.0,
          H,
          0.22,
          M(mats.panel),
          0,
          H / 2,
          0,
          { minY: -H / 2, maxY: H / 2, bottomStrength: 0.24, topStrength: 0.1, halfWidthX: 1.0, edgeStrength: 0.09 },
          [2, 4, 1]
        )
      );
      // Baseboard plinth / dado band (hides floor-wall contact crisply)
      group.add(
        makeBox(
          2.0,
          0.34,
          0.25,
          M(isCoastal ? mats.panelAlt : mats.trimDark),
          0,
          0.17,
          0,
          { bottomStrength: 0.26, topStrength: 0.06 }
        )
      );
      // Mid architectural horizontal reveal strip
      group.add(
        makeBox(
          1.98,
          0.12,
          0.25,
          M(isCoastal ? mats.woodOrBulkhead : mats.panelAlt),
          0,
          1.22,
          0,
          { bottomStrength: 0.12, topStrength: 0.05 }
        )
      );
      // Upper cornice band
      group.add(
        makeBox(2.0, 0.18, 0.25, M(isCoastal ? mats.panelAlt : mats.trim), 0, H - 0.09, 0, {
          bottomStrength: 0.12,
          topStrength: 0.08,
        })
      );
      // Subtle pack-specific wall detail (Frontier recessed hatch / Coastal wood slat accent)
      if (!isCoastal) {
        group.add(
          makeBox(1.1, 0.07, 0.25, M(mats.accent), 0, 2.55, 0, {
            bottomStrength: 0.08,
            topStrength: 0.04,
          })
        );
      } else {
        group.add(
          makeBox(1.5, 0.72, 0.245, M(mats.woodOrBulkhead), 0, 2.15, 0, {
            bottomStrength: 0.14,
            topStrength: 0.06,
          })
        );
      }
      break;
    }

    // 6. Half-Wall 2x1.2m (parapet / porch balustrade)
    case 'wall_half': {
      const hh = 1.12;
      group.add(
        makeBox(
          2.0,
          hh,
          0.2,
          M(mats.panel),
          0,
          hh / 2,
          0,
          { minY: -hh / 2, maxY: hh / 2, bottomStrength: 0.24, topStrength: 0.06, halfWidthX: 1.0, edgeStrength: 0.08 },
          [2, 2, 1]
        )
      );
      // Base shoe
      group.add(
        makeBox(2.0, 0.18, 0.24, M(isCoastal ? mats.panelAlt : mats.trimDark), 0, 0.09, 0, {
          bottomStrength: 0.25,
          topStrength: 0.05,
        })
      );
      // Top coping cap rail
      group.add(
        makeBox(
          2.02,
          0.1,
          0.28,
          M(isCoastal ? mats.woodOrBulkhead : mats.trim),
          0,
          hh + 0.04,
          0,
          { bottomStrength: 0.14, topStrength: 0.04 }
        )
      );
      // Subtle horizontal accent stripe
      group.add(
        makeBox(1.64, 0.07, 0.23, M(mats.accent), 0, 0.72, 0, {
          bottomStrength: 0.08,
          topStrength: 0.04,
        })
      );
      break;
    }

    // 7. Doorway Cutout Wall (true 3D walk-through opening + deep recessed blast/timber frame)
    case 'wall_door': {
      const openW = 1.24;
      const openH = 2.58;
      const sideW = (2.0 - openW) / 2; // 0.38m
      const topH = H - openH; // 1.17m

      // Left & Right wall piers
      group.add(
        makeBox(
          sideW,
          openH,
          0.22,
          M(mats.panel),
          -(openW / 2 + sideW / 2),
          openH / 2,
          0,
          { bottomStrength: 0.24, topStrength: 0.08 },
          [1, 3, 1]
        )
      );
      group.add(
        makeBox(
          sideW,
          openH,
          0.22,
          M(mats.panel),
          openW / 2 + sideW / 2,
          openH / 2,
          0,
          { bottomStrength: 0.24, topStrength: 0.08 },
          [1, 3, 1]
        )
      );
      // Header wall above doorway
      group.add(
        makeBox(2.0, topH, 0.22, M(mats.panel), 0, openH + topH / 2, 0, {
          bottomStrength: 0.14,
          topStrength: 0.1,
          halfWidthX: 1.0,
          edgeStrength: 0.08,
        })
      );

      // Deep recessed surround frame (0.34m deep)
      const frameMat = M(isCoastal ? mats.woodOrBulkhead : mats.trim);
      const frameDepth = 0.34;
      // Left & right jambs
      group.add(
        makeBox(0.11, openH + 0.04, frameDepth, frameMat, -(openW / 2 - 0.03), openH / 2, 0, {
          bottomStrength: 0.26,
          topStrength: 0.1,
        })
      );
      group.add(
        makeBox(0.11, openH + 0.04, frameDepth, frameMat, openW / 2 - 0.03, openH / 2, 0, {
          bottomStrength: 0.26,
          topStrength: 0.1,
        })
      );
      // Top lintel
      group.add(
        makeBox(openW + 0.18, 0.16, frameDepth + 0.04, frameMat, 0, openH + 0.06, 0, {
          bottomStrength: 0.16,
          topStrength: 0.05,
        })
      );
      // Threshold sill plate
      group.add(
        makeBox(openW + 0.04, 0.06, frameDepth + 0.04, M(mats.trimDark), 0, 0.03, 0, {
          bottomStrength: 0.2,
          topStrength: 0.05,
        })
      );

      if (!isCoastal) {
        // Frontier Sci-Fi: Canted blast-door corner gussets + warm amber overhead status strip
        for (const sign of [-1, 1]) {
          const gusset = makeBox(0.24, 0.12, frameDepth + 0.02, M(mats.trimDark), sign * 0.48, openH - 0.1, 0);
          gusset.rotation.z = sign * (Math.PI / 4);
          group.add(gusset);
        }
        // Subtle amber indicator bar above doorway (both faces)
        group.add(
          makeBox(0.76, 0.065, frameDepth + 0.06, M(mats.emissiveStrip), 0, openH + 0.24, 0)
        );
        // Side keypad box
        group.add(makeBox(0.12, 0.22, 0.29, M(mats.trimDark), 0.78, 1.32, 0));
      } else {
        // Coastal Contemporary: Transom glass panel above lintel + terracotta header accent
        group.add(makeBox(openW - 0.06, 0.42, 0.06, M(mats.glass), 0, openH + 0.42, 0));
        group.add(
          makeBox(openW + 0.16, 0.08, 0.28, M(mats.trim), 0, openH + 0.66, 0, {
            bottomStrength: 0.12,
            topStrength: 0.05,
          })
        );
        group.add(
          makeBox(2.0, 0.18, 0.25, M(mats.panelAlt), 0, H - 0.09, 0, {
            bottomStrength: 0.1,
            topStrength: 0.08,
          })
        );
      }
      break;
    }

    // 8. Window Cutout Wall (true 3D window opening + sill, mullions & tinted glass)
    case 'wall_window': {
      const winW = 1.46;
      const sillH = 1.02;
      const winH = 1.68;
      const headY = sillH + winH; // 2.70m
      const headH = H - headY; // 1.05m
      const pierW = (2.0 - winW) / 2; // 0.27m

      // Lower wall apron below sill
      group.add(
        makeBox(
          2.0,
          sillH,
          0.22,
          M(mats.panel),
          0,
          sillH / 2,
          0,
          { bottomStrength: 0.26, topStrength: 0.08, halfWidthX: 1.0, edgeStrength: 0.08 },
          [2, 2, 1]
        )
      );
      // Baseboard trim
      group.add(
        makeBox(2.0, 0.26, 0.25, M(isCoastal ? mats.panelAlt : mats.trimDark), 0, 0.13, 0, {
          bottomStrength: 0.26,
          topStrength: 0.06,
        })
      );
      // Upper header wall
      group.add(
        makeBox(2.0, headH, 0.22, M(mats.panel), 0, headY + headH / 2, 0, {
          bottomStrength: 0.12,
          topStrength: 0.1,
          halfWidthX: 1.0,
          edgeStrength: 0.08,
        })
      );
      // Left & Right piers
      group.add(
        makeBox(pierW, winH, 0.22, M(mats.panel), -(winW / 2 + pierW / 2), sillH + winH / 2, 0, {
          bottomStrength: 0.12,
          topStrength: 0.08,
        })
      );
      group.add(
        makeBox(pierW, winH, 0.22, M(mats.panel), winW / 2 + pierW / 2, sillH + winH / 2, 0, {
          bottomStrength: 0.12,
          topStrength: 0.08,
        })
      );

      // Deep recessed window box frame (0.32m deep)
      const frameMat = M(mats.trim);
      group.add(
        makeBox(winW + 0.12, 0.12, 0.34, M(isCoastal ? mats.panelAlt : mats.trim), 0, sillH + 0.04, 0, {
          bottomStrength: 0.18,
          topStrength: 0.04,
        })
      );
      group.add(
        makeBox(winW + 0.12, 0.12, 0.32, frameMat, 0, headY - 0.04, 0, {
          bottomStrength: 0.16,
          topStrength: 0.05,
        })
      );
      group.add(makeBox(0.09, winH, 0.3, frameMat, -(winW / 2 - 0.03), sillH + winH / 2, 0));
      group.add(makeBox(0.09, winH, 0.3, frameMat, winW / 2 - 0.03, sillH + winH / 2, 0));

      // Architectural mullions (vertical center + horizontal transom bar)
      group.add(makeBox(0.065, winH - 0.12, 0.16, frameMat, 0, sillH + winH / 2, 0));
      group.add(makeBox(winW - 0.1, 0.065, 0.16, frameMat, 0, sillH + winH * 0.68, 0));

      // Tinted storefront / viewport glass pane
      const glassMesh = new THREE.Mesh(
        new THREE.BoxGeometry(winW - 0.12, winH - 0.14, 0.04),
        overrideMaterial ?? mats.glass
      );
      glassMesh.position.set(0, sillH + winH / 2, 0);
      glassMesh.renderOrder = 2;
      group.add(glassMesh);

      // Upper cornice accent
      group.add(
        makeBox(2.0, 0.16, 0.25, M(isCoastal ? mats.panelAlt : mats.trim), 0, H - 0.08, 0)
      );
      break;
    }

    // 9. Canted / Beveled Wall Panel (classic PSO sloped armored bulkhead / coastal timber feature wall)
    case 'wall_canted': {
      // Extruded architectural cross-section in YZ plane, extruded along X (width 2.0m)
      const shape = new THREE.Shape();
      // Local 2D (x = depth Z, y = height Y)
      shape.moveTo(-0.14, 0);
      shape.lineTo(0.32, 0); // Flared armored lower kickout on +Z exterior
      shape.lineTo(0.28, 1.05);
      shape.lineTo(0.14, 1.55); // Classic 2kSpace / PSO canted inward slope
      shape.lineTo(0.14, 3.18);
      shape.lineTo(0.02, H); // Chamfered crown
      shape.lineTo(-0.14, H);
      shape.closePath();

      const ext = new THREE.ExtrudeGeometry(shape, {
        depth: 2.0,
        bevelEnabled: false,
        curveSegments: 1,
      });
      // Rotate so extrusion runs along X [-1, +1] and shape X maps to +Z
      ext.rotateY(-Math.PI / 2);
      ext.translate(1.0, 0, 0);
      applyVertexAO(ext, {
        minY: 0,
        maxY: H,
        bottomStrength: 0.26,
        topStrength: 0.1,
        halfWidthX: 1.0,
        edgeStrength: 0.09,
      });
      const mainMesh = new THREE.Mesh(ext, M(mats.panel));
      mainMesh.castShadow = true;
      mainMesh.receiveShadow = true;
      group.add(mainMesh);

      // Lower kickout armor/terracotta accent plate
      group.add(
        makeBox(1.86, 0.88, 0.08, M(mats.panelAlt), 0, 0.48, 0.3, {
          bottomStrength: 0.24,
          topStrength: 0.06,
        })
      );
      // Recessed mid-bay panel (dark bulkhead louver in Frontier, walnut wood slats in Coastal)
      group.add(
        makeBox(1.62, 1.28, 0.1, M(mats.woodOrBulkhead), 0, 2.34, 0.14, {
          bottomStrength: 0.16,
          topStrength: 0.06,
        })
      );
      // Subtle horizontal accent stripe
      group.add(
        makeBox(1.76, 0.08, 0.1, M(mats.accent), 0, 1.56, 0.18, {
          bottomStrength: 0.1,
          topStrength: 0.04,
        })
      );
      // Top cornice cap
      group.add(makeBox(2.0, 0.14, 0.24, M(mats.trim), 0, H - 0.07, -0.02));
      break;
    }

    // 9b. 45-Degree Roof Wall / Gable Infill (2.0m wide x 2.0m high right triangle, symmetric along Z)
    case 'wall_45': {
      const gableH = 2.0;
      const shape = new THREE.Shape();
      // Right triangle: low at x = -1 (y = 0), rising at exact 45 deg to high at x = +1 (y = 2.0)
      shape.moveTo(-1.0, 0.0);
      shape.lineTo(1.0, 0.0);
      shape.lineTo(1.0, gableH);
      shape.closePath();

      const ext = new THREE.ExtrudeGeometry(shape, {
        depth: 0.22,
        bevelEnabled: false,
        curveSegments: 1,
      });
      ext.translate(0, 0, -0.11);
      applyVertexAO(ext, {
        minY: 0,
        maxY: gableH,
        bottomStrength: 0.22,
        topStrength: 0.1,
        halfWidthX: 1.0,
        edgeStrength: 0.08,
      });
      const mainTri = new THREE.Mesh(ext, M(mats.panel));
      mainTri.castShadow = true;
      mainTri.receiveShadow = true;
      group.add(mainTri);

      // Baseboard plinth along y = 0 (symmetric on both faces)
      group.add(
        makeBox(1.94, 0.18, 0.25, M(isCoastal ? mats.panelAlt : mats.trimDark), 0.03, 0.09, 0, {
          bottomStrength: 0.24,
          topStrength: 0.06,
        })
      );

      // Vertical ridge edge trim post at x = +0.96 so paired gable halves show a clean center mullion
      group.add(
        makeBox(0.09, gableH, 0.25, M(mats.trim), 0.96, gableH / 2, 0, {
          bottomStrength: 0.18,
          topStrength: 0.06,
        })
      );

      // 45-degree sloped rake trim bar running flush along the diagonal roof edge
      const rakeLen = Math.SQRT2 * 2.0;
      const rake = makeBox(rakeLen, 0.11, 0.26, M(mats.trim), 0, 1.0, 0, {
        bottomStrength: 0.12,
        topStrength: 0.04,
      });
      rake.rotation.z = Math.PI / 4;
      group.add(rake);

      // Pack-specific symmetric gable inlay detail (visible from either side!)
      if (!isCoastal) {
        // Frontier Sci-Fi: horizontal bulkhead vent bars & warm accent stripe
        group.add(
          makeBox(0.86, 0.34, 0.25, M(mats.woodOrBulkhead), 0.44, 0.68, 0, {
            bottomStrength: 0.14,
            topStrength: 0.06,
          })
        );
        group.add(makeBox(0.56, 0.065, 0.265, M(mats.accent), 0.56, 1.12, 0));
      } else {
        // Coastal Contemporary: warm walnut timber slat accent inset inside stucco gable
        group.add(
          makeBox(0.84, 0.56, 0.245, M(mats.woodOrBulkhead), 0.46, 0.72, 0, {
            bottomStrength: 0.14,
            topStrength: 0.06,
          })
        );
      }
      break;
    }

    // 10. Vertical Corner Rib / Post (sits OVER panel joints to hide seams!)
    case 'corner_rib': {
      const postH = H + 0.08;
      // Primary fluted/chamfered vertical structural column (0.32m x 0.32m wraps over 0.22m walls)
      group.add(
        makeBox(
          0.32,
          postH,
          0.32,
          M(mats.trim),
          0,
          postH / 2 - 0.02,
          0,
          { minY: -postH / 2, maxY: postH / 2, bottomStrength: 0.24, topStrength: 0.1 },
          [1, 3, 1]
        )
      );
      // Flared base shoe plate
      group.add(
        makeBox(0.42, 0.28, 0.42, M(mats.trimDark), 0, 0.12, 0, {
          bottomStrength: 0.28,
          topStrength: 0.06,
        })
      );
      // Mid-height structural collar bracket
      group.add(
        makeBox(0.38, 0.22, 0.38, M(isCoastal ? mats.woodOrBulkhead : mats.trimDark), 0, 1.88, 0, {
          bottomStrength: 0.14,
          topStrength: 0.06,
        })
      );
      // Top capital collar (meets fascia beams cleanly)
      group.add(
        makeBox(0.42, 0.28, 0.42, M(mats.trimDark), 0, H - 0.08, 0, {
          bottomStrength: 0.14,
          topStrength: 0.06,
        })
      );
      // Subtle signature detail: vertical amber status slot (Frontier) / warm walnut inlay (Coastal)
      group.add(
        makeBox(
          0.08,
          0.76,
          0.345,
          M(isCoastal ? mats.woodOrBulkhead : mats.emissiveStrip),
          0,
          2.68,
          0
        )
      );
      group.add(
        makeBox(
          0.345,
          0.76,
          0.08,
          M(isCoastal ? mats.woodOrBulkhead : mats.emissiveStrip),
          0,
          2.68,
          0
        )
      );
      break;
    }

    // 11. Horizontal Beam / Fascia Trim (spans floor-to-floor & roof seams to conceal horizontal joints)
    case 'beam_trim': {
      // Main spanning fascia girder (2.06m wide to tuck cleanly into corner ribs, 0.34m deep proud of walls)
      group.add(
        makeBox(
          2.06,
          0.3,
          0.34,
          M(isCoastal ? mats.woodOrBulkhead : mats.trim),
          0,
          0,
          0,
          { bottomStrength: 0.2, topStrength: 0.06 }
        )
      );
      // Upper & lower steel flange lips
      group.add(
        makeBox(2.08, 0.065, 0.38, M(mats.trimDark), 0, 0.155, 0, {
          bottomStrength: 0.12,
          topStrength: 0.04,
        })
      );
      group.add(
        makeBox(2.08, 0.065, 0.38, M(isCoastal ? mats.panelAlt : mats.trimDark), 0, -0.155, 0, {
          bottomStrength: 0.22,
          topStrength: 0.06,
        })
      );
      // Center accent bar / bracket plate
      group.add(
        makeBox(0.56, 0.1, 0.395, M(isCoastal ? mats.trim : mats.accent), 0, 0, 0, {
          bottomStrength: 0.1,
          topStrength: 0.04,
        })
      );
      break;
    }

    // 12. Angled Strut / Buttress (diagonal architectural knee-brace / bulkhead leg projecting along +Z)
    case 'strut_buttress': {
      // Extruded trapezoid buttress silhouette in YZ plane
      const shape = new THREE.Shape();
      shape.moveTo(0.0, 0.0);
      shape.lineTo(0.96, 0.0);
      shape.lineTo(0.96, 0.28);
      shape.lineTo(0.32, 3.45);
      shape.lineTo(0.0, 3.68);
      shape.closePath();

      const ext = new THREE.ExtrudeGeometry(shape, { depth: 0.28, bevelEnabled: false });
      ext.rotateY(-Math.PI / 2);
      ext.translate(0.14, 0, 0);
      applyVertexAO(ext, { minY: 0, maxY: 3.68, bottomStrength: 0.26, topStrength: 0.08 });
      const buttressMesh = new THREE.Mesh(ext, M(mats.trim));
      buttressMesh.castShadow = true;
      buttressMesh.receiveShadow = true;
      group.add(buttressMesh);

      // Heavy bolted ground shoe
      group.add(
        makeBox(0.42, 0.22, 1.06, M(mats.trimDark), 0, 0.11, 0.5, {
          bottomStrength: 0.26,
          topStrength: 0.05,
        })
      );
      // Outer angled face spine rib (wood slat in Coastal, composite collar in Frontier)
      const diagLen = Math.hypot(0.64, 3.18);
      const spine = makeBox(
        0.16,
        diagLen,
        0.14,
        M(isCoastal ? mats.woodOrBulkhead : mats.panelAlt),
        0,
        1.85,
        0.64,
        { bottomStrength: 0.2, topStrength: 0.06 }
      );
      spine.rotation.x = -Math.atan2(0.64, 3.18);
      group.add(spine);

      // Mid-collar gusset plate
      group.add(makeBox(0.34, 0.18, 0.54, M(mats.accent), 0, 1.5, 0.34));
      break;
    }

    // 13. Storefront Awning / Louver (2.0m wide projecting 1.32m outward along +Z)
    case 'awning_louver': {
      // Wall mounting header bar at z = 0.06
      group.add(
        makeBox(2.02, 0.22, 0.16, M(mats.trimDark), 0, 0.18, 0.08, {
          bottomStrength: 0.18,
          topStrength: 0.06,
        })
      );

      // Sloped awning side arms + louvers
      const tilt = 0.24; // ~13.7 deg downward slope toward +Z
      const frameGroup = new THREE.Group();
      frameGroup.position.set(0, 0.08, 0.68);
      frameGroup.rotation.x = tilt;

      // Twin side steel brackets
      for (const sx of [-0.96, 0.96]) {
        frameGroup.add(
          makeBox(0.08, 0.14, 1.28, M(mats.trim), sx, 0, 0, {
            bottomStrength: 0.16,
            topStrength: 0.05,
          })
        );
      }
      // Front fascia valance beam
      frameGroup.add(
        makeBox(2.02, 0.2, 0.1, M(isCoastal ? mats.awning : mats.trim), 0, -0.02, 0.64, {
          bottomStrength: 0.16,
          topStrength: 0.04,
        })
      );
      // 7 crisp louvered shade blades (cast authentic afternoon stripe shadows!)
      const bladeCount = 7;
      for (let i = 0; i < bladeCount; i++) {
        const bz = -0.5 + (i / (bladeCount - 1)) * 1.04;
        const blade = makeBox(1.88, 0.035, 0.145, M(mats.awning), 0, 0.03, bz, {
          bottomStrength: 0.12,
          topStrength: 0.04,
        });
        blade.rotation.x = 0.28;
        frameGroup.add(blade);
      }
      // Subtle under-edge trim accent
      frameGroup.add(
        makeBox(
          1.84,
          0.04,
          0.05,
          M(isCoastal ? mats.woodOrBulkhead : mats.emissiveStrip),
          0,
          -0.09,
          0.58
        )
      );
      group.add(frameGroup);

      // Diagonal tension tie-rods anchoring awning to wall above
      for (const sx of [-0.94, 0.94]) {
        const rod = makeBox(0.045, 0.045, 0.96, M(mats.trimDark), sx, 0.34, 0.56);
        rod.rotation.x = 0.54;
        group.add(rod);
      }
      break;
    }

    // 14. Prop Accent: Cargo Crate
    case 'prop_crate': {
      // Base feet skids
      group.add(makeBox(0.96, 0.08, 0.2, M(mats.trimDark), 0, 0.04, 0.24));
      group.add(makeBox(0.96, 0.08, 0.2, M(mats.trimDark), 0, 0.04, -0.24));
      // Main cargo container body
      group.add(
        makeBox(0.94, 0.58, 0.68, M(mats.crate), 0, 0.37, 0, {
          bottomStrength: 0.24,
          topStrength: 0.06,
        })
      );
      // Heavy bevel lid
      group.add(
        makeBox(
          0.98,
          0.12,
          0.72,
          M(isCoastal ? mats.woodOrBulkhead : mats.panelAlt),
          0,
          0.72,
          0,
          { bottomStrength: 0.14, topStrength: 0.04 }
        )
      );
      // Vertical reinforcement straps
      for (const sx of [-0.34, 0.34]) {
        group.add(makeBox(0.08, 0.66, 0.73, M(mats.trim), sx, 0.42, 0));
      }
      // Identification stripe & front latch
      group.add(makeBox(0.56, 0.09, 0.705, M(mats.accent), 0, 0.48, 0));
      group.add(makeBox(0.14, 0.14, 0.74, M(mats.trimDark), 0, 0.62, 0));
      break;
    }

    // 15. Prop Accent: Comm Terminal (with glowing procedural Dreamcast vector screen)
    case 'prop_terminal': {
      // Weighted floor plinth
      group.add(
        makeBox(0.84, 0.16, 0.64, M(mats.trimDark), 0, 0.08, 0, {
          bottomStrength: 0.26,
          topStrength: 0.05,
        })
      );
      // Pedestal column
      group.add(
        makeBox(0.68, 0.86, 0.44, M(mats.panel), 0, 0.59, -0.04, {
          bottomStrength: 0.22,
          topStrength: 0.06,
        })
      );
      // Angled keyboard console shelf
      const shelf = makeBox(0.76, 0.12, 0.42, M(mats.trim), 0, 1.04, 0.14);
      shelf.rotation.x = 0.22;
      group.add(shelf);
      // Key cluster pad
      const keys = makeBox(0.56, 0.04, 0.22, M(mats.trimDark), 0, 1.11, 0.16);
      keys.rotation.x = 0.22;
      group.add(keys);

      // Upper monitor hood casing
      group.add(
        makeBox(0.78, 0.68, 0.44, M(isCoastal ? mats.woodOrBulkhead : mats.trim), 0, 1.46, -0.06, {
          bottomStrength: 0.16,
          topStrength: 0.05,
        })
      );
      // Sun-hood visor overhanging top of display
      group.add(makeBox(0.8, 0.07, 0.24, M(mats.trimDark), 0, 1.79, 0.16));
      // Glowing procedural screen plane (angled slightly upward for player readability)
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.62, 0.46),
        overrideMaterial ?? mats.terminalScreen
      );
      screen.position.set(0, 1.47, 0.175);
      screen.rotation.x = -0.1;
      group.add(screen);

      // Top transceiver fin + accent indicator bar
      group.add(makeBox(0.08, 0.26, 0.22, M(mats.accent), 0.28, 1.92, -0.1));
      group.add(makeBox(0.62, 0.04, 0.05, M(mats.emissiveStrip), 0, 1.19, 0.17));
      break;
    }

    // 16. Prop Accent: Landing Pad Beacon
    case 'prop_beacon': {
      // Octagonal matte armored base plinth
      const baseGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.26, 8);
      applyVertexAO(baseGeo, { bottomStrength: 0.28, topStrength: 0.06 });
      const baseMesh = new THREE.Mesh(baseGeo, M(mats.trimDark));
      baseMesh.position.set(0, 0.13, 0);
      baseMesh.castShadow = true;
      baseMesh.receiveShadow = true;
      group.add(baseMesh);

      // Lower body pedestal
      const bodyGeo = new THREE.CylinderGeometry(0.2, 0.25, 0.42, 8);
      applyVertexAO(bodyGeo, { bottomStrength: 0.2, topStrength: 0.06 });
      const bodyMesh = new THREE.Mesh(bodyGeo, M(mats.panel));
      bodyMesh.position.set(0, 0.47, 0);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      group.add(bodyMesh);

      // Accent collar ring
      const collarGeo = new THREE.CylinderGeometry(0.23, 0.23, 0.09, 8);
      applyVertexAO(collarGeo, { bottomStrength: 0.12, topStrength: 0.04 });
      const collarMesh = new THREE.Mesh(collarGeo, M(mats.accent));
      collarMesh.position.set(0, 0.68, 0);
      collarMesh.castShadow = true;
      group.add(collarMesh);

      // Glowing beacon guide lens (tagged for subtle breathing animation)
      const lensGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.28, 12);
      const lensMesh = new THREE.Mesh(lensGeo, overrideMaterial ?? mats.beaconLens);
      lensMesh.position.set(0, 0.87, 0);
      lensMesh.userData.isBeaconLens = true;
      group.add(lensMesh);

      // Four vertical protective guard fins around the lens
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2 + Math.PI / 4;
        const fin = makeBox(0.055, 0.44, 0.11, M(mats.trim), Math.cos(ang) * 0.2, 0.86, Math.sin(ang) * 0.2);
        fin.rotation.y = -ang;
        group.add(fin);
      }

      // Sloped weather cap
      const capGeo = new THREE.ConeGeometry(0.24, 0.16, 8);
      applyVertexAO(capGeo, { bottomStrength: 0.16, topStrength: 0.04 });
      const capMesh = new THREE.Mesh(capGeo, M(mats.trimDark));
      capMesh.position.set(0, 1.09, 0);
      capMesh.castShadow = true;
      group.add(capMesh);
      break;
    }
  }

  return group;
}

/** Cleanly disposes all geometries inside a built piece group (materials are shared!) */
export function disposePieceGroupGeometries(group: THREE.Group) {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
    }
  });
}
