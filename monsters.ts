import * as THREE from 'three';
import type { MonsterType } from './audio';

export interface MonsterInfo {
  type: MonsterType;
  floor: number;
  floorName: string;
  name: string;
  title: string;
  desc: string;
  speed: number;
  chaseSpeed: number;
  sight: number;
  hearing: number;
  color: string;
}

export const FLOOR_MONSTER: Record<number, MonsterType> = {
  1: 'long',
  2: 'nurse',
  3: 'spider',
  4: 'doctor',
  5: 'butcher',
  6: 'long',
};

export const FLOOR_NAMES: Record<number, string> = {
  1: 'HASSAHANA',
  2: 'MEKDEP',
  3: 'SÖWDA MERKEZI',
  4: 'MINECRAFT DÜNÝÄSI',
  5: 'LABIRINT',
  6: 'PARKOFKA & TOKAÝ',
};

export interface FloorObjective {
  floor: number;
  kind: 'fuse' | 'key' | 'keycard' | 'diamond' | 'crystal' | 'carpart';
  name: string;
  pluralName: string;
  shortName: string;
  icon: string;
  color: string;
  hex: number;
  required: number;
}

export const FLOOR_OBJECTIVES: Record<number, FloorObjective> = {
  1: { floor: 1, kind: 'fuse', name: 'SIGORTA', pluralName: 'SIGORTALAR', shortName: 'Sig.', icon: '⚡', color: '#ffe14d', hex: 0xffe14d, required: 3 },
  2: { floor: 2, kind: 'key', name: 'ALTYN AÇAR', pluralName: 'ALTYN AÇARLAR', shortName: 'Açar', icon: '🗝', color: '#ffbb33', hex: 0xffb833, required: 3 },
  3: { floor: 3, kind: 'keycard', name: 'HOWPSUZLYK KARTY', pluralName: 'KARTLAR', shortName: 'Kart', icon: '💳', color: '#44e5ff', hex: 0x44e5ff, required: 3 },
  4: { floor: 4, kind: 'diamond', name: 'GÖWHER BLOK', pluralName: 'GÖWHERLER', shortName: 'Göwh.', icon: '💎', color: '#2bf0ff', hex: 0x2bf0ff, required: 3 },
  5: { floor: 5, kind: 'crystal', name: 'GARA KRISTAL', pluralName: 'KRISTALLAR', shortName: 'Krst.', icon: '🔮', color: '#ff3a8c', hex: 0xff2f88, required: 3 },
  6: { floor: 6, kind: 'carpart', name: 'MAŞYN BÖLEGI', pluralName: 'MAŞYN BÖLEKLERI', shortName: 'Böl.', icon: '🚗', color: '#5dff8a', hex: 0x5dff8a, required: 4 },
};

export type CarPartKind = 'wheel' | 'car_battery' | 'fuel' | 'carkey';

export interface CarPartDef {
  part: CarPartKind;
  name: string;
  icon: string;
  color: string;
  hex: number;
}

export const CAR_PARTS: CarPartDef[] = [
  { part: 'wheel', name: 'MAŞYN TEKERI', icon: '🛞', color: '#a8b8c8', hex: 0xa8b8c8 },
  { part: 'car_battery', name: 'AKUMULÝATOR', icon: '🔋', color: '#38e8ff', hex: 0x38e8ff },
  { part: 'fuel', name: 'BENZIN KANISTRI', icon: '⛽', color: '#ff4848', hex: 0xff4848 },
  { part: 'carkey', name: 'MAŞYN AÇARY', icon: '🔑', color: '#ffd644', hex: 0xffd644 },
];

