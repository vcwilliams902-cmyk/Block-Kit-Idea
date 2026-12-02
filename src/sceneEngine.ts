import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BASE_DECK_Y,
  EffectivePack,
  PackMode,
  PIECE_SPEC_MAP,
  PieceId,
  PlacedPieceData,
  PresetId,
  ROT_STEP_RAD,
  STORY_HEIGHT,
} from './types';
import { createTextureAndMaterialLibrary, TextureAndMaterialLibrary } from './textures';
import { buildPieceGroup, disposePieceGroupGeometries } from './geometry';
import { getPresetCamera, getPresetPieces } from './presets';

export type ElevationLock = 'auto' | 0 | 1 | 2;

export interface EngineCallbacks {
  onPieceCountChange: (count: number) => void;
  onHoverInfoChange: (info: {
    hoveredPieceName: string | null;
    snapCoords: { x: number; y: number; z: number } | null;
  }) => void;
}

interface LivePieceEntry {
  data: PlacedPieceData;
  group: THREE.Group;
  renderedPack: EffectivePack;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _normalMat = new THREE.Matrix3();
const _worldNormal = new THREE.Vector3();
const _planeHit = new THREE.Vector3();
const _tempPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class SpaceBuilderEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private lib: TextureAndMaterialLibrary;
  private envRT: THREE.WebGLRenderTarget | null = null;

  private piecesRoot = new THREE.Group();
  private envRoot = new THREE.Group();
  private placedMap = new Map<string, LivePieceEntry>();
  private beaconLenses: THREE.Mesh[] = [];

  private buildGroundPlane: THREE.Mesh;
  private gridHelper: THREE.GridHelper;

  // Ghost preview & Snap marker
  private ghostGroup: THREE.Group | null = null;
  private ghostPieceId: PieceId | null = null;
  private snapRing: THREE.Mesh;
  private deleteBoxHelper: THREE.Box3Helper;
  private deleteBox = new THREE.Box3();
  private hoveredPieceUid: string | null = null;

  // Interactive state
  private packMode: PackMode = 'frontier';
  private hideRibsAndTrim = false;
  private lowRes480p = false;
  private selectedPieceId: PieceId | null = 'wall_flat';
  private rotStep = 0; // 0..15 (22.5 deg steps)
  private elevationLock: ElevationLock = 'auto';
  private userUidSeq = 5000;

  // Raycasting & pointer
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2(-99, -99);
  private pointerDownPos = { x: 0, y: 0, button: -1 };
  private lastGhostTransform: { x: number; y: number; z: number; valid: boolean } = {
    x: 0,
    y: BASE_DECK_Y,
    z: 0,
    valid: false,
  };
  private lastRaycastMs = 0;

  // Camera transition state
  private camGoalPos: THREE.Vector3 | null = null;
  private camGoalTarget: THREE.Vector3 | null = null;

  // Loop management
  private disposed = false;
  private frameId = 0;
  private timerId = 0;
  private clock = new THREE.Clock();

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    // Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.03;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    this.container.appendChild(canvas);

    // Scene & Nagai horizon fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9bc7e3);
    this.scene.fog = new THREE.Fog(0xc6e2f0, 56, 170);

