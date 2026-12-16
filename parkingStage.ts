import * as THREE from 'three';
import type { CarPartKind } from './monsters';
import { forestGroundTexture, forestRoadTexture, glowTexture, metalTexture, signTexture } from './textures';

export const RAMP_Z_START = 6; // bottom of ramp inside underground garage (y = 0)
export const RAMP_Z_END = -26; // top of ramp emerging into forest (y = SURFACE_Y)
export const SURFACE_Y = 7.2;
export const FOREST_END_Z = -156;
export const GARAGE_CENTER_X = 32;

export function forestRoadCenterX(z: number): number {
  if (z >= RAMP_Z_END) return GARAGE_CENTER_X;
  const d = RAMP_Z_END - z;
  // Smooth S-curve with zero tangent kink at z = RAMP_Z_END
  const env = Math.min(1, d / 18);
  return GARAGE_CENTER_X + env * Math.sin(d * 0.052) * 9.5;
}

export function getDrivingElevationAndPitch(z: number): { y: number; pitch: number } {
  if (z >= RAMP_Z_START) return { y: 0, pitch: 0 };
  if (z > RAMP_Z_END) {
    const t = (RAMP_Z_START - z) / (RAMP_Z_START - RAMP_Z_END);
    return { y: t * SURFACE_Y, pitch: Math.atan2(SURFACE_Y, RAMP_Z_START - RAMP_Z_END) };
  }
  return { y: SURFACE_Y, pitch: 0 };
}

export function buildCarPartMesh(part: CarPartKind): THREE.Group {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0xb8c0c8, metalness: 0.9, roughness: 0.28 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x181a1d, roughness: 0.88 });

  if (part === 'wheel') {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.13, 10, 20), dark);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 12), metal);
    rim.rotation.x = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.18, 8), new THREE.MeshBasicMaterial({ color: 0xddeeff, fog: false }));
    hub.rotation.x = Math.PI / 2;
    g.add(tire, rim, hub);
  } else if (part === 'car_battery') {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.36, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x16222e, roughness: 0.5, metalness: 0.3 })
    );
    const topLid = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.06, 0.36), new THREE.MeshBasicMaterial({ color: 0x26c8ff, fog: false }));
    topLid.position.y = 0.18;
    const termPlus = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.09, 8), new THREE.MeshBasicMaterial({ color: 0xff2a2a, fog: false }));
    termPlus.position.set(-0.16, 0.24, 0.08);
    const termMinus = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.09, 8), new THREE.MeshBasicMaterial({ color: 0x2a7fff, fog: false }));
    termMinus.position.set(0.16, 0.24, 0.08);
    g.add(box, topLid, termPlus, termMinus);
  } else if (part === 'fuel') {
    const redMat = new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.38, metalness: 0.25, emissive: 0x550808 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), redMat);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.06), redMat);
    handle.position.set(-0.04, 0.33, 0);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.18, 8), new THREE.MeshBasicMaterial({ color: 0xffdd44, fog: false }));
    spout.position.set(0.14, 0.34, 0);
    spout.rotation.z = -0.45;
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.25), new THREE.MeshStandardMaterial({ color: 0x8f1212 }));
    g.add(body, handle, spout, cross);
  } else {
    // Car Ignition Key + Glowing Fob
    const fob = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.08), dark);
    fob.position.x = -0.18;
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), new THREE.MeshBasicMaterial({ color: 0x3dff7a, fog: false }));
    led.position.set(-0.18, 0.08, 0.045);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.08, 0.03),
      new THREE.MeshBasicMaterial({ color: 0xffe066, fog: false })
    );
    blade.position.x = 0.14;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 6, 14), metal);
    ring.position.x = -0.34;
    g.add(fob, led, blade, ring);
  }
  return g;
}

export interface GetawayCarRig {
  group: THREE.Group;
  hit: THREE.Mesh;
  missingWheel: THREE.Group;
  jackStand: THREE.Mesh;
  hoodPivot: THREE.Group;
  headMat: THREE.MeshBasicMaterial;
  tailMat: THREE.MeshBasicMaterial;
  slotMats: THREE.MeshBasicMaterial[];
  beamL: THREE.SpotLight;
  beamR: THREE.SpotLight;
  setRepairedPart: (part: CarPartKind) => void;
  setFullyRepaired: () => void;
}