export const MONSTERS: Record<MonsterType, MonsterInfo> = {
  long: {
    type: 'long',
    floor: 1,
    floorName: 'HASSAHANA',
    name: 'UZYN ÝYRŇAŇ',
    title: '1-nji Etaž • HASSAHANA',
    desc: 'Üç metr boýly, gapyrgalary daşyna çykan garaňky jandar. Ägirt uly äňi açylyp gulagyndan gulagyna ýyrşarýar. Seni görse örän çalt ylgaýar.',
    speed: 2.8,
    chaseSpeed: 6.1,
    sight: 25,
    hearing: 9,
    color: '#e5e5e5',
  },
  nurse: {
    type: 'nurse',
    floor: 2,
    floorName: 'MEKDEP',
    name: 'ÝÜZSIZ ŞEPAGAT UÝASY',
    title: '2-nji Etaž • MEKDEP',
    desc: 'Mekdebiň garaňky dälizlerinde geziýär. Diňe sen oňa seretmeýärkäň hereket edýär. Arkaňy öwürseň — eýýäm ýanyňda.',
    speed: 3.3,
    chaseSpeed: 9.2,
    sight: 38,
    hearing: 11,
    color: '#ff2a2a',
  },
  spider: {
    type: 'spider',
    floor: 3,
    floorName: 'SÖWDA MERKEZI',
    name: 'SÜÝRENÝÄN HASSA',
    title: '3-nji Etaž • SÖWDA MERKEZI',
    desc: 'Terk edilen söwda merkezinde manekenleriň arasynda süýrenýär. Her ädimiňi we bökmegiňi eşidýär.',
    speed: 3.5,
    chaseSpeed: 6.6,
    sight: 14,
    hearing: 22,
    color: '#9affc0',
  },
  doctor: {
    type: 'doctor',
    floor: 4,
    floorName: 'MINECRAFT DÜNÝÄSI',
    name: 'LUKMAN NOL',
    title: '4-nji Etaž • MINECRAFT',
    desc: 'Zaýalanan kub dünýäsiniň eýesi. Ondan gowrak sary gözli hirurg — ýakynlaşanda hemme ýeri garaňkylyk gurşap alýar.',
    speed: 2.3,
    chaseSpeed: 4.9,
    sight: 34,
    hearing: 14,
    color: '#ffd23a',
  },
  butcher: {
    type: 'butcher',
    floor: 5,
    floorName: 'LABIRINT',
    name: 'MORG EÝESI',
    title: '5-nji Etaž • LABIRINT',
    desc: 'Ganly daş labirintiň gassaby. Agzy simler bilen tikilen, posly et çeňňegini we zynjyryny süýräp gelýär.',
    speed: 2.5,
    chaseSpeed: 5.5,
    sight: 29,
    hearing: 16,
    color: '#63ecff',
  },
};

export interface MonsterModel {
  group: THREE.Group;
  animate: (t: number, moveAmt: number, chasing: boolean) => void;
  headHeight: number;
}

const std = (color: number, rough = 0.8, metal = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
const glow = (color: number) => new THREE.MeshBasicMaterial({ color, fog: false });

function limb(len: number, r: number, mat: THREE.Material) {
  const pivot = new THREE.Group();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.65, len, 7), mat);
  m.position.y = -len / 2;
  pivot.add(m);
  return pivot;
}

function teethRow(count: number, width: number, up: boolean, mat: THREE.Material) {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.1 + Math.random() * 0.06, 4), mat);
    const a = (i / (count - 1) - 0.5) * Math.PI * 0.95;
    t.position.set(Math.sin(a) * width, 0, Math.cos(a) * width * 0.65);
    t.rotation.z = up ? 0 : Math.PI;
    g.add(t);
  }
  return g;
}

