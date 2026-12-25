import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HarborAudio } from './audio';
import {
  AH_GEI_DURATION,
  AH_GEI_MAX_ACTIVE,
  AH_GEI_SPAWN_INTERVAL,
  BOUNCE_IMPULSE,
  COLLISION_COOLDOWN,
  COLLISION_HITSTOP,
  COLORS,
  COUNTDOWN_DURATION,
  GATE_COOLDOWN,
  GATE_ROW_INDEX,
  GRID_COLS,
  GRID_ROWS,
  MATCH_DURATION,
  PLAZA_HALF_D,
  PLAZA_HALF_W,
  RESULT_COUNT_DURATION,
  TILE_HEIGHT,
  TILE_SIZE,
  TILE_SPACING,
  TOTAL_TILES,
  VEHICLE_ACCEL,
  VEHICLE_DRAG,
  VEHICLE_MAX_SPEED,
  VEHICLE_RADIUS,
} from './constants';
import {
  BridgeLandmarkParts,
  createAhGeiPickup,
  createBeveledTileGeometry,
  createCoastalFoliageAndMountains,
  createFortSanDomingo,
  createHarborLamps,
  createLoversBridgeGateBeacon,
  createLoversBridgeLandmark,
  createPaintKart,
  createTamsuiFerryBoat,
  FortParts,
  HarborLampParts,
  LoversBridgeGateParts,
  PaintKartParts,
} from './models';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import { EventBanner, GamePhase, HudSnapshot, PlayMode, TeamId, Vec2 } from './types';

// Module-scoped reusable objects for zero GC inside render loop
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _colorTarget = new THREE.Color();
const _colorSky = new THREE.Color();
const _colorSun = new THREE.Color();
const _colorHemiSky = new THREE.Color();
const _colorHemiGround = new THREE.Color();

const COLOR_P1 = new THREE.Color(COLORS.p1Hex);
const COLOR_P2 = new THREE.Color(COLORS.p2Hex);
const COLOR_NEUTRAL_A = new THREE.Color(COLORS.neutralTileA);
const COLOR_NEUTRAL_B = new THREE.Color(COLORS.neutralTileB);
const COLOR_GOLD = new THREE.Color(0xffd166);

// Sunset phase colors (60s -> 30s -> 0s)
const SKY_EARLY = new THREE.Color(0xf6b27a);
const SKY_MID = new THREE.Color(0xe57a65);
const SKY_LATE = new THREE.Color(0x4b3563);

const SUN_EARLY = new THREE.Color(0xffdca3);
const SUN_MID = new THREE.Color(0xff9457);
const SUN_LATE = new THREE.Color(0xff6b5b);

const HEMI_SKY_EARLY = new THREE.Color(0x9bc4e8);
const HEMI_SKY_LATE = new THREE.Color(0x5e4d8c);
const HEMI_GND_EARLY = new THREE.Color(0x6e5446);
const HEMI_GND_LATE = new THREE.Color(0x2c2238);

interface TileData {
  col: number;
  row: number;
  x: number;
  z: number;
  owner: TeamId;
  visualOwner: TeamId;
  flipProgress: number; // 0..1 (1 = settled)
  flipDelay: number;
  flipAxisX: number;
  flipAxisZ: number;
  rainbowFlash: number; // > 0 tints iridescent during wave
  countPop: number; // > 0 pops during end-of-match counting
}

interface VehicleState {
  team: 1 | 2;
  x: number;
  z: number;
  vx: number;
  vz: number;
  angle: number;
  hopPhase: number; // > 0 squash-and-stretch hop
  ahGeiRemaining: number;
  rollerScale: number;
  gateHits: number;
  ahGeiCollected: number;
  parts: PaintKartParts;
}

interface AhGeiItem {
  id: number;
  x: number;
  z: number;
  age: number;
  mesh: THREE.Group;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotY: number;
  vRot: number;
  scale: number;
  life: number;
  maxLife: number;
  color: THREE.Color;
}

const PARTICLE_POOL_SIZE = 180;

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
    return true;
  }
}