function makeWheel3D() {
  const w = new THREE.Group();
  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.38, 0.26, 14),
    new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.9 })
  );
  tire.rotation.z = Math.PI / 2;
  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.27, 10),
    new THREE.MeshStandardMaterial({ color: 0x9aa2aa, metalness: 0.85, roughness: 0.3 })
  );
  rim.rotation.z = Math.PI / 2;
  w.add(tire, rim);
  return w;
}

export function buildGetawayCar(): GetawayCarRig {
  const group = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: 0x26384a, metalness: 0.65, roughness: 0.34 });
  const darkMetal = new THREE.MeshStandardMaterial({ map: metalTexture('#22262b'), metalness: 0.8, roughness: 0.45 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x101c26, metalness: 0.9, roughness: 0.12, transparent: true, opacity: 0.78 });

  // Lower chassis body (facing -Z North)
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.68, 4.4), paint);
  chassis.position.y = 0.66;
  group.add(chassis);

  // Cabin upper greenhouse
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.66, 2.25), paint);
  cabin.position.set(0, 1.31, 0.25);
  group.add(cabin);

  // Windshield & windows
  const windF = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 0.56), glass);
  windF.position.set(0, 1.32, -0.89);
  windF.rotation.y = Math.PI;
  windF.rotation.x = 0.22;
  const windB = new THREE.Mesh(new THREE.PlaneGeometry(1.64, 0.52), glass);
  windB.position.set(0, 1.32, 1.39);
  group.add(windF, windB);

  // Roof rack with survival bars
  const rack = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 1.8), darkMetal);
  rack.position.set(0, 1.67, 0.3);
  group.add(rack);

  // Front & Rear Heavy Bumpers + Grille
  const bumpF = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.26, 0.24), darkMetal);
  bumpF.position.set(0, 0.44, -2.22);
  const bumpR = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.26, 0.24), darkMetal);
  bumpR.position.set(0, 0.44, 2.22);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.34, 0.06), darkMetal);
  grille.position.set(0, 0.68, -2.21);
  group.add(bumpF, bumpR, grille);

  // Popped-open Front Hood (closes once Car Battery is installed!)
  const hoodPivot = new THREE.Group();
  hoodPivot.position.set(0, 1.01, -0.92);
  const hoodPanel = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.07, 1.26), paint);
  hoodPanel.position.set(0, 0, -0.62);
  hoodPivot.add(hoodPanel);
  hoodPivot.rotation.x = 0.52; // propped open initially!
  group.add(hoodPivot);

  // Exposed dark engine block under open hood
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.32, 0.85), darkMetal);
  engineBlock.position.set(0, 0.92, -1.52);
  group.add(engineBlock);

  // Headlights & Taillights
  const headMat = new THREE.MeshBasicMaterial({ color: 0x333840, fog: false });
  [-0.74, 0.74].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.06), headMat);
    hl.position.set(hx, 0.74, -2.21);
    group.add(hl);
  });

  const tailMat = new THREE.MeshBasicMaterial({ color: 0x440808, fog: false });
  [-0.76, 0.76].forEach((tx) => {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.06), tailMat);
    tl.position.set(tx, 0.76, 2.21);
    group.add(tl);
  });

  // Twin car headlights (turned on when 4/4 repaired)
  const beamL = new THREE.SpotLight(0xfff5d8, 0, 42, 0.52, 0.45, 1.2);
  beamL.position.set(-0.74, 0.8, -2.2);
  const tgtL = new THREE.Object3D();
  tgtL.position.set(-0.74, 0.4, -14);
  group.add(beamL, tgtL);
  beamL.target = tgtL;

  const beamR = new THREE.SpotLight(0xfff5d8, 0, 42, 0.52, 0.45, 1.2);
  beamR.position.set(0.74, 0.8, -2.2);
  const tgtR = new THREE.Object3D();
  tgtR.position.set(0.74, 0.4, -14);
  group.add(beamR, tgtR);
  beamR.target = tgtR;

  // 3 Existing Wheels + 1 MISSING Front-Right Wheel + Jack Stand!
  const wFL = makeWheel3D();
  wFL.position.set(-1.02, 0.38, -1.38);
  const wRL = makeWheel3D();
  wRL.position.set(-1.02, 0.38, 1.36);
  const wRR = makeWheel3D();
  wRR.position.set(1.02, 0.38, 1.36);
  const missingWheel = makeWheel3D();
  missingWheel.position.set(1.02, 0.38, -1.38);
  missingWheel.visible = false;

  const jackStand = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.42, 4),
    new THREE.MeshStandardMaterial({ color: 0xc8321e, roughness: 0.6 })
  );
  jackStand.position.set(0.92, 0.21, -1.38);
  group.add(wFL, wRL, wRR, missingWheel, jackStand);

  // Floating 4-Part Status Sign Board above the roof
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 0.52),
    new THREE.MeshBasicMaterial({ map: signTexture('GAÇYŞ MAŞYNY', '#101c14', '#5dff8a', 34), side: THREE.DoubleSide })
  );
  board.position.set(0, 2.42, 0);
  group.add(board);

  const slotMats: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < 4; i++) {
    const sm = new THREE.MeshBasicMaterial({ color: 0x3a1212, fog: false });
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.08), sm);
    s.position.set(-0.69 + i * 0.46, 2.02, 0);
    group.add(s);
    slotMats.push(sm);
  }

  // Generous invisible GrabPack & interaction hit volume
  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(2.7, 2.3, 4.9),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hit.position.y = 1.15;
  group.add(hit);

  return {
    group,
    hit,
    missingWheel,
    jackStand,
    hoodPivot,
    headMat,
    tailMat,
    slotMats,
    beamL,
    beamR,
    setRepairedPart(part) {
      if (part === 'wheel') {
        missingWheel.visible = true;
        jackStand.visible = false;
        slotMats[0].color.setHex(0x3dff7a);
      } else if (part === 'car_battery') {
        hoodPivot.rotation.x = 0;
        slotMats[1].color.setHex(0x38e8ff);
      } else if (part === 'fuel') {
        slotMats[2].color.setHex(0xff5252);
      } else if (part === 'carkey') {
        slotMats[3].color.setHex(0xffdf44);
      }
    },
    setFullyRepaired() {
      headMat.color.setHex(0xffffe0);
      tailMat.color.setHex(0xff1e1e);
      beamL.intensity = 45;
      beamR.intensity = 45;
    },
  };
}