// ---------- #1 UZYN ÝYRŇAŇ (Floor 1) ----------
function buildLong(): MonsterModel {
  const group = new THREE.Group();
  const skin = std(0x070709, 0.35, 0.25);
  const bone = std(0xd8d0be, 0.65);
  const blood = std(0x520000, 0.35);

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), skin);
  pelvis.scale.set(1.1, 0.7, 0.9);
  pelvis.position.y = 1.65;
  group.add(pelvis);

  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 1.7;
  group.add(torsoGroup);

  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 1.35, 6), skin);
  spine.position.y = 0.65;
  torsoGroup.add(spine);

  // Exposed curved ribcage
  for (let i = 0; i < 6; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.24 - i * 0.015, 0.022, 5, 16, Math.PI * 1.45), bone);
    rib.position.set(0, 0.45 + i * 0.12, 0.02);
    rib.rotation.x = Math.PI / 2 + 0.18;
    rib.rotation.z = -0.7;
    torsoGroup.add(rib);
  }
  const chestCore = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.75, 4, 8), blood);
  chestCore.position.y = 0.78;
  torsoGroup.add(chestCore);

  // Long protruding vertebrae spikes down back
  for (let i = 0; i < 8; i++) {
    const v = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.18, 4), bone);
    v.position.set(0, 0.2 + i * 0.14, -0.18);
    v.rotation.x = -Math.PI * 0.55;
    torsoGroup.add(v);
  }

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.48, 0.08);
  torsoGroup.add(headPivot);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 14), skin);
  cranium.scale.set(0.95, 1.25, 1.05);
  headPivot.add(cranium);

  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.05, 0.08);
  headPivot.add(jawPivot);

  const mouthInner = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.24), glow(0x280000));
  mouthInner.position.set(0, -0.15, 0.2);
  headPivot.add(mouthInner);

  const toothMat = glow(0xf5f0da);
  const upper = teethRow(16, 0.26, false, toothMat);
  upper.position.set(0, -0.02, 0.12);
  headPivot.add(upper);

  const lower = teethRow(16, 0.25, true, toothMat);
  lower.position.set(0, -0.22, 0.06);
  jawPivot.add(lower);

  const jawBone = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 6, 16, Math.PI), skin);
  jawBone.rotation.x = Math.PI / 2;
  jawBone.rotation.z = Math.PI;
  jawBone.position.set(0, -0.28, 0.12);
  jawPivot.add(jawBone);

  // Piercing tiny white pinpoint eyes inside deep sockets
  const eyeM = glow(0xffffff);
  [-0.13, 0.13].forEach((x) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), eyeM);
    e.position.set(x, 0.15, 0.34);
    headPivot.add(e);
  });

  // Double-jointed spindly arms with massive bone claws
  const buildArm = (side: number) => {
    const upper = limb(1.15, 0.075, skin);
    upper.position.set(side * 0.44, 1.18, 0);
    const lower = limb(1.25, 0.055, skin);
    lower.position.y = -1.1;
    upper.add(lower);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), skin);
    hand.position.y = -1.25;
    lower.add(hand);
    for (let i = 0; i < 4; i++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.48, 4), bone);
      claw.position.set((i - 1.5) * 0.048, -0.24, 0.05);
      claw.rotation.x = Math.PI + 0.25;
      hand.add(claw);
    }
    torsoGroup.add(upper);
    return { upper, lower };
  };
  const armL = buildArm(-1);
  const armR = buildArm(1);

  const legL = limb(1.75, 0.095, skin);
  legL.position.set(-0.2, 1.7, 0);
  const legR = limb(1.75, 0.095, skin);
  legR.position.set(0.2, 1.7, 0);
  group.add(legL, legR);

  // subtle eerie aura light
  const glowLight = new THREE.PointLight(0xffffff, 0.5, 4.5, 2);
  glowLight.position.set(0, 3.0, 0.5);
  group.add(glowLight);

  return {
    group,
    headHeight: 3.15,
    animate(t, m, chasing) {
      const sp = chasing ? 12 : 5.2;
      const s = Math.sin(t * sp) * 0.65 * m;
      legL.rotation.x = s;
      legR.rotation.x = -s;
      armL.upper.rotation.x = -s * 0.65 - (chasing ? 0.9 : 0.2);
      armR.upper.rotation.x = s * 0.65 - (chasing ? 0.9 : 0.2);
      armL.lower.rotation.x = chasing ? -0.45 : -0.35;
      armR.lower.rotation.x = chasing ? -0.45 : -0.35;
      armL.upper.rotation.z = -0.18;
      armR.upper.rotation.z = 0.18;
      torsoGroup.rotation.x = chasing ? 0.42 : 0.14 + Math.sin(t * 2) * 0.04;
      jawPivot.rotation.x = chasing ? 0.48 + Math.sin(t * 19) * 0.14 : 0.12 + Math.sin(t * 3) * 0.06;
      headPivot.rotation.z = Math.sin(t * 1.4) * 0.28 + (Math.random() < 0.06 ? (Math.random() - 0.5) * 0.6 : 0);
      group.position.y = Math.abs(Math.sin(t * sp)) * 0.1 * m;
    },
  };
}

