import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AREA_MAP, BOSSES } from '../content/areas';
import { ELEMENTS } from '../content/elements';
import {
  ActiveSceneMode,
  AnimationQuality,
  CombatSnapshot,
  CombatVfxEvent,
  ElementId,
  FamiliarState,
  GameShellState,
  HazardZone,
  HubPanelId,
} from '../core/types';
import { createSkyDomeTexture } from './materials';
import {
  BossRig,
  DungeonEnemyRig,
  DungeonWorldRig,
  LootDropRig,
  MageRig,
  SanctumWorldRig,
  buildArenaWorld,
  buildBossMesh,
  buildDungeonEnemyRig,
  buildDungeonFloorWorld,
  buildLootDropRig,
  buildMageMesh,
  buildSanctumWorld,
  buildTargetReticleMesh,
  buildThermalCoreMesh,
} from './meshes';
import {
  disposeDungeonEnemyRig,
  disposeBossRig,
  preloadDungeonEnemyAssets,
  upgradeArenaPylonsFromGlb,
  upgradeBossFromGlb,
  upgradeDungeonEnemyFromGlb,
  upgradeMageFromGlb,
  upgradeSanctumFromGlb,
  upgradeThermalCoreFromGlb,
} from './assetLoader';
import { SpellVfxSystem } from './vfx';
import { animateLootPickup, disposeLootRig, updateLootRig, upgradeLootArt } from './lootVisuals';
import { DungeonScenery } from './dungeonScenery';
import { BiomeObjectVisuals } from './biomeObjectVisuals';
import { arenaBossVisualState } from './bossAnimation';

export interface FloatingCallout {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  isBig?: boolean;
}

export interface ViewportCallbacks {
  onHubStructureClick: (panel: HubPanelId) => void;
  onHubHoverLabel: (label: string | null) => void;
  onFloatingCallout: (callout: FloatingCallout) => void;
}

interface CameraPreset {
  label: string;
  azimuth: number;
  polar: number;
  distance: number;
  targetY: number;
}

const SANCTUM_PRESETS: CameraPreset[] = [
  { label: 'Toàn Cảnh', azimuth: 0, polar: 0.92, distance: 23.5, targetY: 1.1 },
  { label: 'Cận Cảnh', azimuth: 0.42, polar: 1.08, distance: 14.5, targetY: 1.9 },
  { label: 'Góc Cao', azimuth: -0.35, polar: 0.56, distance: 26.0, targetY: 0.6 },
];

const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();
const _moteDummy = new THREE.Object3D();

/**
 * Isolated Three.js WebGL Viewport Engine.
 * Features Studio 3-point lighting + RoomEnvironment IBL, procedural nebula sky dome,
 * interactive damped pointer/touch Orbit & Pinch-Zoom in Sanctum & Lab,
 * responsive portrait FOV adaptation for mobile viewports, and Software-WebGL afterDraw pacing.
 */