export function buildWreckedCarProp(colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.78, metalness: 0.35 });
  const rust = new THREE.MeshStandardMaterial({ color: 0x241d1a, roughness: 0.92 });
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.62, 4.0), bodyMat);
  b1.position.y = 0.56;
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.55, 1.95), bodyMat);
  b2.position.set(0, 1.12, 0.15);
  g.add(b1, b2);
  [
    [-0.92, -1.25],
    [0.92, -1.25],
    [-0.92, 1.25],
    [0.92, 1.25],
  ].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10), rust);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.32, wz);
    g.add(w);
  });
  return g;
}

export interface DriverCockpit {
  group: THREE.Group;
  steeringWheel: THREE.Group;
  speedBar: THREE.Mesh;
  headL: THREE.SpotLight;
  headR: THREE.SpotLight;
}

export function buildDriverCockpit(): DriverCockpit {
  const group = new THREE.Group();
  group.visible = false;

  const dashMat = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.75, metalness: 0.2 });
  const hoodMat = new THREE.MeshStandardMaterial({ color: 0x26384a, metalness: 0.65, roughness: 0.34 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x101317, roughness: 0.8 });

  // Visible car hood stretching ahead of windshield
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 1.65), hoodMat);
  hood.position.set(0.22, -0.52, -1.55);
  hood.rotation.x = 0.06;
  group.add(hood);

  // Dashboard cowling
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.34, 0.55), dashMat);
  dash.position.set(0.2, -0.44, -0.68);
  group.add(dash);

  // Left & Right Windshield A-pillars + Roof header
  const pilL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 0.09), pillarMat);
  pilL.position.set(-0.68, 0.05, -0.68);
  pilL.rotation.z = -0.18;
  const pilR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 0.09), pillarMat);
  pilR.position.set(1.08, 0.05, -0.68);
  pilR.rotation.z = 0.18;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.4), pillarMat);
  roof.position.set(0.2, 0.52, -0.58);
  group.add(pilL, pilR, roof);

  // Glowing digital speedometer bar on cluster
  const clusterBg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.03), new THREE.MeshBasicMaterial({ color: 0x05140c, fog: false }));
  clusterBg.position.set(0, -0.26, -0.58);
  const speedBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.035), new THREE.MeshBasicMaterial({ color: 0x3dff88, fog: false }));
  speedBar.position.set(0, -0.26, -0.57);
  group.add(clusterBg, speedBar);

  // 3D Steering Wheel right in front of driver
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0, -0.32, -0.42);
  steeringWheel.rotation.x = -0.35;
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.165, 0.02, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.5 })
  );
  const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.028, 0.018), dashMat);
  const spokeV = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.16, 0.018), dashMat);
  spokeV.position.y = -0.075;
  const centerHub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12), dashMat);
  centerHub.rotation.x = Math.PI / 2;
  steeringWheel.add(rim, spokeH, spokeV, centerHub);
  group.add(steeringWheel);

  // Powerful twin High-Beam Car Headlights cutting far through the Ramp & Forest!
  const headL = new THREE.SpotLight(0xfff6dd, 95, 68, 0.62, 0.45, 1.05);
  headL.position.set(-0.55, -0.25, -1.8);
  const tL = new THREE.Object3D();
  tL.position.set(-0.4, -0.65, -24);
  group.add(headL, tL);
  headL.target = tL;

  const headR = new THREE.SpotLight(0xfff6dd, 95, 68, 0.62, 0.45, 1.05);
  headR.position.set(0.95, -0.25, -1.8);
  const tR = new THREE.Object3D();
  tR.position.set(0.8, -0.65, -24);
  group.add(headR, tR);
  headR.target = tR;

  return { group, steeringWheel, speedBar, headL, headR };
}