// ---------- #2 ÝÜZSIZ ŞEPAGAT UÝASY (Floor 2) ----------
function buildNurse(): MonsterModel {
  const group = new THREE.Group();
  const dress = std(0xb4b0a2, 0.92);
  const blood = std(0x560000, 0.35);
  const skin = std(0xc9bfa8, 0.68);
  const bone = std(0xe6dfd0, 0.7);

  // Tattered blood-soaked skirt floating ominously
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.56, 1.55, 12), dress);
  skirt.position.y = 1.02;
  group.add(skirt);
  const stain = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.5, 0.68, 12, 1, true, -0.4, 3.2), blood);
  stain.position.y = 1.2;
  group.add(stain);
  // Jagged hem rips
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const shred = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.35, 3), i % 2 ? blood : dress);
    shred.position.set(Math.cos(a) * 0.48, 0.24, Math.sin(a) * 0.48);
    shred.rotation.x = Math.PI;
    group.add(shred);
  }

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.55, 10), dress);
  torso.position.y = 1.98;
  group.add(torso);
  // Twisted spine bones protruding from back
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.12), bone);
    b.position.set(0, 1.8 + i * 0.1, -0.22);
    group.add(b);
  }

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.3, 6), skin);
  neck.position.y = 2.34;
  group.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.y = 2.62;
  group.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), std(0xd8d0bc, 0.95));
  head.scale.set(1, 1.22, 1);
  headPivot.add(head);

  // Grimy bandages soaked in blood
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(new THREE.TorusGeometry(0.224, 0.02, 5, 18), i === 2 || i === 4 ? blood : std(0xe5dbc2, 1));
    b.position.y = -0.17 + i * 0.068;
    b.rotation.x = Math.PI / 2 + (Math.random() - 0.5) * 0.42;
    headPivot.add(b);
  }
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.2), std(0xdedede));
  cap.position.set(0, 0.27, 0.02);
  headPivot.add(cap);
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.075, 0.015), glow(0xcc0000));
  crossV.position.set(0, 0.27, 0.125);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.025, 0.015), glow(0xcc0000));
  crossH.position.set(0, 0.27, 0.125);
  headPivot.add(crossV, crossH);

  // Bleeding hollow eye sockets with bright crimson glow
  const eyeM = glow(0xff1010);
  [-0.075, 0.075].forEach((x) => {
    const sock = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), blood);
    sock.position.set(x, 0.03, 0.19);
    headPivot.add(sock);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), eyeM);
    e.position.set(x, 0.03, 0.225);
    headPivot.add(e);
  });

  const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.062, 10), glow(0x050000));
  mouth.scale.y = 2.0;
  mouth.position.set(0, -0.13, 0.22);
  headPivot.add(mouth);

  const armL = limb(1.05, 0.045, skin);
  armL.position.set(-0.28, 2.2, 0);
  const armR = limb(1.05, 0.045, skin);
  armR.position.set(0.28, 2.2, 0);
  group.add(armL, armR);

  // Oversized rusted surgical bonesaw
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.56, 0.085), std(0xb8b2a8, 0.25, 0.92));
  blade.position.set(0, -1.25, 0.04);
  const tipBlood = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.28, 0.09), blood);
  tipBlood.position.set(0, -1.42, 0.04);
  armR.add(blade, tipBlood);

  const redLight = new THREE.PointLight(0xff1818, 0.9, 5, 2);
  redLight.position.set(0, 2.5, 0.45);
  group.add(redLight);

  return {
    group,
    headHeight: 2.62,
    animate(t, m) {
      const tw = Math.random() < 0.1 ? (Math.random() - 0.5) * 1.35 : 0;
      headPivot.rotation.z = Math.sin(t * 0.8) * 0.32 + tw;
      headPivot.rotation.x = Math.sin(t * 0.6) * 0.18 + (Math.random() < 0.05 ? 0.65 : 0);
      armL.rotation.x = -0.2 + Math.sin(t * 7) * 0.08 * m;
      armR.rotation.x = -1.35 * Math.min(1, m + 0.4) - 0.1;
      group.position.y = 0.06 + Math.sin(t * 2.2) * 0.06;
      redLight.intensity = 0.6 + Math.sin(t * 9) * 0.35;
    },
  };
}