export class TamsuiGameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  public audio: HarborAudio;

  private isSoftwareGl: boolean;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextureSet;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  // Dynamic lighting & water uniform refs
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private fog!: THREE.FogExp2;
  private waterUniforms = {
    uTime: { value: 0 },
    uSunsetMix: { value: 0 },
  };

  // World elements
  private tilesMesh!: THREE.InstancedMesh;
  private tiles: TileData[] = [];
  private particlesMesh!: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private particleCursor = 0;

  private fortParts!: FortParts;
  private bridgeParts!: BridgeLandmarkParts;
  private gateParts!: LoversBridgeGateParts;
  private lampParts!: HarborLampParts;
  private ferryBoat!: THREE.Group;
  private rainbowWaveMesh!: THREE.Mesh;
  private rainbowWaveTimer = 0;
  private rainbowWaveTeam: 1 | 2 = 1;

  // Vehicles & pickups
  private vehicles: [VehicleState, VehicleState] = [] as unknown as [VehicleState, VehicleState];
  private ahGeiItems: AhGeiItem[] = [];
  private ahGeiSpawnTimer = 3.2;
  private nextAhGeiId = 1;
  private ahGeiGroup = new THREE.Group();

  // Game state
  private phase: GamePhase = 'title';
  private mode: PlayMode = '2p';
  private elapsed = 0;
  private timeRemaining = MATCH_DURATION;
  private countdownTimer = 0;
  private lastCountdownInt = 4;
  private lastUrgentSec = 11;
  private gateCooldown = 0;
  private collisionCooldown = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;

  // End-of-match counting animation state
  private countAnimTimer = 0;
  private lastCountTickStep = 0;
  private finalP1Tiles = 0;
  private finalP2Tiles = 0;
  private p1CountOrder: number[] = [];
  private p2CountOrder: number[] = [];

  // Inputs (touch joysticks + keyboard combined)
  private touchInput: [Vec2, Vec2] = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ];
  private keyInput: [Vec2, Vec2] = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ];

  // Camera damping
  private camPos = new THREE.Vector3(0, 17.5, 15.5);
  private camTarget = new THREE.Vector3(0, 0, -0.5);
  private desiredCamPos = new THREE.Vector3(0, 17.5, 15.5);
  private desiredCamTarget = new THREE.Vector3(0, 0, -0.5);

  // Event banner
  private activeBanner: EventBanner | null = null;
  private bannerTimer = 0;
  private nextBannerId = 1;

  // Loop & lifecycle
  private frameId = 0;
  private disposed = false;
  private lastTimestamp = 0;
  private hudEmitAccum = 0;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.audio = new HarborAudio();
    this.isSoftwareGl = detectSoftwareWebGL();

    this.initRendererAndScene();
    this.initEnvironment();
    this.initTiles();
    this.initVehicles();
    this.initParticles();
    this.resetBoardToInitialState();
    this.handleResize();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    window.addEventListener('resize', this.handleResize);

    this.lastTimestamp = performance.now();
    this.emitHud(true);
    this.scheduleNextFrame();
  }

  private initRendererAndScene(): void {
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    this.container.appendChild(canvas);

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.stopLoop();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      if (!this.disposed) {
        this.lastTimestamp = performance.now();
        this.scheduleNextFrame();
      }
    });

    this.scene = new THREE.Scene();
    this.scene.background = SKY_EARLY.clone();
    this.fog = new THREE.FogExp2(SKY_EARLY.getHex(), 0.0145);
    this.scene.fog = this.fog;

    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(39, width / height, 0.5, 160);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    // Mandatory studio RoomEnvironment PMREM reflections on all devices
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    // 3-Point Warm Sunset Key + Cool Hemisphere Fill + River Rim Light
    this.hemiLight = new THREE.HemisphereLight(
      HEMI_SKY_EARLY.getHex(),
      HEMI_GND_EARLY.getHex(),
      0.78,
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(SUN_EARLY.getHex(), 2.25);
    this.sunLight.position.set(-14, 17, -11);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    const d = 14.5;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 50;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0xff8e63, 0.72);
    this.rimLight.position.set(12, 7, 13);
    this.scene.add(this.rimLight);
  }

  private initEnvironment(): void {
    // 1. Expansive Tamsui River water plane with PBR sunset reflections & vertex waves (onBeforeCompile)
    const waterGeo = new THREE.PlaneGeometry(160, 140, 48, 48);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshStandardMaterial({
      color: COLORS.waterDeep,
      roughness: 0.22,
      metalness: 0.38,
      envMapIntensity: 1.25,
    });
    waterMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.waterUniforms.uTime;
      shader.uniforms.uSunsetMix = this.waterUniforms.uSunsetMix;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uTime;
           varying vec3 vWaterWorldPos;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float wave1 = sin(transformed.x * 0.42 + uTime * 1.45) * 0.12;
           float wave2 = cos(transformed.z * 0.55 - uTime * 1.15) * 0.09;
           transformed.y += wave1 + wave2;
           vWaterWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uTime;
           uniform float uSunsetMix;
           varying vec3 vWaterWorldPos;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float shimmer = sin(vWaterWorldPos.x * 0.9 + uTime * 2.2) * cos(vWaterWorldPos.z * 1.1 - uTime * 1.7);
           float sunPath = exp(-pow((vWaterWorldPos.x + 2.5) * 0.085, 2.0)) * smoothstep(10.0, -24.0, vWaterWorldPos.z);
           vec3 sunsetTint = mix(vec3(1.0, 0.72, 0.38), vec3(1.0, 0.42, 0.48), uSunsetMix);
           diffuseColor.rgb = mix(diffuseColor.rgb, sunsetTint, clamp(sunPath * (0.48 + shimmer * 0.16), 0.0, 0.72));
           // Subtle foam rim hugging the harbor quay
           float dxQuay = max(abs(vWaterWorldPos.x) - ${ (PLAZA_HALF_W + 1.45).toFixed(2) }, 0.0);
           float dzQuay = max(abs(vWaterWorldPos.z) - ${ (PLAZA_HALF_D + 1.35).toFixed(2) }, 0.0);
           float edgeDist = length(vec2(dxQuay, dzQuay));
           float foam = smoothstep(1.15, 0.05, edgeDist) * (0.55 + 0.45 * sin(uTime * 2.8 - edgeDist * 6.0));
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.92, 0.88), foam * 0.42);`,
        );
    };
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.y = -0.92;
    waterMesh.receiveShadow = true;
    this.scene.add(waterMesh);

    // 2. Raised Sandstone Harbor Quay & Wooden Boardwalk Apron
    const quayW = PLAZA_HALF_W * 2 + 2.6;
    const quayD = PLAZA_HALF_D * 2 + 2.3;
    const quayBase = new THREE.Mesh(
      new THREE.BoxGeometry(quayW, 1.35, quayD),
      new THREE.MeshStandardMaterial({
        color: COLORS.stoneQuay,
        roughness: 0.85,
        metalness: 0.05,
      }),
    );
    quayBase.position.set(0, -0.72, 0);
    quayBase.receiveShadow = true;
    this.scene.add(quayBase);

    // Wooden boardwalk trim along northern & southern waterfront edges (offset Y >= 0.02 to avoid Z-fighting)
    const boardwalkMat = new THREE.MeshStandardMaterial({
      map: this.textures.woodPlank,
      roughness: 0.8,
      metalness: 0.04,
    });
    for (const sz of [-PLAZA_HALF_D - 0.65, PLAZA_HALF_D + 0.65]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(quayW - 0.3, 0.08, 1.05), boardwalkMat);
      strip.position.set(0, -0.02, sz);
      strip.receiveShadow = true;
      this.scene.add(strip);
    }

    // Subtle team home-edge color accent strips on the Left (Coral Red) & Right (Ocean Teal) piers
    const p1Trim = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.09, PLAZA_HALF_D * 2),
      new THREE.MeshStandardMaterial({ color: COLORS.p1Hex, roughness: 0.45 }),
    );
    p1Trim.position.set(-PLAZA_HALF_W - 0.34, -0.01, 0);
    this.scene.add(p1Trim);

    const p2Trim = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.09, PLAZA_HALF_D * 2),
      new THREE.MeshStandardMaterial({ color: COLORS.p2Hex, roughness: 0.45 }),
    );
    p2Trim.position.set(PLAZA_HALF_W + 0.34, -0.01, 0);
    this.scene.add(p2Trim);

    // 3. Fort San Domingo (紅毛城) perched on Northwest hillside terrace
    this.fortParts = createFortSanDomingo(this.textures.brickAlbedo);
    this.fortParts.root.position.set(-PLAZA_HALF_W - 1.35, -0.65, -PLAZA_HALF_D - 2.9);
    this.fortParts.root.rotation.y = 0.24;
    this.scene.add(this.fortParts.root);

    // 4. Tamsui Lover's Bridge (情人橋) landmark spanning the northern harbor channel
    this.bridgeParts = createLoversBridgeLandmark();
    this.bridgeParts.root.position.set(1.6, -0.55, -PLAZA_HALF_D - 3.35);
    this.scene.add(this.bridgeParts.root);

    // 5. Interactive Lover's Bridge Gate Beacon (情人橋拱門) right on center Row 5
    this.gateParts = createLoversBridgeGateBeacon();
    this.gateParts.root.position.set(0, 0, 0);
    this.scene.add(this.gateParts.root);

    // 6. Expanding Rainbow Wave visual beam when Lover's Bridge Gate triggers
    const waveGeo = new THREE.BoxGeometry(0.55, 0.45, TILE_SPACING * 1.12);
    const waveMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.rainbowWaveMesh = new THREE.Mesh(waveGeo, waveMat);
    this.rainbowWaveMesh.position.set(0, 0.34, 0);
    this.rainbowWaveMesh.visible = false;
    this.scene.add(this.rainbowWaveMesh);

    // 7. Harbor Lamps, Distant Guanyin Mountain, Trees, Bollards, & Ferry Boat
    this.lampParts = createHarborLamps();
    this.scene.add(this.lampParts.root);

    const scenery = createCoastalFoliageAndMountains();
    this.scene.add(scenery);

    this.ferryBoat = createTamsuiFerryBoat();
    this.ferryBoat.position.set(-14, -0.92, -PLAZA_HALF_D - 7.8);
    this.scene.add(this.ferryBoat);

    // Container for dynamic Ah-Gei pickups
    this.scene.add(this.ahGeiGroup);
  }

  private initTiles(): void {
    const tileGeo = createBeveledTileGeometry(TILE_SIZE, TILE_HEIGHT);
    const tileMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.tileAlbedo,
      roughness: 0.56,
      metalness: 0.06,
    });

    this.tilesMesh = new THREE.InstancedMesh(tileGeo, tileMat, TOTAL_TILES);
    this.tilesMesh.receiveShadow = true;
    this.tilesMesh.castShadow = false;
    this.tilesMesh.frustumCulled = false;

    this.tiles = [];
    let idx = 0;
    const startX = -((GRID_COLS - 1) * TILE_SPACING) / 2;
    const startZ = -((GRID_ROWS - 1) * TILE_SPACING) / 2;

    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        const x = startX + col * TILE_SPACING;
        const z = startZ + row * TILE_SPACING;
        this.tiles.push({
          col,
          row,
          x,
          z,
          owner: 0,
          visualOwner: 0,
          flipProgress: 1,
          flipDelay: 0,
          flipAxisX: 0,
          flipAxisZ: 1,
          rainbowFlash: 0,
          countPop: 0,
        });
        _dummy.position.set(x, 0, z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.tilesMesh.setMatrixAt(idx, _dummy.matrix);
        this.tilesMesh.setColorAt(idx, (row + col) % 2 === 0 ? COLOR_NEUTRAL_A : COLOR_NEUTRAL_B);
        idx++;
      }
    }

    this.tilesMesh.instanceMatrix.needsUpdate = true;
    if (this.tilesMesh.instanceColor) this.tilesMesh.instanceColor.needsUpdate = true;
    this.tilesMesh.computeBoundingSphere();
    this.scene.add(this.tilesMesh);
  }

  private initVehicles(): void {
    const p1Parts = createPaintKart(1, this.textures.contactShadow);
    const p2Parts = createPaintKart(2, this.textures.contactShadow);
    this.scene.add(p1Parts.root);
    this.scene.add(p2Parts.root);

    this.vehicles = [
      {
        team: 1,
        x: -PLAZA_HALF_W + 1.6,
        z: 0,
        vx: 0,
        vz: 0,
        angle: Math.PI / 2,
        hopPhase: 0,
        ahGeiRemaining: 0,
        rollerScale: 1,
        gateHits: 0,
        ahGeiCollected: 0,
        parts: p1Parts,
      },
      {
        team: 2,
        x: PLAZA_HALF_W - 1.6,
        z: 0,
        vx: 0,
        vz: 0,
        angle: -Math.PI / 2,
        hopPhase: 0,
        ahGeiRemaining: 0,
        rollerScale: 1,
        gateHits: 0,
        ahGeiCollected: 0,
        parts: p2Parts,
      },
    ];
  }

  private initParticles(): void {
    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.1,
    });
    this.particlesMesh = new THREE.InstancedMesh(geo, mat, PARTICLE_POOL_SIZE);
    this.particlesMesh.frustumCulled = false;

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rotX: 0,
        rotY: 0,
        vRot: 0,
        scale: 0,
        life: 0,
        maxLife: 1,
        color: new THREE.Color(0xffffff),
      });
      _dummy.position.set(0, -10, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.particlesMesh.setMatrixAt(i, _dummy.matrix);
      this.particlesMesh.setColorAt(i, COLOR_GOLD);
    }
    this.particlesMesh.instanceMatrix.needsUpdate = true;
    if (this.particlesMesh.instanceColor) this.particlesMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particlesMesh);
  }

  // Public API for React UI & Input Layers
  public setMode(mode: PlayMode): void {
    this.mode = mode;
    this.emitHud(true);
  }

  public setTouchInput(team: 1 | 2, x: number, y: number): void {
    this.touchInput[team - 1].x = x;
    this.touchInput[team - 1].y = y;
  }

  public setKeyInput(team: 1 | 2, x: number, y: number): void {
    this.keyInput[team - 1].x = x;
    this.keyInput[team - 1].y = y;
  }

  public clearAllInputs(): void {
    this.touchInput[0].x = 0;
    this.touchInput[0].y = 0;
    this.touchInput[1].x = 0;
    this.touchInput[1].y = 0;
    this.keyInput[0].x = 0;
    this.keyInput[0].y = 0;
    this.keyInput[1].x = 0;
    this.keyInput[1].y = 0;
  }

  public startMatch(): void {
    this.audio.unlock();
    this.resetBoardToInitialState();
    this.phase = 'countdown';
    this.countdownTimer = COUNTDOWN_DURATION;
    this.lastCountdownInt = 4;
    this.lastUrgentSec = 11;
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.emitHud(true);
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastTimestamp = performance.now();
      this.emitHud(true);
    }
  }

  public returnToTitle(): void {
    this.resetBoardToInitialState();
    this.phase = 'title';
    this.emitHud(true);
  }

  public toggleMute(): boolean {
    const muted = this.audio.toggleMute();
    return muted;
  }

  private resetBoardToInitialState(): void {
    this.timeRemaining = MATCH_DURATION;
    this.gateCooldown = 0;
    this.collisionCooldown = 0;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.ahGeiSpawnTimer = 3.0;
    this.activeBanner = null;
    this.bannerTimer = 0;
    this.rainbowWaveTimer = 0;
    this.rainbowWaveMesh.visible = false;
    this.countAnimTimer = 0;
    this.lastCountTickStep = 0;

    // Clear existing Ah-Gei pickups
    for (const item of this.ahGeiItems) {
      this.ahGeiGroup.remove(item.mesh);
    }
    this.ahGeiItems = [];

    // Reset all tiles to neutral limestone
    for (let i = 0; i < this.tiles.length; i++) {
      const t = this.tiles[i];
      t.owner = 0;
      t.visualOwner = 0;
      t.flipProgress = 1;
      t.flipDelay = 0;
      t.rainbowFlash = 0;
      t.countPop = 0;
    }

    // Reset vehicles on opposite Left/Right home shores
    const [p1, p2] = this.vehicles;
    p1.x = -PLAZA_HALF_W + 1.65;
    p1.z = 0;
    p1.vx = 0;
    p1.vz = 0;
    p1.angle = Math.PI / 2;
    p1.hopPhase = 0;
    p1.ahGeiRemaining = 0;
    p1.rollerScale = 1;
    p1.gateHits = 0;
    p1.ahGeiCollected = 0;

    p2.x = PLAZA_HALF_W - 1.65;
    p2.z = 0;
    p2.vx = 0;
    p2.vz = 0;
    p2.angle = -Math.PI / 2;
    p2.hopPhase = 0;
    p2.ahGeiRemaining = 0;
    p2.rollerScale = 1;
    p2.gateHits = 0;
    p2.ahGeiCollected = 0;

    // Seed each player's 3x3 starting home tile cluster
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = 0; dc <= 1; dc++) {
        this.setTileInstant(dc, GATE_ROW_INDEX + dr, 1);
        this.setTileInstant(GRID_COLS - 1 - dc, GATE_ROW_INDEX + dr, 2);
      }
    }

    // Spawn one initial Ah-Gei power-up on the northern boardwalk lane for immediate strategic lure
    this.spawnAhGeiAt(0, -3.18);
    this.syncTileVisuals(0);
    this.syncVehicleMeshes(0);
  }

  private setTileInstant(col: number, row: number, team: TeamId): void {
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return;
    const t = this.tiles[row * GRID_COLS + col];
    t.owner = team;
    t.visualOwner = team;
    t.flipProgress = 1;
    t.flipDelay = 0;
  }

  private paintTile(
    col: number,
    row: number,
    team: 1 | 2,
    axisX: number,
    axisZ: number,
    delay = 0,
    rainbow = false,
    playSfx = true,
  ): boolean {
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return false;
    const tile = this.tiles[row * GRID_COLS + col];
    if (tile.owner === team && !rainbow) return false;

    tile.owner = team;
    tile.flipDelay = delay;
    tile.flipProgress = 0;
    tile.flipAxisX = axisX;
    tile.flipAxisZ = axisZ;
    if (rainbow) {
      tile.rainbowFlash = 0.72;
    }

    if (playSfx) {
      const boosted = this.vehicles[team - 1].ahGeiRemaining > 0;
      this.audio.playTileFlip(team, boosted);
    }

    // Spawn small paint splash droplets
    this.spawnSplashParticles(
      tile.x,
      0.2,
      tile.z,
      rainbow ? COLOR_GOLD : team === 1 ? COLOR_P1 : COLOR_P2,
      rainbow ? 5 : 2,
      2.8,
    );
    return true;
  }

  private spawnSplashParticles(
    x: number,
    y: number,
    z: number,
    color: THREE.Color,
    count: number,
    speed: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.25;
      p.y = y;
      p.z = z + (Math.random() - 0.5) * 0.25;
      p.vx = Math.cos(angle) * spd;
      p.vy = 2.6 + Math.random() * 3.4;
      p.vz = Math.sin(angle) * spd;
      p.rotX = Math.random() * Math.PI;
      p.rotY = Math.random() * Math.PI;
      p.vRot = (Math.random() - 0.5) * 11;
      p.scale = 0.7 + Math.random() * 0.7;
      p.life = 0;
      p.maxLife = 0.48 + Math.random() * 0.35;
      p.color.copy(color);
    }
  }

  private spawnVictoryConfetti(winner: 0 | 1 | 2): void {
    const palette =
      winner === 1
        ? [COLOR_P1, COLOR_GOLD, new THREE.Color(0xff9b85)]
        : winner === 2
          ? [COLOR_P2, COLOR_GOLD, new THREE.Color(0x6fffe9)]
          : [COLOR_P1, COLOR_P2, COLOR_GOLD];

    for (let i = 0; i < 64; i++) {
      const col = palette[i % palette.length];
      this.spawnSplashParticles(
        (Math.random() - 0.5) * 12,
        1.2 + Math.random() * 2.5,
        (Math.random() - 0.5) * 7,
        col,
        1,
        5.8,
      );
    }
  }

  private pushBanner(team: 1 | 2, kind: EventBanner['kind'], label: string): void {
    this.activeBanner = {
      id: this.nextBannerId++,
      team,
      kind,
      label,
    };
    this.bannerTimer = 2.1;
    this.emitHud(true);
  }

  private spawnAhGeiRandom(): void {
    if (this.ahGeiItems.length >= AH_GEI_MAX_ACTIVE) return;

    // Pick a valid tile away from center gate and players
    for (let attempt = 0; attempt < 18; attempt++) {
      const col = 2 + Math.floor(Math.random() * (GRID_COLS - 4));
      const row = 1 + Math.floor(Math.random() * (GRID_ROWS - 2));
      // Avoid center gate zone
      if (Math.abs(col - Math.floor(GRID_COLS / 2)) <= 1 && Math.abs(row - GATE_ROW_INDEX) <= 1) {
        continue;
      }
      const tile = this.tiles[row * GRID_COLS + col];
      const tooCloseToKart = this.vehicles.some((v) => Math.hypot(v.x - tile.x, v.z - tile.z) < 2.6);
      const tooCloseToItem = this.ahGeiItems.some((it) => Math.hypot(it.x - tile.x, it.z - tile.z) < 3.2);
      if (!tooCloseToKart && !tooCloseToItem) {
        this.spawnAhGeiAt(tile.x, tile.z);
        return;
      }
    }
  }

  private spawnAhGeiAt(x: number, z: number): void {
    const mesh = createAhGeiPickup();
    mesh.position.set(x, 0.05, z);
    mesh.scale.setScalar(0.01);
    this.ahGeiGroup.add(mesh);
    this.ahGeiItems.push({
      id: this.nextAhGeiId++,
      x,
      z,
      age: 0,
      mesh,
    });
  }

  private triggerRainbowWave(team: 1 | 2): void {
    this.gateCooldown = GATE_COOLDOWN;
    this.vehicles[team - 1].gateHits += 1;
    this.rainbowWaveTimer = 1.05;
    this.rainbowWaveTeam = team;
    this.rainbowWaveMesh.visible = true;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.34);

    this.audio.playRainbowWave();
    this.pushBanner(team, 'rainbow_gate', team === 1 ? '珊瑚紅 觸發情人橋彩虹浪潮！' : '海灣青 觸發情人橋彩虹浪潮！');

    const centerCol = Math.floor(GRID_COLS / 2);
    for (let col = 0; col < GRID_COLS; col++) {
      const dist = Math.abs(col - centerCol);
      this.paintTile(col, GATE_ROW_INDEX, team, 0, 1, dist * 0.042, true, false);
    }
  }

  private getEffectiveInput(team: 1 | 2): Vec2 {
    const idx = team - 1;
    const tx = this.touchInput[idx].x;
    const ty = this.touchInput[idx].y;
    if (Math.hypot(tx, ty) > 0.06) {
      return { x: tx, y: ty };
    }
    const kx = this.keyInput[idx].x;
    const ky = this.keyInput[idx].y;
    if (Math.hypot(kx, ky) > 0.06) {
      const len = Math.hypot(kx, ky);
      return { x: kx / Math.max(1, len), y: ky / Math.max(1, len) };
    }
    if (team === 2 && this.mode === '1p_ai') {
      return this.computeAiInput(this.vehicles[1]);
    }
    return { x: 0, y: 0 };
  }

  private computeAiInput(ai: VehicleState): Vec2 {
    let targetX = 0;
    let targetZ = 0;
    let bestScore = -Infinity;

    // 1. Prioritize Lover's Bridge Gate when ready
    if (this.gateCooldown <= 0) {
      const distGate = Math.hypot(0 - ai.x, 0 - ai.z);
      const score = 110 - distGate * 5.5;
      if (score > bestScore) {
        bestScore = score;
        targetX = 0;
        targetZ = 0;
      }
    }

    // 2. Prioritize Ah-Gei pickups
    for (const item of this.ahGeiItems) {
      const dist = Math.hypot(item.x - ai.x, item.z - ai.z);
      const score = 96 - dist * 6.0;
      if (score > bestScore) {
        bestScore = score;
        targetX = item.x;
        targetZ = item.z;
      }
    }

    // 3. Scan sample tiles for nearby neutral or P1 tiles
    for (let i = 0; i < this.tiles.length; i += 2) {
      const t = this.tiles[i];
      if (t.owner === 2) continue;
      const dist = Math.hypot(t.x - ai.x, t.z - ai.z);
      const val = t.owner === 1 ? 58 : 46;
      const score = val - dist * 5.8 + Math.sin(this.elapsed * 0.7 + i) * 4;
      if (score > bestScore) {
        bestScore = score;
        targetX = t.x;
        targetZ = t.z;
      }
    }

    const dx = targetX - ai.x;
    const dz = targetZ - ai.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.15) return { x: 0, y: 0 };
    return { x: dx / len, y: dz / len };
  }

  private updateGameplay(dt: number): void {
    // Hitstop freeze for tactile collision impact
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    // Match timer countdown
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    const ceilSec = Math.ceil(this.timeRemaining);
    if (ceilSec <= 10 && ceilSec > 0 && ceilSec < this.lastUrgentSec) {
      this.lastUrgentSec = ceilSec;
      this.audio.playCountdownTick(false);
    }

    if (this.timeRemaining <= 0) {
      this.enterCountingPhase();
      return;
    }

    // Cooldowns & spawns
    if (this.gateCooldown > 0) {
      this.gateCooldown = Math.max(0, this.gateCooldown - dt);
    }
    if (this.collisionCooldown > 0) {
      this.collisionCooldown = Math.max(0, this.collisionCooldown - dt);
    }

    this.ahGeiSpawnTimer -= dt;
    if (this.ahGeiSpawnTimer <= 0) {
      this.ahGeiSpawnTimer = AH_GEI_SPAWN_INTERVAL;
      this.spawnAhGeiRandom();
    }

    // Update each kart physics & tile painting
    for (const v of this.vehicles) {
      const inp = this.getEffectiveInput(v.team);
      const speedCap = v.ahGeiRemaining > 0 ? VEHICLE_MAX_SPEED * 1.12 : VEHICLE_MAX_SPEED;

      v.vx += inp.x * VEHICLE_ACCEL * dt;
      v.vz += inp.y * VEHICLE_ACCEL * dt;

      // Exponential drag damping
      const dragFactor = Math.exp(-VEHICLE_DRAG * dt);
      v.vx *= dragFactor;
      v.vz *= dragFactor;

      const curSpeed = Math.hypot(v.vx, v.vz);
      if (curSpeed > speedCap) {
        const s = speedCap / curSpeed;
        v.vx *= s;
        v.vz *= s;
      }

      v.x += v.vx * dt;
      v.z += v.vz * dt;

      // Keep inside harbor plaza quay boundary with gentle elastic wall bounce
      const boundX = PLAZA_HALF_W - 0.45;
      const boundZ = PLAZA_HALF_D - 0.45;
      if (v.x < -boundX) {
        v.x = -boundX;
        v.vx = Math.abs(v.vx) * 0.4;
      } else if (v.x > boundX) {
        v.x = boundX;
        v.vx = -Math.abs(v.vx) * 0.4;
      }
      if (v.z < -boundZ) {
        v.z = -boundZ;
        v.vz = Math.abs(v.vz) * 0.4;
      } else if (v.z > boundZ) {
        v.z = boundZ;
        v.vz = -Math.abs(v.vz) * 0.4;
      }

      // Smoothly orient nose along movement vector
      if (curSpeed > 0.35) {
        const targetAngle = Math.atan2(v.vx, v.vz);
        let diff = targetAngle - v.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        v.angle += diff * (1 - Math.exp(-13 * dt));
      }

      // Decrement Ah-Gei timer
      if (v.ahGeiRemaining > 0) {
        v.ahGeiRemaining = Math.max(0, v.ahGeiRemaining - dt);
      }

      // Paint tiles beneath kart (double width when Ah-Gei is active!)
      this.paintUnderVehicle(v);

      // Check Lover's Bridge Gate trigger
      if (this.gateCooldown <= 0 && Math.abs(v.x) < 0.72 && Math.abs(v.z) < 1.05) {
        this.triggerRainbowWave(v.team);
      }

      // Check Ah-Gei pickup collection
      for (let i = this.ahGeiItems.length - 1; i >= 0; i--) {
        const item = this.ahGeiItems[i];
        if (Math.hypot(v.x - item.x, v.z - item.z) < 1.05) {
          this.ahGeiGroup.remove(item.mesh);
          this.ahGeiItems.splice(i, 1);
          v.ahGeiRemaining = AH_GEI_DURATION;
          v.ahGeiCollected += 1;
          v.hopPhase = 1.0;
          this.audio.playAhGeiPickup();
          this.spawnSplashParticles(item.x, 0.45, item.z, COLOR_GOLD, 14, 4.6);
          this.pushBanner(v.team, 'ah_gei', v.team === 1 ? '珊瑚紅 吃到淡水阿給！寬度 2 倍！' : '海灣青 吃到淡水阿給！寬度 2 倍！');
        }
      }
    }

    // Player-vs-Player collision bounce & paint splash
    const [p1, p2] = this.vehicles;
    const dx = p2.x - p1.x;
    const dz = p2.z - p1.z;
    const dist = Math.hypot(dx, dz);
    const minDist = VEHICLE_RADIUS * 2.08;

    if (dist < minDist && dist > 0.0001) {
      const nx = dx / dist;
      const nz = dz / dist;
      const overlap = (minDist - dist) * 0.52;
      p1.x -= nx * overlap;
      p1.z -= nz * overlap;
      p2.x += nx * overlap;
      p2.z += nz * overlap;

      if (this.collisionCooldown <= 0) {
        this.collisionCooldown = COLLISION_COOLDOWN;
        this.hitstopTimer = COLLISION_HITSTOP;
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.42);

        p1.vx = -nx * BOUNCE_IMPULSE;
        p1.vz = -nz * BOUNCE_IMPULSE;
        p2.vx = nx * BOUNCE_IMPULSE;
        p2.vz = nz * BOUNCE_IMPULSE;
        p1.hopPhase = 1.0;
        p2.hopPhase = 1.0;

        this.audio.playCollisionBump();

        const midX = (p1.x + p2.x) * 0.5;
        const midZ = (p1.z + p2.z) * 0.5;
        this.spawnSplashParticles(midX, 0.42, midZ, COLOR_P1, 14, 5.4);
        this.spawnSplashParticles(midX, 0.42, midZ, COLOR_P2, 14, 5.4);

        // Drop paint splash onto tiles around each bouncing player
        this.dropCollisionPaintSplash(p1.x - nx * 0.85, p1.z - nz * 0.85, 1);
        this.dropCollisionPaintSplash(p2.x + nx * 0.85, p2.z + nz * 0.85, 2);
      }
    }
  }

  private worldToGrid(x: number, z: number): { col: number; row: number } {
    const startX = -((GRID_COLS - 1) * TILE_SPACING) / 2;
    const startZ = -((GRID_ROWS - 1) * TILE_SPACING) / 2;
    return {
      col: Math.round((x - startX) / TILE_SPACING),
      row: Math.round((z - startZ) / TILE_SPACING),
    };
  }

  private paintUnderVehicle(v: VehicleState): void {
    const { col, row } = this.worldToGrid(v.x, v.z);
    // Flip axis perpendicular to velocity
    const spd = Math.hypot(v.vx, v.vz);
    const ax = spd > 0.2 ? v.vz / spd : 0;
    const az = spd > 0.2 ? -v.vx / spd : 1;

    this.paintTile(col, row, v.team, ax, az, 0, false, true);

    // When Ah-Gei power-up is active, double paint width! Paint perpendicular adjacent tiles
    if (v.ahGeiRemaining > 0) {
      const rightX = Math.cos(v.angle);
      const rightZ = -Math.sin(v.angle);
      const leftGrid = this.worldToGrid(v.x - rightX * TILE_SPACING, v.z - rightZ * TILE_SPACING);
      const rightGrid = this.worldToGrid(v.x + rightX * TILE_SPACING, v.z + rightZ * TILE_SPACING);
      this.paintTile(leftGrid.col, leftGrid.row, v.team, ax, az, 0.03, false, false);
      this.paintTile(rightGrid.col, rightGrid.row, v.team, ax, az, 0.03, false, false);
    }
  }

  private dropCollisionPaintSplash(cx: number, cz: number, team: 1 | 2): void {
    const { col, row } = this.worldToGrid(cx, cz);
    const offsets: [number, number][] = [
      [0, 0],
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dc, dr] of offsets) {
      this.paintTile(col + dc, row + dr, team, 1, 0, (Math.abs(dc) + Math.abs(dr)) * 0.04, false, false);
    }
  }

  private enterCountingPhase(): void {
    this.phase = 'counting';
    this.countAnimTimer = 0;
    this.lastCountTickStep = 0;
    this.audio.playMatchEndWhistle();

    this.p1CountOrder = [];
    this.p2CountOrder = [];
    for (let i = 0; i < this.tiles.length; i++) {
      if (this.tiles[i].owner === 1) this.p1CountOrder.push(i);
      else if (this.tiles[i].owner === 2) this.p2CountOrder.push(i);
    }
    // Sort P1 left-to-right, P2 right-to-left for a dramatic inward stadium wave!
    this.p1CountOrder.sort((a, b) => this.tiles[a].col - this.tiles[b].col || this.tiles[a].row - this.tiles[b].row);
    this.p2CountOrder.sort((a, b) => this.tiles[b].col - this.tiles[a].col || this.tiles[a].row - this.tiles[b].row);
    this.finalP1Tiles = this.p1CountOrder.length;
    this.finalP2Tiles = this.p2CountOrder.length;
    this.emitHud(true);
  }

  private updateCountingPhase(dt: number): void {
    this.countAnimTimer += dt;
    const progress = Math.min(1, this.countAnimTimer / RESULT_COUNT_DURATION);
    // Smooth easeOutCubic curve for dramatic finish
    const eased = 1 - Math.pow(1 - progress, 3);

    const p1Idx = Math.floor(eased * this.p1CountOrder.length);
    const p2Idx = Math.floor(eased * this.p2CountOrder.length);

    // Trigger celebratory bounce on newly counted tiles
    const tickStep = Math.floor(progress * 26);
    if (tickStep > this.lastCountTickStep) {
      this.lastCountTickStep = tickStep;
      this.audio.playCountTick(progress);
      if (p1Idx > 0 && p1Idx <= this.p1CountOrder.length) {
        this.tiles[this.p1CountOrder[p1Idx - 1]].countPop = 1;
      }
      if (p2Idx > 0 && p2Idx <= this.p2CountOrder.length) {
        this.tiles[this.p2CountOrder[p2Idx - 1]].countPop = 1;
      }
    }

    if (progress >= 1) {
      this.phase = 'result';
      const winner: 0 | 1 | 2 =
        this.finalP1Tiles > this.finalP2Tiles ? 1 : this.finalP2Tiles > this.finalP1Tiles ? 2 : 0;
      this.audio.playVictoryFanfare();
      this.spawnVictoryConfetti(winner);
      this.emitHud(true);
    }
  }

  private updateEnvironmentAndSunset(dt: number): void {
    this.elapsed += dt;
    this.waterUniforms.uTime.value = this.elapsed;

    // 60-second dynamic sunset transition (0 = golden afternoon -> 1 = magenta twilight)
    const sunsetProgress =
      this.phase === 'title'
        ? 0.22 + Math.sin(this.elapsed * 0.2) * 0.08
        : 1 - this.timeRemaining / MATCH_DURATION;
    this.waterUniforms.uSunsetMix.value = sunsetProgress;

    if (sunsetProgress < 0.55) {
      const k = sunsetProgress / 0.55;
      _colorSky.copy(SKY_EARLY).lerp(SKY_MID, k);
      _colorSun.copy(SUN_EARLY).lerp(SUN_MID, k);
    } else {
      const k = (sunsetProgress - 0.55) / 0.45;
      _colorSky.copy(SKY_MID).lerp(SKY_LATE, k);
      _colorSun.copy(SUN_MID).lerp(SUN_LATE, k);
    }
    this.scene.background = _colorSky;
    this.fog.color.copy(_colorSky);

    this.sunLight.color.copy(_colorSun);
    // Sun descends subtly toward the Tamsui estuary horizon over the 60s match
    this.sunLight.position.set(-14 - sunsetProgress * 4, 17 - sunsetProgress * 6.5, -11 - sunsetProgress * 3);
    this.sunLight.intensity = 2.25 - sunsetProgress * 0.45;

    _colorHemiSky.copy(HEMI_SKY_EARLY).lerp(HEMI_SKY_LATE, sunsetProgress);
    _colorHemiGround.copy(HEMI_GND_EARLY).lerp(HEMI_GND_LATE, sunsetProgress);
    this.hemiLight.color.copy(_colorHemiSky);
    this.hemiLight.groundColor.copy(_colorHemiGround);

    // Harbor lampposts glow brighter as twilight deepens
    const lampGlow = 0.55 + sunsetProgress * 1.45;
    for (const mat of this.lampParts.bulbMaterials) {
      mat.emissiveIntensity = lampGlow;
    }

    // Lover's Bridge LED illumination (sunset shimmer or celebratory rainbow wave!)
    const bridgeLeds = this.bridgeParts.ledMaterials;
    const rainbowBoost = this.rainbowWaveTimer > 0 ? 1.8 : 0.85 + sunsetProgress * 0.65;
    for (let i = 0; i < bridgeLeds.length; i++) {
      const hue = this.rainbowWaveTimer > 0
        ? (this.elapsed * 1.6 + i / bridgeLeds.length) % 1
        : (0.04 + sunsetProgress * 0.78 + Math.sin(this.elapsed * 0.9 + i * 0.25) * 0.05) % 1;
      bridgeLeds[i].emissive.setHSL(hue, 0.88, 0.56);
      bridgeLeds[i].color.setHSL(hue, 0.85, 0.65);
      bridgeLeds[i].emissiveIntensity = rainbowBoost;
    }

    // Lover's Bridge Gate Beacon indicator (glowing rainbow-gold when ready vs charging)
    if (this.gateCooldown <= 0) {
      const hue = (this.elapsed * 0.45) % 1;
      this.gateParts.archBeamMat.emissive.setHSL(hue, 0.9, 0.55);
      this.gateParts.archBeamMat.color.setHSL(hue, 0.9, 0.68);
      this.gateParts.archBeamMat.emissiveIntensity = 1.15 + Math.sin(this.elapsed * 5.0) * 0.25;
      this.gateParts.floorChevronMat.color.setHSL(hue, 0.95, 0.65);
      this.gateParts.floorChevronMat.opacity = 0.58 + Math.sin(this.elapsed * 4.5) * 0.16;
      this.gateParts.chargeRing.rotation.y += dt * 2.4;
      this.gateParts.chargeRing.scale.setScalar(1.0 + Math.sin(this.elapsed * 4.0) * 0.08);
    } else {
      const charge = 1 - this.gateCooldown / GATE_COOLDOWN;
      this.gateParts.archBeamMat.emissive.setHex(0x4b6584);
      this.gateParts.archBeamMat.color.setHex(0x8899ad);
      this.gateParts.archBeamMat.emissiveIntensity = 0.2 + charge * 0.4;
      this.gateParts.floorChevronMat.color.setHex(0x8899ad);
      this.gateParts.floorChevronMat.opacity = 0.16 + charge * 0.2;
      this.gateParts.chargeRing.rotation.y += dt * 0.6;
      this.gateParts.chargeRing.scale.setScalar(0.55 + charge * 0.45);
    }

    // Expanding Rainbow Wave visual beam across Row 5
    if (this.rainbowWaveTimer > 0) {
      this.rainbowWaveTimer = Math.max(0, this.rainbowWaveTimer - dt);
      const t = 1 - this.rainbowWaveTimer / 1.05;
      this.rainbowWaveMesh.scale.set(1 + t * PLAZA_HALF_W * 3.8, 1, 1);
      const mat = this.rainbowWaveMesh.material as THREE.MeshBasicMaterial;
      mat.color.setHSL((this.elapsed * 2.5) % 1, 0.95, 0.62);
      mat.opacity = Math.sin(t * Math.PI) * 0.72;
      if (this.rainbowWaveTimer <= 0) {
        this.rainbowWaveMesh.visible = false;
      }
    }

    // Fort San Domingo fluttering flag
    this.fortParts.flag.rotation.y = Math.sin(this.elapsed * 4.2) * 0.22;

    // Gentle Tamsui ferry gliding across the river behind Lover's Bridge
    this.ferryBoat.position.x = ((this.elapsed * 1.15 + 16) % 44) - 22;
    this.ferryBoat.position.y = -0.92 + Math.sin(this.elapsed * 2.2) * 0.06;
    this.ferryBoat.rotation.z = Math.sin(this.elapsed * 1.9) * 0.04;

    // Animate floating Ah-Gei pickups
    for (const item of this.ahGeiItems) {
      item.age += dt;
      const pop = Math.min(1, item.age * 4.5);
      const easeOutBack = 1 + 1.4 * Math.pow(pop - 1, 3) + 0.4 * Math.pow(pop - 1, 2);
      item.mesh.scale.setScalar(Math.max(0.01, easeOutBack));
      item.mesh.position.y = 0.08 + Math.sin(this.elapsed * 3.2 + item.id) * 0.12;
      item.mesh.rotation.y += dt * 1.65;
    }

    // Banner decay
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.activeBanner = null;
        this.emitHud(true);
      }
    }
  }

  private syncTileVisuals(dt: number): void {
    let matrixDirty = false;
    let colorDirty = false;

    for (let i = 0; i < this.tiles.length; i++) {
      const t = this.tiles[i];
      let needsUpdate = false;

      if (t.flipDelay > 0) {
        t.flipDelay = Math.max(0, t.flipDelay - dt);
        needsUpdate = true;
      } else if (t.flipProgress < 1) {
        t.flipProgress = Math.min(1, t.flipProgress + dt * 2.9);
        if (t.flipProgress >= 0.5 && t.visualOwner !== t.owner) {
          t.visualOwner = t.owner;
          colorDirty = true;
        }
        needsUpdate = true;
      }

      if (t.rainbowFlash > 0) {
        t.rainbowFlash = Math.max(0, t.rainbowFlash - dt);
        colorDirty = true;
      }

      if (t.countPop > 0) {
        t.countPop = Math.max(0, t.countPop - dt * 2.4);
        needsUpdate = true;
      }

      if (needsUpdate || dt === 0) {
        const p = t.flipProgress;
        // Bouncy 3D hop + 180-degree flip
        const hopY = p < 1 ? Math.sin(p * Math.PI) * 0.46 : 0;
        const countY = t.countPop > 0 ? Math.sin(t.countPop * Math.PI) * 0.36 : 0;
        const flipAngle = p < 1 ? p * Math.PI : 0;
        const scalePop = p < 1 ? 1 + Math.sin(p * Math.PI) * 0.14 : 1 + t.countPop * 0.12;

        _dummy.position.set(t.x, hopY + countY, t.z);
        _dummy.rotation.set(flipAngle * t.flipAxisX, 0, flipAngle * t.flipAxisZ);
        _dummy.scale.set(scalePop, 1, scalePop);
        _dummy.updateMatrix();
        this.tilesMesh.setMatrixAt(i, _dummy.matrix);
        matrixDirty = true;
      }

      if (colorDirty || dt === 0) {
        if (t.visualOwner === 1) _color.copy(COLOR_P1);
        else if (t.visualOwner === 2) _color.copy(COLOR_P2);
        else _color.copy((t.row + t.col) % 2 === 0 ? COLOR_NEUTRAL_A : COLOR_NEUTRAL_B);

        if (t.rainbowFlash > 0) {
          _colorTarget.setHSL((this.elapsed * 2.4 + t.col * 0.08) % 1, 0.95, 0.62);
          _color.lerp(_colorTarget, Math.min(1, t.rainbowFlash * 1.4));
        }
        this.tilesMesh.setColorAt(i, _color);
      }
    }

    if (matrixDirty || dt === 0) {
      this.tilesMesh.instanceMatrix.needsUpdate = true;
    }
    if (colorDirty || dt === 0) {
      if (this.tilesMesh.instanceColor) this.tilesMesh.instanceColor.needsUpdate = true;
    }
  }

  private syncVehicleMeshes(dt: number): void {
    for (const v of this.vehicles) {
      const speed = Math.hypot(v.vx, v.vz);
      v.parts.root.position.set(v.x, 0.08, v.z);
      v.parts.root.rotation.y = v.angle;

      // Hop & squash-and-stretch on bump or Ah-Gei pickup
      if (v.hopPhase > 0) {
        v.hopPhase = Math.max(0, v.hopPhase - dt * 3.2);
      }
      const hopY = Math.sin(v.hopPhase * Math.PI) * 0.45;
      const stretchY = 1 + Math.sin(v.hopPhase * Math.PI) * 0.18;
      const squashXZ = 1 - Math.sin(v.hopPhase * Math.PI) * 0.09;

      // Gentle engine bob while idling or cruising
      const idleBob = Math.sin(this.elapsed * 9 + v.team * 2) * (0.015 + speed * 0.004);
      v.parts.bodyGroup.position.y = hopY + idleBob;
      v.parts.bodyGroup.scale.set(squashXZ, stretchY, squashXZ);

      // Subtle body pitch/roll with speed
      v.parts.bodyGroup.rotation.x = THREE.MathUtils.damp(
        v.parts.bodyGroup.rotation.x,
        -Math.min(0.1, speed * 0.014),
        10,
        dt || 0.016,
      );

      // Rotate wheels & rear paint roller proportional to movement speed
      const spin = speed * dt * 4.5;
      for (const w of v.parts.wheels) {
        w.rotation.x += spin;
      }
      v.parts.rollerDrum.rotation.x += spin * 1.2;

      // Smoothly widen paint roller 2x during Ah-Gei power-up!
      const targetRollerScale = v.ahGeiRemaining > 0 ? 2.15 : 1.0;
      v.rollerScale = THREE.MathUtils.damp(v.rollerScale, targetRollerScale, 12, dt || 0.016);
      v.parts.rollerGroup.scale.set(v.rollerScale, 1, 1);

      // Ah-Gei golden aura ring
      const auraMat = v.parts.auraRing.material as THREE.MeshBasicMaterial;
      if (v.ahGeiRemaining > 0) {
        const blink = v.ahGeiRemaining < 1.2 ? 0.45 + 0.4 * Math.sin(this.elapsed * 18) : 0.78;
        auraMat.opacity = blink;
        v.parts.auraRing.rotation.z += dt * 3.0;
        v.parts.auraRing.scale.setScalar(1.0 + Math.sin(this.elapsed * 8) * 0.08);
      } else {
        auraMat.opacity = 0;
      }
    }
  }

  private updateParticles(dt: number): void {
    let dirty = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.position.set(0, -10, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.particlesMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= 14.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.08) {
        p.y = 0.08;
        p.vy *= -0.35;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }
      p.rotX += p.vRot * dt;
      p.rotY += p.vRot * 0.7 * dt;
      const s = p.scale * (1 - p.life / p.maxLife);
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.rotX, p.rotY, 0);
      _dummy.scale.setScalar(s);
      _dummy.updateMatrix();
      this.particlesMesh.setMatrixAt(i, _dummy.matrix);
      this.particlesMesh.setColorAt(i, p.color);
    }
    if (dirty) {
      this.particlesMesh.instanceMatrix.needsUpdate = true;
      if (this.particlesMesh.instanceColor) this.particlesMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateCamera(dt: number): void {
    const aspect = this.camera.aspect || 1.5;
    // Scale camera cleanly for 3:2 tablet landscape (1.5) and adapt gracefully to other aspect ratios
    const aspectFit = aspect < 1.5 ? 1.5 / Math.max(0.85, aspect) : 1.0;

    if (this.phase === 'title') {
      // Atmospheric gentle harbor orbit preview
      this.desiredCamPos.set(
        Math.sin(this.elapsed * 0.24) * 3.4,
        15.2 * aspectFit,
        14.8 * aspectFit + Math.cos(this.elapsed * 0.24) * 1.2,
      );
      this.desiredCamTarget.set(0, 0.2, -1.3);
    } else if (this.phase === 'counting' || this.phase === 'result') {
      // Celebratory higher diorama overview for tile-count showcase
      this.desiredCamPos.set(0, 19.6 * aspectFit, 14.6 * aspectFit);
      this.desiredCamTarget.set(0, 0, -0.55);
    } else {
      // Crisp 45-degree top-down diorama framing tailored for 3:2 face-to-face tablet play
      this.desiredCamPos.set(0, 17.6 * aspectFit, 15.6 * aspectFit);
      this.desiredCamTarget.set(0, 0, -0.45);
    }

    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, this.desiredCamPos.x, 4.5, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, this.desiredCamPos.y, 4.5, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, this.desiredCamPos.z, 4.5, dt);

    this.camTarget.x = THREE.MathUtils.damp(this.camTarget.x, this.desiredCamTarget.x, 4.5, dt);
    this.camTarget.y = THREE.MathUtils.damp(this.camTarget.y, this.desiredCamTarget.y, 4.5, dt);
    this.camTarget.z = THREE.MathUtils.damp(this.camTarget.z, this.desiredCamTarget.z, 4.5, dt);

    // Decaying camera shake on impacts & rainbow wave
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.002) {
      shakeX = (Math.random() - 0.5) * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.exp(-10 * dt);
    } else {
      this.shakeIntensity = 0;
    }

    this.camera.position.set(this.camPos.x + shakeX, this.camPos.y + shakeY, this.camPos.z);
    this.camera.lookAt(this.camTarget);
  }

  private emitHud(force = false): void {
    let p1Tiles = 0;
    let p2Tiles = 0;
    for (let i = 0; i < this.tiles.length; i++) {
      const o = this.tiles[i].owner;
      if (o === 1) p1Tiles++;
      else if (o === 2) p2Tiles++;
    }
    const neutralTiles = TOTAL_TILES - p1Tiles - p2Tiles;
    const p1Pct = Math.round((p1Tiles / TOTAL_TILES) * 100);
    const p2Pct = Math.round((p2Tiles / TOTAL_TILES) * 100);

    const countProgress =
      this.phase === 'counting'
        ? Math.min(1, this.countAnimTimer / RESULT_COUNT_DURATION)
        : this.phase === 'result'
          ? 1
          : 0;
    const eased = 1 - Math.pow(1 - countProgress, 3);
    const displayedP1Tiles = this.phase === 'counting' ? Math.round(this.finalP1Tiles * eased) : p1Tiles;
    const displayedP2Tiles = this.phase === 'counting' ? Math.round(this.finalP2Tiles * eased) : p2Tiles;
    const displayedP1Percent = Math.round((displayedP1Tiles / TOTAL_TILES) * 100);
    const displayedP2Percent = Math.round((displayedP2Tiles / TOTAL_TILES) * 100);

    const winner: 0 | 1 | 2 = p1Tiles > p2Tiles ? 1 : p2Tiles > p1Tiles ? 2 : 0;

    if (!force && this.hudEmitAccum < 0.065) return;
    this.hudEmitAccum = 0;

    this.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      timeRemaining: this.timeRemaining,
      countdownValue: Math.ceil(this.countdownTimer),
      totalTiles: TOTAL_TILES,
      neutralTiles,
      p1: {
        team: 1,
        tiles: p1Tiles,
        percent: p1Pct,
        ahGeiRemaining: this.vehicles[0].ahGeiRemaining,
        ahGeiDuration: AH_GEI_DURATION,
        gateHits: this.vehicles[0].gateHits,
        ahGeiCollected: this.vehicles[0].ahGeiCollected,
      },
      p2: {
        team: 2,
        tiles: p2Tiles,
        percent: p2Pct,
        ahGeiRemaining: this.vehicles[1].ahGeiRemaining,
        ahGeiDuration: AH_GEI_DURATION,
        gateHits: this.vehicles[1].gateHits,
        ahGeiCollected: this.vehicles[1].ahGeiCollected,
      },
      gateReady: this.gateCooldown <= 0,
      gateChargeProgress: this.gateCooldown <= 0 ? 1 : 1 - this.gateCooldown / GATE_COOLDOWN,
      countAnimProgress: countProgress,
      displayedP1Tiles,
      displayedP2Tiles,
      displayedP1Percent,
      displayedP2Percent,
      winner,
      banner: this.activeBanner,
    });
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (this.phase !== 'paused') {
      this.updateEnvironmentAndSunset(dt);

      if (this.phase === 'countdown') {
        this.countdownTimer -= dt;
        const cInt = Math.ceil(this.countdownTimer);
        if (cInt < this.lastCountdownInt && cInt >= 1) {
          this.lastCountdownInt = cInt;
          this.audio.playCountdownTick(false);
          this.emitHud(true);
        }
        if (this.countdownTimer <= 0) {
          this.phase = 'playing';
          this.audio.playCountdownTick(true);
          this.emitHud(true);
        }
      } else if (this.phase === 'playing') {
        this.updateGameplay(dt);
      } else if (this.phase === 'counting') {
        this.updateCountingPhase(dt);
      }

      this.syncTileVisuals(dt);
      this.syncVehicleMeshes(dt);
      this.updateParticles(dt);
      this.updateCamera(dt);

      this.hudEmitAccum += dt;
      if (this.phase === 'playing' || this.phase === 'counting') {
        this.emitHud(false);
      }
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stopLoop(): void {
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  };

  public dispose(): void {
    this.disposed = true;
    this.stopLoop();
    window.removeEventListener('resize', this.handleResize);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    this.textures.dispose();
    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
    }

    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material.dispose();
        }
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
