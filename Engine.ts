import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import hospitalGlbUrl from '../assets/hospital.glb?url';
import grabpackGlbUrl from '../assets/grabpack.glb?url';
import { HOSPITAL_COLLIDERS } from './hospitalData';
import { net } from '../net/net';
import { buildPlayerModel3D } from './grabpack';
import { getProgress, newSeed, saveProgress } from './progress';
import { audio } from './audio';
import type { MonsterType } from './audio';
import {
  buildMonster,
  CAR_PARTS,
  FLOOR_MONSTER,
  FLOOR_NAMES,
  FLOOR_OBJECTIVES,
  MONSTERS,
} from './monsters';
import type { CarPartDef, CarPartKind, FloorObjective, MonsterInfo, MonsterModel } from './monsters';
import { buildRealisticHand, buildRealisticLauncher } from './grabpack';
import type { RealisticHand, RealisticLauncher } from './grabpack';
import {
  buildCarPartMesh,
  buildDriverCockpit,
  buildGetawayCar,
  buildRampAndHauntedForest,
  buildWreckedCarProp,
  FOREST_END_Z,
  forestRoadCenterX,
  GARAGE_CENTER_X,
  getDrivingElevationAndPitch,
  RAMP_Z_END,
  RAMP_Z_START,
} from './parkingStage';
import type { DriverCockpit, GetawayCarRig } from './parkingStage';
import {
  wallTexture,
  floorTexture,
  ceilingTexture,
  metalTexture,
  bloodDecal,
  writingDecal,
  glowTexture,
  signTexture,
  chalkboardTexture,
  lockerTexture,
  neonSignTexture,
  mcBlockTexture,
  elevatorButtonTexture,
  drawElevatorDisplay,
  cctvLabelTexture,
} from './textures';
import type { ElevBtnState } from './textures';

const S = 4;
const WALL_H = 4.2;
const EYE = 1.65;
const GRAVITY = 22;
const JUMP_VEL = 7.2;
// 1 full minute (60s) of continuous sprint; refills rapidly (~2.5–3.5s)
const STAMINA_DRAIN_PER_SEC = 100 / 60;
const STAMINA_REGEN_IDLE = 40;
const STAMINA_REGEN_WALK = 28;

export type AimKind = 'item' | 'carpart' | 'battery' | 'note' | 'liftLock' | 'parkDoor' | 'car' | 'monster' | 'elevBtn' | null;

export interface InventorySlotItem {
  id: string;
  kind: 'item' | 'carpart' | 'battery' | 'note';
  name: string;
  icon: string;
  color: string;
  qty: number;
  floor?: number;
  partKind?: CarPartKind;
  noteTexts?: string[];
}

export interface HudState {
  floor: number;
  floorName: string;
  // Current stage objective progress
  stageFound: number;
  stageInstalled: number;
  stageRequired: number;
  stageUnlocked: boolean;
  objectiveTitle: string;
  currentObjName: string;
  currentObjIcon: string;
  currentObjColor: string;
  batteries: number;
  notes: number;
  inventory: (InventorySlotItem | null)[];
  selectedSlot: number;
  boostActive: boolean;
  stamina: number;
  danger: number;
  aim: AimKind;
  aimLabel?: string;
  aimBtnFloor?: number;
  chased: boolean;
  leftReady: boolean;
  rightReady: boolean;
  inElevator: boolean;
  elevAllowedFloor: number;
  elevMoving: boolean;
  elevTarget: number;
  inCamRoom: boolean;
  camZoom: boolean;
  anomalySeenCam: number | null;
  monsterName: string;
  // Stage 6 Car & Forest Escape
  nearCar: boolean;
  carRepaired: boolean;
  inCar: boolean;
  carSpeedKmh: number;
  inForest: boolean;
}

export interface EngineCallbacks {
  onHud: (s: HudState) => void;
  onMessage: (text: string, kind?: 'info' | 'warn' | 'good') => void;
  onCaught: (type: MonsterType) => void;
  onWin: (seconds: number) => void;
}

export interface EngineSettings {
  sensitivity: number;
  quality: 'low' | 'high';
}

interface CollectibleObj {
  id: string;
  kind: 'item' | 'carpart';
  group: THREE.Group;
  hit: THREE.Mesh;
  base: THREE.Vector3;
  light: THREE.PointLight | null;
  taken: boolean;
  floor: number;
  name: string;
  icon: string;
  color: string;
  hex: number;
  partKind?: CarPartKind;
}

interface BonusItem {
  kind: 'battery' | 'note';
  group: THREE.Group;
  hit: THREE.Mesh;
  base: THREE.Vector3;
  taken: boolean;
  noteText?: string;
}

interface Hand {
  side: -1 | 1;
  handRig: RealisticHand;
  launcherRig: RealisticLauncher;
  group: THREE.Group;
  launcher: THREE.Group;
  recoil: number;
  pressure: number;
  state: 'idle' | 'out' | 'back';
  pos: THREE.Vector3;
  target: THREE.Vector3;
  hitObj: THREE.Object3D | null;
  carry: THREE.Group | null;
  carryKind: 'item' | 'carpart' | 'battery' | 'note' | null;
  carryRef: CollectibleObj | BonusItem | null;
  cableSegs: THREE.Mesh[];
  cableGlow: THREE.MeshBasicMaterial;
  socket: THREE.Vector3;
  shockT: number;
}

interface Spark {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

interface Lamp {
  light: THREE.PointLight | null;
  mat: THREE.MeshBasicMaterial;
  pos: THREE.Vector3;
  base: number;
  seed: number;
  broken: boolean;
}

interface ShadowEye {
  group: THREE.Group;
  phase: number;
  speed: number;
}

interface Collider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  isCar?: boolean;
}

interface CCTVCam {
  cam: THREE.PerspectiveCamera;
  rt: THREE.WebGLRenderTarget;
  mat: THREE.ShaderMaterial;
  alertMat: THREE.MeshBasicMaterial;
  pos: THREE.Vector3;
  label: string;
  cell: [number, number];
}

interface DepartureLiftRig {
  cell: [number, number];
  dirZ: -1 | 1; // -1 = doors face North (-Z), +1 = doors face South (+Z)
  doorL: THREE.Mesh;
  doorR: THREE.Mesh;
  doorOpen: number; // 0 closed, 1 open
  unlocked: boolean;
  installed: number;
  lockGroup: THREE.Group;
  lockHit: THREE.Mesh;
  slotMats: THREE.MeshBasicMaterial[];
  displayCanvas: HTMLCanvasElement;
  displayTex: THREE.CanvasTexture;
  light: THREE.PointLight;
  btns: { floor: number; mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[];
}

interface ParkingDoorRig {
  cell: [number, number];
  doorMesh: THREE.Mesh;
  lockGroup: THREE.Group;
  hit: THREE.Mesh;
  slotMats: THREE.MeshBasicMaterial[];
  light: THREE.PointLight;
  installed: number;
  unlocked: boolean;
  openT: number;
}

class Monster {
  info: MonsterInfo;
  model: MonsterModel;
  pos = new THREE.Vector3();
  path: [number, number][] = [];
  state: 'patrol' | 'chase' = 'patrol';
  enraged = false;
  stun = 0;
  stunImmune = 0;
  lost = 0;
  repath = 0;
  stepT = 0;
  moveAmt = 0;
  t = Math.random() * 10;
  hit: THREE.Mesh;
  observed = false;
  constructor(public type: MonsterType) {
    this.info = MONSTERS[type];
    this.model = buildMonster(type);
    this.hit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.75, type === 'spider' ? 1.5 : 3.0, 8),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    this.hit.position.y = type === 'spider' ? 0.75 : 1.5;
    this.model.group.add(this.hit);
  }
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWith<T>(a: T[], rng: () => number) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const CCTV_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CCTV_FRAG = `
  uniform sampler2D tDiffuse;
  uniform float uTime;
  uniform float uAlert;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  void main() {
    vec2 uv = vUv;
    vec2 cc = uv - 0.5;
    float d2 = dot(cc, cc);
    uv = uv + cc * d2 * 0.14;

    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    float syncWave = smoothstep(0.96, 1.0, sin(uv.y * 12.0 + uTime * 2.3));
    uv.x += (hash(vec2(floor(uv.y * 40.0), floor(uTime * 18.0))) - 0.5) * 0.015 * (0.2 + syncWave + uAlert * 0.9);

    vec3 col = texture2D(tDiffuse, uv).rgb;
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    luma = pow(clamp(luma * 2.55 + 0.05, 0.0, 1.0), 0.78);

    vec3 tint = mix(vec3(0.32, 1.0, 0.48), vec3(1.0, 0.32, 0.24), uAlert * 0.6);
    vec3 outCol = tint * luma;

    float scan = 0.8 + 0.2 * sin(uv.y * 210.0 + uTime * 4.0);
    outCol *= scan;
    outCol += (hash(uv * 320.0 + uTime * 71.0) - 0.5) * 0.18;
    outCol *= smoothstep(0.85, 0.2, length(cc));

    float recDist = length((vUv - vec2(0.08, 0.89)) * vec2(1.4, 1.0));
    if (recDist < 0.025 && sin(uTime * 5.0) > -0.2) {
      outCol = vec3(1.0, 0.08, 0.08);
    }

    gl_FragColor = vec4(outCol, 1.0);
  }
`;

const NOTE_WHISPERS: Record<number, string> = {
  1: 'HAT: "1-nji etažda 3 sigortany tapyp liftiň gulpuny aç — diňe 2-nji etaž işleýär!"',
  2: 'HAT: "Mekdepde 3 altyn açar tap we demirgazykdaky BAŞGA LIFTI aç!"',
  3: 'HAT: "Söwda merkezinde 3 karty tap — täze lift gündogar burçda!"',
  4: 'HAT: "Kub dünýäsinde 3 göwher tapyp gizlin lifti aç!"',
  5: 'HAT: "Labirintde 3 gara kristaly tap — PARKOFKA GAPYSY açylar!"',
  6: 'HAT: "4 bölegi (Teker, Akumulýator, Benzin, Açar) maşyna dak we rampadan tokaýa çyk!"',
};

// Departure lift cab coordinates per floor (1..4) — each floor has a DIFFERENT elevator location!
// Only floors 1 and 2 exist before the parking garage: 1 -> 2 -> 6 (parking)
const nextFloorOf = (f: number) => (f === 1 ? 2 : f === 2 ? 6 : f + 1);
const floorLabel = (f: number) => (f === 6 ? 'PARKOFKA' : `${f}-NJI ETAŽ`);

const DEP_LIFT_CONFIG: Record<number, { cell: [number, number]; dirZ: -1 | 1 }> = {
  1: { cell: [8, 12], dirZ: -1 }, // Floor 1: South-center lift (locked initially!)
  2: { cell: [2, 1], dirZ: 1 },   // Floor 2: North-west school corridor lift
  3: { cell: [14, 1], dirZ: 1 },  // Floor 3: North-east mall wing lift
  4: { cell: [8, 1], dirZ: 1 },   // Floor 4: Far North voxel shrine lift
};

export class GameEngine {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  cb: EngineCallbacks;
  settings: EngineSettings;
  container: HTMLElement;

  input = {
    moveX: 0,
    moveY: 0,
    lookDX: 0,
    lookDY: 0,
    sprint: false,
    jump: false,
    fireLeft: false,
    fireRight: false,
    gas: 0, // +1 gas, -1 brake/reverse from mobile pedals
    horn: false,
  };
  keys: Record<string, boolean> = {};
  paused = false;

  W = 17;
  H = 14;
  grid: number[][] = [];
  floorGrids: Record<number, number[][]> = {};
  currentFloor = 1;
  graceTimer = 6.0;

  // Inventory & Progression
  inventory: (InventorySlotItem | null)[] = Array(9).fill(null);
  selectedSlot = 0;
  noteReadIdx = 0;
  batteriesCollected = 0;
  notesCollected = 0;
  boostTimer = 0;
  stageFound = 0;

  // Player state
  yaw = 0;
  pitch = 0;
  player = new THREE.Vector3();
  playerY = 0;
  velY = 0;
  grounded = true;
  stamina = 100;
  exhausted = false;
  bob = 0;
  stepDist = 0;
  shake = 0;
  landDip = 0;
  sprinting = false;
  movingAmt = 0;

  // Dynamic per-floor world group
  floorGroup = new THREE.Group();
  collectibles: CollectibleObj[] = [];
  bonusItems: BonusItem[] = [];
  shadowEyes: ShadowEye[] = [];
  lamps: Lamp[] = [];
  colliders: Collider[] = [];
  rayTargets: THREE.Object3D[] = [];
  monster: Monster | null = null;

  // Per-floor Departure Lift (Floors 1..4) & Arrival Lift (Floors 2..5)
  depLift: DepartureLiftRig | null = null;
  elevPhase: 'idle' | 'closing' | 'moving' | 'opening' = 'idle';
  elevTimer = 0;
  elevTarget = 2;
  elevDisplayFloor = 1;
  elevMoving = false;

  // Floor 5 Parking Garage Door
  parkDoor: ParkingDoorRig | null = null;

  // Stage 6: Underground Parking Garage + Getaway Car + Ramp + Haunted Forest
  carRig: GetawayCarRig | null = null;
  cockpit!: DriverCockpit;
  rampShutter: THREE.Mesh | null = null;
  rampOpenT = 0;
  installedParts = new Set<CarPartKind>();
  carRepaired = false;
  inCar = false;
  carPos = new THREE.Vector3(GARAGE_CENTER_X, 0, 28);
  carYaw = 0; // 0 = facing -Z (North toward ramp & forest)
  carPitch = 0;
  carSpeed = 0;
  steerVisual = 0;

  // CCTV Security Room
  cctvCams: CCTVCam[] = [];
  cctvIdx = 0;
  camZoom = false;
  camLight!: THREE.AmbientLight;
  cctvAmbientBoost!: THREE.AmbientLight;
  anomalySeenCam: number | null = null;

  // Progress persistence (inventory is kept after death) & multiplayer avatars
  seed = 1;
  restoreTaken = new Set<string>();
  restoreInstalled = 0;
  saveT = 0;
  anomalyArmed = false;
  avatars = new Map<number, { g: THREE.Group; upd: (t: number) => void; px: number; pz: number }>();

  // GrabPack MK-II (real 3D model from poppy_playtime_grabpack.glb)
  gpLoaded = false;
  gpWrap: THREE.Group | null = null;
  gpHandMeshes: Record<string, THREE.Object3D[]> = { '-1': [], '1': [] };
  rigGroup = new THREE.Group();
  hands: Hand[] = [];
  sparks: Spark[] = [];
  flashlight!: THREE.SpotLight;
  raycaster = new THREE.Raycaster();

  time = 0;
  elapsed = 0;
  hudT = 0;
  aimT = 0;
  aim: AimKind = null;
  aimLabel: string | undefined;
  aimBtnFloor: number | undefined;
  caughtBy: Monster | null = null;
  caughtT = 0;
  caughtFired = false;
  won = false;
  chaseStingCD = 0;
  flickerBoost = 0;
  wasInCamRoom = false;
  enteredForestShown = false;
  raf = 0;
  last = 0;
  disposed = false;

  private tmpV = new THREE.Vector3();
  private tmpV2 = new THREE.Vector3();
  private tmpV3 = new THREE.Vector3();
  private sparkGeo = new THREE.BoxGeometry(0.055, 0.055, 0.055);

  constructor(container: HTMLElement, cb: EngineCallbacks, settings: EngineSettings) {
    this.container = container;
    this.cb = cb;
    this.settings = settings;
    this.renderer = new THREE.WebGLRenderer({
      antialias: settings.quality === 'high',
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, settings.quality === 'high' ? 1.75 : 1));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.32;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(72, container.clientWidth / container.clientHeight, 0.03, 130);
    this.scene.add(this.camera);
    this.scene.background = new THREE.Color(0x020204);
    this.scene.fog = new THREE.FogExp2(0x030305, 0.072);

    this.camLight = new THREE.AmbientLight(0x3a4252, 0.48);
    this.scene.add(this.camLight);
    this.scene.add(new THREE.HemisphereLight(0x405264, 0x120909, 0.34));
    this.cctvAmbientBoost = new THREE.AmbientLight(0xd8ffe6, 0);
    this.scene.add(this.cctvAmbientBoost);

    this.scene.add(this.floorGroup);

    for (let f = 1; f <= 6; f++) {
      this.floorGrids[f] = this.genFloorMap(f);
    }

    this.buildPlayerRig();
    this.cockpit = buildDriverCockpit();
    this.camera.add(this.cockpit.group);

    // Start on Floor 1 inside the Hospital Patient Ward at (2, 11) facing East!
    const pr = getProgress();
    this.seed = pr?.seed ?? newSeed();
    if (pr) {
      this.inventory = pr.inventory.map((x) => (x ? { ...x } : null));
      while (this.inventory.length < 9) this.inventory.push(null);
      this.restoreTaken = new Set(pr.taken);
      this.restoreInstalled = pr.installed;
    }
    const startFloor = pr?.floor === 2 || pr?.floor === 6 ? pr.floor : 1;
    this.loadFloor(startFloor, true);
    if (startFloor === 1) {
      this.player.set(8 * S, 0, 4.6 * S);
      this.yaw = Math.PI; // facing +Z: down the hospital hallway toward the lift
    } else if (startFloor === 2) {
      this.player.set(8 * S, 0, 12 * S + 0.35);
      this.yaw = 0;
    }
    this.applyRestoredProgress();
    this.pitch = 0;

    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
    document.addEventListener('mousemove', this.onMouseMove);
  }

  // ---------------- FLOOR MAP GENERATION ----------------
  private genFloorMap(floor: number): number[][] {
    const { W, H } = this;
    // Floor 1: the real hospital hallway model. Logical grid = a single corridor column (x=8) from row 4 to the lift (row 12).
    if (floor === 1) {
      const g: number[][] = Array.from({ length: H }, () => Array(W).fill(1));
      for (let y = 4; y <= 12; y++) g[y][8] = 0;
      return g;
    }
    // Stage 6: Open-plan Underground Parking Garage with support pillars & ramp opening!
    if (floor === 6) {
      const g: number[][] = Array.from({ length: H }, () => Array(W).fill(0));
      for (let x = 0; x < W; x++) {
        g[0][x] = 1;
        g[1][x] = 1;
        g[H - 1][x] = 1;
      }
      for (let y = 0; y < H; y++) {
        g[y][0] = 1;
        g[y][W - 1] = 1;
      }
      // Open wide Ramp mouth at North-center (cols 7, 8, 9 in rows 0 & 1)
      for (let x = 7; x <= 9; x++) {
        g[0][x] = 0;
        g[1][x] = 0;
      }
      // Concrete structural garage pillars
      for (const [px, py] of [
        [4, 4],
        [12, 4],
        [4, 8],
        [12, 8],
      ]) {
        g[py][px] = 1;
      }
      // Enclosed Security Camera Room at (2..3, 10..11) entered from (4, 11)
      g[9][2] = 1;
      g[9][3] = 1;
      g[12][2] = 1;
      g[12][3] = 1;
      g[10][1] = 1;
      g[11][1] = 1;
      g[10][4] = 1;
      g[11][4] = 0; // doorway!
      return g;
    }

    const rng = mulberry32(floor * 9176 + 1337);
    const g: number[][] = Array.from({ length: H }, () => Array(W).fill(1));

    // Carve maze inside x:1..W-2, y:2..9 (keeping row 1 reserved for North Departure Lift / Parking Gate!)
    const stack: [number, number][] = [[2, 3]];
    g[3][2] = 0;
    while (stack.length) {
      const [x, y] = stack[stack.length - 1];
      const dirs = shuffleWith(
        [
          [2, 0],
          [-2, 0],
          [0, 2],
          [0, -2],
        ],
        rng
      );
      let moved = false;
      for (const [dx, dy] of dirs) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx > 0 && ny >= 2 && nx < W - 1 && ny <= 9 && g[ny][nx] === 1) {
          g[y + dy / 2][x + dx / 2] = 0;
          g[ny][nx] = 0;
          stack.push([nx, ny]);
          moved = true;
          break;
        }
      }
      if (!moved) stack.pop();
    }