// ---------- #3 SÜÝRENÝÄN HASSA (Floor 3) ----------
function buildSpider(): MonsterModel {
  const group = new THREE.Group();
  const skin = std(0xaba38c, 0.58);
  const dark = std(0x040404, 0.92);
  const gown = std(0x52736d, 0.95);
  const blood = std(0x4a0000, 0.4);
  const bone = std(0xded5be, 0.65);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.29, 1.0, 4, 10), skin);
  torso.rotation.x = Math.PI / 2;
  torso.position.set(0, 0.82, -0.1);
  group.add(torso);

  const tornGown = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.56, 4, 10), gown);
  tornGown.rotation.x = Math.PI / 2;
  tornGown.position.set(0, 0.86, -0.28);
  group.add(tornGown);

  // Exposed arched spine ridge along back
  for (let i = 0; i < 6; i++) {
    const v = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 4), bone);
    v.position.set(0, 1.15, 0.35 - i * 0.19);
    group.add(v);
  }
  const backBlood = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), blood);
  backBlood.scale.set(1.2, 0.3, 1.8);
  backBlood.position.set(0, 1.06, -0.1);
  group.add(backBlood);

  // Upside-down twisted head
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.98, 0.72);
  group.add(headPivot);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), skin);
  headPivot.add(head);
  headPivot.rotation.z = Math.PI;

  // Dense dripping black hair strands
  for (let i = 0; i < 32; i++) {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.004, 0.7 + Math.random() * 0.45, 3), dark);
    const a = Math.random() * Math.PI * 2;
    h.position.set(Math.cos(a) * 0.17, -0.32, Math.sin(a) * 0.14 - 0.04);
    h.rotation.set((Math.random() - 0.5) * 0.55, 0, (Math.random() - 0.5) * 0.55);
    headPivot.add(h);
  }

  const eyeM = glow(0xc8ffe0);
  [-0.085, 0.085].forEach((x) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), eyeM);
    e.position.set(x, 0.05, 0.2);
    headPivot.add(e);
  });
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.085, 10), glow(0x000000));
  mouth.scale.y = 1.8;
  mouth.position.set(0, -0.11, 0.22);
  headPivot.add(mouth);

  // 8 multi-jointed skeletal spider legs
  const legs: { upper: THREE.Group; lower: THREE.Group; side: number; phase: number }[] = [];
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1;
    const idx = i % 4;
    const upper = new THREE.Group();
    upper.position.set(side * 0.24, 0.92, 0.48 - idx * 0.34);
    const um = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.95, 5), skin);
    um.position.y = 0.48;
    upper.add(um);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), blood);
    knee.position.y = 0.95;
    upper.add(knee);
    const lower = new THREE.Group();
    lower.position.y = 0.95;
    const lm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.012, 1.32, 5), bone);
    lm.position.y = 0.66;
    lower.add(lm);
    upper.add(lower);
    upper.rotation.z = side * -1.02;
    lower.rotation.z = side * -1.92;
    group.add(upper);
    legs.push({ upper, lower, side, phase: idx * 1.45 + (side > 0 ? Math.PI : 0) });
  }

  const spLight = new THREE.PointLight(0x88ffb0, 0.6, 4.5, 2);
  spLight.position.set(0, 1.2, 0.9);
  group.add(spLight);

  return {
    group,
    headHeight: 1.0,
    animate(t, m, chasing) {
      const sp = chasing ? 18 : 9.5;
      legs.forEach((l) => {
        const s = Math.sin(t * sp + l.phase) * m;
        l.upper.rotation.x = s * 0.45;
        l.upper.rotation.z = l.side * (-1.02 + Math.max(0, s) * 0.3);
      });
      headPivot.rotation.y = Math.sin(t * 3.8) * 0.45;
      headPivot.rotation.z = Math.PI + Math.sin(t * 8.5) * 0.18;
      group.position.y = Math.abs(Math.sin(t * sp)) * 0.06 * m;
    },
  };
}