export class GameViewportEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;

  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private accentLight: THREE.PointLight;
  private skyDome: THREE.Mesh;
  private skyMat: THREE.MeshBasicMaterial;
  private skyTexCache: Map<string, THREE.CanvasTexture> = new Map();

  private sanctumGroup: SanctumWorldRig;
  private arenaGroup: THREE.Group | null = null;
  private currentArenaAreaId: string | null = null;
  private dungeonWorldRig: DungeonWorldRig | null = null;
  private dungeonScenery: DungeonScenery | null = null;
  private currentDungeonKey: string | null = null;
  private dungeonEnemyRigs: Map<string, DungeonEnemyRig> = new Map();
  private lootDropRigs: Map<string, LootDropRig> = new Map();
  private dungeonEventMeshes: Map<string, THREE.Group> = new Map();
  private readonly biomeVisuals = new BiomeObjectVisuals();
  private targetReticle: THREE.Group;
  private followCamLookAt = new THREE.Vector3(0, 1.4, 20);
  private mageRig: MageRig;
  private readonly familiarMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.26, 0),
    new THREE.MeshStandardMaterial({ roughness: 0.23, metalness: 0.3, emissiveIntensity: 0.48 }),
  );
  private sanctumFamiliar: FamiliarState | null = null;
  private bossRig: BossRig | null = null;
  private currentBossKey: string | null = null;
  private coreMeshes: Map<string, THREE.Group> = new Map();
  private vfx: SpellVfxSystem;

  private raycaster = new THREE.Raycaster();
  private lastRaycastMs = 0;

  private shellState: GameShellState = 'title';
  private sceneMode: ActiveSceneMode = 'sanctum';
  private labTimeScale = 1.0;

  // Interactive damped orbit camera state (Sanctum & Lab)
  private orbitPresetIdx = 0;
  private orbitAzimuth = 0;
  private orbitPolar = 0.92;
  private orbitDistance = 23.5;
  private orbitTargetY = 1.1;
  private desiredAzimuth = 0;
  private desiredPolar = 0.92;
  private desiredDistance = 23.5;
  private desiredTargetY = 1.1;

  // Pointer/Touch gesture tracking (single-finger orbit + two-finger pinch zoom)
  private activePointers: Map<number, { x: number; y: number }> = new Map();
  private dragStartPos = { x: 0, y: 0 };
  private dragMoved = false;
  private prevPinchDist = 0;

  // Juice state
  private trauma = 0;
  private screenShakeEnabled = true;
  private bossHitFlash = 0;
  private mageSquashY = 1.0;
  private prevMageX = 0;
  private prevMageZ = 0;
  private mageWalkDist = 0;
  private elapsed = 0;
  private nextCalloutId = 1;

  private lastTelegraphId: string | null = null;
  private lastOutcome: 'ongoing' | 'victory' | 'defeat' = 'ongoing';

  // Frame loop handles
  private frameId = 0;
  private destroyed = false;
  private lastTimeMs = performance.now();
  private resizeObserver: ResizeObserver;
  private callbacks: ViewportCallbacks;
  private stepCallback: (dt: number) => { snapshot: CombatSnapshot | null; vfxEvents: CombatVfxEvent[] };

  constructor(
    container: HTMLElement,
    callbacks: ViewportCallbacks,
    stepCallback: (dt: number) => { snapshot: CombatSnapshot | null; vfxEvents: CombatVfxEvent[] },
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.stepCallback = stepCallback;

    // 1. Detect software WebGL via renderer string (never userAgent)
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Modern Three.js r160+ PBR Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 0.65 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    const width = Math.max(320, container.clientWidth || window.innerWidth);
    const height = Math.max(240, container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // 3. Scene, Procedural Sky Dome, Camera, RoomEnvironment IBL
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#192847');
    this.scene.fog = new THREE.FogExp2('#192847', 0.015);

    this.skyMat = new THREE.MeshBasicMaterial({
      map: this.getSkyTexture('sanctum', '#0b132b', '#1b2d56', '#334d7d'),
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(115, 24, 16), this.skyMat);
    this.scene.add(this.skyDome);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect = width / height;
    this.camera = new THREE.PerspectiveCamera(this.computeResponsiveFov(aspect), aspect, 0.2, 180);
    this.camera.position.set(16, 11.2, 17);
    this.camera.lookAt(-4.2, 2.0, 0);

    // 4. Studio 3-Point Lighting (Warm Key + Cool Hemisphere Fill + Crisp Back Rim + Dynamic Accent)
    this.hemiLight = new THREE.HemisphereLight(0x98ccff, 0x262040, 0.88);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffe7c2, 1.9);
    this.keyLight.position.set(14, 24, 13);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.left = -16;
    this.keyLight.shadow.camera.right = 16;
    this.keyLight.shadow.camera.top = 16;
    this.keyLight.shadow.camera.bottom = -16;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 56;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x7cc8ff, 0.72);
    this.rimLight.position.set(-14, 12, -16);
    this.scene.add(this.rimLight);

    this.accentLight = new THREE.PointLight(0x67e8f9, 2.8, 28, 1.4);
    this.accentLight.position.set(0, 4.4, 0);
    this.scene.add(this.accentLight);

    // 5. Build Sanctum Hub, Mage, and VFX system (procedural instant boot + Blender GLB upgrade)
    this.sanctumGroup = buildSanctumWorld(this.maxAnisotropy, this.isSoftwareGl);
    this.scene.add(this.sanctumGroup.root);
    void upgradeSanctumFromGlb(this.sanctumGroup);

    this.mageRig = buildMageMesh(this.isSoftwareGl);
    this.mageRig.root.position.set(0, 0, 3.6);
    this.mageRig.root.rotation.y = Math.PI;
    this.scene.add(this.mageRig.root);
    this.familiarMesh.visible = false;
    this.scene.add(this.familiarMesh);
    void upgradeMageFromGlb(this.mageRig);

    this.vfx = new SpellVfxSystem(this.maxAnisotropy);
    this.scene.add(this.vfx.root);

    this.targetReticle = buildTargetReticleMesh();
    this.scene.add(this.targetReticle);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // 6. Pointer & Touch Interaction (Orbit, Pinch-Zoom, Click-vs-Drag Structure Picking)
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointercancel', this.handlePointerUp);
    dom.addEventListener('wheel', this.handleWheel, { passive: false });
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);

    // 7. Responsive ResizeObserver
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // Start paced render loop
    this.tick();
  }

  private computeResponsiveFov(aspect: number): number {
    // Widen vertical FOV cleanly on portrait phones (e.g. 390x844) so island & arena stay framed
    if (aspect < 0.75) return 58;
    if (aspect < 1.0) return 52;
    return 44;
  }

  private getSkyTexture(key: string, zenith: string, horizon: string, glow: string): THREE.CanvasTexture {
    const existing = this.skyTexCache.get(key);
    if (existing) return existing;
    const tex = createSkyDomeTexture(zenith, horizon, glow);
    this.skyTexCache.set(key, tex);
    return tex;
  }

  public setShellState(state: GameShellState) {
    this.shellState = state;
  }

  public setAnimationQuality(quality: AnimationQuality) {
    this.vfx.quality = quality;
    if (this.isSoftwareGl) return;

    // Quality presets also drive resolution & shadows — the main GPU/battery cost on phones
    const dpr = window.devicePixelRatio || 1;
    const pixelRatio = quality === 'performance' ? 1 : quality === 'balanced' ? Math.min(dpr, 1.5) : Math.min(dpr, 2);
    const shadows = quality !== 'performance';
    if (this.renderer.getPixelRatio() !== pixelRatio) {
      this.renderer.setPixelRatio(pixelRatio);
      this.handleResize();
    }
    if (this.renderer.shadowMap.enabled !== shadows) {
      this.renderer.shadowMap.enabled = shadows;
      this.keyLight.castShadow = shadows;
      // Materials must recompile when the shadow map is toggled
      this.scene.traverse((obj) => {
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) mat.forEach((m) => (m.needsUpdate = true));
        else if (mat) mat.needsUpdate = true;
      });
    }
  }

  public setLabTimeScale(scale: number) {
    this.labTimeScale = scale;
  }

  public setScreenShakeEnabled(enabled: boolean) {
    this.screenShakeEnabled = enabled;
    if (!enabled) this.trauma = 0;
  }

  public cycleCameraPreset(): string {
    if (this.sceneMode === 'lab') {
      this.desiredAzimuth = (this.desiredAzimuth + Math.PI / 3) % (Math.PI * 2);
      this.desiredPolar = 0.96;
      this.desiredDistance = 14.5;
      this.desiredTargetY = 1.5;
      return 'Xoay Phòng Thí Nghiệm';
    }
    this.orbitPresetIdx = (this.orbitPresetIdx + 1) % SANCTUM_PRESETS.length;
    const preset = SANCTUM_PRESETS[this.orbitPresetIdx];
    this.desiredAzimuth = preset.azimuth;
    this.desiredPolar = preset.polar;
    this.desiredDistance = preset.distance;
    this.desiredTargetY = preset.targetY;
    return preset.label;
  }

  public resetCameraView() {
    this.orbitPresetIdx = 0;
    const preset = SANCTUM_PRESETS[0];
    this.desiredAzimuth = preset.azimuth;
    this.desiredPolar = preset.polar;
    this.desiredDistance = preset.distance;
    this.desiredTargetY = preset.targetY;
  }

  public setSceneMode(mode: ActiveSceneMode, areaId?: string, bossId?: string, isDungeon = false) {
    this.dungeonScenery?.dispose();
    this.dungeonScenery = null;
    this.dungeonWorldRig?.dispose();
    this.dungeonWorldRig = null;
    this.sceneMode = mode;
    this.vfx.clearAll();
    this.clearCoreMeshes();
    this.clearDungeonRuntimeMeshes();
    this.activePointers.clear();

    if (mode === 'sanctum' || mode === 'lab') {
      this.sanctumGroup.root.visible = true;
      if (this.arenaGroup) this.arenaGroup.visible = false;
      this.currentDungeonKey = '';
      if (this.bossRig) this.bossRig.root.visible = false;
      this.targetReticle.visible = false;
      this.mageRig.root.visible = mode === 'sanctum';
      this.mageRig.root.position.set(0, 0, 3.6);
      this.mageRig.root.rotation.y = Math.PI;
      this.mageRig.animator?.playLoop('Idle', 0.25);
      this.lastTelegraphId = null;
      this.lastOutcome = 'ongoing';

      if (mode === 'lab') {
        this.desiredAzimuth = 0;
        this.desiredPolar = 0.98;
        this.desiredDistance = 14.5;
        this.desiredTargetY = 1.5;
        this.scene.background = new THREE.Color('#131d38');
        this.scene.fog = new THREE.FogExp2('#131d38', 0.015);
        this.skyMat.map = this.getSkyTexture('lab', '#080e24', '#131d38', '#1d3c4e');
        this.skyMat.needsUpdate = true;
        this.accentLight.color.setHex(0x4ade80);
      } else {
        this.resetCameraView();
        this.scene.background = new THREE.Color('#192a4d');
        this.scene.fog = new THREE.FogExp2('#192a4d', 0.014);
        this.skyMat.map = this.getSkyTexture('sanctum', '#0b132b', '#1b2d56', '#334d7d');
        this.skyMat.needsUpdate = true;
        this.accentLight.color.setHex(0x67e8f9);
      }
      this.accentLight.position.set(0, 4.4, 0);
    } else if (mode === 'combat') {
      this.sanctumGroup.root.visible = false;
      this.mageRig.root.visible = true;

      const area = AREA_MAP[areaId ?? 'origin_plains'] ?? AREA_MAP['origin_plains'];

      if (isDungeon) {
        preloadDungeonEnemyAssets();
        if (this.arenaGroup) this.arenaGroup.visible = false;
        if (this.bossRig) this.bossRig.root.visible = false;
        this.currentDungeonKey = '';
        this.applyBiomeAtmosphere(area.id);
        return;
      }

      const boss = BOSSES[bossId ?? area.bossId] ?? BOSSES['boss_aetherion'];

      if (this.currentArenaAreaId !== area.id) {
        if (this.arenaGroup) {
          this.scene.remove(this.arenaGroup);
        }
        this.arenaGroup = buildArenaWorld(area, this.maxAnisotropy, this.isSoftwareGl);
        this.scene.add(this.arenaGroup);
        void upgradeArenaPylonsFromGlb(this.arenaGroup, area.accentColorHex);
        this.currentArenaAreaId = area.id;
      }
      if (this.arenaGroup) this.arenaGroup.visible = true;

      const bossKey = `${boss.id}_${boss.element}`;
      if (this.currentBossKey !== bossKey || this.bossRig?.visualAnimator?.currentName === 'Death') {
        if (this.bossRig) disposeBossRig(this.bossRig);
        this.bossRig = buildBossMesh(boss.archetype, boss.element, this.maxAnisotropy, this.isSoftwareGl);
        this.scene.add(this.bossRig.root);
        void upgradeBossFromGlb(this.bossRig, boss.id, boss.archetype, boss.element);
        this.currentBossKey = bossKey;
      }
      if (this.bossRig) {
        this.bossRig.root.visible = true;
        this.bossRig.root.position.set(0, 0, -4.2);
      }

      const zenith = new THREE.Color(area.skyFogHex).multiplyScalar(0.55).getStyle();
      const glow = new THREE.Color(area.skyFogHex).lerp(new THREE.Color(area.accentColorHex), 0.32).getStyle();
      this.scene.background = new THREE.Color(area.skyFogHex);
      this.scene.fog = new THREE.FogExp2(area.skyFogHex, 0.016);
      this.skyMat.map = this.getSkyTexture(`area_${area.id}`, zenith, area.skyFogHex, glow);
      this.skyMat.needsUpdate = true;
      this.accentLight.color.set(area.accentColorHex);
      this.accentLight.position.set(0, 5.4, -3.5);
    }
  }

  public triggerLabCollisionVfx(elements: ElementId[], isTri: boolean) {
    this.vfx.triggerLabCollision(elements, isTri);
    this.trauma = Math.min(1, this.trauma + (isTri ? 0.65 : 0.35));
  }

  public triggerFreeCastVfx(
    element: ElementId,
    tier: 'basic' | 'intermediate' | 'supreme',
    projectileCount: number,
  ) {
    this.vfx.triggerFreeCast(element, tier, projectileCount);
    this.trauma = Math.min(1, this.trauma + (tier === 'supreme' ? 0.45 : 0.2));
  }

  private clearCoreMeshes() {
    for (const mesh of this.coreMeshes.values()) {
      this.scene.remove(mesh);
    }
    this.coreMeshes.clear();
  }

  private clearDungeonRuntimeMeshes() {
    this.biomeVisuals.clear();
    for (const rig of this.dungeonEnemyRigs.values()) {
      disposeDungeonEnemyRig(rig);
    }
    this.dungeonEnemyRigs.clear();
    for (const drop of this.lootDropRigs.values()) {
      disposeLootRig(drop);
    }
    this.lootDropRigs.clear();
    for (const evMesh of this.dungeonEventMeshes.values()) {
      this.scene.remove(evMesh);
    }
    this.dungeonEventMeshes.clear();
    this.targetReticle.visible = false;
  }

  private applyBiomeAtmosphere(areaId: string) {
    const area = AREA_MAP[areaId] ?? AREA_MAP['origin_plains'];
    const dungeonVoid = new THREE.Color('#0c1220').lerp(new THREE.Color(area.skyFogHex), 0.18);
    const dungeonVoidHex = `#${dungeonVoid.getHexString()}`;
    const zenith = new THREE.Color('#060912').getStyle();
    const glow = dungeonVoid.clone().lerp(new THREE.Color(area.accentColorHex), 0.22).getStyle();
    this.scene.background = dungeonVoid;
    this.scene.fog = new THREE.FogExp2(dungeonVoidHex, 0.0145);
    this.skyMat.map = this.getSkyTexture(`dungeon_${area.id}`, zenith, dungeonVoidHex, glow);
    this.skyMat.needsUpdate = true;
    this.accentLight.color.set(area.accentColorHex);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleContextRestored = () => {
    this.handleResize();
  };

  private handleResize() {
    if (this.destroyed) return;
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);
    const aspect = width / height;
    this.camera.aspect = aspect;
    this.camera.fov = this.computeResponsiveFov(aspect);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.render(this.scene, this.camera);
  }

  private isOrbitAllowed(): boolean {
    return this.shellState === 'playing' && (this.sceneMode === 'sanctum' || this.sceneMode === 'lab');
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (!this.isOrbitAllowed()) return;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.activePointers.size === 1) {
      this.dragStartPos = { x: e.clientX, y: e.clientY };
      this.dragMoved = false;
    } else if (this.activePointers.size === 2) {
      this.dragMoved = true;
      const pts = Array.from(this.activePointers.values());
      this.prevPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.isOrbitAllowed()) {
      this.renderer.domElement.style.cursor = 'default';
      return;
    }

    if (this.activePointers.has(e.pointerId)) {
      const prev = this.activePointers.get(e.pointerId)!;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 1) {
        if (
          Math.hypot(e.clientX - this.dragStartPos.x, e.clientY - this.dragStartPos.y) > 8
        ) {
          this.dragMoved = true;
        }
        if (this.dragMoved) {
          this.desiredAzimuth -= dx * 0.0075;
          this.desiredPolar = THREE.MathUtils.clamp(this.desiredPolar - dy * 0.0055, 0.36, 1.18);
          this.callbacks.onHubHoverLabel(null);
          return;
        }
      } else if (this.activePointers.size === 2) {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (this.prevPinchDist > 0) {
          const delta = this.prevPinchDist - dist;
          const minD = this.sceneMode === 'lab' ? 8.5 : 12.5;
          const maxD = this.sceneMode === 'lab' ? 20 : 30;
          this.desiredDistance = THREE.MathUtils.clamp(this.desiredDistance + delta * 0.04, minD, maxD);
        }
        this.prevPinchDist = dist;
        return;
      }
    }

    // Hover raycast for desktop pointer over Sanctum Hub structures
    if (this.sceneMode !== 'sanctum' || e.pointerType === 'touch') return;
    const now = performance.now();
    if (now - this.lastRaycastMs < 55) return;
    this.lastRaycastMs = now;

    const rect = this.renderer.domElement.getBoundingClientRect();
    _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(_rayMouse, this.camera);
    const hits = this.raycaster.intersectObjects(this.sanctumGroup.interactables, false);
    if (hits.length > 0) {
      this.renderer.domElement.style.cursor = 'pointer';
      this.callbacks.onHubHoverLabel(hits[0].object.userData.label ?? null);
    } else {
      this.renderer.domElement.style.cursor = 'grab';
      this.callbacks.onHubHoverLabel(null);
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    const wasTracked = this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) this.prevPinchDist = 0;

    // Trigger structure click only if this was a clean tap/click (not an orbit drag)
    if (wasTracked && !this.dragMoved && this.shellState === 'playing' && this.sceneMode === 'sanctum') {
      const rect = this.renderer.domElement.getBoundingClientRect();
      _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(_rayMouse, this.camera);
      const hits = this.raycaster.intersectObjects(this.sanctumGroup.interactables, false);
      if (hits.length > 0) {
        const panelId = hits[0].object.userData.panelId as HubPanelId | undefined;
        if (panelId) this.callbacks.onHubStructureClick(panelId);
      }
    }
  };

  private handleWheel = (e: WheelEvent) => {
    if (!this.isOrbitAllowed()) return;
    e.preventDefault();
    const minD = this.sceneMode === 'lab' ? 8.5 : 12.5;
    const maxD = this.sceneMode === 'lab' ? 20 : 30;
    this.desiredDistance = THREE.MathUtils.clamp(this.desiredDistance + e.deltaY * 0.015, minD, maxD);
  };

  private emitProjectedCallout(wx: number, wy: number, wz: number, text: string, color: string, isBig = false) {
    _projVec.set(wx, wy, wz);
    _projVec.project(this.camera);
    if (_projVec.z < -1 || _projVec.z > 1) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const sx = ((_projVec.x + 1) * 0.5) * rect.width;
    const sy = ((-_projVec.y + 1) * 0.5) * rect.height;
    this.callbacks.onFloatingCallout({
      id: this.nextCalloutId++,
      x: sx,
      y: sy,
      text,
      color,
      isBig,
    });
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 24);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.destroyed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimeMs) / 1000;
    this.lastTimeMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.updateFrame(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public setSanctumFamiliar(familiar: FamiliarState | null): void {
    this.sanctumFamiliar = familiar?.enabled ? { ...familiar } : null;
  }

  private updateFamiliarVisual(dt: number, snapshot: CombatSnapshot | null): void {
    const familiar = this.sceneMode === 'combat' ? snapshot?.familiarPos :
      this.sceneMode === 'sanctum' ? this.sanctumFamiliar : null;
    this.familiarMesh.visible = Boolean(familiar && this.mageRig.root.visible && this.shellState !== 'title');
    if (!familiar || !this.familiarMesh.visible) return;
    const angle = this.elapsed * 2;
    const x = 'x' in familiar ? familiar.x : this.mageRig.root.position.x + Math.cos(angle) * 1.25;
    const z = 'z' in familiar ? familiar.z : this.mageRig.root.position.z + Math.sin(angle) * 1.25;
    this.familiarMesh.position.set(x, 1.55 + Math.sin(this.elapsed * 3.2) * 0.18, z);
    this.familiarMesh.rotation.set(0.4, this.familiarMesh.rotation.y + dt * 3, 0.2);
    this.familiarMesh.scale.setScalar(1 + (familiar.level - 1) * 0.034);
    this.familiarMesh.material.color.set(ELEMENTS[familiar.element].colorHex);
    this.familiarMesh.material.emissive.copy(this.familiarMesh.material.color);
  }

  private updateFrame(dt: number) {
    const simTimeDt = this.sceneMode === 'lab' ? dt * this.labTimeScale : dt;
    this.elapsed += dt;
    this.skyDome.rotation.y += dt * 0.014;

    // 1. Animate Sanctum Hub ambient motion & rising arcane motes (zero GC)
    if (this.sanctumGroup.root.visible) {
      if (this.sanctumGroup.mixers) {
        for (const m of this.sanctumGroup.mixers) {
          m.update(dt);
        }
      }
      const nexusBaseY = (this.sanctumGroup.nexusCrystal.userData.baseY as number | undefined) ?? 3.65;
      this.sanctumGroup.nexusCrystal.rotation.y += dt * 0.72;
      this.sanctumGroup.nexusCrystal.position.y = nexusBaseY + Math.sin(this.elapsed * 2.1) * 0.22;
      this.sanctumGroup.nexusRings[0].rotation.z += dt * 0.65;
      this.sanctumGroup.nexusRings[1].rotation.y -= dt * 0.52;
      this.sanctumGroup.portalVortex.rotation.z -= dt * 1.15;
      if (!this.sanctumGroup.labRings[0].userData.isRigDriven) {
        this.sanctumGroup.labRings[0].rotation.y += dt * 0.9;
        this.sanctumGroup.labRings[1].rotation.z -= dt * 0.75;
        if (this.sanctumGroup.labRings[2]) this.sanctumGroup.labRings[2].rotation.x += dt * 0.6;
      }
      if (!this.sanctumGroup.relicCrystal.userData.isRigDriven) {
        const relicBaseY = (this.sanctumGroup.relicCrystal.userData.baseY as number | undefined) ?? 2.65;
        this.sanctumGroup.relicCrystal.rotation.y -= dt * 1.1;
        this.sanctumGroup.relicCrystal.position.y = relicBaseY + Math.sin(this.elapsed * 2.6) * 0.16;
      }
      if (!this.sanctumGroup.forgeFlame.userData.isRigDriven) {
        this.sanctumGroup.forgeFlame.rotation.y += dt * 2.4;
        const flamePulse = 0.92 + Math.sin(this.elapsed * 5.2) * 0.12;
        this.sanctumGroup.forgeFlame.scale.set(flamePulse, flamePulse * 1.25, flamePulse);
      }
      this.sanctumGroup.floatingBooks.forEach((b, i) => {
        if (b.userData.isRigDriven) return;
        const bookBaseY = (b.userData.baseY as number | undefined) ?? 2.7 + (i % 2) * 0.4;
        b.position.y = bookBaseY + Math.sin(this.elapsed * 2.2 + i) * 0.18;
        b.rotation.y += dt * 0.85;
      });

      const motes = this.sanctumGroup.moteBase;
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        const y = ((m.y + this.elapsed * m.speed) % 6.8) + 0.5;
        const drift = Math.sin(this.elapsed * 1.3 + m.phase) * 0.35;
        _moteDummy.position.set(m.x + drift, y, m.z + Math.cos(this.elapsed * 1.1 + m.phase) * 0.35);
        _moteDummy.rotation.set(this.elapsed + m.phase, this.elapsed * 1.4, 0);
        const fade = Math.sin(((y - 0.5) / 6.8) * Math.PI);
        _moteDummy.scale.setScalar(Math.max(0.05, m.scale * fade));
        _moteDummy.updateMatrix();
        this.sanctumGroup.ambientMotes.setMatrixAt(i, _moteDummy.matrix);
      }
      this.sanctumGroup.ambientMotes.instanceMatrix.needsUpdate = true;
    }

    // 2. Step Combat Simulation when active
    const { snapshot, vfxEvents } = this.stepCallback(dt);
    this.updateFamiliarVisual(dt, snapshot);

    for (const ev of vfxEvents) {
      this.vfx.handleCombatEvent(ev);
      if (ev.type === 'spell_cast') {
        this.mageRig.setStaffElement(ev.element);
        this.mageSquashY = 1.16;
        this.mageRig.animator?.playOnce(ev.tier === 'supreme' ? 'CastLong' : 'Cast', 'Idle', 0.1);
      } else if (ev.type === 'omega_cast') {
        this.trauma = Math.min(1, this.trauma + 0.32);
        this.emitProjectedCallout(ev.fromX ?? 0, 2.9, ev.fromZ ?? 0, ev.label ?? '✦ OMEGA!', '#fde047', true);
      } else if (ev.type === 'spell_hit' && ev.damage) {
        this.bossHitFlash = 0.065;
        if (ev.isCrit) this.trauma = Math.min(1, this.trauma + 0.28);
        this.emitProjectedCallout(
          (ev.toX ?? 0) + (Math.random() - 0.5) * 1.4,
          3.2,
          ev.toZ ?? -4.2,
          ev.isCrit ? `${ev.damage}!` : `${ev.damage}`,
          ev.isCrit ? '#fde047' : ev.colorHex ?? '#ffffff',
          Boolean(ev.isCrit),
        );
      } else if (ev.type === 'reaction' || ev.type === 'tri_reaction' || ev.type === 'ultimate') {
        this.bossHitFlash = 0.1;
        if (ev.type === 'ultimate') {
          this.mageRig.animator?.playOnce('CastLong', 'Idle', 0.1);
        } else {
          this.bossRig?.animator?.playOnce('Hit', 'Idle', 0.1);
        }
        this.trauma = Math.min(1, this.trauma + (ev.type === 'reaction' ? 0.35 : 0.72));
        this.emitProjectedCallout(
          ev.toX ?? 0,
          4.2,
          ev.toZ ?? -4.2,
          ev.label ?? 'PHẢN ỨNG!',
          ev.colorHex ?? '#fde047',
          true,
        );
      } else if (ev.type === 'player_hurt' && ev.damage) {
        this.trauma = Math.min(1, this.trauma + 0.42);
        this.mageSquashY = 0.78;
        this.mageRig.animator?.playOnce('Hit', 'Idle', 0.08);
        this.emitProjectedCallout(
          ev.toX ?? 0,
          2.2,
          ev.toZ ?? 4.5,
          `-${ev.damage}`,
          '#fb7185',
          false,
        );
      } else if (ev.type === 'player_dodge') {
        this.mageSquashY = 0.84;
        this.mageRig.animator?.playOnce('Dodge', 'Idle', 0.08);
      } else if (ev.type === 'perfect_dodge') {
        this.trauma = Math.min(1, this.trauma + 0.24);
        this.mageSquashY = 1.18;
        this.emitProjectedCallout(
          ev.toX ?? 0,
          2.6,
          ev.toZ ?? 0,
          ev.label ?? 'NÉ HOÀN HẢO!',
          ev.colorHex ?? '#34d399',
          true,
        );
      } else if (ev.type === 'phase_shift' || ev.type === 'core_break') {
        this.trauma = Math.min(1, this.trauma + 0.55);
        this.bossRig?.animator?.playOnce(ev.type === 'phase_shift' ? 'Attack' : 'Hit', 'Idle', 0.12);
        if (ev.label) {
          this.emitProjectedCallout(ev.toX ?? 0, 4.3, ev.toZ ?? -4.2, ev.label, ev.colorHex ?? '#fde047', true);
        }
      } else if (ev.type === 'field_reaction') {
        this.trauma = Math.min(1, this.trauma + 0.34);
        if (ev.label) {
          this.emitProjectedCallout(ev.toX ?? 0, 3.2, ev.toZ ?? -2.5, ev.label, ev.colorHex ?? '#38bdf8', true);
        }
      } else if (ev.type === 'stagger_break') {
        this.trauma = Math.min(1, this.trauma + 0.62);
        this.bossRig?.animator?.playOnce('Hit', 'Idle', 0.12);
        this.emitProjectedCallout(
          ev.toX ?? 0,
          4.5,
          ev.toZ ?? -4.2,
          ev.label ?? 'PHÁ THẾ!',
          ev.colorHex ?? '#fde047',
          true,
        );
      } else if (ev.type === 'punish_burst') {
        this.trauma = Math.min(1, this.trauma + 0.72);
        this.bossRig?.animator?.playOnce('Hit', 'Idle', 0.1);
        this.emitProjectedCallout(
          ev.toX ?? 0,
          4.9,
          ev.toZ ?? -4.2,
          ev.label ?? 'TRỪNG PHẠT!',
          ev.colorHex ?? '#f43f5e',
          true,
        );
      } else if (ev.type === 'level_up') {
        this.trauma = Math.min(1, this.trauma + 0.5);
        this.emitProjectedCallout(
          ev.toX ?? 0,
          3.4,
          ev.toZ ?? 0,
          ev.label ?? 'LÊN CẤP!',
          '#fde047',
          true,
        );
      } else if (ev.type === 'loot_pickup' && ev.label) {
        this.emitProjectedCallout(
          ev.toX ?? 0,
          2.6,
          ev.toZ ?? 0,
          ev.label,
          ev.colorHex ?? '#38bdf8',
          false,
        );
      }
    }

    // 3. Update Mage & Boss / Wide Dungeon Enemies from live Combat Snapshot
    if (this.sceneMode === 'combat' && snapshot) {
      const isDungeon = Boolean(snapshot.dungeon);

      if (isDungeon && snapshot.dungeon) {
        if (this.arenaGroup) this.arenaGroup.visible = false;
        if (this.bossRig) this.bossRig.root.visible = false;

        const dSnap = snapshot.dungeon;
        const floorKey = `f${dSnap.floor}_${dSnap.areaId}`;
        if (this.currentDungeonKey !== floorKey) {
          this.dungeonWorldRig?.dispose();
          this.dungeonScenery?.dispose();
          this.clearDungeonRuntimeMeshes();
          const area = AREA_MAP[dSnap.areaId] ?? AREA_MAP['origin_plains'];
          this.dungeonWorldRig = buildDungeonFloorWorld(
            dSnap.layout,
            area,
            this.maxAnisotropy,
            this.isSoftwareGl,
          );
          this.scene.add(this.dungeonWorldRig.root);
          this.dungeonScenery = new DungeonScenery(dSnap.layout, area);
          this.scene.add(this.dungeonScenery.root);
          this.applyBiomeAtmosphere(dSnap.areaId);
          this.currentDungeonKey = floorKey;
          // Snap isometric follow camera immediately on floor entry / transition
          this.followCamLookAt.set(snapshot.playerX, 1.35, snapshot.playerZ - 2.2);
          this.camera.position.set(snapshot.playerX, 13.2, snapshot.playerZ + 13.4);
          this.camera.lookAt(this.followCamLookAt);
        }

        if (this.dungeonWorldRig) {
          this.dungeonWorldRig.root.visible = true;
          this.dungeonWorldRig.setPortalUnlocked(dSnap.portal.unlocked);
          this.dungeonWorldRig.setGuardianGateOpen(dSnap.layout.guardianGate.open);
          this.dungeonWorldRig.portalVortex.rotation.z -= dt * (dSnap.portal.unlocked ? 2.1 : 0.4);
          this.dungeonWorldRig.portalKeystone.rotation.y += dt * 1.4;
          for (let i = 0; i < this.dungeonWorldRig.brazierFlames.length; i++) {
            const f = this.dungeonWorldRig.brazierFlames[i];
            f.rotation.y += dt * 2.2;
            const pulse = 0.9 + Math.sin(this.elapsed * 5.2 + i) * 0.14;
            f.scale.set(0.85 * pulse, 1.45 * pulse, 0.85 * pulse);
          }
        }
        this.dungeonScenery?.update(this.elapsed, this.vfx.quality === 'performance');

        // Sync live enemy rigs (Small Mobs, Big Elites, Floor Boss)
        const aliveIds = new Set<string>();
        let targetedEnemy: typeof dSnap.enemies[number] | null = null;
        for (const e of dSnap.enemies) {
          let rig = this.dungeonEnemyRigs.get(e.id);
          if (!rig && !e.isAlive) continue;
          aliveIds.add(e.id);
          if (e.isAlive && e.id === dSnap.targetEnemyId) targetedEnemy = e;
          if (!rig) {
            rig = buildDungeonEnemyRig(e, this.maxAnisotropy, this.isSoftwareGl);
            this.scene.add(rig.root);
            if (!dSnap.layout.guardianGate.open && dSnap.layout.guardianGate.guardianIds.includes(e.id)) {
              rig.sealMarker = new THREE.Mesh(new THREE.OctahedronGeometry(0.36), new THREE.MeshBasicMaterial({ color: '#ffe291' }));
              rig.root.add(rig.sealMarker);
            }
            rig.lastSnapshot = e;
            if (rig.bossRig && e.bossId && e.bossArchetype) {
              rig.bossRig.lastVisualState = e;
              void upgradeBossFromGlb(rig.bossRig, e.bossId, e.bossArchetype, e.element);
            } else {
              void upgradeDungeonEnemyFromGlb(rig, e);
            }
            this.dungeonEnemyRigs.set(e.id, rig);
          }
          rig.lastSnapshot = e;
          rig.root.position.set(e.x, 0, e.z);
          rig.root.rotation.y = e.facing;
          if (rig.sealMarker) {
            rig.sealMarker.visible = e.isAlive && !dSnap.layout.guardianGate.open;
            rig.sealMarker.position.y = rig.hpBarGroup.position.y + 0.48;
            rig.sealMarker.rotation.y = this.elapsed * 1.6;
          }
          if (rig.bossRig) {
            rig.bossRig.lastVisualState = e;
            rig.hitFlashMaterials = rig.bossRig.hitFlashMaterials;
          }
          const visualAnimator = rig.enemyAnimator ?? rig.bossRig?.visualAnimator;
          if (visualAnimator) {
            visualAnimator.update(e, dt);
            rig.root.rotation.y = visualAnimator.facing;
            if (visualAnimator.finished) {
              disposeDungeonEnemyRig(rig);
              this.dungeonEnemyRigs.delete(e.id);
              continue;
            }
            for (const mat of rig.hitFlashMaterials) {
              const rest = mat.userData.restEmissive as THREE.Color;
              mat.emissive.copy(rest);
              if (visualAnimator.hitFlashRemaining > 0) mat.emissive.lerp(new THREE.Color(0xffffff), 0.6);
              if (!e.isAlive) {
                mat.transparent = true;
                mat.opacity = (mat.userData.restOpacity as number) * visualAnimator.opacity;
              }
            }
          } else if (!e.isAlive) {
            // Preserve a death beat even when a model has not arrived or could not load.
            rig.deathElapsed = (rig.deathElapsed ?? 0) + dt;
            if (rig.deathElapsed >= 0.8) {
              disposeDungeonEnemyRig(rig);
              this.dungeonEnemyRigs.delete(e.id);
              continue;
            }
            rig.bodyGroup.rotation.z = Math.min(Math.PI / 2, rig.deathElapsed * 3);
            rig.bodyGroup.scale.setScalar(Math.max(0.02, 1 - rig.deathElapsed / 0.8));
          } else {
            rig.coreMesh.rotation.y += dt * (e.tier === 'boss' ? 2.6 : 2.0);
          }
          if (rig.auraRing) rig.auraRing.rotation.y -= dt * 0.9;
          if (!visualAnimator) {
            for (let idx = 0; idx < rig.orbitParts.length; idx++) {
              rig.orbitParts[idx].rotation.y += dt * (idx % 2 === 0 ? 1.5 : -1.2);
            }
            if (rig.bossRig?.animator) {
              rig.bossRig.animator.update(dt);
            } else if (e.isAlive) {
              rig.bodyGroup.position.y = Math.sin(this.elapsed * 3.0 + e.x) * (e.tier === 'normal' ? 0.08 : 0.12);
            }
          }

          // Overhead 3D HP bar facing camera
          const hpRatio = Math.max(0.001, Math.min(1, e.hp / Math.max(1, e.maxHp)));
          rig.hpBarFill.scale.x = hpRatio;
          const shielded = (e.tacticalShield ?? 0) > 0;
          const hpMaterial = rig.hpBarFill.material as THREE.MeshBasicMaterial;
          hpMaterial.color.setHex(shielded ? 0x67e8f9 : e.tier === 'boss' ? 0xf43f5e : e.tier === 'elite' ? 0xc084fc : 0xfb923c);
          rig.hpBarGroup.visible = e.isAlive && (shielded || e.hp < e.maxHp || e.id === dSnap.targetEnemyId || e.tier !== 'normal');
          if (rig.auraRing) rig.auraRing.visible = e.isAlive;
          rig.hpBarGroup.quaternion.copy(this.camera.quaternion);
        }

        for (const [id, rig] of this.dungeonEnemyRigs.entries()) {
          if (!aliveIds.has(id)) {
            disposeDungeonEnemyRig(rig);
            this.dungeonEnemyRigs.delete(id);
          }
        }

        // Sync Target Lock Reticle under locked enemy
        if (targetedEnemy) {
          this.targetReticle.visible = true;
          this.targetReticle.position.set(targetedEnemy.x, 0, targetedEnemy.z);
          const s = Math.max(0.85, targetedEnemy.radius * 1.05) * (1 + Math.sin(this.elapsed * 5.0) * 0.05);
          this.targetReticle.scale.setScalar(s);
          this.targetReticle.rotation.y += dt * 1.4;
        } else {
          this.targetReticle.visible = false;
        }

        // Sync glowing 3D World Loot Orbs
        const activeLootIds = new Set<string>();
        for (const drop of dSnap.lootDrops) {
          activeLootIds.add(drop.id);
          let rig = this.lootDropRigs.get(drop.id);
          if (!rig) {
            rig = buildLootDropRig(drop);
            this.scene.add(rig.root);
            this.lootDropRigs.set(drop.id, rig);
            void upgradeLootArt(rig, drop);
          }
          updateLootRig(rig, drop, this.elapsed, dt);
        }
        for (const [id, rig] of this.lootDropRigs.entries()) {
          if (!activeLootIds.has(id)) {
            if (animateLootPickup(rig, dt, snapshot.playerX, snapshot.playerZ)) {
              disposeLootRig(rig);
              this.lootDropRigs.delete(id);
            }
          }
        }

        // Doc 03 §2.2: Sync glowing 3D Dynamic Dungeon Room Event shrines/chests/altars/rifts
        const activeEventIds = new Set<string>();
        for (const ev of dSnap.events ?? []) {
          activeEventIds.add(ev.id);
          let evGroup = this.dungeonEventMeshes.get(ev.id);
          if (!evGroup) {
            evGroup = new THREE.Group();
            const color = new THREE.Color(ev.colorHex);
            const pedestal = new THREE.Mesh(
              new THREE.CylinderGeometry(0.95, 1.15, 0.36, 8),
              this.isSoftwareGl
                ? new THREE.MeshLambertMaterial({ color: 0x1e293b })
                : new THREE.MeshStandardMaterial({
                    color: 0x1e293b,
                    roughness: 0.72,
                    metalness: 0.28,
                  }),
            );
            pedestal.position.y = 0.18;
            evGroup.add(pedestal);

            const beaconGeom =
              ev.kind === 'cursed_chest'
                ? new THREE.BoxGeometry(1.15, 0.72, 0.85)
                : ev.kind === 'secret_rift'
                  ? new THREE.TorusGeometry(0.95, 0.16, 10, 24)
                  : ev.kind === 'pact_altar'
                    ? new THREE.ConeGeometry(0.65, 1.6, 6)
                    : new THREE.OctahedronGeometry(0.68, 0);
            const beacon = new THREE.Mesh(
              beaconGeom,
              this.isSoftwareGl
                ? new THREE.MeshLambertMaterial({
                    color,
                    emissive: color,
                    emissiveIntensity: 0.9,
                  })
                : new THREE.MeshStandardMaterial({
                    color,
                    emissive: color,
                    emissiveIntensity: 1.1,
                    roughness: 0.3,
                    metalness: 0.45,
                  }),
            );
            beacon.name = 'beacon';
            beacon.position.y = ev.kind === 'cursed_chest' ? 0.72 : 1.35;
            evGroup.add(beacon);

            const ring = new THREE.Mesh(
              new THREE.RingGeometry(1.3, 1.55, 24),
              new THREE.MeshBasicMaterial({
                color,
                transparent: true,
                opacity: 0.55,
                side: THREE.DoubleSide,
              }),
            );
            ring.name = 'ring';
            ring.rotation.x = -Math.PI / 2;
            ring.position.y = 0.05;
            evGroup.add(ring);

            evGroup.position.set(ev.x, 0, ev.z);
            this.scene.add(evGroup);
            this.dungeonEventMeshes.set(ev.id, evGroup);
          }

          const beaconObj = evGroup.getObjectByName('beacon');
          const ringObj = evGroup.getObjectByName('ring');
          const isDone = ev.status === 'resolved' || ev.status === 'failed';
          if (beaconObj) {
            beaconObj.rotation.y += dt * (isDone ? 0.25 : 1.6);
            if (ev.kind !== 'cursed_chest') {
              beaconObj.position.y = (isDone ? 0.95 : 1.35) + Math.sin(this.elapsed * 3.0 + ev.x) * (isDone ? 0.03 : 0.14);
            }
            beaconObj.scale.setScalar(isDone ? 0.62 : 1.0);
          }
          if (ringObj) {
            ringObj.visible = !isDone;
            ringObj.rotation.z += dt * (ev.status === 'active' ? 2.4 : 0.8);
          }
        }
        for (const [id, mesh] of this.dungeonEventMeshes.entries()) {
          if (!activeEventIds.has(id)) {
            this.scene.remove(mesh);
            this.dungeonEventMeshes.delete(id);
          }
        }

        // Move dynamic accent light with the Mage across the wide dungeon
        this.accentLight.position.set(snapshot.playerX, 6.2, snapshot.playerZ - 1.5);
      } else {
        if (this.dungeonWorldRig) this.dungeonWorldRig.root.visible = false;
        if (this.dungeonScenery) this.dungeonScenery.root.visible = false;
        this.targetReticle.visible = false;
        if (this.arenaGroup) this.arenaGroup.visible = true;
        if (this.bossRig) this.bossRig.root.visible = true;

        const desiredKey = `${snapshot.bossId}_${snapshot.bossElement}`;
        if (this.currentBossKey !== desiredKey) {
          if (this.bossRig) disposeBossRig(this.bossRig);
          this.bossRig = buildBossMesh(
            snapshot.bossArchetype,
            snapshot.bossElement,
            this.maxAnisotropy,
            this.isSoftwareGl,
          );
          this.scene.add(this.bossRig.root);
          void upgradeBossFromGlb(this.bossRig, snapshot.bossId, snapshot.bossArchetype, snapshot.bossElement);
          this.currentBossKey = desiredKey;
        }
      }

      this.biomeVisuals.sync(this.scene, snapshot.biomeObjects ?? [], this.elapsed, this.vfx.quality === 'performance');
      const moveDist = Math.hypot(snapshot.playerX - this.prevMageX, snapshot.playerZ - this.prevMageZ);
      this.mageWalkDist += moveDist;
      this.prevMageX = snapshot.playerX;
      this.prevMageZ = snapshot.playerZ;

      this.mageRig.root.position.set(snapshot.playerX, 0, snapshot.playerZ);
      this.mageRig.root.rotation.y = snapshot.playerFacing;

      if (this.mageRig.animator) {
        if (snapshot.outcome === 'defeat' && this.lastOutcome !== 'defeat') {
          this.mageRig.animator.playOnce('Death', 'Idle', 0.15, true);
        } else if (snapshot.outcome === 'ongoing') {
          const isMoving = moveDist > 0.015;
          this.mageRig.animator.playLoop(isMoving ? 'Run' : 'Idle', 0.18);
        }
        this.mageRig.animator.update(dt);
      }

      this.mageSquashY = THREE.MathUtils.damp(this.mageSquashY, 1.0, 12, dt);
      const bob = this.mageRig.animator ? 0 : Math.abs(Math.sin(this.mageWalkDist * 2.2)) * 0.12;
      this.mageRig.bodyGroup.position.y = bob;
      const sxz = 1 / Math.sqrt(this.mageSquashY);
      this.mageRig.bodyGroup.scale.set(sxz, this.mageSquashY, sxz);
      this.mageRig.staffCrystal.rotation.y += dt * 2.6;
      this.mageRig.staffHalo.rotation.z -= dt * 2.2;
      if (!this.mageRig.floatingTome.userData.isRigDriven) {
        const tomeBaseY = (this.mageRig.floatingTome.userData.baseY as number | undefined) ?? 1.2;
        this.mageRig.floatingTome.position.y = tomeBaseY + Math.sin(this.elapsed * 3.1) * 0.1;
        this.mageRig.floatingTome.rotation.y += dt * 1.4;
      }

      if (this.bossRig && !isDungeon) {
        this.bossRig.root.position.set(snapshot.bossX, 0, snapshot.bossZ);
        const state = arenaBossVisualState(snapshot);
        this.bossRig.lastVisualState = state;
        const animator = this.bossRig.visualAnimator;
        if (animator) {
          animator.update(state, dt);
          this.bossRig.root.rotation.y = animator.facing;
          for (const mat of this.bossRig.hitFlashMaterials) {
            mat.emissive.copy(mat.userData.restEmissive as THREE.Color);
            if (animator.hitFlashRemaining > 0) mat.emissive.lerp(new THREE.Color(0xffffff), .6);
            if (!state.isAlive) {
              mat.transparent = true;
              mat.opacity = (mat.userData.restOpacity as number) * animator.opacity;
            }
          }
        } else {
          const bossHover = Math.sin(this.elapsed * 2.0) * 0.14;
          this.bossRig.bodyGroup.position.y = bossHover;
          this.bossRig.coreMesh.rotation.y += dt * (snapshot.bossPhaseIndex >= 2 ? 4.4 : 1.9);
          this.bossRig.orbitParts.forEach((p, idx) => {
            p.rotation.y += dt * (idx % 2 === 0 ? 1.45 : -1.25);
          });
        }
        this.bossRig.auraRing.visible = state.isAlive;
        this.bossRig.auraRing.rotation.y -= dt * (snapshot.bossPhaseIndex >= 2 ? 1.5 : 0.65);

        if (!animator && this.bossHitFlash > 0) {
          this.bossHitFlash = Math.max(0, this.bossHitFlash - dt);
          const intensity = this.bossHitFlash > 0 ? 0.9 : 0;
          for (const mat of this.bossRig.hitFlashMaterials) {
            mat.emissive.setHex(intensity > 0 ? 0xffffff : 0x000000);
            mat.emissiveIntensity = intensity;
          }
        }
      }
      this.lastOutcome = snapshot.outcome;

      const activeCoreIds = new Set(snapshot.thermalCores.map((c) => c.id));
      for (const [id, mesh] of this.coreMeshes.entries()) {
        if (!activeCoreIds.has(id)) {
          this.scene.remove(mesh);
          this.coreMeshes.delete(id);
        }
      }
      for (const c of snapshot.thermalCores) {
        let mesh = this.coreMeshes.get(c.id);
        if (!mesh) {
          mesh = buildThermalCoreMesh(this.isSoftwareGl);
          const kind = c.kind ?? 'thermal_core';
          if (kind === 'safe_zone') {
            mesh.scale.set(c.radius ? c.radius * 0.65 : 1.9, 0.14, c.radius ? c.radius * 0.65 : 1.9);
          } else if (kind === 'ice_wall') {
            mesh.scale.set(1.9, 1.45, 0.55);
          } else if (kind === 'volt_pylon') {
            mesh.scale.set(0.85, 1.75, 0.85);
          } else if (kind === 'revival_seed') {
            mesh.scale.set(0.9, 0.85, 0.9);
          }
          if (kind !== 'thermal_core') {
            const tint =
              kind === 'volt_pylon'
                ? 0xc084fc
                : kind === 'ice_wall'
                  ? 0x67e8f9
                  : kind === 'revival_seed'
                    ? 0x4ade80
                    : c.safeElement === 'dark'
                      ? 0x8b5cf6
                      : 0xfde047;
            mesh.traverse((child) => {
              if ((child as THREE.Mesh).isMesh) {
                const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
                if (mat && 'color' in mat && mat.color) {
                  mat.color.setHex(tint);
                }
                if (mat && 'emissive' in mat && mat.emissive) {
                  mat.emissive.setHex(tint);
                }
              }
            });
          } else {
            void upgradeThermalCoreFromGlb(mesh);
          }
          this.scene.add(mesh);
          this.coreMeshes.set(c.id, mesh);
        }
        mesh.position.set(c.x, 0, c.z);
        mesh.rotation.y += dt * (c.kind === 'ice_wall' ? 0 : c.kind === 'safe_zone' ? 0.6 : 1.8);
      }

      const tacticalWarnings: HazardZone[] = [];
      for (const enemy of snapshot.dungeon?.enemies ?? []) {
        const warning = enemy.telegraph;
        if (!warning || warning.id === snapshot.bossTelegraph?.id || (!warning.isPveTrap && enemy.archetype !== 'bomber')) continue;
        tacticalWarnings.push({
          id: warning.id, x: warning.x, z: warning.z, radius: warning.radius,
          remaining: warning.duration - warning.elapsed, maxDuration: warning.duration,
          element: warning.element, dps: 0, isPlayerOwned: false, hazardKind: 'death_bomb',
        });
      }
      this.vfx.syncTelegraphAndHazards(snapshot.bossTelegraph, [...snapshot.hazards, ...tacticalWarnings]);
    } else {
      this.mageRig.animator?.playLoop('Idle', 0.25);
      this.mageRig.animator?.update(dt);
      this.mageRig.staffCrystal.rotation.y += dt * 1.8;
      this.mageRig.staffHalo.rotation.z -= dt * 1.4;
      if (!this.mageRig.floatingTome.userData.isRigDriven) {
        const tomeBaseY = (this.mageRig.floatingTome.userData.baseY as number | undefined) ?? 1.2;
        this.mageRig.floatingTome.position.y = tomeBaseY + Math.sin(this.elapsed * 2.4) * 0.1;
        this.mageRig.floatingTome.rotation.y += dt * 0.9;
      }
    }

    // 4. Tick VFX system
    this.vfx.update(simTimeDt);

    // 5. Smooth Damped Camera Choreography + Responsive Portrait Pullback + Trauma^2 Shake
    const isPortrait = this.camera.aspect < 0.85;
    if (this.shellState === 'title') {
      const angle = 0.65 + this.elapsed * 0.14;
      const radius = isPortrait ? 25.5 : 21.5;
      _camDesired.set(
        Math.sin(angle) * radius,
        (isPortrait ? 13.5 : 11.0) + Math.sin(angle * 0.7) * 1.0,
        Math.cos(angle) * radius,
      );
      _camTarget.set(isPortrait ? 0 : -4.2, isPortrait ? 1.2 : 2.0, 0);
    } else if (this.sceneMode === 'sanctum' || this.sceneMode === 'lab') {
      this.orbitAzimuth = THREE.MathUtils.damp(this.orbitAzimuth, this.desiredAzimuth, 7, dt);
      this.orbitPolar = THREE.MathUtils.damp(this.orbitPolar, this.desiredPolar, 7, dt);
      this.orbitDistance = THREE.MathUtils.damp(this.orbitDistance, this.desiredDistance, 7, dt);
      this.orbitTargetY = THREE.MathUtils.damp(this.orbitTargetY, this.desiredTargetY, 7, dt);

      const dist = this.orbitDistance * (isPortrait ? 1.22 : 1.0);
      const sinPhi = Math.sin(this.orbitPolar);
      _camDesired.set(
        Math.sin(this.orbitAzimuth) * sinPhi * dist,
        Math.cos(this.orbitPolar) * dist + this.orbitTargetY,
        Math.cos(this.orbitAzimuth) * sinPhi * dist,
      );
      _camTarget.set(0, this.orbitTargetY, this.sceneMode === 'sanctum' ? -0.4 : 0);
    } else if (snapshot?.dungeon) {
      // Smooth Isometric ARPG Follow Camera across the wide Dungeon/Tower floor
      const px = snapshot.playerX;
      const pz = snapshot.playerZ;
      const portraitPull = isPortrait ? 1.24 : 1.0;
      const targetEnemy = snapshot.dungeon.enemies.find(
        (e) => e.isAlive && e.id === snapshot.dungeon?.targetEnemyId,
      );
      let leadX = 0;
      let leadZ = -2.2;
      if (targetEnemy) {
        const dx = targetEnemy.x - px;
        const dz = targetEnemy.z - pz;
        const d = Math.hypot(dx, dz);
        if (d > 0.1 && d < 16) {
          leadX = THREE.MathUtils.clamp(dx * 0.22, -2.8, 2.8);
          leadZ = THREE.MathUtils.clamp(dz * 0.22, -3.5, 2.2);
        }
      }
      _camDesired.set(
        px + leadX * 0.45,
        13.2 * portraitPull,
        pz + 13.4 * portraitPull + leadZ * 0.3,
      );
      this.followCamLookAt.lerp(
        _camTarget.set(px + leadX * 0.6, 1.35, pz + leadZ * 0.6),
        1 - Math.exp(-7.5 * dt),
      );
      _camTarget.copy(this.followCamLookAt);
    } else {
      const px = snapshot?.playerX ?? 0;
      const pz = snapshot?.playerZ ?? 4.8;
      const portraitPull = isPortrait ? 1.26 : 1.0;
      _camDesired.set(px * 0.45, 11.4 * portraitPull, (pz * 0.35 + 13.8) * portraitPull);
      _camTarget.set(px * 0.25, 1.5, -1.0);
    }

    const dampK = this.shellState === 'title' ? 2.5 : 6.0;
    const alpha = 1 - Math.exp(-dampK * dt);
    this.camera.position.lerp(_camDesired, alpha);

    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dt * 1.9);
      if (this.screenShakeEnabled) {
        const shake = this.trauma * this.trauma * 0.48;
        this.camera.position.x += (Math.random() - 0.5) * shake;
        this.camera.position.y += (Math.random() - 0.5) * shake;
      }
    }

    this.camera.lookAt(_camTarget);
  }

  public dispose() {
    this.destroyed = true;
    this.familiarMesh.geometry.dispose();
    this.familiarMesh.material.dispose();
    if (this.bossRig) disposeBossRig(this.bossRig);
    this.dungeonScenery?.dispose();
    this.dungeonWorldRig?.dispose();
    this.clearDungeonRuntimeMeshes();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointercancel', this.handlePointerUp);
    dom.removeEventListener('wheel', this.handleWheel);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);
    for (const tex of this.skyTexCache.values()) tex.dispose();
    this.skyTexCache.clear();
    this.vfx.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