    const loopProb = floor === 3 ? 0.36 : floor === 5 ? 0.16 : 0.25;
    for (let y = 2; y <= 9; y++) {
      for (let x = 1; x < W - 1; x++) {
        if (g[y][x] !== 1) continue;
        const h = g[y][x - 1] === 0 && g[y][x + 1] === 0 && g[y - 1][x] === 1 && g[y + 1][x] === 1;
        const v = g[y - 1][x] === 0 && g[y + 1][x] === 0 && g[y][x - 1] === 1 && g[y][x + 1] === 1;
        if ((h || v) && rng() < loopProb) g[y][x] = 0;
      }
    }

    const roomCount = floor === 3 ? 3 : 2;
    for (let i = 0; i < roomCount; i++) {
      const rx = 2 + Math.floor(rng() * (W - 7));
      const ry = 3 + Math.floor(rng() * 4);
      for (let y = ry; y < ry + 2; y++) for (let x = rx; x < rx + 3; x++) g[y][x] = 0;
    }

    // South Lobby & Arrival/Floor-1 Lift shaft at (8, 12)
    for (let x = 7; x <= 11; x++) g[11][x] = 0;
    g[10][8] = 0;
    g[10][9] = 0;
    g[9][8] = 0;
    g[9][9] = 0;
    g[8][8] = 0;
    g[10][11] = 0;
    g[9][11] = 0;
    g[8][11] = 0;
    g[12][8] = 0;
    g[12][7] = 1;
    g[12][9] = 1;
    g[13][8] = 1;

    // Floor 1 Starting Patient Ward at (2..3, 10..11) connected cleanly to corridor & lobby!
    if (floor === 1) {
      g[10][2] = 0;
      g[10][3] = 0;
      g[11][2] = 0;
      g[11][3] = 0;
      g[9][2] = 0;
      g[8][2] = 0;
      g[7][2] = 0;
    }

    // Security Camera Room at (5..6, 10..11) entered from (7, 11)
    g[10][5] = 0;
    g[10][6] = 0;
    g[11][5] = 0;
    g[11][6] = 0;
    g[10][7] = 1;
    g[12][5] = 1;
    g[12][6] = 1;
    g[10][4] = 1;
    g[11][4] = 1;
    g[9][5] = 1;
    g[9][6] = 1;

    // North Departure Lift shaft (Floors 2, 3, 4) or Parking Gate alcove (Floor 5)
    const northX = floor === 2 ? 2 : floor === 3 ? 14 : floor === 4 || floor === 5 ? 8 : -1;
    if (northX > 0) {
      // Ensure row 1 is solid wall except the shaft/alcove at (northX, 1)
      for (let x = 1; x < W - 1; x++) g[1][x] = 1;
      g[1][northX] = 0;
      g[1][northX - 1] = 1;
      g[1][northX + 1] = 1;
      g[0][northX] = 1;
      // Carve approach cells straight south until hitting open maze!
      for (let cy = 2; cy <= 9; cy++) {
        g[cy][northX] = 0;
        if (cy >= 3 && (g[cy][northX - 1] === 0 || g[cy][northX + 1] === 0)) break;
      }
    }

    // Outer perimeter walls
    for (let x = 0; x < W; x++) {
      g[0][x] = 1;
      g[H - 1][x] = 1;
    }
    for (let y = 0; y < H; y++) {
      g[y][0] = 1;
      g[y][W - 1] = 1;
    }