// ---------- #4 LUKMAN NOL (Floor 4) ----------
function buildDoctor(): MonsterModel {
  const group = new THREE.Group();
  const gown = std(0x233827, 0.9);
  const blood = std(0x4f0000, 0.38);
  const leather = std(0x16140f, 0.48, 0.35);
  const brass = std(0x6e5a2c, 0.4, 0.85);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 1.95, 12), gown);
  body.position.y = 1.15;
  group.add(body);
  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.38, 0.06), blood);
  apron.position.set(0, 1.12, 0.5);
  apron.rotation.x = -0.07;
  group.add(apron);

  // Oxygen tank strapped on back
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.95, 10), std(0x3a4236, 0.55, 0.7));
  tank.position.set(0.12, 1.75, -0.46);
  group.add(tank);

  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8), gown);
  shoulders.scale.set(1.32, 0.62, 0.95);
  shoulders.position.y = 2.12;
  group.add(shoulders);

  const headPivot = new THREE.Group();
  headPivot.position.y = 2.6;
  group.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), leather);
  headPivot.add(head);

  // Cracked gas mask canister snout
  const filter = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.34, 10), brass);
  filter.rotation.x = Math.PI / 2;
  filter.position.set(0, -0.14, 0.35);
  headPivot.add(filter);
  const tube = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.032, 6, 14, Math.PI), leather);
  tube.rotation.y = Math.PI / 2;
  tube.position.set(0.12, -0.26, 0.05);
  headPivot.add(tube);

  const lensM = glow(0x332200);
  [-0.13, 0.13].forEach((x) => {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.055, 12), lensM);
    l.rotation.x = Math.PI / 2;
    l.position.set(x, 0.04, 0.29);
    headPivot.add(l);
  });

  // 14 independently blinking glowing yellow eyes on forehead, cheeks & shoulders
  const eyes: THREE.Mesh[] = [];
  const eyeM = glow(0xffd000);
  for (let i = 0; i < 12; i++) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.025 + Math.random() * 0.025, 6, 6), eyeM);
    const a = (Math.random() - 0.5) * 1.8;
    const y = 0.08 + Math.random() * 0.2;
    e.position.set(Math.sin(a) * 0.31, y, Math.cos(a) * 0.31 - 0.02);
    headPivot.add(e);
    eyes.push(e);
  }
  [-0.45, 0.45].forEach((x) => {
    const se = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), eyeM);
    se.position.set(x, 2.38, 0.26);
    group.add(se);
    eyes.push(se);
  });

  const armL = limb(1.25, 0.095, gown);
  armL.position.set(-0.62, 2.18, 0);
  const armR = limb(1.25, 0.095, gown);
  armR.position.set(0.62, 2.18, 0);
  group.add(armL, armR);

  // Motorized bloody bone saw
  const saw = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.9, 0.2), std(0x888a8c, 0.25, 0.92));
  saw.position.set(0, -1.55, 0.06);
  const sawBlood = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.21), blood);
  sawBlood.position.set(0, -1.78, 0.06);
  armR.add(saw, sawBlood);

  const legL = limb(0.65, 0.11, leather);
  legL.position.set(-0.22, 0.62, 0);
  const legR = limb(0.65, 0.11, leather);
  legR.position.set(0.22, 0.62, 0);
  group.add(legL, legR);

  const ambLight = new THREE.PointLight(0xffb800, 0.9, 5.5, 2);
  ambLight.position.set(0, 2.6, 0.55);
  group.add(ambLight);

  return {
    group,
    headHeight: 2.6,
    animate(t, m, chasing) {
      const sp = chasing ? 6.5 : 3.6;
      const s = Math.sin(t * sp) * 0.42 * m;
      legL.rotation.x = s;
      legR.rotation.x = -s;
      armL.rotation.x = -s * 0.55;
      armR.rotation.x = chasing ? -1.45 + Math.sin(t * 14) * 0.22 : s * 0.5 - 0.25;
      headPivot.rotation.y = Math.sin(t * 0.85) * 0.32;
      eyes.forEach((e, i) => {
        const blink = Math.sin(t * 2.4 + i * 2.9) > 0.96 ? 0.1 : 1;
        e.scale.y = blink;
      });
      group.rotation.z = Math.sin(t * sp) * 0.045 * m;
      ambLight.intensity = 0.6 + Math.sin(t * 6) * 0.35;
    },
  };
}