export function buildRampAndHauntedForest(fg: THREE.Group, rng: () => number): { rampShutter: THREE.Mesh } {
  const concreteMat = new THREE.MeshStandardMaterial({ map: metalTexture('#3b3f44'), roughness: 0.85, metalness: 0.15 });
  const roadTex = forestRoadTexture();
  roadTex.repeat.set(1, 12);
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.88 });

  // 1. GARAGE RAMP SHUTTER GATE at (32, 0, 6)
  const shutterMat = new THREE.MeshStandardMaterial({ color: 0x6b1414, metalness: 0.75, roughness: 0.42 });
  const rampShutter = new THREE.Mesh(new THREE.BoxGeometry(7.8, 4.2, 0.28), shutterMat);
  rampShutter.position.set(GARAGE_CENTER_X, 2.1, RAMP_Z_START);
  const shSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 0.75),
    new THREE.MeshBasicMaterial({ map: signTexture('▲ TOKAÝ ÇYKYŞY • MAŞYN BILEN', '#1a0a08', '#ffbb44', 28) })
  );
  shSign.position.set(0, 0.45, 0.16);
  rampShutter.add(shSign);
  fg.add(rampShutter);

  // 2. SLOPED CONCRETE EXIT RAMP (z = 6 down to z = -26, rising y = 0 -> +7.2m)
  const dz = RAMP_Z_START - RAMP_Z_END; // 32m
  const rampLen = Math.hypot(dz, SURFACE_Y);
  const rampAngle = Math.atan2(SURFACE_Y, dz);

  const rampGroup = new THREE.Group();
  rampGroup.position.set(GARAGE_CENTER_X, SURFACE_Y / 2, (RAMP_Z_START + RAMP_Z_END) / 2);
  rampGroup.rotation.x = rampAngle;

  const rampFloor = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.3, rampLen + 1.2), roadMat);
  rampFloor.position.y = -0.15;
  rampGroup.add(rampFloor);

  // Ramp side retaining walls + glowing green upward chevron signs
  [-4.35, 4.35].forEach((wx, idx) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.4, rampLen + 1.0), concreteMat);
    wall.position.set(wx, 1.55, 0);
    rampGroup.add(wall);
    for (let k = -1; k <= 1; k++) {
      const ch = new THREE.Mesh(
        new THREE.PlaneGeometry(1.8, 0.48),
        new THREE.MeshBasicMaterial({ map: signTexture('▲ ÝOKARYK ÇYK ▲', '#062812', '#4dff88', 32), fog: false })
      );
      ch.position.set(wx + (idx === 0 ? 0.22 : -0.22), 1.6, k * 9);
      ch.rotation.y = idx === 0 ? Math.PI / 2 : -Math.PI / 2;
      rampGroup.add(ch);
    }
  });

  // Tunnel ceiling over lower half of ramp so you burst out into the night sky!
  const tunnelCeil = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.35, rampLen * 0.55), concreteMat);
  tunnelCeil.position.set(0, 3.35, rampLen * 0.22);
  rampGroup.add(tunnelCeil);
  fg.add(rampGroup);

  // 3. OUTDOOR HAUNTED NIGHT FOREST AT SURFACE ELEVATION (y = SURFACE_Y = 7.2m)
  const gTex = forestGroundTexture();
  gTex.repeat.set(36, 36);
  const forestGround = new THREE.Mesh(
    new THREE.PlaneGeometry(220, 180),
    new THREE.MeshStandardMaterial({ map: gTex, roughness: 0.96 })
  );
  forestGround.rotation.x = -Math.PI / 2;
  forestGround.position.set(GARAGE_CENTER_X, SURFACE_Y - 0.04, RAMP_Z_END - 78);
  fg.add(forestGround);

  // Winding forest escape road segments (z = -26 to -168)
  const segRoadTex = forestRoadTexture();
  const segRoadMat = new THREE.MeshStandardMaterial({ map: segRoadTex, roughness: 0.85 });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1a, roughness: 0.9 });
  const reflMat = new THREE.MeshBasicMaterial({ color: 0xff5522, fog: false });

  const stepZ = 4;
  for (let z = RAMP_Z_END; z > FOREST_END_Z - 12; z -= stepZ) {
    const zNext = z - stepZ;
    const x1 = forestRoadCenterX(z);
    const x2 = forestRoadCenterX(zNext);
    const mx = (x1 + x2) / 2;
    const mz = (z + zNext) / 2;
    const ang = Math.atan2(x2 - x1, zNext - z);
    const segLen = Math.hypot(x2 - x1, stepZ) + 0.35;

    const seg = new THREE.Mesh(new THREE.PlaneGeometry(8.6, segLen), segRoadMat);
    seg.rotation.x = -Math.PI / 2;
    seg.rotation.z = -ang;
    seg.position.set(mx, SURFACE_Y + 0.01, mz);
    fg.add(seg);

    // Roadside wooden reflector posts every 8m
    if (Math.abs(z) % 8 === 0) {
      [-4.8, 4.8].forEach((sideOff) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.1, 6), postMat);
        post.position.set(mx + sideOff, SURFACE_Y + 0.55, mz);
        const refl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.04), reflMat);
        refl.position.set(0, 0.32, 0.08);
        post.add(refl);
        fg.add(post);
      });
    }
  }

  // Instanced Gnarled Haunted Pine Trees flanking both sides of the forest road (140 trees!)
  const treeCount = 140;
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x1e1510, roughness: 0.95 });
  const needleMat = new THREE.MeshStandardMaterial({ color: 0x0b1c12, roughness: 0.92 });
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.42, 4.5, 6), trunkMat, treeCount);
  const crowns1 = new THREE.InstancedMesh(new THREE.ConeGeometry(2.3, 4.8, 7), needleMat, treeCount);
  const crowns2 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.75, 4.2, 7), needleMat, treeCount);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sVec = new THREE.Vector3();
  const pVec = new THREE.Vector3();

  for (let i = 0; i < treeCount; i++) {
    const tz = RAMP_Z_END - 2 - rng() * 142;
    const roadX = forestRoadCenterX(tz);
    const side = i % 2 === 0 ? -1 : 1;
    const distFromRoad = 6.2 + rng() * 28;
    const tx = roadX + side * distFromRoad;
    const sc = 0.85 + rng() * 0.65;
    q.setFromEuler(new THREE.Euler((rng() - 0.5) * 0.08, rng() * Math.PI * 2, (rng() - 0.5) * 0.08));

    pVec.set(tx, SURFACE_Y + 2.1 * sc, tz);
    sVec.set(sc, sc, sc);
    m4.compose(pVec, q, sVec);
    trunks.setMatrixAt(i, m4);

    pVec.set(tx, SURFACE_Y + 4.4 * sc, tz);
    m4.compose(pVec, q, sVec);
    crowns1.setMatrixAt(i, m4);

    pVec.set(tx, SURFACE_Y + 6.7 * sc, tz);
    m4.compose(pVec, q, sVec);
    crowns2.setMatrixAt(i, m4);
  }
  trunks.instanceMatrix.needsUpdate = true;
  crowns1.instanceMatrix.needsUpdate = true;
  crowns2.instanceMatrix.needsUpdate = true;
  fg.add(trunks, crowns1, crowns2);

  // Creepy glowing red eyes & dark shadow figures watching you drive past between the trees!
  const watcherMat = new THREE.MeshBasicMaterial({ color: 0x050507 });
  const redEyeMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e, fog: false });
  for (let i = 0; i < 10; i++) {
    const wz = RAMP_Z_END - 14 - i * 12;
    const wx = forestRoadCenterX(wz) + (i % 2 === 0 ? -6.4 : 6.4);
    const fig = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.9, 4, 8), watcherMat);
    body.position.y = 1.25;
    const el = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), redEyeMat);
    el.position.set(-0.1, 2.15, 0.25);
    const er = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), redEyeMat);
    er.position.set(0.1, 2.15, 0.25);
    fig.add(body, el, er);
    fig.position.set(wx, SURFACE_Y, wz);
    fig.lookAt(forestRoadCenterX(wz), SURFACE_Y + 1.5, wz + 6);
    fg.add(fig);
  }

  // Giant eerie Moon & Halo in the night sky ahead!
  const moonX = forestRoadCenterX(FOREST_END_Z);
  const moon = new THREE.Mesh(
    new THREE.CircleGeometry(7.5, 24),
    new THREE.MeshBasicMaterial({ color: 0xffe8d6, fog: false })
  );
  moon.position.set(moonX - 10, SURFACE_Y + 42, FOREST_END_Z - 48);
  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture('255,215,180'),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  moonHalo.scale.set(42, 42, 1);
  moonHalo.position.copy(moon.position);
  fg.add(moon, moonHalo);

  // FOREST EXIT HIGHWAY GATE ARCH at z = FOREST_END_Z (-156)
  const exitX = forestRoadCenterX(FOREST_END_Z);
  const gateGroup = new THREE.Group();
  gateGroup.position.set(exitX, SURFACE_Y, FOREST_END_Z);
  [-5.0, 5.0].forEach((px) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.7, 5.6, 0.7), concreteMat);
    pil.position.set(px, 2.8, 0);
    gateGroup.add(pil);
  });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(11.0, 1.1, 0.8), concreteMat);
  beam.position.y = 5.4;
  gateGroup.add(beam);

  const exitSign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 1.3),
    new THREE.MeshBasicMaterial({ map: signTexture('ÇYKYŞ • AZATLYK!', '#073b16', '#5dff8a', 40), fog: false })
  );
  exitSign.position.set(0, 5.4, 0.45);
  gateGroup.add(exitSign);

  const beacon = new THREE.PointLight(0x4dff88, 28, 36, 1.2);
  beacon.position.set(0, 4.5, 2.0);
  gateGroup.add(beacon);
  fg.add(gateGroup);

  return { rampShutter };
}