    return g;
  }

  isWallCell(cx: number, cy: number) {
    if (cx < 0 || cy < 0 || cx >= this.W || cy >= this.H) return true;
    return this.grid[cy][cx] === 1;
  }

  cellOf(x: number, z: number): [number, number] {
    return [Math.floor((x + S / 2) / S), Math.floor((z + S / 2) / S)];
  }

  bfs(from: [number, number], to?: [number, number]) {
    const { W, H } = this;
    const dist: number[][] = Array.from({ length: H }, () => Array(W).fill(-1));
    const prev: ([number, number] | null)[][] = Array.from({ length: H }, () => Array(W).fill(null));
    const q: [number, number][] = [from];
    dist[from[1]][from[0]] = 0;
    let head = 0;
    while (head < q.length) {
      const [x, y] = q[head++];
      if (to && x === to[0] && y === to[1]) break;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = x + dx;
        const ny = y + dy;
        if (!this.isWallCell(nx, ny) && dist[ny][nx] < 0) {
          dist[ny][nx] = dist[y][x] + 1;
          prev[ny][nx] = [x, y];
          q.push([nx, ny]);
        }
      }
    }
    return { dist, prev };
  }

  findPath(from: [number, number], to: [number, number]): [number, number][] {
    if (this.isWallCell(to[0], to[1])) return [];
    const { prev } = this.bfs(from, to);
    const path: [number, number][] = [];
    let cur: [number, number] | null = to;
    let guard = 0;
    while (cur && !(cur[0] === from[0] && cur[1] === from[1]) && guard++ < 800) {
      path.unshift(cur);
      cur = prev[cur[1]][cur[0]];
    }
    if (!cur) return [];
    return path;
  }

  lineOfSight(a: THREE.Vector3, b: THREE.Vector3) {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const d = Math.hypot(dx, dz);
    const steps = Math.ceil(d / 0.5);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const [cx, cy] = this.cellOf(a.x + dx * t, a.z + dz * t);
      if (this.isWallCell(cx, cy)) return false;
    }
    return true;
  }

  // ---------------- LIFT CAB BUILDERS (ARRIVAL & LOCKED DEPARTURE) ----------------
  private buildArrivalLiftCab(cell: [number, number]) {
    const [ex, ey] = cell;
    const cx = ex * S;
    const cz = ey * S;
    const fg = this.floorGroup;
    const steel = new THREE.MeshStandardMaterial({ map: metalTexture('#4a5056'), metalness: 0.85, roughness: 0.4 });
    const darkSteel = new THREE.MeshStandardMaterial({ color: 0x1e2124, metalness: 0.9, roughness: 0.42 });

    const fl = new THREE.Mesh(new THREE.PlaneGeometry(S, S), darkSteel);
    fl.rotation.x = -Math.PI / 2;
    fl.position.set(cx, 0.02, cz);
    fg.add(fl);

    const wallP = new THREE.PlaneGeometry(S - 0.08, WALL_H);
    const back = new THREE.Mesh(wallP, steel);
    back.position.set(cx, WALL_H / 2, cz + S / 2 - 0.06);
    back.rotation.y = Math.PI;
    const left = new THREE.Mesh(wallP, steel);
    left.position.set(cx - S / 2 + 0.06, WALL_H / 2, cz);
    left.rotation.y = Math.PI / 2;
    const right = new THREE.Mesh(wallP, steel);
    right.position.set(cx + S / 2 - 0.06, WALL_H / 2, cz);
    right.rotation.y = -Math.PI / 2;
    fg.add(back, left, right);

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(S, 0.6, 0.32), darkSteel);
    lintel.position.set(cx, WALL_H - 0.3, cz - S / 2 + 0.08);
    fg.add(lintel);

    const outOfOrder = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 0.44),
      new THREE.MeshBasicMaterial({
        map: signTexture(this.currentFloor === 5 ? 'GELIŞ LIFTI • PARKOFKA TAP' : 'GELIŞ LIFTI • TÄZE LIFT TAP', '#240b0b', '#ff7755', 26),
      })
    );
    outOfOrder.position.set(cx, WALL_H - 0.32, cz - S / 2 - 0.1);
    outOfOrder.rotation.y = Math.PI;
    fg.add(outOfOrder);

    const light = new THREE.PointLight(0xffb877, 7, 8, 1.5);
    light.position.set(cx, WALL_H - 0.55, cz);
    fg.add(light);
  }

  private buildDepartureLiftCab(cell: [number, number], dirZ: -1 | 1, floor: number): DepartureLiftRig {
    const [ex, ey] = cell;
    const cx = ex * S;
    const cz = ey * S;
    const fg = this.floorGroup;
    const steel = new THREE.MeshStandardMaterial({ map: metalTexture('#5b6168'), metalness: 0.85, roughness: 0.38 });
    const darkSteel = new THREE.MeshStandardMaterial({ color: 0x222528, metalness: 0.9, roughness: 0.4 });
    const floorMat = new THREE.MeshStandardMaterial({ map: metalTexture('#333638'), metalness: 0.65, roughness: 0.5 });

    // Cab group centered at (cx, 0, cz). When dirZ === -1, opening is North (-Z); when dirZ === +1, rotate cab by PI so opening faces South (+Z)!
    const cab = new THREE.Group();
    cab.position.set(cx, 0, cz);
    if (dirZ === 1) cab.rotation.y = Math.PI;
    fg.add(cab);

    const fl = new THREE.Mesh(new THREE.PlaneGeometry(S, S), floorMat);
    fl.rotation.x = -Math.PI / 2;
    fl.position.y = 0.02;
    cab.add(fl);
    const cl = new THREE.Mesh(new THREE.PlaneGeometry(S, S), darkSteel);
    cl.rotation.x = Math.PI / 2;
    cl.position.y = WALL_H - 0.15;
    cab.add(cl);

    const wallP = new THREE.PlaneGeometry(S - 0.08, WALL_H);
    const back = new THREE.Mesh(wallP, steel);
    back.position.set(0, WALL_H / 2, S / 2 - 0.06);
    back.rotation.y = Math.PI;
    const left = new THREE.Mesh(wallP, steel);
    left.position.set(-S / 2 + 0.06, WALL_H / 2, 0);
    left.rotation.y = Math.PI / 2;
    const right = new THREE.Mesh(wallP, steel);
    right.position.set(S / 2 - 0.06, WALL_H / 2, 0);
    right.rotation.y = -Math.PI / 2;
    cab.add(back, left, right);

    // Sliding steel doors (initially CLOSED & LOCKED! doorOpen = 0)
    const doorGeo = new THREE.BoxGeometry(S / 2 - 0.02, WALL_H - 0.6, 0.14);
    const doorMat = new THREE.MeshStandardMaterial({ map: metalTexture('#454a50'), metalness: 0.88, roughness: 0.35 });
    const doorL = new THREE.Mesh(doorGeo, doorMat);
    const doorR = new THREE.Mesh(doorGeo, doorMat);
    doorL.position.set(-S * 0.25, (WALL_H - 0.6) / 2, -S / 2 + 0.08);
    doorR.position.set(S * 0.25, (WALL_H - 0.6) / 2, -S / 2 + 0.08);
    cab.add(doorL, doorR);

    // Door frame lintel + LED floor display
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(S, 0.6, 0.35), darkSteel);
    lintel.position.set(0, WALL_H - 0.3, -S / 2 + 0.08);
    cab.add(lintel);

    const displayCanvas = document.createElement('canvas');
    displayCanvas.width = 256;
    displayCanvas.height = 112;
    drawElevatorDisplay(displayCanvas, floor, 0);
    const displayTex = new THREE.CanvasTexture(displayCanvas);
    const dispMat = new THREE.MeshBasicMaterial({ map: displayTex });
    const dispIn = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.4), dispMat);
    dispIn.position.set(0, WALL_H - 0.35, -S / 2 + 0.27);
    const dispOut = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.4), dispMat);
    dispOut.position.set(0, WALL_H - 0.35, -S / 2 - 0.12);
    dispOut.rotation.y = Math.PI;
    cab.add(dispIn, dispOut);

    // Exterior sign above door
    const extBanner = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 0.46),
      new THREE.MeshBasicMaterial({
        map: signTexture(`${floor === 2 ? 'GIZLIN LIFT' : 'LIFT'} → ${floorLabel(nextFloorOf(floor))}`, '#142414', '#5dff8a', 34),
      })
    );
    extBanner.position.set(0, WALL_H - 0.82, -S / 2 - 0.11);
    extBanner.rotation.y = Math.PI;
    cab.add(extBanner);

    // EXTERIOR LOCK & PADLOCK ASSEMBLY right on the closed doors!
    const lockGroup = new THREE.Group();
    lockGroup.position.set(0, 1.55, -S / 2 - 0.06);
    cab.add(lockGroup);

    // Heavy red crossbars + padlock + 3 glowing objective slots
    const barMat = new THREE.MeshStandardMaterial({ color: 0x8a1111, metalness: 0.8, roughness: 0.35 });
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.1), barMat);
    const lockBox = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.95, 0.18), darkSteel);
    const shackle = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.04, 8, 16, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.95, roughness: 0.25 })
    );
    shackle.position.set(0, 0.52, 0);
    const lockSign = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.22),
      new THREE.MeshBasicMaterial({ map: signTexture('LIFT GULPY', '#3b0606', '#ff5544', 42), fog: false })
    );
    lockSign.position.set(0, 0.3, -0.1);
    lockSign.rotation.y = Math.PI;
    lockGroup.add(crossBar, lockBox, shackle, lockSign);

    const slotMats: THREE.MeshBasicMaterial[] = [];
    for (let i = 0; i < 3; i++) {
      const sm = new THREE.MeshBasicMaterial({ color: 0x331111, fog: false });
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.06), sm);
      slot.position.set(0, 0.04 - i * 0.2, -0.1);
      lockGroup.add(slot);
      slotMats.push(sm);
    }

    const lockHit = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 2.6, 0.7),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    lockGroup.add(lockHit);
    lockHit.userData = { kind: 'liftLock' };
    this.rayTargets.push(lockHit);

    // Interior lamp
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.7), new THREE.MeshBasicMaterial({ color: 0xffe0a8 }));
    bulb.position.set(0, WALL_H - 0.2, 0);
    cab.add(bulb);
    const light = new THREE.PointLight(0xffd288, 12, 10, 1.4);
    light.position.set(0, WALL_H - 0.55, 0);
    cab.add(light);

    // INTERIOR 5-BUTTON PANEL (only floor + 1 is unlocked!)
    const panelBack = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.7, 0.6), darkSteel);
    panelBack.position.set(S / 2 - 0.12, 1.45, -0.55);
    cab.add(panelBack);

    const lbl = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.15),
      new THREE.MeshBasicMaterial({ map: signTexture('LIFT', '#1a0a0a', '#ff5544', 52) })
    );
    lbl.position.set(S / 2 - 0.18, 2.18, -0.55);
    lbl.rotation.y = -Math.PI / 2;
    cab.add(lbl);

    const btns: { floor: number; mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
    for (const f of floor === 1 ? [1, 2] : [6]) {
      const state: ElevBtnState =
        f === nextFloorOf(floor) ? 'target' : f === floor ? 'current' : f < floor ? 'done' : 'locked';
      const mat = new THREE.MeshBasicMaterial({ map: elevatorButtonTexture(f, state) });
      const btn = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.24), mat);
      btn.position.set(S / 2 - 0.18, 0.8 + (floor === 1 ? f - 1 : 0) * 0.3, -0.55);
      btn.userData = { kind: 'elevBtn', floor: f };
      cab.add(btn);
      btns.push({ floor: f, mesh: btn, mat });
      this.rayTargets.push(btn);
    }

    return {
      cell,
      dirZ,
      doorL,
      doorR,
      doorOpen: 0,
      unlocked: false,
      installed: 0,
      lockGroup,
      lockHit,
      slotMats,
      displayCanvas,
      displayTex,
      light,
      btns,
    };
  }

  private buildParkingGarageDoor(cell: [number, number]): ParkingDoorRig {
    const [px, py] = cell;
    const cx = px * S;
    const cz = py * S + S / 2 - 0.1; // South face of alcove (8, 1) facing South into (8, 2)!
    const fg = this.floorGroup;

    const gateGroup = new THREE.Group();
    gateGroup.position.set(cx, 0, cz);
    fg.add(gateGroup);

    const darkSteel = new THREE.MeshStandardMaterial({ color: 0x1c1e22, metalness: 0.88, roughness: 0.38 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(3.7, 3.9, 0.25), darkSteel);
    frame.position.set(0, 1.95, 0);
    gateGroup.add(frame);

    const doorMat = new THREE.MeshStandardMaterial({ color: 0x5c1010, metalness: 0.78, roughness: 0.4 });
    const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.4, 0.22), doorMat);
    doorMesh.position.set(0, 1.7, 0.04);
    for (let i = 0; i < 5; i++) {
      const st = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 0.2, 0.03),
        new THREE.MeshStandardMaterial({ color: i % 2 ? 0x111111 : 0xd9a400, roughness: 0.55 })
      );
      st.position.set(0, -1.25 + i * 0.62, 0.12);
      doorMesh.add(st);
    }
    gateGroup.add(doorMesh);

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 0.58),
      new THREE.MeshBasicMaterial({ map: signTexture('⬇ PARKOFKA GAPYSY', '#0c2b14', '#5dff8a', 32), fog: false })
    );
    sign.position.set(0, 3.72, 0.18);
    gateGroup.add(sign);

    // 3-Crystal Lock Box on Parking Door
    const lockGroup = new THREE.Group();
    lockGroup.position.set(0, 1.55, 0.22);
    gateGroup.add(lockGroup);
    const lBox = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.9, 0.16), darkSteel);
    lockGroup.add(lBox);
    const slotMats: THREE.MeshBasicMaterial[] = [];
    for (let i = 0; i < 3; i++) {
      const sm = new THREE.MeshBasicMaterial({ color: 0x330d1e, fog: false });
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.06), sm);
      s.position.set(0, 0.22 - i * 0.22, 0.09);
      lockGroup.add(s);
      slotMats.push(sm);
    }

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 3.4, 0.7),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.position.set(0, 1.7, 0.15);
    gateGroup.add(hit);
    hit.userData = { kind: 'parkDoor' };
    this.rayTargets.push(hit);

    // Lit descent stairwell behind the door!
    const stairGlow = new THREE.PointLight(0xff2f88, 12, 14, 1.4);
    stairGlow.position.set(cx, 2.8, py * S);
    fg.add(stairGlow);

    return {
      cell,
      doorMesh,
      lockGroup,
      hit,
      slotMats,
      light: stairGlow,
      installed: 0,
      unlocked: false,
      openT: 0,
    };
  }

  requestElevatorFloor(targetFloor: number) {
    if (!this.depLift || !this.depLift.unlocked || this.elevPhase !== 'idle' || this.caughtBy || this.won) return;
    const allowed = nextFloorOf(this.currentFloor);
    if (targetFloor === this.currentFloor) {
      audio.elevatorClick();
      this.cb.onMessage(`Sen şu wagt ${this.currentFloor}-nji etažda!`, 'info');
      return;
    }
    if (targetFloor !== allowed) {
      audio.denied();
      this.cb.onMessage(`🔒 Beýleki etažlara gidip bolmaýar! Diňe ${allowed === 6 ? 'PARKOFKA' : allowed + '-nji etaž'} düwmesine bas!`, 'warn');
      return;
    }
    audio.elevatorClick();
    this.elevTarget = targetFloor;
    this.elevPhase = 'closing';
    this.elevTimer = 0;
    this.elevMoving = true;
    this.camZoom = false;
    audio.elevatorDoor(false);
    this.cb.onMessage(`Lift ${targetFloor === 6 ? 'PARKOFKA' : targetFloor + '-nji etaž'} (${FLOOR_NAMES[targetFloor]}) barýar...`, 'good');
  }

  private isPlayerInDepartureLift() {
    if (!this.depLift || !this.depLift.unlocked) return false;
    const [ex, ey] = this.depLift.cell;
    return Math.abs(this.player.x - ex * S) < S / 2 - 0.12 && Math.abs(this.player.z - ey * S) < S / 2 - 0.12;
  }

  private isPlayerInCamRoom() {
    const x = this.player.x;
    const z = this.player.z;
    if (this.currentFloor === 6) {
      return x >= 2 * S - S / 2 && x <= 3 * S + S / 2 && z >= 10 * S - S / 2 && z <= 11 * S + S / 2;
    }
    return x >= 5 * S - S / 2 && x <= 6 * S + S / 2 && z >= 10 * S - S / 2 && z <= 11 * S + S / 2;
  }

  private isNearCar() {
    if (this.currentFloor !== 6 || !this.carRig || this.inCar) return false;
    return Math.hypot(this.player.x - this.carPos.x, this.player.z - this.carPos.z) < 4.2;
  }

  toggleCamZoom() {
    if (!this.isPlayerInCamRoom() || this.elevMoving || this.caughtBy || this.won || this.inCar) return;
    this.camZoom = !this.camZoom;
    audio.elevatorClick();
  }

  enterGetawayCar() {
    if (this.currentFloor !== 6 || !this.carRepaired || this.inCar || this.caughtBy || this.won) return;
    this.inCar = true;
    this.camZoom = false;
    this.rigGroup.visible = false;
    this.hands.forEach((h) => {
      h.state = 'idle';
      h.group.visible = false;
      h.cableSegs.forEach((s) => (s.visible = false));
    });
    if (this.carRig) this.carRig.group.visible = false;
    this.cockpit.group.visible = true;
    this.carYaw = 0;
    this.yaw = 0;
    this.pitch = 0;
    audio.startCarEngine();
    audio.carHorn();
    this.cb.onMessage('🚗 GAZ BER! Rampadan ýokaryk çykyp, garaňky tokaýdan gaç!', 'good');
    this.hudT = 0;
  }

  interactWithCarButton() {
    if (this.currentFloor !== 6 || !this.carRig || this.inCar) return;
    this.tryInteractWithCar(this.carPos);
  }

  honkCarHorn() {
    if (this.inCar) audio.carHorn();
  }

  // ---------------- CLEAR & LOAD STAGE ----------------
  private clearFloorGroup() {
    this.cctvCams.forEach((c) => {
      c.rt.dispose();
      c.mat.dispose();
    });
    this.cctvCams = [];
    this.cctvIdx = 0;
    this.rayTargets = [];
    this.lamps = [];
    this.colliders = [];
    this.collectibles = [];
    this.bonusItems = [];
    this.shadowEyes = [];
    this.depLift = null;
    this.parkDoor = null;
    this.carRig = null;
    this.rampShutter = null;
    this.rampOpenT = 0;
    this.monster = null;
    this.anomalySeenCam = null;

    this.floorGroup.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry && m.geometry !== this.sparkGeo) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((mt) => mt.dispose());
      else mat?.dispose();
    });
    while (this.floorGroup.children.length) {
      this.floorGroup.remove(this.floorGroup.children[0]);
    }
  }

  private loadFloor(floor: number, initial = false) {
    this.clearFloorGroup();
    this.currentFloor = floor;
    this.elevDisplayFloor = floor;
    this.stageFound = 0;
    this.grid = this.floorGrids[floor];
    const rng = mulberry32(floor * 4411 + 77);
    const { W, H, grid } = this;
    const fg = this.floorGroup;

    const fogCfg: Record<number, { color: number; density: number; amb: number; ambI: number }> = {
      1: { color: 0x030503, density: 0.072, amb: 0x354048, ambI: 0.45 },
      2: { color: 0x070503, density: 0.075, amb: 0x453a28, ambI: 0.46 },
      3: { color: 0x070209, density: 0.068, amb: 0x422a4a, ambI: 0.48 },
      4: { color: 0x060204, density: 0.068, amb: 0x3d2228, ambI: 0.5 },
      5: { color: 0x090102, density: 0.085, amb: 0x3a1414, ambI: 0.38 },
      6: { color: 0x04070a, density: 0.042, amb: 0x364454, ambI: 0.52 },
    };
    const fc = fogCfg[floor];
    (this.scene.fog as THREE.FogExp2).color.setHex(fc.color);
    (this.scene.fog as THREE.FogExp2).density = fc.density;
    this.scene.background = new THREE.Color(fc.color);
    this.camLight.color.setHex(fc.amb);
    this.camLight.intensity = fc.ambI;

    if (floor !== 1) {
    // Ground & Garage/Building Ceiling
    const ft = floorTexture(floor);
    ft.repeat.set(floor === 4 ? W * 2 : (W * S) / 4, floor === 4 ? H * 2 : (H * S) / 4);
    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(W * S, H * S),
      new THREE.MeshStandardMaterial({
        map: ft,
        roughness: floor === 3 ? 0.32 : floor === 6 ? 0.72 : 0.65,
        metalness: floor === 3 ? 0.25 : 0.08,
      })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(((W - 1) * S) / 2, 0, ((H - 1) * S) / 2);
    fg.add(floorMesh);

    const ct = ceilingTexture(floor);
    ct.repeat.set(floor === 4 ? W * 2 : (W * S) / 4, floor === 4 ? H * 2 : (H * S) / 4);
    const ceilMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(W * S, H * S),
      new THREE.MeshStandardMaterial({ map: ct, roughness: 0.92 })
    );
    ceilMesh.rotation.x = Math.PI / 2;
    ceilMesh.position.set(((W - 1) * S) / 2, WALL_H, ((H - 1) * S) / 2);
    fg.add(ceilMesh);
    this.rayTargets.push(floorMesh, ceilMesh);

    // Walls (instanced)
    const wallCells: [number, number][] = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (grid[y][x] !== 1) continue;
        const adj =
          !this.isWallCell(x + 1, y) ||
          !this.isWallCell(x - 1, y) ||
          !this.isWallCell(x, y + 1) ||
          !this.isWallCell(x, y - 1);
        if (adj) wallCells.push([x, y]);
      }
    }
    const variants = [wallTexture(0, floor), wallTexture(1, floor)];
    const buckets: [number, number][][] = [[], []];
    wallCells.forEach((c) => buckets[rng() < 0.65 ? 0 : 1].push(c));
    const box = new THREE.BoxGeometry(S, WALL_H, S);
    const m4 = new THREE.Matrix4();
    buckets.forEach((cells, i) => {
      if (!cells.length) return;
      const im = new THREE.InstancedMesh(
        box,
        new THREE.MeshStandardMaterial({ map: variants[i], roughness: floor === 4 ? 0.9 : 0.82 }),
        cells.length
      );
      cells.forEach(([x, y], k) => {
        m4.makeTranslation(x * S, WALL_H / 2, y * S);
        im.setMatrixAt(k, m4);
      });
      im.instanceMatrix.needsUpdate = true;
      fg.add(im);
      this.rayTargets.push(im);
    });
    } else {
      this.buildHospitalModel();
    }

    if (floor === 6) {
      this.buildStage6ParkingAndForest(rng);
      return;
    }

    // Arrival lift cab at (8, 12) on Floors 2..5
    if (floor >= 2 && floor <= 5) {
      this.buildArrivalLiftCab([8, 12]);
    }

    // Locked Departure Lift on Floors 1..4 OR Locked Parking Garage Door on Floor 5!
    let targetPoiCell: [number, number] = [8, 11];
    if (floor <= 4) {
      const cfg = DEP_LIFT_CONFIG[floor];
      this.depLift = this.buildDepartureLiftCab(cfg.cell, cfg.dirZ, floor);
      targetPoiCell = [cfg.cell[0], cfg.cell[1] + cfg.dirZ];
    } else if (floor === 5) {
      this.parkDoor = this.buildParkingGarageDoor([8, 1]);
      targetPoiCell = [8, 2];
    }

    // Lobby sign
    const obj = FLOOR_OBJECTIVES[floor];
    const floorBanner = new THREE.Mesh(
      new THREE.PlaneGeometry(3.3, 0.84),
      new THREE.MeshBasicMaterial({ map: signTexture(`${floor}-NJI: ${FLOOR_NAMES[floor]}`, '#14080a', obj.color, 26) })
    );
    floorBanner.position.set(7 * S, 2.85, 10.5 * S + 0.06);
    if (floor !== 1) fg.add(floorBanner);

    // Candidate open maze cells
    const mazeFloors: [number, number][] = [];
    for (let y = 2; y <= 9; y++) {
      for (let x = 1; x < W - 1; x++) {
        if (grid[y][x] === 0 && !(x === targetPoiCell[0] && y === targetPoiCell[1])) {
          mazeFloors.push([x, y]);
        }
      }
    }

    const startRef: [number, number] = floor === 1 ? [8, 4] : [8, 11];
    const { dist } = this.bfs(startRef);

    // Pick 3 well-separated reachable cells for this floor's 3 Required Items!
    const reachable = shuffleWith(
      mazeFloors.filter(([x, y]) => dist[y][x] >= (floor === 1 ? 1 : 3)),
      rng
    );
    const chosenCells: [number, number][] = [];
    if (floor === 1) {
      // Fuses are hidden at random spots along the hospital hallway (same spots after dying: seeded)
      const r1 = mulberry32(this.seed);
      const rows = shuffleWith([5, 6, 7, 8, 9, 10], r1);
      const picked: number[] = [];
      for (const r of rows) if (picked.every((q) => Math.abs(q - r) >= 2)) picked.push(r);
      for (const r of rows) if (picked.length < 3 && !picked.includes(r)) picked.push(r);
      picked.slice(0, 3).forEach((r) => chosenCells.push([8, r]));
    }
    for (const c of reachable) {
      if (chosenCells.length >= 3) break;
      if (chosenCells.every((o) => Math.abs(o[0] - c[0]) + Math.abs(o[1] - c[1]) >= 4)) {
        chosenCells.push(c);
      }
    }
    for (const c of reachable) {
      if (chosenCells.length >= 3) break;
      if (!chosenCells.includes(c)) chosenCells.push(c);
    }

    chosenCells.forEach(([x, y], idx) => {
      this.makeFloorArtifact(x, y, floor, idx);
    });

    // Spawn 1 Bonus Battery + 1 Secret Hint Note per floor
    const bonusCands = reachable.filter((c) => !chosenCells.includes(c));
    if (bonusCands[0]) this.makeBattery(bonusCands[0][0], bonusCands[0][1]);
    if (bonusCands[1]) this.makeNote(bonusCands[1][0], bonusCands[1][1], NOTE_WHISPERS[floor]);

    // Camera Room with 4 Live Monitors (CAM-01 shows the Departure Lift / Parking Gate!)
    if (floor !== 1) this.buildCameraRoom(targetPoiCell, chosenCells[0] || [8, 6], mazeFloors, floor === 5 ? 'PARK GAPY' : 'TÄZE LIFT');

    // Lighting, Props, Wall Decor, Shadow Eyes
    this.buildFloorLighting(floor, mazeFloors, rng);

    const bloodTexs = [bloodDecal(), bloodDecal()];
    mazeFloors.forEach(([x, y]) => {
      const isObj = chosenCells.some((c) => c[0] === x && c[1] === y);
      if (rng() < (floor === 5 ? 0.34 : 0.22) && floor !== 4) {
        const d = new THREE.Mesh(
          new THREE.PlaneGeometry(2 + rng() * 1.4, 2 + rng() * 1.4),
          new THREE.MeshStandardMaterial({
            map: bloodTexs[Math.floor(rng() * 2)],
            transparent: true,
            depthWrite: false,
            roughness: 0.2,
          })
        );
        d.rotation.x = -Math.PI / 2;
        d.rotation.z = rng() * Math.PI * 2;
        d.position.set(x * S + (rng() - 0.5) * 1.6, 0.012, y * S + (rng() - 0.5) * 1.6);
        fg.add(d);
      }
      if (isObj) return;
      const r = rng();
      if (floor === 1) {
        // hospital hallway model already has its own look: no extra props
      } else if (false as boolean) {
        if (r < 0.11) this.makeBed(x, y, rng);
        else if (r < 0.18) this.makeWheelchair(x, y, rng);
        else if (r < 0.23) this.makeIV(x, y, rng);
        else if (r < 0.28) this.makeGurney(x, y, rng);
      } else if (floor === 2) {
        if (r < 0.16) this.makeSchoolDesk(x, y, rng);
        else if (r < 0.28) this.makeLocker(x, y, rng);
      } else if (floor === 3) {
        if (r < 0.13) this.makeMannequin(x, y, rng);
        else if (r < 0.22) this.makeDisplayCounter(x, y, rng);
        else if (r < 0.28) this.makeShoppingCart(x, y, rng);
      } else if (floor === 4) {
        if (r < 0.12) this.makeMCBlockProp(x, y, 'tnt', rng);
        else if (r < 0.22) this.makeMCBlockProp(x, y, 'wood', rng);
        else if (r < 0.3) this.makeMCBlockProp(x, y, 'obsidian', rng);
        else if (r < 0.37) this.makeMCLavaCrack(x, y);
      } else {
        if (r < 0.14) this.makeHangingChain(x, y, rng);
        else if (r < 0.25) this.makeBrazier(x, y);
        else if (r < 0.34) this.makeSkullPile(x, y, rng);
      }
    });

    // Add a hospital bed & IV in Floor 1's starting patient ward for immersive wake-up!
    if (floor !== 1) {
      this.buildWallDecor(floor, mazeFloors, rng);
      this.buildShadowEyes(mazeFloors, rng, floor === 4 ? 0xff1e1e : floor === 5 ? 0xff4422 : floor === 3 ? 0xff66dd : 0xffffff);
    }

    // Spawn floor anomaly far from player start!
    // Floor 1: the anomaly wakes up after the 2nd fuse is taken (see updateFloor1Anomaly)
    this.anomalyArmed = floor === 1;
    if (floor !== 1) {
      const mType = FLOOR_MONSTER[floor];
      const mon = new Monster(mType);
      const spawnCands = mazeFloors.filter(([x, y]) => dist[y][x] >= 7);
      const sc = spawnCands.length ? spawnCands[Math.floor(rng() * spawnCands.length)] : chosenCells[0] || [8, 4];
      mon.pos.set(sc[0] * S, 0, sc[1] * S);
      mon.model.group.position.copy(mon.pos);
      fg.add(mon.model.group);
      this.rayTargets.push(mon.hit);
      this.monster = mon;
    }

    this.graceTimer = initial ? 6.0 : 3.2;
    if (!initial) {
      audio.setFloorAmbient(floor);
      const goalTxt = floor === 5 ? 'PARKOFKA GAPYSYNY aç!' : 'TÄZE LIFTI tap we aç!';
      this.cb.onMessage(`${floor}-nji Etaž (${FLOOR_NAMES[floor]}): 3 × ${obj.icon} ${obj.name} tap we ${goalTxt}`, 'warn');
    }
  }

  // ---------------- STAGE 6: UNDERGROUND PARKING + CAR + RAMP + FOREST ----------------
  private buildStage6ParkingAndForest(rng: () => number) {
    const fg = this.floorGroup;
    this.installedParts.clear();
    this.carRepaired = false;
    this.inCar = false;
    this.carSpeed = 0;
    this.enteredForestShown = false;

    // Position player at South Stairwell Entrance facing North toward the Broken Getaway Car!
    this.player.set(8 * S, 0, 12 * S);
    this.playerY = 0;
    this.velY = 0;
    this.yaw = 0;
    this.pitch = 0;

    // Build Ramp & Outdoor Haunted Forest North of z = 6!
    const { rampShutter } = buildRampAndHauntedForest(fg, rng);
    this.rampShutter = rampShutter;

    // Build Broken Getaway Car in center bay at (32, 0, 28) -> cell (8, 7)
    this.carPos.set(GARAGE_CENTER_X, 0, 7 * S);
    const car = buildGetawayCar();
    car.group.position.copy(this.carPos);
    car.hit.userData = { kind: 'car' };
    fg.add(car.group);
    this.rayTargets.push(car.hit);
    this.carRig = car;
    this.colliders.push({
      minX: this.carPos.x - 1.15,
      maxX: this.carPos.x + 1.15,
      minZ: this.carPos.z - 2.3,
      maxZ: this.carPos.z + 2.3,
      isCar: true,
    });

    // Overhead spotlight above the Getaway Car
    const carSpot = new THREE.PointLight(0xd8f0ff, 14, 18, 1.4);
    carSpot.position.set(this.carPos.x, WALL_H - 0.4, this.carPos.z);
    fg.add(carSpot);

    // Abandoned wrecked cars parked in side bays
    const baySpots: [number, number, number, number][] = [
      [2 * S, 3 * S, 0.3, 0x3d2222],
      [14 * S, 3 * S, -0.25, 0x22362a],
      [2 * S, 7 * S, 1.5, 0x2f2f38],
      [14 * S, 7 * S, -1.45, 0x3b3222],
      [13 * S, 11 * S, 0.15, 0x252b34],
    ];
    baySpots.forEach(([bx, bz, rotY, col]) => {
      const wc = buildWreckedCarProp(col);
      wc.position.set(bx, 0, bz);
      wc.rotation.y = rotY;
      fg.add(wc);
      const horizontal = Math.abs(Math.sin(rotY)) > 0.7;
      this.addCollider(bx, bz, horizontal ? 4.0 : 2.0, horizontal ? 2.0 : 4.0, false);
    });

    // Spawn the 4 Car Parts in the 4 corners/bays of the Parking Garage!
    const partCells: [number, number][] = [
      [2, 5],   // Wheel (West bay)
      [14, 5],  // Car Battery (East bay)
      [14, 9],  // Fuel Jerrycan (South-East bay)
      [5, 2],   // Car Ignition Key (North-West near ramp)
    ];
    CAR_PARTS.forEach((def, idx) => {
      const [cx, cy] = partCells[idx];
      this.makeCarPartCollectible(cx, cy, def);
    });

    // Bonus Battery & Note in Parking Garage
    this.makeBattery(11, 10);
    this.makeNote(6, 11, NOTE_WHISPERS[6]);

    // Garage Fluorescent Tubes
    const garageCells: [number, number][] = [
      [4, 3],
      [12, 3],
      [4, 7],
      [12, 7],
      [8, 10],
      [8, 4],
    ];
    garageCells.forEach(([lx, ly], idx) => {
      const mat = new THREE.MeshBasicMaterial({ color: 0xcfe8ff });
      const tube = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.36), mat);
      tube.position.set(lx * S, WALL_H - 0.05, ly * S);
      fg.add(tube);
      let light: THREE.PointLight | null = null;
      if (idx < 4 || this.settings.quality === 'high') {
        light = new THREE.PointLight(0xc8e4ff, 9.5, 16, 1.5);
        light.position.set(lx * S, WALL_H - 0.45, ly * S);
        fg.add(light);
      }
      this.lamps.push({ light, mat, pos: tube.position.clone(), base: 9.5, seed: idx * 17, broken: false });
    });

    // Security Camera Room in Garage at (2..3, 10..11) entered from (4, 11)
    this.buildGarageCameraRoom();

    // Stalking Anomaly in the Underground Parking Garage!
    const mon = new Monster('long');
    mon.pos.set(14 * S, 0, 2 * S);
    mon.model.group.position.copy(mon.pos);
    fg.add(mon.model.group);
    this.rayTargets.push(mon.hit);
    this.monster = mon;

    this.graceTimer = 4.0;
    audio.setFloorAmbient(5);
    this.cb.onMessage('🚗 ÝERASTY PARKOFKA: Maşynyň 4 bölegini tapyp oňar we tokaýdan gaç!', 'good');
    this.hudT = 0;
  }

  private buildGarageCameraRoom() {
    const fg = this.floorGroup;
    const metal = new THREE.MeshStandardMaterial({ map: metalTexture('#2a2f33'), metalness: 0.8, roughness: 0.42 });

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 0.58),
      new THREE.MeshBasicMaterial({ map: signTexture('KAMERA OTAGY', '#052611', '#4bff88', 32) })
    );
    sign.position.set(3.5 * S + 0.16, 3.55, 11 * S);
    sign.rotation.y = Math.PI / 2;
    fg.add(sign);

    const crLight = new THREE.PointLight(0x66ff99, 6, 10, 1.5);
    crLight.position.set(2.5 * S, WALL_H - 0.5, 10.8 * S);
    fg.add(crLight);

    const deskX = 1.55 * S + 0.6;
    const deskZ = 10.9 * S;
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 3.6), metal);
    desk.position.set(deskX, 0.45, deskZ);
    fg.add(desk);
    this.addCollider(deskX, deskZ, 1.25, 3.65, false);

    const camDefs: { label: string; sub: string; cell: [number, number]; look: [number, number] }[] = [
      { label: 'CAM-01', sub: 'MAŞYN', cell: [8, 9], look: [8, 7] },
      { label: 'CAM-02', sub: 'RAMPA', cell: [8, 4], look: [8, 2] },
      { label: 'CAM-03', sub: 'GÜNBATAR', cell: [3, 6], look: [2, 4] },
      { label: 'CAM-04', sub: 'GÜNDOGAR', cell: [13, 6], look: [14, 5] },
    ];
    this.mountMonitorRack(deskX, deskZ, camDefs, metal);
  }

  // ---------------- COLLECTIBLE BUILDERS ----------------
  private makeFloorArtifact(x: number, y: number, floor: number, idx: number) {
    const info: FloorObjective = FLOOR_OBJECTIVES[floor];
    const g = new THREE.Group();

    if (info.kind === 'fuse') {
      const glass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.54, 12),
        new THREE.MeshBasicMaterial({ color: 0xffe860, transparent: true, opacity: 0.92, fog: false })
      );
      glass.rotation.z = Math.PI / 2;
      g.add(glass);
      const capMat = new THREE.MeshStandardMaterial({ color: 0xbbbbbb, metalness: 1, roughness: 0.25 });
      [-0.31, 0.31].forEach((o) => {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 12), capMat);
        c.rotation.z = Math.PI / 2;
        c.position.x = o;
        g.add(c);
      });
    } else if (info.kind === 'key') {
      const gold = new THREE.MeshStandardMaterial({ color: 0xffc633, emissive: 0xff9900, emissiveIntensity: 0.7, metalness: 0.95, roughness: 0.2 });
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 8, 18), gold);
      bow.position.x = -0.28;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.68, 8), gold);
      shaft.rotation.z = Math.PI / 2;
      shaft.position.x = 0.12;
      const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.18, 0.045), gold);
      tooth1.position.set(0.28, -0.1, 0);
      const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.045), gold);
      tooth2.position.set(0.41, -0.08, 0);
      g.add(bow, shaft, tooth1, tooth2);
    } else if (info.kind === 'keycard') {
      const card = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.44, 0.05),
        new THREE.MeshStandardMaterial({ color: 0x0b2538, emissive: 0x1188aa, emissiveIntensity: 0.6, metalness: 0.8, roughness: 0.25 })
      );
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.69, 0.1, 0.06), new THREE.MeshBasicMaterial({ color: 0x44f2ff, fog: false }));
      stripe.position.y = 0.11;
      const chip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.06), new THREE.MeshBasicMaterial({ color: 0xffd044, fog: false }));
      chip.position.set(-0.18, -0.08, 0);
      g.add(card, stripe, chip);
    } else if (info.kind === 'diamond') {
      const dTex = mcBlockTexture('diamond');
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.56), new THREE.MeshBasicMaterial({ map: dTex, fog: false }));
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.62, 0.62),
        new THREE.MeshBasicMaterial({ color: 0x7affff, wireframe: true, fog: false })
      );
      g.add(cube, frame);
    } else {
      const oct = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.38, 0),
        new THREE.MeshBasicMaterial({ color: 0xff2b88, transparent: true, opacity: 0.92, fog: false })
      );
      oct.scale.set(0.82, 1.38, 0.82);
      const inner = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.025, 6, 18), new THREE.MeshBasicMaterial({ color: 0xff80c0, fog: false }));
      ring.rotation.x = Math.PI / 2;
      g.add(oct, inner, ring);
    }

    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture('255,255,255'),
        color: info.hex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    sp.scale.set(2.6, 2.6, 1);
    g.add(sp);

    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.78, 8, 8),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    g.add(hit);

    const high = idx === 1; // 1 of the 3 items is mounted high near the ceiling so GrabPack range shines!
    const base = new THREE.Vector3(x * S, high ? 3.1 : 1.35, y * S);
    g.position.copy(base);
    if (!high) {
      const ped = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.92, 0.68),
        new THREE.MeshStandardMaterial({ color: floor === 4 ? 0x262133 : 0x3b3b34, roughness: 0.7 })
      );
      ped.position.set(base.x, 0.46, base.z);
      this.floorGroup.add(ped);
    } else {
      const cage = new THREE.Mesh(
        new THREE.TorusGeometry(0.5, 0.025, 4, 16),
        new THREE.MeshStandardMaterial({ color: 0x666666, metalness: 0.85 })
      );
      cage.position.set(base.x, 3.1, base.z);
      cage.rotation.x = Math.PI / 2;
      this.floorGroup.add(cage);
    }

    let light: THREE.PointLight | null = null;
    if (this.settings.quality === 'high' && idx === 0) {
      light = new THREE.PointLight(info.hex, 3.8, 7, 2);
      light.position.copy(base);
      this.floorGroup.add(light);
    }
    this.floorGroup.add(g);

    const colObj: CollectibleObj = {
      id: `f${floor}-item-${idx}`,
      kind: 'item',
      group: g,
      hit,
      base,
      light,
      taken: false,
      floor,
      name: info.name,
      icon: info.icon,
      color: info.color,
      hex: info.hex,
    };
    hit.userData = { kind: 'item', colObj };
    this.collectibles.push(colObj);
    this.rayTargets.push(hit);
  }

  private makeCarPartCollectible(x: number, y: number, def: CarPartDef) {
    const g = buildCarPartMesh(def.part);
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture('255,255,255'),
        color: def.hex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    sp.scale.set(2.8, 2.8, 1);
    g.add(sp);

    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.85, 8, 8),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    g.add(hit);

    const base = new THREE.Vector3(x * S, 1.35, y * S);
    g.position.copy(base);
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.85, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x2d3238, metalness: 0.6, roughness: 0.55 })
    );
    crate.position.set(base.x, 0.425, base.z);
    this.floorGroup.add(crate, g);

    const colObj: CollectibleObj = {
      id: `carpart-${def.part}`,
      kind: 'carpart',
      group: g,
      hit,
      base,
      light: null,
      taken: false,
      floor: 6,
      name: def.name,
      icon: def.icon,
      color: def.color,
      hex: def.hex,
      partKind: def.part,
    };
    hit.userData = { kind: 'carpart', colObj };
    this.collectibles.push(colObj);
    this.rayTargets.push(hit);
  }

  private makeBattery(x: number, y: number) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.34, 10),
      new THREE.MeshBasicMaterial({ color: 0x22ff99, fog: false })
    );
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 8), new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 1 }));
    cap.position.y = 0.2;
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    g.add(body, cap, hit);
    const base = new THREE.Vector3(x * S, 1.15, y * S);
    g.position.copy(base);
    this.floorGroup.add(g);
    const item: BonusItem = { kind: 'battery', group: g, hit, base, taken: false };
    hit.userData = { kind: 'battery', bonus: item };
    this.bonusItems.push(item);
    this.rayTargets.push(hit);
  }

  private makeNote(x: number, y: number, noteText: string) {
    const g = new THREE.Group();
    const sheet = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.03, 0.56),
      new THREE.MeshBasicMaterial({ color: 0xffe8c2, fog: false })
    );
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.08), new THREE.MeshBasicMaterial({ color: 0xbb0000, fog: false }));
    mark.position.z = -0.1;
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    g.add(sheet, mark, hit);
    const base = new THREE.Vector3(x * S, 1.1, y * S);
    g.position.copy(base);
    g.rotation.set(0.3, Math.random() * Math.PI, 0);
    this.floorGroup.add(g);
    const item: BonusItem = { kind: 'note', group: g, hit, base, taken: false, noteText };
    hit.userData = { kind: 'note', bonus: item };
    this.bonusItems.push(item);
    this.rayTargets.push(hit);
  }

  // ---------------- CAMERA ROOM ----------------
  private buildCameraRoom(
    poiCell: [number, number],
    itemCell: [number, number],
    mazeFloors: [number, number][],
    poiLabel: string
  ) {
    const fg = this.floorGroup;
    const metal = new THREE.MeshStandardMaterial({ map: metalTexture('#2a2f33'), metalness: 0.8, roughness: 0.42 });

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.0, S), metal);
    lintel.position.set(6.5 * S, WALL_H - 0.5, 11 * S);
    fg.add(lintel);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 0.58),
      new THREE.MeshBasicMaterial({ map: signTexture('KAMERA OTAGY', '#052611', '#4bff88', 32) })
    );
    sign.position.set(6.5 * S + 0.16, 3.58, 11 * S);
    sign.rotation.y = Math.PI / 2;
    fg.add(sign);

    const crBulb = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.06, 0.4), new THREE.MeshBasicMaterial({ color: 0x80ffaa }));
    crBulb.position.set(5.5 * S, WALL_H - 0.05, 10.8 * S);
    fg.add(crBulb);
    const crLight = new THREE.PointLight(0x66ff99, 6, 10, 1.5);
    crLight.position.set(5.5 * S, WALL_H - 0.5, 10.8 * S);
    fg.add(crLight);

    const deskX = 4.55 * S + 0.6;
    const deskZ = 10.9 * S;
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 3.6), metal);
    desk.position.set(deskX, 0.45, deskZ);
    fg.add(desk);
    this.addCollider(deskX, deskZ, 1.25, 3.65, false);

    const objInfo = FLOOR_OBJECTIVES[this.currentFloor];
    const eastCand = mazeFloors.find(([x, y]) => x >= 12 && y <= 5) || mazeFloors[Math.floor(mazeFloors.length * 0.75)] || [12, 5];
    const westCand = mazeFloors.find(([x, y]) => x <= 5 && y <= 5) || mazeFloors[0] || [3, 5];
    const camDefs: { label: string; sub: string; cell: [number, number]; look: [number, number] }[] = [
      { label: 'CAM-01', sub: poiLabel, cell: [poiCell[0], Math.min(10, poiCell[1] + 1)], look: poiCell },
      { label: 'CAM-02', sub: objInfo.shortName.toUpperCase(), cell: [itemCell[0], Math.min(9, itemCell[1] + 1)], look: itemCell },
      { label: 'CAM-03', sub: 'GÜNBATAR', cell: westCand, look: [Math.min(14, westCand[0] + 2), Math.min(9, westCand[1] + 1)] },
      { label: 'CAM-04', sub: 'GÜNDOGAR', cell: eastCand, look: [Math.max(2, eastCand[0] - 2), Math.min(9, eastCand[1] + 2)] },
    ];
    this.mountMonitorRack(deskX, deskZ, camDefs, metal);
  }

  private mountMonitorRack(
    deskX: number,
    deskZ: number,
    camDefs: { label: string; sub: string; cell: [number, number]; look: [number, number] }[],
    metal: THREE.Material
  ) {
    const fg = this.floorGroup;
    const rtW = this.settings.quality === 'high' ? 256 : 160;
    const rtH = this.settings.quality === 'high' ? 160 : 104;
    const offsets: [number, number][] = [
      [-0.82, 2.02],
      [0.82, 2.02],
      [-0.82, 1.05],
      [0.82, 1.05],
    ];
    camDefs.forEach((def, idx) => {
      const [dz, py] = offsets[idx];
      let [cx, cy] = def.cell;
      if (this.isWallCell(cx, cy)) {
        const adj: [number, number][] = [
          [def.look[0] + 1, def.look[1]],
          [def.look[0] - 1, def.look[1]],
          [def.look[0], def.look[1] + 1],
          [def.look[0], def.look[1] - 1],
        ];
        const openAdj = adj.find(([ax, ay]) => !this.isWallCell(ax, ay));
        if (openAdj) [cx, cy] = openAdj;
        else [cx, cy] = def.look;
      }
      const lookPos = new THREE.Vector3(def.look[0] * S, 1.25, def.look[1] * S);
      const pos = new THREE.Vector3(cx * S, WALL_H - 0.65, cy * S);
      if (cx === def.look[0] && cy === def.look[1]) {
        pos.x += S * 0.36;
        pos.z += S * 0.36;
      }

      const dome = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.42), metal);
      dome.position.copy(pos);
      dome.lookAt(lookPos);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff2222, fog: false }));
      led.position.set(0, 0.08, 0.22);
      dome.add(led);
      fg.add(dome);

      const cam = new THREE.PerspectiveCamera(72, rtW / rtH, 0.2, 46);
      cam.position.copy(pos);
      cam.lookAt(lookPos);

      const rt = new THREE.WebGLRenderTarget(rtW, rtH, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: true,
      });

      const mat = new THREE.ShaderMaterial({
        uniforms: {
          tDiffuse: { value: rt.texture },
          uTime: { value: 0 },
          uAlert: { value: 0 },
        },
        vertexShader: CCTV_VERT,
        fragmentShader: CCTV_FRAG,
      });

      const tvGroup = new THREE.Group();
      tvGroup.position.set(deskX - 0.15, py, deskZ + dz);
      tvGroup.rotation.y = Math.PI / 2 + (dz < 0 ? 0.1 : -0.1);

      const boxBody = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.88, 0.48), metal);
      tvGroup.add(boxBody);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 0.72), mat);
      screen.position.z = 0.245;
      tvGroup.add(screen);

      const lblPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(1.32, 0.2),
        new THREE.MeshBasicMaterial({ map: cctvLabelTexture(def.label, def.sub) })
      );
      lblPlane.position.set(0, -0.46, 0.25);
      tvGroup.add(lblPlane);

      const alertMat = new THREE.MeshBasicMaterial({ color: 0x164422, fog: false });
      const alertLed = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.055, 0.04), alertMat);
      alertLed.position.set(0, 0.43, 0.25);
      tvGroup.add(alertLed);

      fg.add(tvGroup);
      this.cctvCams.push({ cam, rt, mat, alertMat, pos, label: def.label, cell: [cx, cy] });
    });
  }

  private buildFloorLighting(floor: number, mazeFloors: [number, number][], rng: () => number) {
    const fg = this.floorGroup;
    const lampColor =
      floor === 1 ? 0xcfe8ff : floor === 2 ? 0xffd288 : floor === 3 ? 0xff70d8 : floor === 4 ? 0xff6030 : 0xff4020;
    const lampGeo = floor === 4 ? new THREE.BoxGeometry(0.32, 0.32, 0.32) : new THREE.BoxGeometry(1.4, 0.08, 0.36);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x2b2b2b, metalness: 0.65, roughness: 0.4 });
    let realLights = 0;
    const maxLights = this.settings.quality === 'high' ? 6 : 3;

    const extraCells: [number, number][] = floor === 1 ? [[8, 11], [2, 11]] : [[8, 11], [9, 11]];
    shuffleWith([...mazeFloors, ...extraCells], rng).forEach(([x, y]) => {
      const mandatory = (x === 8 && y === 11) || (floor === 1 && x === 2 && y === 11);
      if (rng() > 0.38 && !mandatory) return;
      const broken = rng() < 0.28 && !mandatory;
      const col = floor === 3 && rng() < 0.5 ? 0x33e5ff : lampColor;
      const mat = new THREE.MeshBasicMaterial({ color: broken ? 0x1c1c1c : col, fog: floor === 4 });
      const lamp = new THREE.Mesh(lampGeo, mat);
      lamp.position.set(x * S, floor === 4 ? WALL_H - 0.18 : WALL_H - 0.05, y * S);
      if (floor !== 4) {
        lamp.rotation.y = rng() < 0.5 ? 0 : Math.PI / 2;
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.46), frameMat);
        frame.position.y = 0.04;
        lamp.add(frame);
      }
      fg.add(lamp);
      let light: THREE.PointLight | null = null;
      if (!broken && (realLights < maxLights || mandatory)) {
        light = new THREE.PointLight(col, floor === 5 ? 10 : 8.5, 14, 1.55);
        light.position.set(x * S, WALL_H - 0.48, y * S);
        fg.add(light);
        realLights++;
      }
      this.lamps.push({ light, mat, pos: lamp.position.clone(), base: floor === 5 ? 10 : 8.5, seed: rng() * 100, broken });
    });
  }

  private buildWallDecor(floor: number, mazeFloors: [number, number][], rng: () => number) {
    const fg = this.floorGroup;
    let placed = 0;
    const hospTexts = ['3 SIGORTA TAP', 'LIFTI AÇ', 'YZYŇA SERETME', 'OL ŞU ÝERDE', 'KÖMEK ET', 'GAÇ'];
    const schoolTexts = ['BAŞGA LIFT TAP', '2 + 2 = ÖLÜM', 'MUGALLYM GELÝÄR', 'GÖZÜŇI AÝYRMA', '3 AÇAR!'];
    const mallSigns: [string, string][] = [
      ['KAFE', '#ff3db8'],
      ['LIFT ↗', '#38ff9a'],
      ['OÝUN', '#38d8ff'],
      ['SATUW', '#ffd438'],
      ['MODA', '#ff5252'],
    ];

    for (const [x, y] of shuffleWith([...mazeFloors], rng)) {
      if (placed >= 7) break;
      const dirs = shuffleWith(
        [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ],
        rng
      );
      for (const [dx, dy] of dirs) {
        if (!this.isWallCell(x + dx, y + dy)) continue;
        if (floor === 4) {
          const eg = new THREE.Group();
          const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff1616, fog: false });
          const el = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.04), eyeMat);
          const er = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.04), eyeMat);
          el.position.x = -0.26;
          er.position.x = 0.26;
          eg.add(el, er);
          eg.position.set(x * S + dx * (S / 2 - 0.04), 2.2, y * S + dy * (S / 2 - 0.04));
          eg.lookAt(x * S, eg.position.y, y * S);
          fg.add(eg);
          placed++;
          break;
        }
        let mesh: THREE.Mesh;
        if (floor === 2) {
          mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(2.8, 1.4),
            new THREE.MeshStandardMaterial({ map: chalkboardTexture(schoolTexts[placed % schoolTexts.length]), roughness: 0.9 })
          );
        } else if (floor === 3) {
          const [txt, col] = mallSigns[placed % mallSigns.length];
          mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(2.5, 0.78),
            new THREE.MeshBasicMaterial({ map: neonSignTexture(txt, col) })
          );
        } else {
          mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(2.6, 1.3),
            new THREE.MeshStandardMaterial({ map: writingDecal(hospTexts[(placed + floor) % hospTexts.length]), transparent: true, depthWrite: false })
          );
        }
        mesh.position.set(x * S + dx * (S / 2 - 0.04), floor === 3 ? 2.85 : 2.15, y * S + dy * (S / 2 - 0.04));
        mesh.lookAt(x * S, mesh.position.y, y * S);
        fg.add(mesh);
        placed++;
        break;
      }
    }
  }

  private buildShadowEyes(mazeFloors: [number, number][], rng: () => number, color: number) {
    const fg = this.floorGroup;
    const mat = new THREE.MeshBasicMaterial({ color, fog: false });
    const picks = shuffleWith([...mazeFloors], rng).slice(0, 6);
    picks.forEach(([x, y]) => {
      const g = new THREE.Group();
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), mat);
      const r = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), mat);
      l.position.x = -0.14;
      r.position.x = 0.14;
      g.add(l, r);
      g.position.set(x * S + (rng() - 0.5) * 1.4, 2.4 + rng() * 0.9, y * S + (rng() - 0.5) * 1.4);
      fg.add(g);
      this.shadowEyes.push({ group: g, phase: rng() * 10, speed: 0.7 + rng() * 1.5 });
    });
  }

  private addCollider(cx: number, cz: number, w: number, d: number, rotated: boolean) {
    const hw = (rotated ? d : w) / 2;
    const hd = (rotated ? w : d) / 2;
    this.colliders.push({ minX: cx - hw, maxX: cx + hw, minZ: cz - hd, maxZ: cz + hd });
  }

  private sideSpot(x: number, y: number, rng: () => number) {
    const horizontalCorridor = this.isWallCell(x, y - 1) || this.isWallCell(x, y + 1);
    const off = 1.28 * (rng() < 0.5 ? -1 : 1);
    if (horizontalCorridor) return { px: x * S + (rng() - 0.5) * 1.3, pz: y * S + off, rot: true };
    return { px: x * S + off, pz: y * S + (rng() - 0.5) * 1.3, rot: false };
  }

  // ---------------- PROPS (FLOORS 1..5) ----------------
  private makeBed(x: number, y: number, rng: () => number) {
    const { px, pz, rot } = this.sideSpot(x, y, rng);
    const g = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0x777b7d, metalness: 0.8, roughness: 0.5 });
    const sheet = new THREE.MeshStandardMaterial({ color: 0x9a9888, roughness: 1 });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 2.0), metal).translateY(0.5));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 1.95), sheet).translateY(0.63));
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.35), sheet);
    pillow.position.set(0, 0.76, -0.75);
    g.add(pillow);
    if (rng() < 0.6) {
      const stain = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.8), new THREE.MeshStandardMaterial({ color: 0x4a0000, roughness: 0.3 }));
      stain.rotation.x = -Math.PI / 2;
      stain.position.set(0.1, 0.725, 0.2);
      g.add(stain);
    }
    [
      [-0.45, -0.95],
      [0.45, -0.95],
      [-0.45, 0.95],
      [0.45, 0.95],
    ].forEach(([lx, lz]) => {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 5), metal);
      l.position.set(lx, 0.25, lz);
      g.add(l);
    });
    g.position.set(px, 0, pz);
    g.rotation.y = (rot ? Math.PI / 2 : 0) + (rng() - 0.5) * 0.28;
    this.floorGroup.add(g);
    this.addCollider(px, pz, 1.0, 2.0, rot);
  }

  private makeWheelchair(x: number, y: number, rng: () => number) {
    const { px, pz } = this.sideSpot(x, y, rng);
    const g = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0x555a5e, metalness: 0.9, roughness: 0.4 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a1a22 });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.5), dark).translateY(0.5));
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.05), dark);
    back.position.set(0, 0.78, -0.25);
    g.add(back);
    [-0.3, 0.3].forEach((o) => {
      const w = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 6, 16), metal);
      w.position.set(o, 0.32, -0.05);
      w.rotation.y = Math.PI / 2;
      g.add(w);
    });
    g.position.set(px, 0, pz);
    g.rotation.y = rng() * Math.PI * 2;
    this.floorGroup.add(g);
    this.addCollider(px, pz, 0.7, 0.7, false);
  }

  private makeIV(x: number, y: number, rng: () => number) {
    const { px, pz } = this.sideSpot(x, y, rng);
    const g = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0x8a8a8a, metalness: 0.9, roughness: 0.3 });
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2, 6), metal).translateY(1));
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.3, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x6a0505, transparent: true, opacity: 0.85, roughness: 0.1 })
    );
    bag.position.set(0.12, 1.8, 0);
    g.add(bag);
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 5), metal).translateY(0.05));
    g.position.set(px, 0, pz);
    this.floorGroup.add(g);
  }

  private makeGurney(x: number, y: number, rng: () => number) {
    const { px, pz, rot } = this.sideSpot(x, y, rng);
    const g = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0x9a9da0, metalness: 0.9, roughness: 0.35 });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.06, 2.0), metal).translateY(0.85));
    const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 1.3, 4, 8), new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.25 }));
    bag.rotation.x = Math.PI / 2;
    bag.position.y = 1.08;
    g.add(bag);
    g.position.set(px, 0, pz);
    g.rotation.y = rot ? Math.PI / 2 : 0;
    this.floorGroup.add(g);
    this.addCollider(px, pz, 0.8, 2.0, rot);
  }

  private makeSchoolDesk(x: number, y: number, rng: () => number) {
    const { px, pz, rot } = this.sideSpot(x, y, rng);
    const g = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4c2e, roughness: 0.85 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0x3b3d3e, metalness: 0.7 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.07, 0.65), wood);
    top.position.y = 0.76;
    g.add(top);
    [
      [-0.4, -0.25],
      [0.4, -0.25],
      [-0.4, 0.25],
      [0.4, 0.25],
    ].forEach(([lx, lz]) => {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.76, 5), legMat);
      l.position.set(lx, 0.38, lz);
      g.add(l);
    });
    const chair = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.05, 0.45), wood);
    chair.position.set(0, 0.44, 0.52);
    g.add(chair);
    g.position.set(px, 0, pz);
    g.rotation.y = (rot ? Math.PI / 2 : 0) + (rng() - 0.5) * 0.45;
    this.floorGroup.add(g);
    this.addCollider(px, pz, 1.0, 1.1, rot);
  }

  private makeLocker(x: number, y: number, rng: () => number) {
    const { px, pz, rot } = this.sideSpot(x, y, rng);
    const g = new THREE.Group();
    const lMat = new THREE.MeshStandardMaterial({ map: lockerTexture(), metalness: 0.65, roughness: 0.48 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.3, 0.55), lMat);
    body.position.y = 1.15;
    g.add(body);
    g.position.set(px, 0, pz);
    g.rotation.y = rot ? Math.PI / 2 : 0;
    this.floorGroup.add(g);
    this.addCollider(px, pz, 1.5, 0.6, rot);
  }

  private makeMannequin(x: number, y: number, rng: () => number) {
    const { px, pz } = this.sideSpot(x, y, rng);
    const g = new THREE.Group();
    const plastic = new THREE.MeshStandardMaterial({ color: 0xd9cfc4, roughness: 0.32, metalness: 0.05 });
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.06, 12), new THREE.MeshStandardMaterial({ color: 0x222222 }));
    stand.position.y = 0.03;
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.9, 7), plastic);
    legL.position.set(-0.12, 0.48, 0);
    const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.9, 7), plastic);
    legR.position.set(0.12, 0.48, 0);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.52, 4, 8), plastic);
    torso.position.y = 1.25;
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.65, 6), plastic);
    armL.position.set(-0.26, 1.22, 0.14);
    armL.rotation.x = -0.6;
    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.65, 6), plastic);
    armR.position.set(0.26, 1.32, 0.25);
    armR.rotation.x = -1.1;
    if (rng() < 0.6) {
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), plastic);
      head.position.set(0, 1.72, 0.04);
      g.add(head);
    } else {
      const neckBlood = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 8), new THREE.MeshStandardMaterial({ color: 0x4d0000 }));
      neckBlood.position.y = 1.6;
      g.add(neckBlood);
    }
    g.add(stand, legL, legR, torso, armL, armR);
    g.position.set(px, 0, pz);
    g.rotation.y = rng() * Math.PI * 2;
    this.floorGroup.add(g);
    this.addCollider(px, pz, 0.65, 0.65, false);
  }

  private makeDisplayCounter(x: number, y: number, rng: () => number) {
    const { px, pz, rot } = this.sideSpot(x, y, rng);
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.72, 0.68), new THREE.MeshStandardMaterial({ color: 0x2f2533, roughness: 0.6 }));
    base.position.y = 0.36;
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(1.66, 0.48, 0.64),
      new THREE.MeshStandardMaterial({ color: 0x88d8ff, transparent: true, opacity: 0.3, roughness: 0.1 })
    );
    glass.position.y = 0.96;
    g.add(base, glass);
    g.position.set(px, 0, pz);
    g.rotation.y = rot ? Math.PI / 2 : 0;
    this.floorGroup.add(g);
    this.addCollider(px, pz, 1.7, 0.7, rot);
  }

  private makeShoppingCart(x: number, y: number, rng: () => number) {
    const { px, pz } = this.sideSpot(x, y, rng);
    const g = new THREE.Group();
    const chrome = new THREE.MeshStandardMaterial({ color: 0x9aa2a8, metalness: 0.95, roughness: 0.25, wireframe: true });
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.55, 0.95), chrome);
    basket.position.y = 0.72;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.65, 6), new THREE.MeshStandardMaterial({ color: 0xc21e1e }));
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 1.0, 0.52);
    g.add(basket, handle);
    g.position.set(px, 0, pz);
    g.rotation.y = rng() * Math.PI * 2;
    this.floorGroup.add(g);
    this.addCollider(px, pz, 0.75, 1.0, false);
  }

  private makeMCBlockProp(x: number, y: number, kind: 'tnt' | 'wood' | 'obsidian', rng: () => number) {
    const { px, pz } = this.sideSpot(x, y, rng);
    const tex = mcBlockTexture(kind);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
    const size = 0.95;
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), mat);
    b1.position.set(px, size / 2, pz);
    this.floorGroup.add(b1);
    if (rng() < 0.55) {
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), mat);
      b2.position.set(px, size * 1.5, pz);
      this.floorGroup.add(b2);
    }
    this.addCollider(px, pz, size, size, false);
  }

  private makeMCLavaCrack(x: number, y: number) {
    const lTex = mcBlockTexture('lava');
    const crack = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: lTex, fog: false }));
    crack.rotation.x = -Math.PI / 2;
    crack.position.set(x * S, 0.02, y * S);
    this.floorGroup.add(crack);
  }

  private makeHangingChain(x: number, y: number, rng: () => number) {
    const g = new THREE.Group();
    const rust = new THREE.MeshStandardMaterial({ color: 0x3b2a24, metalness: 0.85, roughness: 0.65 });
    const links = 5 + Math.floor(rng() * 4);
    for (let i = 0; i < links; i++) {
      const l = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 5, 10), rust);
      l.position.y = WALL_H - 0.15 - i * 0.2;
      l.rotation.y = i % 2 ? Math.PI / 2 : 0;
      g.add(l);
    }
    g.position.set(x * S + (rng() - 0.5) * 1.8, 0, y * S + (rng() - 0.5) * 1.8);
    this.floorGroup.add(g);
  }

  private makeBrazier(x: number, y: number) {
    const { px, pz } = this.sideSpot(x, y, Math.random);
    const g = new THREE.Group();
    const iron = new THREE.MeshStandardMaterial({ color: 0x1e1b1b, metalness: 0.9, roughness: 0.5 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.18, 1.15, 7), iron);
    pole.position.y = 0.58;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.16, 0.28, 8), iron);
    bowl.position.y = 1.25;
    const fire = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.55, 6), new THREE.MeshBasicMaterial({ color: 0xff5518, fog: false }));
    fire.position.y = 1.55;
    g.add(pole, bowl, fire);
    g.position.set(px, 0, pz);
    this.floorGroup.add(g);
    this.addCollider(px, pz, 0.65, 0.65, false);
  }

  private makeSkullPile(x: number, y: number, rng: () => number) {
    const { px, pz } = this.sideSpot(x, y, rng);
    const bone = new THREE.MeshStandardMaterial({ color: 0xd0c6b0, roughness: 0.85 });
    for (let i = 0; i < 3; i++) {
      const sk = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), bone);
      sk.position.set(px + (rng() - 0.5) * 0.45, 0.13 + (i === 2 ? 0.18 : 0), pz + (rng() - 0.5) * 0.45);
      this.floorGroup.add(sk);
    }
  }

  // ---------------- REALISTIC GRABPACK MK-II ----------------
  // ---------------- PROGRESS (inventory survives death) ----------------
  private snapshotProgress() {
    if (this.won) return;
    const taken: string[] = [];
    this.collectibles.forEach((c) => c.taken && taken.push(c.id));
    this.bonusItems.forEach((b) => b.taken && taken.push('bonus-' + b.kind));
    saveProgress({
      seed: this.seed,
      floor: this.currentFloor,
      inventory: this.inventory.map((x) => (x ? { ...x } : null)),
      taken,
      installed: this.depLift?.installed ?? 0,
    });
  }

  private applyRestoredProgress() {
    this.collectibles.forEach((c) => {
      if (!this.restoreTaken.has(c.id)) return;
      c.taken = true;
      c.group.visible = false;
      if (c.light) c.light.visible = false;
      const i = this.rayTargets.indexOf(c.hit);
      if (i >= 0) this.rayTargets.splice(i, 1);
    });
    this.bonusItems.forEach((b) => {
      if (!this.restoreTaken.has('bonus-' + b.kind)) return;
      b.taken = true;
      b.group.visible = false;
      const i = this.rayTargets.indexOf(b.hit);
      if (i >= 0) this.rayTargets.splice(i, 1);
    });
    const dl = this.depLift;
    if (dl && this.restoreInstalled > 0) {
      const obj = FLOOR_OBJECTIVES[this.currentFloor];
      dl.installed = Math.min(3, this.restoreInstalled);
      for (let i = 0; i < dl.installed; i++) dl.slotMats[i]?.color.setHex(obj.hex);
      if (dl.installed >= 3) {
        dl.unlocked = true;
        dl.lockGroup.visible = false;
        const idx = this.rayTargets.indexOf(dl.lockHit);
        if (idx >= 0) this.rayTargets.splice(idx, 1);
      }
    }
    this.restoreTaken.clear();
    this.restoreInstalled = 0;
  }

  // ---------------- FLOOR 1 ANOMALY ----------------
  private updateFloor1Anomaly() {
    if (this.currentFloor !== 1 || !this.anomalyArmed || this.monster) return;
    const fuses = this.collectibles.filter((c) => c.kind === 'item' && c.taken).length;
    if (fuses < 2) return;
    this.anomalyArmed = false;
    const mon = new Monster(FLOOR_MONSTER[1]);
    // wakes up at the dark north end of the hallway and hunts toward the lift
    mon.pos.set(8 * S, 0, 4 * S);
    mon.model.group.position.copy(mon.pos);
    this.floorGroup.add(mon.model.group);
    this.rayTargets.push(mon.hit);
    this.monster = mon;
    this.graceTimer = 3.5;
    this.shake = Math.max(this.shake, 0.3);
    audio.distantBang();
    this.cb.onMessage('⚠ ANOMALIÝA OÝANDY! Lifte tarap ylgaw!', 'warn');
  }

  // ---------------- MULTIPLAYER AVATARS ----------------
  private makeNameTag(name: string) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const x = c.getContext('2d')!;
    x.fillStyle = 'rgba(0,0,0,0.55)';
    x.fillRect(0, 8, 256, 48);
    x.font = 'bold 30px sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = '#7dffa6';
    x.fillText(name.slice(0, 14), 128, 33);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
    spr.scale.set(1.2, 0.3, 1);
    spr.position.y = 2.15;
    spr.renderOrder = 10;
    return spr;
  }

  private updateRemotePlayers(dt: number) {
    if (!net.active) {
      if (this.avatars.size) {
        this.avatars.forEach((a) => this.scene.remove(a.g));
        this.avatars.clear();
      }
      return;
    }
    net.sendState({
      x: this.player.x,
      y: this.playerY,
      z: this.player.z,
      yaw: this.yaw,
      pitch: this.pitch,
      floor: this.currentFloor,
      mv: this.movingAmt,
    });
    const now = performance.now();
    net.remote.forEach((st, id) => {
      if (now - st.at > 10000) net.remote.delete(id);
    });
    this.avatars.forEach((a, id) => {
      if (!net.remote.has(id)) {
        this.scene.remove(a.g);
        this.avatars.delete(id);
      }
    });
    net.remote.forEach((st, id) => {
      let a = this.avatars.get(id);
      if (!a) {
        const m = buildPlayerModel3D(false);
        m.group.scale.setScalar(0.98);
        m.group.add(this.makeNameTag(st.name));
        m.group.position.set(st.x, st.y, st.z);
        this.scene.add(m.group);
        a = { g: m.group, upd: m.update, px: st.x, pz: st.z };
        this.avatars.set(id, a);
      }
      a.g.visible = st.floor === this.currentFloor && !this.inCar;
      const k = Math.min(1, dt * 12);
      a.g.position.x += (st.x - a.g.position.x) * k;
      a.g.position.z += (st.z - a.g.position.z) * k;
      a.g.position.y += (st.y - a.g.position.y) * k;
      let dy = st.yaw + Math.PI - a.g.rotation.y;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      a.g.rotation.y += dy * k;
      a.upd(this.time + id);
    });
  }

  // ---------------- REAL 3D MODELS (GLB) ----------------
  // Hospital hallway: model is rotated so the hall runs along +Z and its open end meets the lift cab at (8, 12)
  private buildHospitalModel() {
    HOSPITAL_COLLIDERS.forEach(([minX, maxX, minZ, maxZ]) => this.colliders.push({ minX, maxX, minZ, maxZ }));
    const fg = this.floorGroup;
    const holder = new THREE.Group();
    fg.add(holder);
    new GLTFLoader().load(
      hospitalGlbUrl,
      (gltf) => {
        if (this.disposed || this.currentFloor !== 1 || this.floorGroup !== fg) return;
        const m = gltf.scene;
        m.rotation.y = -Math.PI / 2;
        m.position.set(32.75, 0, 42.0);
        m.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((mt) => {
            const std = mt as THREE.MeshStandardMaterial;
            if (std.roughness !== undefined) std.roughness = Math.max(0.65, std.roughness);
            if (std.metalness !== undefined) std.metalness = Math.min(0.2, std.metalness);
          });
          this.rayTargets.push(mesh);
        });
        holder.add(m);
      },
      undefined,
      () => this.cb.onMessage('Hassahana modeli ýüklenmedi', 'warn')
    );
  }

  // Real Poppy Playtime GrabPack first-person model
  private loadGrabpackModel() {
    new GLTFLoader().load(
      grabpackGlbUrl,
      (gltf) => {
        if (this.disposed) return;
        const model = gltf.scene;
        model.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.frustumCulled = false;
          const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.Material;
          const n = (mat?.name || '').toLowerCase();
          // hide the worn backpack, the glass tank and the loose wire (not visible in first person)
          if (n.includes('backpack') || n.includes('glass') || n.includes('wire')) {
            mesh.visible = false;
            return;
          }
          if (n.includes('hands_l')) this.gpHandMeshes['-1'].push(mesh);
          if (n.includes('hands_r')) this.gpHandMeshes['1'].push(mesh);
        });
        const wrap = new THREE.Group();
        model.scale.setScalar(0.085);
        wrap.add(model);
        wrap.rotation.y = Math.PI; // model forward is +Z, camera forward is -Z
        wrap.position.set(0, -0.2, -0.1);
        this.rigGroup.add(wrap);
        this.gpWrap = wrap;
        this.gpLoaded = true;
        // hide the old procedural launchers
        this.hands.forEach((h) => (h.launcher.visible = false));
      },
      undefined,
      () => {
        /* keep the procedural launcher if the model fails to load */
      }
    );
  }

  private buildPlayerRig() {
    this.camera.add(this.rigGroup);
    this.flashlight = new THREE.SpotLight(0xfff1d6, 44, 35, 0.54, 0.52, 1.25);
    this.flashlight.position.set(0.15, -0.08, 0);
    this.rigGroup.add(this.flashlight);
    const tgt = new THREE.Object3D();
    tgt.position.set(0, -0.04, -5);
    this.rigGroup.add(tgt);
    this.flashlight.target = tgt;

    const cableMat = new THREE.MeshStandardMaterial({ color: 0x16191c, roughness: 0.55, metalness: 0.4 });
    const sides: [-1 | 1, number][] = [
      [-1, 0x247bff],
      [1, 0xff2828],
    ];
    sides.forEach(([side, color]) => {
      const launcherRig = buildRealisticLauncher(side, color);
      launcherRig.group.position.set(side * 0.29, -0.24, -0.32);
      launcherRig.group.rotation.y = side * 0.08;
      this.rigGroup.add(launcherRig.group);

      const handRig = buildRealisticHand(color, 1.08);
      this.scene.add(handRig.group);

      const cableGlow = new THREE.MeshBasicMaterial({ color, fog: false });
      const cableSegs: THREE.Mesh[] = [];
      for (let i = 0; i < 14; i++) {
        const seg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.01, 0.01, 1, 6),
          i % 4 === 0 ? cableGlow : cableMat
        );
        seg.visible = false;
        this.scene.add(seg);
        cableSegs.push(seg);
      }

      const socket = new THREE.Vector3(side * 0.29, -0.23, -0.54);
      this.hands.push({
        side,
        handRig,
        launcherRig,
        group: handRig.group,
        launcher: launcherRig.group,
        recoil: 0,
        pressure: 1,
        state: 'idle',
        pos: new THREE.Vector3(),
        target: new THREE.Vector3(),
        hitObj: null,
        carry: null,
        carryKind: null,
        carryRef: null,
        cableSegs,
        cableGlow,
        socket,
        shockT: 0,
      });
    });
    this.loadGrabpackModel();
  }

  private spawnSparks(pos: THREE.Vector3, color: number, count = 14) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        this.sparkGeo,
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, fog: false })
      );
      m.position.copy(pos);
      const vel = new THREE.Vector3((Math.random() - 0.5) * 7, Math.random() * 5 + 1, (Math.random() - 0.5) * 7);
      this.scene.add(m);
      this.sparks.push({ mesh: m, vel, life: 0.35 + Math.random() * 0.25 });
    }
  }

  private updateSparks(dt: number) {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        (s.mesh.material as THREE.Material).dispose();
        this.sparks.splice(i, 1);
        continue;
      }
      s.vel.y -= 14 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.scale.setScalar(s.life * 2.2);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = s.life * 2;
    }
  }

  // ---------------- MAIN LOOP ----------------
  start() {
    audio.startAmbient(1);
    this.last = performance.now();
    this.cb.onMessage('1-nji Etaž (HASSAHANA): 3 sany ⚡ Sigorta tapyp LIFTIŇ GULPUNY aç!', 'info');
    const loop = (now: number) => {
      if (this.disposed) return;
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      if (!this.paused) this.update(dt);
      this.renderCCTVPass();
      this.renderer.render(this.scene, this.camera);
    };
    this.raf = requestAnimationFrame(loop);
  }

  private renderCCTVPass() {
    if (!this.cctvCams.length || this.caughtBy || this.won || this.inCar) return;
    const roomX = this.currentFloor === 6 ? 2.5 * S : 5.5 * S;
    const d = Math.hypot(this.player.x - roomX, this.player.z - 11 * S);
    const warmup = this.cctvIdx < this.cctvCams.length;
    if (!warmup && d > 16 && !this.camZoom) return;

    const cc = this.cctvCams[this.cctvIdx % this.cctvCams.length];
    this.cctvIdx++;

    this.rigGroup.visible = false;
    this.hands.forEach((h) => {
      h.group.visible = false;
      h.cableSegs.forEach((s) => (s.visible = false));
    });
    const oldBg = this.scene.background;
    const oldFog = this.scene.fog as THREE.FogExp2;
    const oldDensity = oldFog.density;
    this.cctvAmbientBoost.intensity = 1.65;
    oldFog.density = 0.032;
    this.scene.background = new THREE.Color(0x0c1610);

    const prevRT = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(cc.rt);
    this.renderer.render(this.scene, cc.cam);
    this.renderer.setRenderTarget(prevRT);

    this.cctvAmbientBoost.intensity = 0;
    oldFog.density = oldDensity;
    this.scene.background = oldBg;
    this.rigGroup.visible = !this.camZoom;
    this.hands.forEach((h) => {
      h.group.visible = !this.camZoom;
    });
  }

  fire(side: -1 | 1) {
    if (this.caughtBy || this.won || this.paused || this.inCar) return;
    if (this.camZoom) {
      this.camZoom = false;
      return;
    }
    const hand = this.hands.find((h) => h.side === side)!;
    if (hand.state !== 'idle') return;
    const origin = this.camera.getWorldPosition(this.tmpV.clone());
    const dir = this.camera.getWorldDirection(this.tmpV2.clone());
    this.raycaster.set(origin, dir);
    this.raycaster.far = 20;
    const hits = this.raycaster.intersectObjects(this.rayTargets, false);
    const hit = hits.find((h) => h.object.visible !== false);
    hand.state = 'out';
    hand.carry = null;
    hand.carryKind = null;
    hand.carryRef = null;
    hand.recoil = 0.16;
    hand.pressure = 0.08;
    const muzzleWorld = this.camera.localToWorld(hand.socket.clone());
    this.spawnSparks(muzzleWorld, side < 0 ? 0x99ccff : 0xffaa88, 6);
    if (hit) {
      hand.target.copy(hit.point);
      hand.hitObj = hit.object;
    } else {
      hand.target.copy(origin).addScaledVector(dir, 20);
      hand.hitObj = null;
    }
    audio.grabShoot();
  }

  private syncGrabpackModel() {
    if (!this.gpLoaded || !this.gpWrap) return;
    const r = (this.hands[0].recoil + this.hands[1].recoil) * 0.5;
    this.gpWrap.position.z = -0.1 + r;
    this.hands.forEach((h) => {
      // real model hand stays on the launcher while idle; the flying hand is shown only when launched
      h.launcher.visible = false;
      h.group.visible = h.state !== 'idle' && !this.camZoom;
      this.gpHandMeshes[String(h.side)].forEach((m) => (m.visible = h.state === 'idle'));
    });
    this.gpWrap.visible = !this.camZoom && !this.inCar;
  }

  private updateHands(dt: number) {
    this.syncGrabpackModel();
    if (this.inCar) return;
    const camQ = this.camera.quaternion;
    this.hands.forEach((h) => {
      h.recoil = Math.max(0, h.recoil - dt * 0.95);
      h.shockT = Math.max(0, h.shockT - dt);
      h.launcher.position.z = -0.32 + h.recoil;
      h.launcherRig.piston.position.z = -0.06 + h.recoil * 0.72;
      h.pressure = Math.min(1, h.pressure + dt * (h.state === 'idle' ? 1.8 : 0.25));
      h.launcherRig.needle.rotation.y = THREE.MathUtils.lerp(1.2, -1.2, h.pressure);
      if (h.state === 'out') h.launcherRig.reel.rotation.x += dt * 36;
      else if (h.state === 'back') h.launcherRig.reel.rotation.x -= dt * 30;
      else h.launcherRig.reel.rotation.x += dt * 0.2;

      const readyCol = h.side < 0 ? 0x247bff : 0xff2828;
      h.launcherRig.leds.forEach((lm, idx) => {
        const thresh = (idx + 1) / 3.2;
        lm.color.setHex(h.state !== 'idle' ? 0xffe644 : h.pressure >= thresh ? readyCol : 0x22262b);
      });
      h.launcherRig.muzzleRing.color.setHex(h.shockT > 0 ? 0xffffff : h.state !== 'idle' ? 0xffe644 : readyCol);
      h.handRig.coreMat.color.setHex(h.shockT > 0 ? 0xffe844 : 0xffffff);

      const sock = this.camera.localToWorld(
        h.socket.clone().add(new THREE.Vector3(0, Math.sin(this.bob * 2) * 0.008, h.recoil))
      );
      if (h.state === 'idle') {
        h.pos.copy(sock);
        h.group.quaternion.copy(camQ);
        h.handRig.fingers.forEach((f, i) => {
          f.base.rotation.x = -0.22 - Math.sin(this.time * 2.2 + i * 0.4) * 0.05;
          f.tip.rotation.x = -0.35;
        });
        h.handRig.thumbBase.rotation.x = -0.2;
        h.handRig.thumbTip.rotation.x = -0.3;
      } else if (h.state === 'out') {
        const toT = this.tmpV.copy(h.target).sub(h.pos);
        const d = toT.length();
        const step = 54 * dt;
        h.group.lookAt(h.target);
        h.group.rotateY(Math.PI);
        h.handRig.fingers.forEach((f) => {
          f.base.rotation.x = 0.42;
          f.tip.rotation.x = 0.12;
        });
        h.handRig.thumbBase.rotation.x = 0.3;
        h.handRig.thumbTip.rotation.x = 0.1;
        if (d <= step) {
          h.pos.copy(h.target);
          this.onHandArrive(h);
          h.state = 'back';
        } else h.pos.addScaledVector(toT.normalize(), step);
      } else {
        const toS = this.tmpV.copy(sock).sub(h.pos);
        const d = toS.length();
        const step = 42 * dt;
        h.handRig.fingers.forEach((f) => {
          f.base.rotation.x = -0.82;
          f.tip.rotation.x = -1.05;
        });
        h.handRig.thumbBase.rotation.x = -0.65;
        h.handRig.thumbTip.rotation.x = -0.8;
        if (d <= step || d < 0.08) {
          h.state = 'idle';
          audio.grabRetract();
          if (h.carryRef) {
            if (h.carryKind === 'item' || h.carryKind === 'carpart') {
              this.collectStageItem(h.carryRef as CollectibleObj);
            } else if (h.carryKind === 'battery') {
              this.collectBattery(h.carryRef as BonusItem);
            } else if (h.carryKind === 'note') {
              this.collectNote(h.carryRef as BonusItem);
            }
            h.carry = null;
            h.carryKind = null;
            h.carryRef = null;
          }
        } else h.pos.addScaledVector(toS.normalize(), step);
        h.group.quaternion.slerp(camQ, Math.min(1, dt * 10));
      }
      h.group.position.copy(h.pos);
      if (h.carry) {
        h.carry.position.copy(h.pos);
        h.carry.position.y -= 0.05;
      }

      const active = h.state !== 'idle' && !this.camZoom;
      const a = sock;
      const b = h.pos;
      const N = h.cableSegs.length;
      const lenAB = a.distanceTo(b);
      if (active && lenAB > 0.05) {
        let prev = a.clone();
        for (let i = 1; i <= N; i++) {
          const t = i / N;
          const pt = this.tmpV3.lerpVectors(a, b, t);
          const sag = Math.sin(t * Math.PI) * (h.state === 'out' ? 0.08 : 0.22);
          const whip = h.shockT > 0 ? Math.sin(this.time * 90 + i * 2) * 0.14 : Math.sin(this.time * 24 + i * 1.4) * 0.025 * Math.sin(t * Math.PI);
          pt.y -= sag;
          pt.x += whip;
          const seg = h.cableSegs[i - 1];
          const slen = prev.distanceTo(pt);
          seg.visible = slen > 0.01;
          seg.position.copy(prev).add(pt).multiplyScalar(0.5);
          seg.scale.set(1, slen, 1);
          seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.tmpV2.copy(pt).sub(prev).normalize());
          prev = pt.clone();
        }
      } else {
        h.cableSegs.forEach((s) => (s.visible = false));
      }
    });
  }

  private onHandArrive(h: Hand) {
    const obj = h.hitObj;
    if (!obj) return;
    const ud = obj.userData as {
      kind?: string;
      colObj?: CollectibleObj;
      bonus?: BonusItem;
      floor?: number;
    };

    if (ud.kind === 'elevBtn' && typeof ud.floor === 'number') {
      this.spawnSparks(h.pos, 0xffee66, 8);
      this.requestElevatorFloor(ud.floor);
      return;
    }

    if ((ud.kind === 'item' || ud.kind === 'carpart') && ud.colObj && !ud.colObj.taken) {
      ud.colObj.taken = true;
      h.carry = ud.colObj.group;
      h.carryKind = ud.colObj.kind;
      h.carryRef = ud.colObj;
      this.spawnSparks(h.pos, ud.colObj.hex, 18);
      audio.grabHit(false);
      return;
    }

    if ((ud.kind === 'battery' || ud.kind === 'note') && ud.bonus && !ud.bonus.taken) {
      ud.bonus.taken = true;
      h.carry = ud.bonus.group;
      h.carryKind = ud.kind;
      h.carryRef = ud.bonus;
      this.spawnSparks(h.pos, ud.kind === 'battery' ? 0x22ff99 : 0xffe0aa, 12);
      audio.grabHit(false);
      return;
    }

    if (ud.kind === 'liftLock') {
      this.tryUnlockLift(h.pos);
      return;
    }

    if (ud.kind === 'parkDoor') {
      this.tryUnlockParkingDoor(h.pos);
      return;
    }

    if (ud.kind === 'car') {
      this.tryInteractWithCar(h.pos);
      return;
    }

    if (this.monster && this.monster.hit === obj) {
      const mon = this.monster;
      if (mon.stunImmune <= 0) {
        mon.stun = mon.type === 'nurse' ? 2.6 : 3.6;
        mon.stunImmune = 6.5;
        mon.path = [];
        h.shockT = 0.5;
        this.spawnSparks(h.pos, h.side < 0 ? 0x38aaff : 0xff4444, 24);
        audio.grabShock();
        this.shake = Math.max(this.shake, 0.28);
        this.cb.onMessage(`⚡ ${mon.info.name} doňdy!`, 'good');
      } else {
        this.spawnSparks(h.pos, 0xffffff, 6);
        audio.denied();
        this.cb.onMessage('GrabPack zarýady az!', 'warn');
      }
      return;
    }
    this.spawnSparks(h.pos, 0xffaa66, 6);
    audio.grabHit(true);
  }

  // ---------------- LOCKS, CAR REPAIR & 9-SLOT INVENTORY ----------------
  private consumeFloorItemsFromInventory(floor: number): number {
    let taken = 0;
    for (let i = 0; i < 9; i++) {
      const it = this.inventory[i];
      if (it && it.kind === 'item' && it.floor === floor) {
        taken += it.qty;
        this.inventory[i] = null;
      }
    }
    return taken;
  }

  private tryUnlockLift(sparkPos: THREE.Vector3) {
    const dl = this.depLift;
    if (!dl || dl.unlocked) return;
    const obj = FLOOR_OBJECTIVES[this.currentFloor];
    const added = this.consumeFloorItemsFromInventory(this.currentFloor);
    dl.installed = Math.min(3, dl.installed + added);
    for (let i = 0; i < dl.installed; i++) {
      dl.slotMats[i]?.color.setHex(obj.hex);
    }
    this.hudT = 0;

    if (dl.installed >= 3) {
      dl.unlocked = true;
      dl.lockGroup.visible = false;
      const idx = this.rayTargets.indexOf(dl.lockHit);
      if (idx >= 0) this.rayTargets.splice(idx, 1);
      this.spawnSparks(sparkPos, 0x3dff7a, 24);
      audio.unlockLock();
      audio.elevatorDoor(true);
      this.cb.onMessage(
        `🔓 LIFT AÇYLDY! Içine girip ${nextFloorOf(this.currentFloor) === 6 ? 'PARKOFKA' : nextFloorOf(this.currentFloor) + '-NJI ETAŽ'} düwmesine bas!`,
        'good'
      );
    } else if (added > 0) {
      this.spawnSparks(sparkPos, obj.hex, 14);
      audio.unlockLock();
      this.cb.onMessage(
        `${obj.icon} ${dl.installed}/3 salyndy — ýene ${3 - dl.installed} sany ${obj.name} tap!`,
        'info'
      );
    } else {
      this.spawnSparks(sparkPos, 0xff3333, 8);
      audio.denied();
      this.cb.onMessage(
        `🔒 Lift gulply! ${3 - dl.installed} sany ${obj.icon} ${obj.name} tapyp gel!`,
        'warn'
      );
    }
  }

  private tryUnlockParkingDoor(sparkPos: THREE.Vector3) {
    const pd = this.parkDoor;
    if (!pd || pd.unlocked) return;
    const obj = FLOOR_OBJECTIVES[5];
    const added = this.consumeFloorItemsFromInventory(5);
    pd.installed = Math.min(3, pd.installed + added);
    for (let i = 0; i < pd.installed; i++) {
      pd.slotMats[i]?.color.setHex(obj.hex);
    }
    this.hudT = 0;

    if (pd.installed >= 3) {
      pd.unlocked = true;
      pd.lockGroup.visible = false;
      pd.light.color.setHex(0x3dff7a);
      this.spawnSparks(sparkPos, 0x3dff7a, 26);
      audio.unlockLock();
      audio.elevatorDoor(true);
      this.cb.onMessage('🔓 PARKOFKA GAPYSY AÇYLDY! Içine gir!', 'good');
      if (this.monster) {
        this.monster.state = 'chase';
        this.monster.enraged = true;
      }
    } else if (added > 0) {
      this.spawnSparks(sparkPos, obj.hex, 14);
      audio.unlockLock();
      this.cb.onMessage(`🔮 ${pd.installed}/3 Kristal goýuldy — ýene ${3 - pd.installed} sany tap!`, 'info');
    } else {
      this.spawnSparks(sparkPos, 0xff3333, 8);
      audio.denied();
      this.cb.onMessage(`🔒 Parkofka gapysy gulply! ${3 - pd.installed} sany 🔮 Gara Kristal tap!`, 'warn');
    }
  }

  private tryInteractWithCar(sparkPos: THREE.Vector3) {
    if (!this.carRig || this.inCar) return;
    if (this.carRepaired) {
      this.enterGetawayCar();
      return;
    }
    // Install all car parts currently in the 9-slot inventory!
    let installedNow = 0;
    for (let i = 0; i < 9; i++) {
      const it = this.inventory[i];
      if (it && it.kind === 'carpart' && it.partKind) {
        this.installedParts.add(it.partKind);
        this.carRig.setRepairedPart(it.partKind);
        this.inventory[i] = null;
        installedNow++;
      }
    }
    this.hudT = 0;

    if (this.installedParts.size >= 4) {
      this.carRepaired = true;
      this.carRig.setFullyRepaired();
      this.spawnSparks(sparkPos, 0x5dff8a, 28);
      audio.carRepair();
      audio.carStart();
      this.shake = Math.max(this.shake, 0.35);
      this.cb.onMessage('🚗 MAŞYN OŇARYLDY! "MAŞYNA MÜN" bas ýa-da GrabPack at!', 'good');
      if (this.monster) {
        this.monster.state = 'chase';
        this.monster.enraged = true;
      }
    } else if (installedNow > 0) {
      this.spawnSparks(sparkPos, 0x38e8ff, 16);
      audio.carRepair();
      this.cb.onMessage(
        `🔧 Bölek dakyldy (${this.installedParts.size}/4)! Galan bölekleri tap!`,
        'good'
      );
    } else {
      this.spawnSparks(sparkPos, 0xff4444, 8);
      audio.denied();
      const missing = CAR_PARTS.filter((p) => !this.installedParts.has(p.part))
        .map((p) => `${p.icon} ${p.name}`)
        .join(', ');
      this.cb.onMessage(`🔧 Gerek bölekler: ${missing}`, 'warn');
    }
  }

  private addToInventory(entry: InventorySlotItem) {
    if (entry.kind === 'battery') {
      const existing = this.inventory.findIndex((x) => x?.kind === 'battery');
      if (existing >= 0) {
        this.inventory[existing]!.qty += entry.qty;
        this.selectedSlot = existing;
        this.hudT = 0;
        return;
      }
    }
    if (entry.kind === 'note') {
      const existing = this.inventory.findIndex((x) => x?.kind === 'note');
      if (existing >= 0) {
        const slot = this.inventory[existing]!;
        slot.qty += 1;
        slot.noteTexts = [...(slot.noteTexts || []), ...(entry.noteTexts || [])];
        this.selectedSlot = existing;
        this.hudT = 0;
        return;
      }
    }
    const empty = this.inventory.findIndex((x) => x === null);
    if (empty >= 0) {
      this.inventory[empty] = entry;
      this.selectedSlot = empty;
    } else {
      // Fallback: stack onto matching item id/kind if all 9 slots full
      const same = this.inventory.findIndex((x) => x?.name === entry.name);
      if (same >= 0) this.inventory[same]!.qty += 1;
    }
    this.hudT = 0;
  }

  useInventorySlot(index: number) {
    if (index < 0 || index >= 9 || this.caughtBy || this.won) return;
    this.selectedSlot = index;
    const slot = this.inventory[index];
    if (!slot) return;
    if (slot.kind === 'battery') {
      this.stamina = 100;
      this.exhausted = false;
      this.boostTimer = 20;
      audio.grabShock();
      this.cb.onMessage('⚡ Batareýa ulanyldy! Fonar 20s güýçlendi we dem 100%!', 'good');
      slot.qty -= 1;
      if (slot.qty <= 0) this.inventory[index] = null;
      this.hudT = 0;
    } else if (slot.kind === 'note') {
      const list = slot.noteTexts || [];
      if (list.length) {
        const msg = list[this.noteReadIdx % list.length];
        this.noteReadIdx++;
        audio.whisper();
        this.cb.onMessage(msg, 'info');
      }
    } else if (slot.kind === 'carpart') {
      if (this.isNearCar()) {
        this.tryInteractWithCar(this.carPos);
      } else {
        audio.elevatorClick();
        this.cb.onMessage(`${slot.icon} ${slot.name} — Maşynyň ýanyna baryp dak!`, 'info');
      }
    } else {
      // Floor key item — if standing right next to Lift Lock or Parking Door, install it!
      if (this.depLift && !this.depLift.unlocked) {
        const [lx, ly] = this.depLift.cell;
        if (Math.hypot(this.player.x - lx * S, this.player.z - ly * S) < 5.5) {
          this.tryUnlockLift(this.player);
          return;
        }
      }
      if (this.parkDoor && !this.parkDoor.unlocked) {
        const [px, py] = this.parkDoor.cell;
        if (Math.hypot(this.player.x - px * S, this.player.z - py * S) < 5.5) {
          this.tryUnlockParkingDoor(this.player);
          return;
        }
      }
      audio.elevatorClick();
      const dest = this.currentFloor === 5 ? 'Parkofka gapysyna' : 'Liftiň gulpuna';
      this.cb.onMessage(`${slot.icon} ${slot.name} — ${dest} eltip GrabPack at!`, 'info');
    }
  }

  private collectStageItem(c: CollectibleObj) {
    c.group.visible = false;
    if (c.light) c.light.intensity = 0;
    const idx = this.rayTargets.indexOf(c.hit);
    if (idx >= 0) this.rayTargets.splice(idx, 1);

    this.stageFound++;
    this.addToInventory({
      id: c.id,
      kind: c.kind,
      name: c.name,
      icon: c.icon,
      color: c.color,
      qty: 1,
      floor: c.floor,
      partKind: c.partKind,
    });
    audio.pickup();

    const req = FLOOR_OBJECTIVES[this.currentFloor].required;
    if (this.stageFound >= req) {
      if (this.currentFloor <= 4) {
        this.cb.onMessage(`Ähli ${req} ${c.icon} tapyldy! Indi LIFTIŇ GULPUNY aç!`, 'good');
      } else if (this.currentFloor === 5) {
        this.cb.onMessage('Ähli 3 🔮 Kristal tapyldy! PARKOFKA GAPYSYNY aç!', 'good');
      } else {
        this.cb.onMessage('Ähli 4 🚗 bölek enwanterde! MAŞYNY OŇAR!', 'good');
      }
      if (this.monster) {
        this.monster.enraged = true;
        this.monster.state = 'chase';
        this.monster.lost = 0;
        audio.stinger();
        this.shake = Math.max(this.shake, 0.38);
      }
    } else {
      this.cb.onMessage(`${c.icon} ${c.name} enwantere düşdi (${this.stageFound}/${req})`, 'good');
    }
  }

  private collectBattery(b: BonusItem) {
    b.group.visible = false;
    const idx = this.rayTargets.indexOf(b.hit);
    if (idx >= 0) this.rayTargets.splice(idx, 1);
    this.batteriesCollected++;
    this.stamina = Math.min(100, this.stamina + 40);
    this.addToInventory({
      id: 'battery',
      kind: 'battery',
      name: 'BATAREÝA',
      icon: '🔋',
      color: '#22ff99',
      qty: 1,
    });
    audio.pickup();
    this.cb.onMessage('🔋 Batareýa enwantere goşuldy!', 'good');
  }

  private collectNote(n: BonusItem) {
    n.group.visible = false;
    const idx = this.rayTargets.indexOf(n.hit);
    if (idx >= 0) this.rayTargets.splice(idx, 1);
    this.notesCollected++;
    const text = n.noteText || 'Syrly hat tapyldy...';
    this.addToInventory({
      id: 'notes',
      kind: 'note',
      name: 'SYRLY HAT',
      icon: '📄',
      color: '#ffe0aa',
      qty: 1,
      noteTexts: [text],
    });
    audio.whisper();
    this.cb.onMessage(text, 'info');
  }

  // ---------------- ELEVATOR & PARKING DOOR ANIMATION ----------------
  private updateElevatorAndDoors(dt: number) {
    // Floor 5 Parking Garage Door sliding up
    if (this.parkDoor && this.parkDoor.unlocked) {
      if (this.parkDoor.openT < 1) {
        this.parkDoor.openT = Math.min(1, this.parkDoor.openT + dt * 0.65);
        this.parkDoor.doorMesh.position.y = 1.7 + this.parkDoor.openT * 3.3;
      }
      // Check if player walked through the open Parking Door into (8, 1)!
      if (this.parkDoor.openT > 0.65 && Math.abs(this.player.x - 8 * S) < 1.8 && this.player.z < 1.38 * S) {
        audio.elevatorBell();
        this.loadFloor(6, false);
        return;
      }
    }

    // Stage 6 Ramp Shutter opening once car is 4/4 repaired
    if (this.rampShutter && this.carRepaired && this.rampOpenT < 1) {
      this.rampOpenT = Math.min(1, this.rampOpenT + dt * 0.7);
      this.rampShutter.position.y = 2.1 + this.rampOpenT * 4.2;
    }

    const dl = this.depLift;
    if (!dl) return;

    if (this.elevPhase === 'idle') {
      if (dl.unlocked) {
        dl.doorOpen = Math.min(1, dl.doorOpen + dt * 1.4);
      } else {
        dl.doorOpen = 0;
      }
    } else if (this.elevPhase === 'closing') {
      this.elevTimer += dt;
      dl.doorOpen = Math.max(0, 1 - this.elevTimer / 1.0);
      if (dl.doorOpen <= 0) {
        this.elevPhase = 'moving';
        this.elevTimer = 0;
        audio.elevatorStartMove();
        // Snap player safely inside departure cab center
        const [lx, ly] = dl.cell;
        this.player.set(lx * S, 0, ly * S);
      }
    } else if (this.elevPhase === 'moving') {
      this.elevTimer += dt;
      this.shake = Math.max(this.shake, 0.16);
      const totalDur = 2.6;
      const frac = Math.min(1, this.elevTimer / totalDur);
      const displayF = frac > 0.55 ? this.elevTarget : this.currentFloor;
      if (displayF !== this.elevDisplayFloor) {
        this.elevDisplayFloor = displayF;
        drawElevatorDisplay(dl.displayCanvas, displayF, 1);
        dl.displayTex.needsUpdate = true;
        audio.distantBang();
      }
      if (this.elevTimer >= totalDur) {
        audio.elevatorStopMove();
        audio.elevatorBell();
        const nextFloor = this.elevTarget;
        this.elevPhase = 'idle';
        this.elevMoving = false;
        // Spawn player inside the Arrival Lift at (8, 12) on the new floor facing North!
        this.loadFloor(nextFloor, false);
        this.player.set(8 * S, 0, 12 * S + 0.35);
        this.yaw = 0;
        this.pitch = 0;
        return;
      }
    }

    const spread = 0.25 + dl.doorOpen * 0.37;
    dl.doorL.position.x = -S * spread;
    dl.doorR.position.x = S * spread;
    dl.light.intensity = this.elevMoving && Math.random() < 0.25 ? 2.5 : dl.unlocked ? 12 : 4;
  }

  private collides(x: number, z: number, r: number, ignoreCar = false) {
    // Closed Departure Lift door barrier
    if (this.depLift && this.depLift.doorOpen < 0.65) {
      const [lx, ly] = this.depLift.cell;
      const doorZ = ly * S + this.depLift.dirZ * (S / 2);
      if (Math.abs(x - lx * S) < S / 2 && Math.abs(z - doorZ) < r + 0.24) return true;
    }

    // Closed Floor 5 Parking Garage Door barrier
    if (this.parkDoor && this.parkDoor.openT < 0.65) {
      const [px, py] = this.parkDoor.cell;
      const doorZ = py * S + S / 2;
      if (Math.abs(x - px * S) < S / 2 && Math.abs(z - doorZ) < r + 0.26) return true;
    }

    // Stage 6: Block walking up the car ramp on foot! Must drive the repaired car!
    if (this.currentFloor === 6 && !ignoreCar && z < RAMP_Z_START + 1.2) {
      return true;
    }

    const pts = [
      [x - r, z - r],
      [x + r, z - r],
      [x - r, z + r],
      [x + r, z + r],
    ];
    for (const [px, pz] of pts) {
      const [cx, cy] = this.cellOf(px, pz);
      if (this.isWallCell(cx, cy)) return true;
    }
    for (const c of this.colliders) {
      if (ignoreCar && c.isCar) continue;
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) return true;
    }
    return false;
  }

  // ---------------- DRIVING PHYSICS (STAGE 6 RAMP & FOREST ESCAPE) ----------------
  private updateDriving(dt: number) {
    const inp = this.input;
    if (inp.horn || this.keys['Space']) {
      inp.horn = false;
      this.keys['Space'] = false;
      this.honkCarHorn();
    }

    let throttle = inp.moveY + inp.gas;
    let steer = inp.moveX;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) throttle += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) throttle -= 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) steer -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) steer += 1;
    throttle = Math.max(-1, Math.min(1, throttle));
    steer = Math.max(-1, Math.min(1, steer));

    // Acceleration, braking & natural drag
    if (throttle > 0.05) {
      this.carSpeed = Math.min(20.5, this.carSpeed + throttle * 14.5 * dt);
    } else if (throttle < -0.05) {
      this.carSpeed = Math.max(-8.0, this.carSpeed + throttle * 16.0 * dt);
    } else {
      const drag = Math.min(Math.abs(this.carSpeed), 7.5 * dt);
      this.carSpeed -= Math.sign(this.carSpeed) * drag;
    }

    // Steering response
    const speedFactor = Math.min(1, Math.abs(this.carSpeed) / 3.5);
    const reverseSign = this.carSpeed >= -0.1 ? 1 : -1;
    this.carYaw -= steer * 1.75 * speedFactor * reverseSign * dt;

    // Smooth 3D steering wheel rotation + speedometer bar
    this.steerVisual = THREE.MathUtils.lerp(this.steerVisual, -steer * 1.15, Math.min(1, dt * 10));
    this.cockpit.steeringWheel.rotation.z = this.steerVisual;
    const speedRatio = Math.abs(this.carSpeed) / 20.5;
    this.cockpit.speedBar.scale.x = Math.max(0.08, speedRatio);
    audio.updateCarEngine(speedRatio);

    const fx = -Math.sin(this.carYaw);
    const fz = -Math.cos(this.carYaw);
    const nx = this.carPos.x + fx * this.carSpeed * dt;
    const nz = this.carPos.z + fz * this.carSpeed * dt;

    // Zone 1: Inside Underground Garage (nz > RAMP_Z_START)
    if (nz > RAMP_Z_START) {
      if (!this.collides(nx, this.carPos.z, 1.05, true)) {
        this.carPos.x = nx;
      } else {
        this.carSpeed *= 0.5;
        this.shake = Math.max(this.shake, 0.15);
      }
      if (!this.collides(this.carPos.x, nz, 1.05, true)) {
        this.carPos.z = nz;
      } else {
        this.carSpeed *= -0.35;
        this.shake = Math.max(this.shake, 0.2);
      }
    } else if (nz > RAMP_Z_END) {
      // Zone 2: Climbing the Concrete Ramp from Underground to Forest Surface!
      this.carPos.z = nz;
      this.carPos.x = THREE.MathUtils.clamp(nx, GARAGE_CENTER_X - 3.3, GARAGE_CENTER_X + 3.3);
      if (Math.abs(nx - GARAGE_CENTER_X) > 3.25) {
        this.carYaw *= 0.85; // gently align up the ramp walls
        this.shake = Math.max(this.shake, 0.14);
      }
    } else {
      // Zone 3: Outdoor Haunted Forest Winding Road!
      if (!this.enteredForestShown) {
        this.enteredForestShown = true;
        // Shift fog to spooky moonlit forest mist so trees & distant exit beacon look atmospheric!
        (this.scene.fog as THREE.FogExp2).color.setHex(0x060b10);
        (this.scene.fog as THREE.FogExp2).density = 0.026;
        this.scene.background = new THREE.Color(0x060b10);
        this.cb.onMessage('🌲 TOKAÝA ÇYKDYŇ! Ýoldan sowulman öňe sür!', 'good');
      }
      this.carPos.z = nz;
      const roadX = forestRoadCenterX(nz);
      const maxOff = 3.75;
      if (Math.abs(nx - roadX) <= maxOff) {
        this.carPos.x = nx;
      } else {
        this.carPos.x = roadX + Math.sign(nx - roadX) * maxOff;
        this.carSpeed *= 0.82;
        this.shake = Math.max(this.shake, 0.18);
      }
    }

    const { y: elevY, pitch: rampPitch } = getDrivingElevationAndPitch(this.carPos.z);
    this.carPos.y = elevY;
    this.carPitch = THREE.MathUtils.lerp(this.carPitch, rampPitch, Math.min(1, dt * 8));

    // Allow subtle head look inside cockpit
    const sens = this.settings.sensitivity;
    this.yaw = THREE.MathUtils.clamp(this.yaw - inp.lookDX * 0.003 * sens, -0.55, 0.55);
    this.pitch = THREE.MathUtils.clamp(this.pitch - inp.lookDY * 0.003 * sens, -0.35, 0.35);
    inp.lookDX = 0;
    inp.lookDY = 0;
    this.yaw *= 1 - Math.min(1, dt * 1.5); // softly recenter head forward while driving

    this.shake = Math.max(0, this.shake - dt * 0.9);
    const vib = speedRatio * 0.014 + this.shake * 0.12;
    this.player.copy(this.carPos);

    this.camera.position.set(
      this.carPos.x - Math.cos(this.carYaw) * 0.32 + (Math.random() - 0.5) * vib,
      this.carPos.y + 1.38 + (Math.random() - 0.5) * vib,
      this.carPos.z + Math.sin(this.carYaw) * 0.32
    );
    this.camera.rotation.set(
      this.carPitch + this.pitch,
      this.carYaw + this.yaw,
      -steer * speedRatio * 0.035,
      'YXZ'
    );

    // Check Forest Highway Escape Gate!
    if (this.carPos.z <= FOREST_END_Z + 2 && !this.won) {
      this.won = true;
      audio.stopAmbient();
      audio.carHorn();
      audio.win();
      this.cb.onWin(Math.floor(this.elapsed));
    }
  }

  private updatePlayer(dt: number) {
    if (this.inCar) {
      this.updateDriving(dt);
      return;
    }

    const inp = this.input;

    if (this.camZoom) {
      const deskCellX = this.currentFloor === 6 ? 2.35 : 5.35;
      const lookCellX = this.currentFloor === 6 ? 1.55 : 4.55;
      const targetPos = new THREE.Vector3(deskCellX * S + 0.1, 1.56, 10.9 * S);
      this.camera.position.lerp(targetPos, Math.min(1, dt * 8));
      const lookTarget = new THREE.Vector3(lookCellX * S + 0.45, 1.54, 10.9 * S);
      const look = new THREE.Matrix4().lookAt(this.camera.position, lookTarget, new THREE.Vector3(0, 1, 0));
      const q = new THREE.Quaternion().setFromRotationMatrix(look);
      this.camera.quaternion.slerp(q, Math.min(1, dt * 10));
      return;
    }

    const sens = this.settings.sensitivity;
    this.yaw -= inp.lookDX * 0.0042 * sens;
    this.pitch -= inp.lookDY * 0.0042 * sens;
    inp.lookDX = 0;
    inp.lookDY = 0;
    this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch));

    let mx = inp.moveX;
    let my = inp.moveY;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) my += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) my -= 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) mx -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) mx += 1;
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    const moving = len > 0.1;
    const wantSprint = (inp.sprint || this.keys['ShiftLeft'] || this.keys['ShiftRight']) && moving && my > 0;
    let sprinting = false;
    if (wantSprint && !this.exhausted && this.stamina > 0) {
      sprinting = true;
      this.stamina -= STAMINA_DRAIN_PER_SEC * dt;
      if (this.stamina <= 0) {
        this.stamina = 0;
        this.exhausted = true;
        this.cb.onMessage('Demiň gysdy! Az salym dyn al...', 'warn');
      }
    } else {
      this.stamina = Math.min(100, this.stamina + (moving ? STAMINA_REGEN_WALK : STAMINA_REGEN_IDLE) * dt);
      if (this.exhausted && this.stamina >= 25) this.exhausted = false;
    }

    const speed = (sprinting ? 6.5 : 3.4) * (this.exhausted ? 0.78 : 1);
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    const vx = (fx * my + rx * mx) * speed * dt;
    const vz = (fz * my + rz * mx) * speed * dt;
    const r = 0.35;
    if (!this.collides(this.player.x + vx, this.player.z, r)) this.player.x += vx;
    if (!this.collides(this.player.x, this.player.z + vz, r)) {
      this.player.z += vz;
    } else if (this.currentFloor === 6 && this.player.z + vz < RAMP_Z_START + 1.2) {
      this.cb.onMessage('🚗 Pýada çykyp bolmaýar — maşyny oňaryp maşyn bilen çyk!', 'warn');
    }

    // JUMP PHYSICS
    const wantJump = inp.jump || this.keys['Space'];
    inp.jump = false;
    if (wantJump && this.grounded && !this.elevMoving) {
      this.velY = JUMP_VEL;
      this.grounded = false;
      audio.jump();
    }
    if (!this.grounded) {
      this.velY -= GRAVITY * dt;
      this.playerY += this.velY * dt;
      const maxH = WALL_H - EYE - 0.3;
      if (this.playerY > maxH) {
        this.playerY = maxH;
        this.velY = Math.min(0, this.velY);
      }
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.velY = 0;
        this.grounded = true;
        this.landDip = 0.14;
        audio.land();
      }
    }
    this.landDip = Math.max(0, this.landDip - dt * 0.8);

    this.sprinting = sprinting;
    this.movingAmt = moving ? len : 0;

    if (moving && this.grounded) {
      this.bob += dt * (sprinting ? 13 : 8.5) * len;
      this.stepDist += Math.hypot(vx, vz);
      if (this.stepDist > (sprinting ? 2.0 : 1.6)) {
        this.stepDist = 0;
        audio.footstep(sprinting);
      }
    }
    const bobY = moving && this.grounded ? Math.sin(this.bob * 2) * (sprinting ? 0.07 : 0.04) : 0;
    const bobX = moving && this.grounded ? Math.cos(this.bob) * (sprinting ? 0.05 : 0.025) : 0;
    this.shake = Math.max(0, this.shake - dt * 0.85);
    const sh = this.shake * this.shake;
    this.camera.position.set(
      this.player.x + rx * bobX + (Math.random() - 0.5) * sh * 0.3,
      EYE + this.playerY + bobY - this.landDip + (Math.random() - 0.5) * sh * 0.3,
      this.player.z + rz * bobX
    );
    this.camera.rotation.set(
      this.pitch + (Math.random() - 0.5) * sh * 0.05,
      this.yaw,
      (Math.random() - 0.5) * sh * 0.05,
      'YXZ'
    );

    const inCR = this.isPlayerInCamRoom();
    if (inCR && !this.wasInCamRoom) {
      this.cb.onMessage('📹 Kameralarda anomaliýany we täze lifti gör!', 'info');
    }
    this.wasInCamRoom = inCR;
  }

  // ---------------- MONSTER AI ----------------
  private updateMonster(dt: number) {
    const m = this.monster;
    if (!m) return { danger: 0, chased: false };
    m.t += dt;
    m.stunImmune -= dt;

    // Once driving the car up the ramp/forest, monster is left behind in the underground garage!
    if (this.inCar) {
      m.model.animate(m.t, 0.8, true);
      const dCar = Math.hypot(this.carPos.x - m.pos.x, this.carPos.z - m.pos.z);
      return { danger: this.carPos.z > RAMP_Z_START ? Math.max(0, 1 - dCar / 26) * 0.5 : 0, chased: false };
    }

    let seenCam: number | null = null;
    this.cctvCams.forEach((cc, i) => {
      cc.mat.uniforms.uTime.value = this.time;
      const distCam = Math.hypot(cc.pos.x - m.pos.x, cc.pos.z - m.pos.z);
      const alert = distCam < 10 ? 1 : 0;
      cc.mat.uniforms.uAlert.value = alert;
      cc.alertMat.color.setHex(alert ? (Math.sin(this.time * 12) > 0 ? 0xff1111 : 0x550000) : 0x164422);
      if (alert && seenCam === null) seenCam = i + 1;
    });
    this.anomalySeenCam = seenCam;

    const safeInsideElevator =
      this.elevPhase !== 'idle' || (this.isPlayerInDepartureLift() && (this.depLift?.doorOpen ?? 1) < 0.35);
    if (this.graceTimer > 0) {
      this.graceTimer -= dt;
      m.model.animate(m.t, 0.4, false);
      return { danger: 0, chased: false };
    }

    const camDir = this.camera.getWorldDirection(this.tmpV2.clone());
    const camRight = new THREE.Vector3().crossVectors(camDir, new THREE.Vector3(0, 1, 0)).normalize();
    const pc = this.cellOf(this.player.x, this.player.z);
    const ppos = new THREE.Vector3(this.player.x, 0, this.player.z);
    const toP = this.tmpV.copy(ppos).sub(m.pos);
    const d = toP.length();
    const los = d < 42 && this.lineOfSight(m.pos, ppos) && !safeInsideElevator;

    if (m.type === 'nurse') {
      const dirToM = new THREE.Vector3(m.pos.x - this.player.x, 1.5 - EYE, m.pos.z - this.player.z).normalize();
      m.observed = los && d < 36 && dirToM.dot(camDir) > Math.cos(0.62) && !this.camZoom;
    }

    if (m.stun > 0) {
      m.stun -= dt;
      m.model.group.position.set(m.pos.x + (Math.random() - 0.5) * 0.1, 0, m.pos.z + (Math.random() - 0.5) * 0.1);
      m.model.animate(m.t * 0.2, 0, false);
      return { danger: Math.max(0, 1 - d / 24), chased: false };
    }

    const jumpNoise = !this.grounded ? 1.8 : 0;
    const loud = (this.sprinting ? 1.75 : this.movingAmt > 0.1 ? 1 : 0.35) + jumpNoise;
    const sees = los && d < m.info.sight * (m.enraged ? 1.25 : 1);
    const hears = !safeInsideElevator && d < m.info.hearing * loud && (los || d < m.info.hearing * 0.65);

    if (sees || hears) {
      if (m.state !== 'chase' && this.chaseStingCD <= 0) {
        audio.chaseSting();
        this.chaseStingCD = 6;
        this.shake = Math.max(this.shake, 0.3);
      }
      m.state = 'chase';
      m.lost = 0;
    } else if (m.state === 'chase') {
      m.lost += dt;
      if (m.lost > 5.5 || safeInsideElevator) {
        m.state = 'patrol';
        m.path = [];
      }
    }

    const frozen = m.type === 'nurse' && m.observed;
    const enrageMult = m.enraged ? 1.15 : 1;
    const speed = frozen ? 0 : (m.state === 'chase' ? m.info.chaseSpeed : m.info.speed) * enrageMult;
    m.repath -= dt;
    const mc = this.cellOf(m.pos.x, m.pos.z);

    if (m.state === 'chase' && !safeInsideElevator) {
      if (m.repath <= 0) {
        m.path = this.findPath(mc, pc);
        m.repath = 0.35;
      }
    } else if (!m.path.length) {
      let tx = 8;
      let ty = 5;
      let guard = 0;
      do {
        tx = 1 + Math.floor(Math.random() * (this.W - 2));
        ty = 2 + Math.floor(Math.random() * 9);
      } while (this.isWallCell(tx, ty) && guard++ < 50);
      if (!this.isWallCell(tx, ty)) m.path = this.findPath(mc, [tx, ty]);
    }

    let moved = 0;
    if (speed > 0) {
      let target: THREE.Vector3 | null = null;
      if (m.state === 'chase' && los && d < S * 1.4 && !safeInsideElevator) target = ppos;
      else if (m.path.length) {
        const [cx, cy] = m.path[0];
        const isDepCab = this.depLift && cx === this.depLift.cell[0] && cy === this.depLift.cell[1];
        const isArrCab = cx === 8 && cy === 12;
        if (isDepCab || isArrCab) {
          m.path = [];
        } else {
          target = new THREE.Vector3(cx * S, 0, cy * S);
          if (Math.hypot(target.x - m.pos.x, target.z - m.pos.z) < 0.32) {
            m.path.shift();
            target = null;
          }
        }
      }
      if (target) {
        const dir = new THREE.Vector3(target.x - m.pos.x, 0, target.z - m.pos.z);
        const dl = dir.length();
        if (dl > 0.001) {
          const st = Math.min(dl, speed * dt);
          m.pos.addScaledVector(dir.normalize(), st);
          moved = st / dt / Math.max(0.1, speed);
          const ang = Math.atan2(dir.x, dir.z);
          let diff = ang - m.model.group.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          m.model.group.rotation.y += diff * Math.min(1, dt * (m.type === 'nurse' ? 30 : 8));
        }
      }
    } else if (frozen) {
      m.model.group.rotation.y = Math.atan2(toP.x, toP.z);
    }

    m.moveAmt += (Math.min(1, moved) - m.moveAmt) * Math.min(1, dt * 8);
    if (!frozen) m.model.animate(m.t, m.moveAmt, m.state === 'chase');
    m.model.group.position.x = m.pos.x;
    m.model.group.position.z = m.pos.z;

    if (m.moveAmt > 0.2) {
      m.stepT -= dt * (m.state === 'chase' ? 2.2 : 1.2) * (m.type === 'spider' ? 2 : 1);
      if (m.stepT <= 0) {
        m.stepT = 0.5;
        const rel = new THREE.Vector3(m.pos.x - this.player.x, 0, m.pos.z - this.player.z).normalize();
        audio.monsterStep(d, rel.dot(camRight), m.type);
      }
    }

    if (m.type === 'doctor') {
      this.lamps.forEach((l) => {
        if (l.light) {
          const ld = Math.hypot(l.pos.x - m.pos.x, l.pos.z - m.pos.z);
          if (ld < 10) l.light.userData.kill = 1;
        }
      });
      if (d < 13) this.flickerBoost = Math.max(this.flickerBoost, 1 - d / 13);
    }

    let danger = Math.max(0, 1 - d / 24);
    if (m.state === 'chase') danger = Math.max(danger, 0.5 + danger * 0.5);

    const jumpDodge = m.type === 'spider' && this.playerY > 0.85;
    const catchR = m.type === 'spider' ? 1.35 : 1.3;
    if (d < catchR && !frozen && !safeInsideElevator && !jumpDodge) {
      this.triggerCaught(m);
      return { danger: 1, chased: true };
    }
    return { danger, chased: m.state === 'chase' };
  }

  private triggerCaught(m: Monster) {
    this.caughtBy = m;
    this.camZoom = false;
    this.caughtT = 0;
    this.hands.forEach((h) => {
      h.state = 'idle';
      h.cableSegs.forEach((s) => (s.visible = false));
    });
    audio.stopAmbient();
    audio.elevatorStopMove();
  }

  private updateCaught(dt: number) {
    const m = this.caughtBy!;
    this.caughtT += dt;
    const head = new THREE.Vector3(m.pos.x, m.model.headHeight, m.pos.z);
    const dir = new THREE.Vector3(this.player.x - m.pos.x, 0, this.player.z - m.pos.z).normalize();
    m.pos.set(this.player.x - dir.x * 1.05, 0, this.player.z - dir.z * 1.05);
    m.model.group.position.set(m.pos.x, 0, m.pos.z);
    m.model.group.rotation.y = Math.atan2(dir.x, dir.z);
    m.model.animate((m.t += dt * 4), 1, true);
    const look = new THREE.Matrix4().lookAt(this.camera.position, head, new THREE.Vector3(0, 1, 0));
    const q = new THREE.Quaternion().setFromRotationMatrix(look);
    this.camera.quaternion.slerp(q, Math.min(1, dt * 15));
    this.camera.position.x += (Math.random() - 0.5) * 0.08;
    this.camera.position.y += (Math.random() - 0.5) * 0.08;
    this.flashlight.intensity = Math.random() < 0.5 ? 0 : 65;
    if (this.caughtT > 0.3 && !this.caughtFired) {
      this.caughtFired = true;
      this.snapshotProgress();
      this.cb.onCaught(m.type);
    }
  }

  private updateLamps(dt: number, danger: number) {
    this.lamps.forEach((l) => {
      if (l.broken) return;
      let v = 1;
      const n = Math.sin(this.time * 13 + l.seed) * Math.sin(this.time * 7.3 + l.seed * 2);
      if (l.seed % 3 < 1 && n > 0.62) v = Math.random() < 0.5 ? 0.1 : 0.6;
      if (danger > 0.5 && Math.random() < danger * 0.28) v = 0.06;
      if (l.light?.userData.kill) {
        v = 0;
        l.light.userData.kill = 0;
      }
      if (l.light) l.light.intensity = l.base * v;
      l.mat.color.setScalar(0.18 + 0.82 * v);
    });

    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
    const boost = this.boostTimer > 0;
    let fl = this.inCar ? 0 : boost ? 78 : 44;
    this.flashlight.distance = boost ? 46 : 35;
    this.flashlight.color.setHex(boost ? 0xe0fff4 : 0xfff1d6);

    const fb = Math.max(this.flickerBoost, danger > 0.6 ? (danger - 0.6) * 2.2 : 0);
    if (!this.inCar && fb > 0 && Math.random() < fb * 0.38) fl = Math.random() * 8;
    this.flashlight.intensity = fl;
    this.flickerBoost = Math.max(0, this.flickerBoost - dt * 2);

    this.shadowEyes.forEach((se) => {
      se.group.lookAt(this.player.x, EYE, this.player.z);
      const blink = Math.sin(this.time * se.speed + se.phase) > 0.92 ? 0.08 : 1;
      se.group.scale.y = blink;
    });
  }

  private updateAim() {
    if (this.camZoom || this.inCar) {
      this.aim = null;
      this.aimLabel = undefined;
      this.aimBtnFloor = undefined;
      return;
    }
    const origin = this.camera.getWorldPosition(this.tmpV.clone());
    const dir = this.camera.getWorldDirection(this.tmpV2.clone());
    this.raycaster.set(origin, dir);
    this.raycaster.far = 20;
    const hits = this.raycaster.intersectObjects(this.rayTargets, false);
    const h = hits[0];
    let aim: AimKind = null;
    let label: string | undefined;
    let bf: number | undefined;
    if (h) {
      const ud = h.object.userData as { kind?: string; colObj?: CollectibleObj; floor?: number };
      if (ud.kind === 'elevBtn' && typeof ud.floor === 'number') {
        aim = 'elevBtn';
        bf = ud.floor;
        const allowed = nextFloorOf(this.currentFloor);
        label =
          ud.floor === allowed
            ? `▶ ${floorLabel(ud.floor)}: ${FLOOR_NAMES[ud.floor]} (AÇYK)`
            : ud.floor === this.currentFloor
              ? `${ud.floor}-NJI ETAŽ (ŞU ÝERDE)`
              : `🔒 ${ud.floor}-NJI ETAŽ (GULPLY!)`;
      } else if ((ud.kind === 'item' || ud.kind === 'carpart') && ud.colObj) {
        aim = ud.colObj.kind;
        label = `${ud.colObj.icon} ${ud.colObj.name} — GrabPack at!`;
      } else if (ud.kind === 'battery') {
        aim = 'battery';
        label = '🔋 BATAREÝA — GrabPack at!';
      } else if (ud.kind === 'note') {
        aim = 'note';
        label = '📄 SYRLY HAT — Oka!';
      } else if (ud.kind === 'liftLock' && this.depLift && !this.depLift.unlocked) {
        aim = 'liftLock';
        const o = FLOOR_OBJECTIVES[this.currentFloor];
        label = `🔒 LIFTIŇ GULPY (${this.depLift.installed}/3 ${o.icon}) — GrabPack at!`;
      } else if (ud.kind === 'parkDoor' && this.parkDoor && !this.parkDoor.unlocked) {
        aim = 'parkDoor';
        label = `🔒 PARKOFKA GAPYSY (${this.parkDoor.installed}/3 🔮) — GrabPack at!`;
      } else if (ud.kind === 'car' && this.carRig) {
        aim = 'car';
        label = this.carRepaired
          ? '🚗 MAŞYNA MÜN — GrabPack at!'
          : `🔧 GAÇYŞ MAŞYNY (${this.installedParts.size}/4 oňaryldy) — Bölek dak!`;
      } else if (this.monster && h.object === this.monster.hit) {
        aim = 'monster';
        label = 'ANOMALIÝA — tok ur!';
      }
    }
    this.aim = aim;
    this.aimLabel = label;
    this.aimBtnFloor = bf;
  }

  private getObjectiveSummary() {
    const f = this.currentFloor;
    const o = FLOOR_OBJECTIVES[f];
    if (f <= 4) {
      const inst = this.depLift?.installed ?? 0;
      const unl = this.depLift?.unlocked ?? false;
      if (unl) return { inst: 3, unl: true, title: `LIFTE GIR → ${f + 1}-NJI ETAŽA GIT!` };
      if (this.stageFound < 3) return { inst, unl: false, title: `${o.icon} ${o.pluralName} TAP (${this.stageFound}/3) & LIFTI AÇ` };
      return { inst, unl: false, title: `🔓 TÄZE LIFTIŇ GULPUNY AÇ (${inst}/3)` };
    }
    if (f === 5) {
      const inst = this.parkDoor?.installed ?? 0;
      const unl = this.parkDoor?.unlocked ?? false;
      if (unl) return { inst: 3, unl: true, title: '⬇ AÇYK PARKOFKA GAPYSYNDAN GIR!' };
      if (this.stageFound < 3) return { inst, unl: false, title: `🔮 KRISTALLARY TAP (${this.stageFound}/3) & PARKOFKANY AÇ` };
      return { inst, unl: false, title: `🔓 PARKOFKA GAPYSYNY AÇ (${inst}/3)` };
    }
    // Stage 6: Parking & Forest
    if (this.inCar) {
      return {
        inst: 4,
        unl: true,
        title: this.carPos.z > RAMP_Z_END ? '▲ RAMPADAN ÝOKARYK SÜR!' : '🌲 TOKAÝ ÝOLUNDAN ÇYKYŞA SÜR!',
      };
    }
    if (this.carRepaired) {
      return { inst: 4, unl: true, title: '🚗 MAŞYNA MÜN WE RAMPADAN ÇYK!' };
    }
    const inst = this.installedParts.size;
    if (this.stageFound < 4) {
      return { inst, unl: false, title: `🔧 MAŞYN BÖLEKLERINI TAP (${this.stageFound}/4) & OŇAR (${inst}/4)` };
    }
    return { inst, unl: false, title: `🚗 MAŞYNYŇ ÝANYNA BARYP OŇAR (${inst}/4)` };
  }

  private update(dt: number) {
    this.time += dt;
    this.updateSparks(dt);
    if (this.won) return;
    if (this.caughtBy) {
      this.updateCaught(dt);
      return;
    }
    this.elapsed += dt;
    this.chaseStingCD -= dt;
    if (this.input.fireLeft) {
      this.input.fireLeft = false;
      this.fire(-1);
    }
    if (this.input.fireRight) {
      this.input.fireRight = false;
      this.fire(1);
    }

    this.updateElevatorAndDoors(dt);
    this.updatePlayer(dt);
    this.updateFloor1Anomaly();
    this.updateRemotePlayers(dt);
    this.saveT += dt;
    if (this.saveT > 1) {
      this.saveT = 0;
      this.snapshotProgress();
    }
    const { danger, chased } = this.updateMonster(dt);
    if (this.caughtBy) return;
    this.updateHands(dt);
    this.updateLamps(dt, danger);
    audio.updateHeart(dt, danger, this.stamina / 100);

    // Idle spin/float for collectibles & bonus items
    this.collectibles.forEach((c) => {
      if (c.taken) return;
      c.group.position.y = c.base.y + Math.sin(this.time * 2.3 + c.base.x) * 0.08;
      c.group.rotation.y += dt * 1.8;
    });
    this.bonusItems.forEach((b) => {
      if (b.taken) return;
      b.group.position.y = b.base.y + Math.sin(this.time * 2.6 + b.base.x) * 0.06;
      b.group.rotation.y += dt * 1.4;
    });

    this.aimT -= dt;
    if (this.aimT <= 0) {
      this.aimT = 0.1;
      this.updateAim();
    }
    this.hudT -= dt;
    if (this.hudT <= 0) {
      this.hudT = 0.1;
      const obj = FLOOR_OBJECTIVES[this.currentFloor];
      const sum = this.getObjectiveSummary();
      this.cb.onHud({
        floor: this.currentFloor,
        floorName: FLOOR_NAMES[this.currentFloor],
        stageFound: this.stageFound,
        stageInstalled: sum.inst,
        stageRequired: obj.required,
        stageUnlocked: sum.unl,
        objectiveTitle: sum.title,
        currentObjName: obj.name,
        currentObjIcon: obj.icon,
        currentObjColor: obj.color,
        batteries: this.batteriesCollected,
        notes: this.notesCollected,
        inventory: this.inventory.map((it) => (it ? { ...it } : null)),
        selectedSlot: this.selectedSlot,
        boostActive: this.boostTimer > 0,
        stamina: this.stamina,
        danger,
        aim: this.aim,
        aimLabel: this.aimLabel,
        aimBtnFloor: this.aimBtnFloor,
        chased,
        leftReady: this.hands[0].state === 'idle',
        rightReady: this.hands[1].state === 'idle',
        inElevator: this.isPlayerInDepartureLift(),
        elevAllowedFloor: nextFloorOf(this.currentFloor),
        elevMoving: this.elevMoving,
        elevTarget: this.elevTarget,
        inCamRoom: this.isPlayerInCamRoom(),
        camZoom: this.camZoom,
        anomalySeenCam: this.anomalySeenCam,
        monsterName: this.monster ? this.monster.info.name : '',
        nearCar: this.isNearCar(),
        carRepaired: this.carRepaired,
        inCar: this.inCar,
        carSpeedKmh: Math.round(Math.abs(this.carSpeed) * 3.4),
        inForest: this.inCar && this.carPos.z <= RAMP_Z_END,
      });
    }
  }

  private onResize = () => {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  private onKey = (e: KeyboardEvent) => {
    const down = e.type === 'keydown';
    this.keys[e.code] = down;
    if (down && e.code === 'Space') e.preventDefault();
    if (down && e.code === 'KeyQ') this.input.fireLeft = true;
    if (down && e.code === 'KeyE') this.input.fireRight = true;
    if (down && e.code === 'KeyC') this.toggleCamZoom();
    if (down && e.code === 'KeyF' && this.carRepaired && !this.inCar) {
      this.enterGetawayCar();
    }
    if (down && /^Digit[1-9]$/.test(e.code)) {
      const n = Number(e.code[5]);
      if (this.isPlayerInDepartureLift() && n <= 5) {
        this.requestElevatorFloor(n);
      } else {
        this.useInventorySlot(n - 1);
      }
    }
  };

  onMouseDown = (e: MouseEvent | { button: number }) => {
    if (this.camZoom) {
      this.camZoom = false;
      return;
    }
    if (document.pointerLockElement !== this.renderer.domElement) {
      this.renderer.domElement.requestPointerLock?.();
      return;
    }
    if (this.inCar) {
      if (e.button === 0) this.honkCarHorn();
      return;
    }
    if (e.button === 0) this.input.fireLeft = true;
    if (e.button === 2) this.input.fireRight = true;
  };

  private onMouseMove = (e: MouseEvent) => {
    if (document.pointerLockElement === this.renderer.domElement) {
      this.input.lookDX += e.movementX * 0.6;
      this.input.lookDY += e.movementY * 0.6;
    }
  };

  dispose() {
    this.avatars.forEach((a) => this.scene.remove(a.g));
    this.avatars.clear();
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    audio.stopAmbient();
    audio.elevatorStopMove();
    audio.stopCarEngine();
    this.clearFloorGroup();
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKey);
    document.removeEventListener('mousemove', this.onMouseMove);
    if (document.pointerLockElement) document.exitPointerLock();
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat?.dispose();
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