// ---------- #5 MORG EÝESI (Floor 5 Morgue) ----------
function buildButcher(): MonsterModel {
  const group = new THREE.Group();
  const flesh = std(0x6c7c80, 0.55); // cold rotting pale-blue corpse flesh
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x99a3a8, roughness: 0.25, transparent: true, opacity: 0.82 });
  const blood = std(0x4a0000, 0.3);
  const rust = std(0x4b2f24, 0.72, 0.82);
  const iron = std(0x2a2c30, 0.4, 0.92);

  // Massive hunched corpse torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 1.05, 5, 10), flesh);
  torso.position.y = 1.65;
  group.add(torso);

  // Translucent blood-stained plastic butcher apron
  const apron = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.54, 1.5, 10, 1, true, -1.2, 2.4), apronMat);
  apron.position.set(0, 1.38, 0.06);
  group.add(apron);
  const apronBlood = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.55, 0.62, 10, 1, true, -0.9, 1.8), blood);
  apronBlood.position.set(0, 1.25, 0.07);
  group.add(apronBlood);

  // Heavy rusted steel chain draped diagonally across shoulders & chest
  const chainMat = std(0x3a2c26, 0.65, 0.88);
  for (let i = 0; i < 11; i++) {
    const link = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.02, 5, 10), chainMat);
    const f = i / 10;
    link.position.set(-0.42 + f * 0.84, 2.28 - f * 0.82, 0.46);
    link.rotation.y = i % 2 ? 0.5 : 1.1;
    group.add(link);
  }

  // Broad mutated shoulders
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.58, 12, 8), flesh);
  shoulders.scale.set(1.38, 0.65, 0.9);
  shoulders.position.y = 2.28;
  group.add(shoulders);

  // Stitched stapled decaying head
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 2.75, 0.08);
  group.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), flesh);
  head.scale.set(0.96, 1.18, 1.0);
  headPivot.add(head);

  // Metallic surgical staples across vertical forehead scars & mouth
  const stapleMat = std(0xc8ccd0, 0.25, 0.95);
  [-0.1, 0.1].forEach((sx) => {
    for (let i = 0; i < 4; i++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.015, 0.015), stapleMat);
      st.position.set(sx, 0.08 + i * 0.065, 0.295);
      headPivot.add(st);
    }
  });
  for (let i = 0; i < 5; i++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.085, 0.015), stapleMat);
    st.position.set(-0.12 + i * 0.06, -0.14, 0.3);
    headPivot.add(st);
  }

  // Hollow sunken black sockets + glowing icy-cyan morgue eyes
  const cyanEye = glow(0x63ecff);
  [-0.11, 0.11].forEach((x) => {
    const sock = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), glow(0x050a10));
    sock.position.set(x, 0.04, 0.26);
    headPivot.add(sock);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), cyanEye);
    e.position.set(x, 0.04, 0.31);
    headPivot.add(e);
    // dripping black icor tear
    const tear = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.18, 0.01), glow(0x040406));
    tear.position.set(x, -0.06, 0.3);
    headPivot.add(tear);
  });

  // Wide jagged mouth opening
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.12), glow(0x180000));
  mouth.position.set(0, -0.15, 0.26);
  headPivot.add(mouth);

  // Right arm: swinging giant rusted meat hook attached by chain
  const armR = limb(1.3, 0.12, flesh);
  armR.position.set(0.68, 2.25, 0);
  const hookPivot = new THREE.Group();
  hookPivot.position.set(0, -1.25, 0.08);
  const hookShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 6), rust);
  hookShaft.position.y = -0.2;
  const hookCurve = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.038, 8, 16, Math.PI * 1.45), rust);
  hookCurve.position.set(0, -0.58, 0);
  hookCurve.rotation.z = Math.PI * 0.85;
  const hookTip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.22, 5), blood);
  hookTip.position.set(0.18, -0.44, 0);
  hookTip.rotation.z = -0.45;
  hookPivot.add(hookShaft, hookCurve, hookTip);
  armR.add(hookPivot);
  group.add(armR);

  // Left arm: heavy bloody meat cleaver
  const armL = limb(1.25, 0.12, flesh);
  armL.position.set(-0.68, 2.25, 0);
  const cleaverHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 6), iron);
  cleaverHandle.position.set(0, -1.32, 0.04);
  const cleaverBlade = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.56, 0.26), std(0x888f96, 0.3, 0.92));
  cleaverBlade.position.set(0, -1.68, 0.12);
  const cleaverEdge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.56, 0.06), blood);
  cleaverEdge.position.set(0, -1.68, 0.23);
  armL.add(cleaverHandle, cleaverBlade, cleaverEdge);
  group.add(armL);

  const legL = limb(0.85, 0.14, iron);
  legL.position.set(-0.24, 0.85, 0);
  const legR = limb(0.85, 0.14, iron);
  legR.position.set(0.24, 0.85, 0);
  group.add(legL, legR);

  const coldLight = new THREE.PointLight(0x4be5ff, 1.0, 5.5, 2);
  coldLight.position.set(0, 2.6, 0.55);
  group.add(coldLight);

  return {
    group,
    headHeight: 2.75,
    animate(t, m, chasing) {
      const sp = chasing ? 7.5 : 3.8;
      const s = Math.sin(t * sp) * 0.45 * m;
      legL.rotation.x = s;
      legR.rotation.x = -s;
      armL.rotation.x = -s * 0.65 - (chasing ? 0.6 : 0.15);
      armR.rotation.x = chasing ? -1.15 + Math.sin(t * 10) * 0.35 : s * 0.55 - 0.25;
      hookPivot.rotation.x = Math.sin(t * (chasing ? 9 : 4)) * 0.35;
      hookPivot.rotation.z = Math.cos(t * 3) * 0.2;
      headPivot.rotation.z = Math.sin(t * 1.1) * 0.2 + (Math.random() < 0.05 ? (Math.random() - 0.5) * 0.5 : 0);
      group.rotation.z = Math.sin(t * sp) * 0.05 * m;
      coldLight.intensity = 0.75 + Math.sin(t * 7) * 0.28;
    },
  };
}

export function buildMonster(type: MonsterType): MonsterModel {
  switch (type) {
    case 'long':
      return buildLong();
    case 'nurse':
      return buildNurse();
    case 'spider':
      return buildSpider();
    case 'doctor':
      return buildDoctor();
    default:
      return buildButcher();
  }
}