    // Camera
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.2, 420);
    this.camera.position.set(15.5, 11.5, 17.5);

    // OrbitControls
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = 58;
    this.controls.target.set(-2.8, 2.6, -1.0);
    this.controls.addEventListener('start', () => {
      this.camGoalPos = null;
      this.camGoalTarget = null;
    });

    // Subtle procedural studio environment for crisp matte/satin depth
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.28;
    pmrem.dispose();

    // Procedural textures & dual material packs
    this.lib = createTextureAndMaterialLibrary(this.renderer);

    // Lighting rig: Warm afternoon sun + Cool slate-blue sky hemisphere + Coastal rim fill
    this.setupLighting();

    // Nagai coastal sky dome, ocean horizon, coastal plateau & contact shadow apron
    this.buildGroundPlane = this.setupEnvironment();
    this.scene.add(this.envRoot);
    this.scene.add(this.piecesRoot);

    // Subtle modular 2m grid overlay on the buildable plaza (very quiet, non-distracting)
    this.gridHelper = new THREE.GridHelper(44, 22, 0x5c7385, 0x7c8e99);
    this.gridHelper.position.set(0, 0.015, 0);
    const gridMats = Array.isArray(this.gridHelper.material)
      ? this.gridHelper.material
      : [this.gridHelper.material];
    gridMats.forEach((gm) => {
      gm.transparent = true;
      gm.opacity = 0.18;
      gm.depthWrite = false;
    });
    this.scene.add(this.gridHelper);

    // Tactile Valheim snap-point indicator ring
    const ringGeo = new THREE.RingGeometry(0.24, 0.34, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf0ad4e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.snapRing = new THREE.Mesh(ringGeo, ringMat);
    this.snapRing.visible = false;
    this.snapRing.renderOrder = 10;
    this.scene.add(this.snapRing);

    // Subtle bounding box helper for hover delete feedback
    this.deleteBoxHelper = new THREE.Box3Helper(this.deleteBox, new THREE.Color(0xe05a47));
    this.deleteBoxHelper.visible = false;
    this.scene.add(this.deleteBoxHelper);

    // Initial sizing & ghost build
    this.handleResize();
    this.rebuildGhostMesh();
    this.loadPreset('outpost', false);

    // Pre-warm shaders on GPU devices
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.bindEvents();
    this.startLoop();
  }

  private setupLighting() {
    // Warm crisp afternoon sunlight (key light)
    const sun = new THREE.DirectionalLight(0xfff0d4, 2.35);
    sun.position.set(24, 34, 20);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 92;
    const d = 24;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.025;
    sun.shadow.radius = 2.4;
    this.scene.add(sun);

    // Cool slate-blue sky + warm coastal sand bounce hemisphere light
    const hemi = new THREE.HemisphereLight(0x88bce6, 0x9b8972, 1.08);
    hemi.position.set(0, 40, 0);
    this.scene.add(hemi);

    // Soft cool coastal sky rim/fill opposite the sun
    const fill = new THREE.DirectionalLight(0xa3cce8, 0.42);
    fill.position.set(-22, 15, -18);
    this.scene.add(fill);
  }

  private setupEnvironment(): THREE.Mesh {
    // 1. Procedural Nagai Coastal Sky Dome
    const skyGeo = new THREE.SphereGeometry(220, 32, 20);
    const skyMat = new THREE.MeshBasicMaterial({
      map: this.lib.skyTexture,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.envRoot.add(skyDome);

    // 2. Coastal Headland Plateau (buildable terrain top flush at y = 0)
    const plateauGeo = new THREE.CylinderGeometry(42, 48, 2.6, 36);
    const plateau = new THREE.Mesh(plateauGeo, this.lib.terrainMat);
    plateau.position.set(-2, -1.3, 0);
    plateau.receiveShadow = true;
    this.envRoot.add(plateau);

    // Subtle concrete/sandstone rim ring around the plateau cliff edge
    const rimGeo = new THREE.CylinderGeometry(42.3, 42.6, 0.35, 36);
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xc8b9a1,
      roughness: 0.92,
      metalness: 0.0,
    });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.set(-2, -0.18, 0);
    rim.receiveShadow = true;
    this.envRoot.add(rim);

    // 3. Soft radial contact shadow grounding apron beneath outpost zone
    const contactGeo = new THREE.PlaneGeometry(34, 24);
    contactGeo.rotateX(-Math.PI / 2);
    const contactMat = new THREE.MeshBasicMaterial({
      map: this.lib.contactShadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const contactPlane = new THREE.Mesh(contactGeo, contactMat);
    contactPlane.position.set(-3.5, 0.01, -1.0);
    this.envRoot.add(contactPlane);

    // 4. Sunlit Pacifica / Nagai Coastal Ocean Plane surrounding the headland
    const oceanGeo = new THREE.PlaneGeometry(460, 460);
    oceanGeo.rotateX(-Math.PI / 2);
    const ocean = new THREE.Mesh(oceanGeo, this.lib.oceanMat);
    ocean.position.set(0, -1.85, 0);
    ocean.receiveShadow = false;
    this.envRoot.add(ocean);

    // Subtle pale shoreline foam band hugging the coastal headland
    const foamGeo = new THREE.RingGeometry(46.5, 49.5, 48);
    foamGeo.rotateX(-Math.PI / 2);
    const foamMat = new THREE.MeshBasicMaterial({
      color: 0xd9eef5,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const foam = new THREE.Mesh(foamGeo, foamMat);
    foam.position.set(-2, -1.78, 0);
    this.envRoot.add(foam);

    // 5. Distant Hiroshi Nagai terraced coastal mesas / headlands along far horizon
    const mesaDefs = [
      { x: -72, z: -85, rTop: 18, rBot: 28, h: 16 },
      { x: -30, z: -102, rTop: 22, rBot: 34, h: 12 },
      { x: 46, z: -92, rTop: 16, rBot: 26, h: 14 },
      { x: 88, z: -56, rTop: 14, rBot: 22, h: 10 },
      { x: -98, z: 22, rTop: 16, rBot: 26, h: 11 },
    ];
    for (const m of mesaDefs) {
      const mGeo = new THREE.CylinderGeometry(m.rTop, m.rBot, m.h, 7);
      const mesa = new THREE.Mesh(mGeo, this.lib.cliffMat);
      mesa.position.set(m.x, -1.85 + m.h / 2, m.z);
      this.envRoot.add(mesa);
    }

    // 6. Stylized matte coastal palm clusters near outer plateau rim (outside build zone)
    this.addCoastalPalms();

    // 7. Invisible mathematical ground hit plane for raycasting at y = 0
    const hitGeo = new THREE.PlaneGeometry(120, 120);
    hitGeo.rotateX(-Math.PI / 2);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitPlane = new THREE.Mesh(hitGeo, hitMat);
    hitPlane.position.set(0, 0, 0);
    this.envRoot.add(hitPlane);
    return hitPlane;
  }

  /** Adds a few crisp matte Dreamcast/Nagai stylized coastal palms along the far cliff rim */
  private addCoastalPalms() {
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x8c7056,
      roughness: 0.91,
      metalness: 0.0,
    });
    const frondMat = new THREE.MeshStandardMaterial({
      color: 0x457c68,
      roughness: 0.88,
      metalness: 0.0,
    });

    const palmSpots = [
      { x: 16.5, z: -12.5, h: 7.4, lean: 0.14, rot: 0.4 },
      { x: 18.8, z: -9.8, h: 5.8, lean: 0.18, rot: 1.8 },
      { x: 14.5, z: 11.2, h: 6.6, lean: 0.12, rot: 2.5 },
      { x: -21.5, z: -13.0, h: 7.0, lean: 0.15, rot: -0.8 },
      { x: -19.8, z: 12.6, h: 6.2, lean: 0.16, rot: 0.9 },
    ];

    for (const p of palmSpots) {
      const g = new THREE.Group();
      g.position.set(p.x, 0, p.z);
      g.rotation.y = p.rot;

      // 3-segment curved trunk
      let curY = 0;
      let curZ = 0;
      for (let s = 0; s < 3; s++) {
        const segH = p.h / 3;
        const rBot = 0.24 - s * 0.04;
        const rTop = 0.2 - s * 0.04;
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH + 0.08, 7), trunkMat);
        const tilt = p.lean * (s + 0.6);
        seg.position.set(0, curY + segH * 0.5, curZ + Math.sin(tilt) * segH * 0.5);
        seg.rotation.x = tilt;
        seg.castShadow = !this.isSoftwareGl;
        g.add(seg);
        curY += Math.cos(tilt) * segH;
        curZ += Math.sin(tilt) * segH;
      }

      // 6 crisp geometric Nagai palm fronds
      const crown = new THREE.Group();
      crown.position.set(0, curY, curZ);
      for (let f = 0; f < 6; f++) {
        const ang = (f / 6) * Math.PI * 2;
        const frondPivot = new THREE.Group();
        frondPivot.rotation.y = ang;
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.7, 4), frondMat);
        blade.scale.set(1.0, 1.0, 0.22);
        blade.rotation.x = Math.PI * 0.58;
        blade.position.set(0, -0.15, 1.25);
        blade.castShadow = !this.isSoftwareGl;
        frondPivot.add(blade);
        crown.add(frondPivot);
      }
      g.add(crown);
      this.envRoot.add(g);
    }
  }

  private resolvePack(mixedPack: EffectivePack): EffectivePack {
    if (this.packMode === 'mixed') return mixedPack;
    return this.packMode;
  }

  private addPieceInternal(data: PlacedPieceData) {
    const effectivePack = this.resolvePack(data.mixedPack);
    const group = buildPieceGroup(data.pieceId, effectivePack, this.lib.packs[effectivePack]);
    group.position.set(data.x, data.y, data.z);
    group.rotation.y = data.rotStep * ROT_STEP_RAD;
    group.userData.uid = data.uid;
    group.userData.pieceId = data.pieceId;

    const spec = PIECE_SPEC_MAP[data.pieceId];
    group.visible = !(this.hideRibsAndTrim && spec.isTrim);

    // Tag all child meshes for raycasting back to parent uid
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.userData.parentUid = data.uid;
        if (obj.userData.isBeaconLens) {
          this.beaconLenses.push(obj);
        }
      }
    });

    this.piecesRoot.add(group);
    this.placedMap.set(data.uid, { data, group, renderedPack: effectivePack });
  }

  private removePieceInternal(uid: string): boolean {
    const entry = this.placedMap.get(uid);
    if (!entry) return false;
    this.piecesRoot.remove(entry.group);
    disposePieceGroupGeometries(entry.group);
    this.placedMap.delete(uid);
    this.beaconLenses = this.beaconLenses.filter((lens) => lens.userData.parentUid !== uid);
    if (this.hoveredPieceUid === uid) {
      this.hoveredPieceUid = null;
      this.deleteBoxHelper.visible = false;
    }
    this.callbacks.onPieceCountChange(this.placedMap.size);
    return true;
  }

  private clearAllPieces() {
    for (const entry of this.placedMap.values()) {
      this.piecesRoot.remove(entry.group);
      disposePieceGroupGeometries(entry.group);
    }
    this.placedMap.clear();
    this.beaconLenses = [];
    this.hoveredPieceUid = null;
    this.deleteBoxHelper.visible = false;
  }

  public loadPreset(preset: PresetId, animateCamera = true) {
    this.clearAllPieces();
    const list = getPresetPieces(preset);
    for (const item of list) {
      this.addPieceInternal(item);
    }
    this.callbacks.onPieceCountChange(this.placedMap.size);

    const cam = getPresetCamera(preset);
    if (animateCamera) {
      this.camGoalPos = new THREE.Vector3(...cam.position);
      this.camGoalTarget = new THREE.Vector3(...cam.target);
    } else {
      this.camera.position.set(...cam.position);
      this.controls.target.set(...cam.target);
      this.controls.update();
    }
  }

  public setPackMode(mode: PackMode) {
    if (this.packMode === mode) return;
    this.packMode = mode;

    // Rebuild any piece whose effective pack changed
    this.beaconLenses = [];
    for (const [uid, entry] of this.placedMap.entries()) {
      const targetPack = this.resolvePack(entry.data.mixedPack);
      if (entry.renderedPack !== targetPack) {
        this.piecesRoot.remove(entry.group);
        disposePieceGroupGeometries(entry.group);
        const newGroup = buildPieceGroup(
          entry.data.pieceId,
          targetPack,
          this.lib.packs[targetPack]
        );
        newGroup.position.set(entry.data.x, entry.data.y, entry.data.z);
        newGroup.rotation.y = entry.data.rotStep * ROT_STEP_RAD;
        newGroup.userData.uid = uid;
        newGroup.userData.pieceId = entry.data.pieceId;
        const spec = PIECE_SPEC_MAP[entry.data.pieceId];
        newGroup.visible = !(this.hideRibsAndTrim && spec.isTrim);
        newGroup.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.userData.parentUid = uid;
            if (obj.userData.isBeaconLens) this.beaconLenses.push(obj);
          }
        });
        this.piecesRoot.add(newGroup);
        entry.group = newGroup;
        entry.renderedPack = targetPack;
      } else {
        entry.group.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj.userData.isBeaconLens) {
            this.beaconLenses.push(obj);
          }
        });
      }
    }
  }

  public setHideRibsAndTrim(hide: boolean) {
    this.hideRibsAndTrim = hide;
    for (const entry of this.placedMap.values()) {
      const spec = PIECE_SPEC_MAP[entry.data.pieceId];
      if (spec.isTrim) {
        entry.group.visible = !hide;
      }
    }
  }

  public setLowRes480p(enabled: boolean) {
    this.lowRes480p = enabled;
    this.lib.setLowResFiltering(enabled);
    this.handleResize();
  }

  public setSelectedPiece(pieceId: PieceId | null) {
    this.selectedPieceId = pieceId;
    this.rebuildGhostMesh();
    if (!pieceId) {
      this.snapRing.visible = false;
      this.lastGhostTransform.valid = false;
    }
  }

  public setRotStep(step: number) {
    this.rotStep = ((step % 16) + 16) % 16;
    if (this.ghostGroup) {
      this.ghostGroup.rotation.y = this.rotStep * ROT_STEP_RAD;
    }
    this.updateGhostFromPointer(true);
  }

  public setElevationLock(lock: ElevationLock) {
    this.elevationLock = lock;
    this.updateGhostFromPointer(true);
  }

  private rebuildGhostMesh() {
    if (this.ghostGroup) {
      this.scene.remove(this.ghostGroup);
      disposePieceGroupGeometries(this.ghostGroup);
      this.ghostGroup = null;
      this.ghostPieceId = null;
    }
    if (!this.selectedPieceId) return;

    const spec = PIECE_SPEC_MAP[this.selectedPieceId];
    const ghostMat = spec.isTrim ? this.lib.ghostTrim : this.lib.ghostValid;
    const pack: EffectivePack = this.packMode === 'coastal' ? 'coastal' : 'frontier';
    const g = buildPieceGroup(this.selectedPieceId, pack, this.lib.packs[pack], ghostMat);
    g.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = false;
        obj.receiveShadow = false;
        obj.renderOrder = 8;
      }
    });
    g.rotation.y = this.rotStep * ROT_STEP_RAD;
    g.visible = false;
    this.scene.add(g);
    this.ghostGroup = g;
    this.ghostPieceId = this.selectedPieceId;
  }

  private computeSnappedTransform(
    pieceId: PieceId,
    rawPoint: THREE.Vector3,
    hitNormalY: number,
    hitPiece: LivePieceEntry | null
  ): { x: number; y: number; z: number } {
    const spec = PIECE_SPEC_MAP[pieceId];
    const rot = this.rotStep;

    // 1. Determine Base Deck Elevation (Y0, Y1, Y2)
    let deckY = BASE_DECK_Y;
    if (this.elevationLock !== 'auto') {
      deckY = BASE_DECK_Y + this.elevationLock * STORY_HEIGHT;
    } else if (hitPiece) {
      const hy = rawPoint.y;
      if (pieceId === 'prop_crate' && hitPiece.data.pieceId === 'prop_crate' && hitNormalY > 0.7) {
        // Allow stacking crates neatly on top of crates!
        deckY = hitPiece.data.y + 0.78;
      } else if (hy > BASE_DECK_Y + STORY_HEIGHT * 1.75) {
        deckY = BASE_DECK_Y + STORY_HEIGHT * 2;
      } else if (hy > BASE_DECK_Y + STORY_HEIGHT * 0.75) {
        deckY = BASE_DECK_Y + STORY_HEIGHT;
      } else {
        deckY = BASE_DECK_Y;
      }
    }

    let finalY = deckY + spec.defaultYOffset;
    if (pieceId === 'beam_trim') {
      // Fascia beams snap cleanly right to the story seam line
      finalY = deckY === BASE_DECK_Y && hitPiece && rawPoint.y > 2.2
        ? BASE_DECK_Y + STORY_HEIGHT - 0.1
        : deckY - 0.1;
      if (finalY < 0.3) finalY = BASE_DECK_Y + STORY_HEIGHT - 0.1;
    }

    // 2. Determine Horizontal Grid Coordinates (exact 2.0m snap grid + 16-dir support)
    let sx = rawPoint.x;
    let sz = rawPoint.z;
    const isNS = rot === 0 || rot === 8; // wall runs along X, sits on odd Z seam
    const isEW = rot === 4 || rot === 12; // wall runs along Z, sits on odd X seam

    switch (spec.snapKind) {
      case 'tile':
      case 'stairs':
        sx = Math.round(rawPoint.x / 2) * 2;
        sz = Math.round(rawPoint.z / 2) * 2;
        break;
      case 'half_tile':
        if (isNS) {
          sx = Math.round(rawPoint.x / 2) * 2;
          sz = Math.round((rawPoint.z - 0.5) * 1) + 0.5;
        } else if (isEW) {
          sx = Math.round((rawPoint.x - 0.5) * 1) + 0.5;
          sz = Math.round(rawPoint.z / 2) * 2;
        } else {
          sx = Math.round(rawPoint.x * 2) / 2;
          sz = Math.round(rawPoint.z * 2) / 2;
        }
        break;
      case 'wall':
      case 'beam':
        if (isNS) {
          sx = Math.round(rawPoint.x / 2) * 2;
          sz = Math.round((rawPoint.z - 1) / 2) * 2 + 1;
        } else if (isEW) {
          sx = Math.round((rawPoint.x - 1) / 2) * 2 + 1;
          sz = Math.round(rawPoint.z / 2) * 2;
        } else {
          // 22.5 deg / 45 deg diagonal placement snaps to 0.5m sub-grid
          sx = Math.round(rawPoint.x * 2) / 2;
          sz = Math.round(rawPoint.z * 2) / 2;
        }
        break;
      case 'corner':
        if (rot % 4 === 0) {
          // Sits directly OVER wall-to-wall joints at odd coordinates!
          sx = Math.round((rawPoint.x - 1) / 2) * 2 + 1;
          sz = Math.round((rawPoint.z - 1) / 2) * 2 + 1;
        } else {
          sx = Math.round(rawPoint.x * 2) / 2;
          sz = Math.round(rawPoint.z * 2) / 2;
        }
        break;
      case 'prop':
        sx = Math.round(rawPoint.x * 2) / 2;
        sz = Math.round(rawPoint.z * 2) / 2;
        break;
    }

    return { x: sx, y: finalY, z: sz };
  }

  private updateGhostFromPointer(force = false) {
    const now = performance.now();
    if (!force && now - this.lastRaycastMs < 24) return;
    this.lastRaycastMs = now;

    if (this.pointerNdc.x < -2) return;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    // Raycast placed pieces first for hover detection & surface snapping
    const visibleRoots: THREE.Object3D[] = [];
    for (const entry of this.placedMap.values()) {
      if (entry.group.visible) visibleRoots.push(entry.group);
    }
    const pieceHits = this.raycaster.intersectObjects(visibleRoots, true);
    let hitEntry: LivePieceEntry | null = null;
    let firstPieceHit: THREE.Intersection | null = null;

    if (pieceHits.length > 0) {
      firstPieceHit = pieceHits[0];
      const uid = firstPieceHit.object.userData.parentUid as string | undefined;
      if (uid) hitEntry = this.placedMap.get(uid) ?? null;
    }

    // Update hover highlight box (shows which piece right-click will remove)
    if (hitEntry) {
      this.hoveredPieceUid = hitEntry.data.uid;
      this.deleteBox.setFromObject(hitEntry.group);
      this.deleteBox.expandByScalar(0.03);
      this.deleteBoxHelper.visible = !this.selectedPieceId;
    } else {
      this.hoveredPieceUid = null;
      this.deleteBoxHelper.visible = false;
    }

    // If no build piece selected (Inspect mode), hide ghost
    if (!this.selectedPieceId || !this.ghostGroup || this.ghostPieceId !== this.selectedPieceId) {
      this.callbacks.onHoverInfoChange({
        hoveredPieceName: hitEntry ? PIECE_SPEC_MAP[hitEntry.data.pieceId].name : null,
        snapCoords: null,
      });
      return;
    }

    let rawPoint: THREE.Vector3 | null = null;
    let normalY = 1;

    if (this.elevationLock !== 'auto') {
      const planeY = BASE_DECK_Y + this.elevationLock * STORY_HEIGHT;
      _tempPlane.set(new THREE.Vector3(0, 1, 0), -planeY);
      if (this.raycaster.ray.intersectPlane(_tempPlane, _planeHit)) {
        rawPoint = _planeHit;
      }
    } else if (firstPieceHit) {
      rawPoint = firstPieceHit.point;
      if (firstPieceHit.face) {
        _normalMat.getNormalMatrix(firstPieceHit.object.matrixWorld);
        _worldNormal.copy(firstPieceHit.face.normal).applyMatrix3(_normalMat).normalize();
        normalY = _worldNormal.y;
      }
    } else {
      const groundHits = this.raycaster.intersectObject(this.buildGroundPlane, false);
      if (groundHits.length > 0) {
        rawPoint = groundHits[0].point;
      }
    }

    if (rawPoint && Math.abs(rawPoint.x) < 34 && Math.abs(rawPoint.z) < 34) {
      const snapped = this.computeSnappedTransform(
        this.selectedPieceId,
        rawPoint,
        normalY,
        this.elevationLock === 'auto' ? hitEntry : null
      );
      this.ghostGroup.position.set(snapped.x, snapped.y, snapped.z);
      this.ghostGroup.rotation.y = this.rotStep * ROT_STEP_RAD;
      this.ghostGroup.visible = true;

      this.snapRing.position.set(snapped.x, snapped.y + 0.03, snapped.z);
      this.snapRing.visible = true;

      this.lastGhostTransform = { x: snapped.x, y: snapped.y, z: snapped.z, valid: true };
      this.callbacks.onHoverInfoChange({
        hoveredPieceName: hitEntry ? PIECE_SPEC_MAP[hitEntry.data.pieceId].name : null,
        snapCoords: { x: snapped.x, y: snapped.y, z: snapped.z },
      });
    } else {
      this.ghostGroup.visible = false;
      this.snapRing.visible = false;
      this.lastGhostTransform.valid = false;
      this.callbacks.onHoverInfoChange({
        hoveredPieceName: hitEntry ? PIECE_SPEC_MAP[hitEntry.data.pieceId].name : null,
        snapCoords: null,
      });
    }
  }

  private placeCurrentGhost() {
    if (!this.selectedPieceId || !this.lastGhostTransform.valid) return;
    const { x, y, z } = this.lastGhostTransform;
    const spec = PIECE_SPEC_MAP[this.selectedPieceId];

    // If Hide Ribs & Trim is currently enabled and user places a trim piece, automatically reveal trim
    if (this.hideRibsAndTrim && spec.isTrim) {
      // keep user toggle intact but notify? No — better keep piece placed; it will show when untoggled
    }

    const mixedPack: EffectivePack =
      this.packMode === 'coastal'
        ? 'coastal'
        : this.packMode === 'frontier'
          ? 'frontier'
          : spec.category === 'walls' || spec.id === 'awning_louver'
            ? 'coastal'
            : 'frontier';

    const data: PlacedPieceData = {
      uid: `u_${this.userUidSeq++}`,
      pieceId: this.selectedPieceId,
      x: Math.round(x * 100) / 100,
      y: Math.round(y * 100) / 100,
      z: Math.round(z * 100) / 100,
      rotStep: this.rotStep,
      mixedPack,
    };
    this.addPieceInternal(data);
    this.callbacks.onPieceCountChange(this.placedMap.size);
    this.playSnapFeedback(true);
    this.updateGhostFromPointer(true);
  }

  private removeHoveredPiece() {
    this.updateGhostFromPointer(true);
    if (this.hoveredPieceUid) {
      if (this.removePieceInternal(this.hoveredPieceUid)) {
        this.playSnapFeedback(false);
        this.updateGhostFromPointer(true);
      }
    }
  }

  /** Subtle procedural Web Audio tactile click on snap-place / remove (zero external files) */
  private playSnapFeedback(isPlace: boolean) {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isPlace ? 320 : 210, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(isPlace ? 540 : 120, ctx.currentTime + 0.055);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.065);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.07);
      setTimeout(() => ctx.close(), 120);
    } catch {
      // Audio unavailable or blocked — silent fallback
    }
  }

  private updatePointerNdc(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private onPointerMove = (e: PointerEvent) => {
    this.updatePointerNdc(e);
    this.updateGhostFromPointer(false);
  };

  private onPointerDown = (e: PointerEvent) => {
    this.updatePointerNdc(e);
    this.pointerDownPos = { x: e.clientX, y: e.clientY, button: e.button };
  };

  private onPointerUp = (e: PointerEvent) => {
    const dist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    if (dist > 6) return; // Was an orbit/pan drag, not a click

    this.updatePointerNdc(e);
    if (e.button === 0 && this.selectedPieceId) {
      this.updateGhostFromPointer(true);
      this.placeCurrentGhost();
    } else if (e.button === 2) {
      this.removeHoveredPiece();
    }
  };

  private onPointerLeave = () => {
    this.pointerNdc.set(-99, -99);
    if (this.ghostGroup) this.ghostGroup.visible = false;
    this.snapRing.visible = false;
    this.deleteBoxHelper.visible = false;
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handleResize = () => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    if (this.lowRes480p) {
      // Authentic PS2 / Dreamcast 480p internal framebuffer upscaled cleanly via CSS pixelated
      const targetH = 480;
      const targetW = Math.max(320, Math.round(targetH * aspect));
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(targetW, targetH, false);
    } else {
      this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      this.renderer.setSize(w, h, false);
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private bindEvents() {
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointerleave', this.onPointerLeave);
    canvas.addEventListener('contextmenu', this.onContextMenu);
    canvas.addEventListener('webglcontextlost', this.onContextLost, false);
    window.addEventListener('resize', this.handleResize);
  }

  private afterDraw(cb: () => void) {
    if (this.disposed) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.timerId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.timerId = window.setTimeout(cb, 80);
        }
      };
      this.timerId = window.setTimeout(poll, 5);
    } else {
      this.timerId = window.setTimeout(cb, 80);
    }
  }

  private tick = () => {
    if (this.disposed) return;
    const dt = Math.min(this.clock.getDelta(), 0.1);
    const elapsed = this.clock.getElapsedTime();

    // Smooth camera preset transition (exponential damping)
    if (this.camGoalPos && this.camGoalTarget) {
      const lambda = 5.5;
      _vec3A.copy(this.camera.position);
      _vec3B.copy(this.controls.target);
      this.camera.position.set(
        THREE.MathUtils.damp(_vec3A.x, this.camGoalPos.x, lambda, dt),
        THREE.MathUtils.damp(_vec3A.y, this.camGoalPos.y, lambda, dt),
        THREE.MathUtils.damp(_vec3A.z, this.camGoalPos.z, lambda, dt)
      );
      this.controls.target.set(
        THREE.MathUtils.damp(_vec3B.x, this.camGoalTarget.x, lambda, dt),
        THREE.MathUtils.damp(_vec3B.y, this.camGoalTarget.y, lambda, dt),
        THREE.MathUtils.damp(_vec3B.z, this.camGoalTarget.z, lambda, dt)
      );
      if (
        this.camera.position.distanceTo(this.camGoalPos) < 0.05 &&
        this.controls.target.distanceTo(this.camGoalTarget) < 0.05
      ) {
        this.camGoalPos = null;
        this.camGoalTarget = null;
      }
    }

    // Gentle landing pad beacon breath (warm PSO beacon rhythm)
    const pulse = 0.72 + Math.sin(elapsed * 2.2) * 0.28;
    this.lib.packs.frontier.beaconLens.emissiveIntensity = 0.7 + pulse * 0.55;
    this.lib.packs.coastal.beaconLens.emissiveIntensity = 0.65 + pulse * 0.5;

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private startLoop() {
    this.clock.start();
    if (this.isSoftwareGl) {
      this.tick();
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.timerId);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointermove', this.onPointerMove);
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('pointerup', this.onPointerUp);
    canvas.removeEventListener('pointerleave', this.onPointerLeave);
    canvas.removeEventListener('contextmenu', this.onContextMenu);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
    window.removeEventListener('resize', this.handleResize);

    this.clearAllPieces();
    if (this.ghostGroup) {
      disposePieceGroupGeometries(this.ghostGroup);
    }
    this.envRoot.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.snapRing.geometry.dispose();
    (this.snapRing.material as THREE.Material).dispose();
    this.envRT?.dispose();
    this.lib.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
