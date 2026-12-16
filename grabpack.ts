import * as THREE from 'three';

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

export function createBrushedSteelTex(base = '#3c4248') {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  // brushed streaks
  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.09})`;
    ctx.fillRect(0, y, 256, 1);
    if (Math.random() < 0.25) {
      ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.14})`;
      ctx.fillRect(0, y + 1, 256, 1);
    }
  }
  // scuffs & scratches
  ctx.strokeStyle = 'rgba(220,230,240,0.18)';
  for (let i = 0; i < 18; i++) {
    ctx.beginPath();
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 40, y + (Math.random() - 0.5) * 20);
    ctx.stroke();
  }
  // panel seam lines & rivets
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 240, 240);
  ctx.fillStyle = '#1d2024';
  for (const [rx, ry] of [
    [18, 18],
    [238, 18],
    [18, 238],
    [238, 238],
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createHazardStripeTex() {
  const [c, ctx] = makeCanvas(128, 32);
  ctx.fillStyle = '#141414';
  ctx.fillRect(0, 0, 128, 32);
  ctx.fillStyle = '#d9a400';
  for (let x = -32; x < 160; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 14, 0);
    ctx.lineTo(x, 32);
    ctx.lineTo(x - 14, 32);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function createRubberGripTex(hexStr: string) {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = hexStr;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let i = -128; i < 256; i += 14) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.moveTo(i + 128, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createGaugeDialTex() {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#e8e2d0';
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 6;
  ctx.stroke();
  // danger red arc
  ctx.strokeStyle = '#cc1111';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(64, 64, 46, -0.35, 0.55);
  ctx.stroke();
  // tick marks
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(a) * 38, 64 + Math.sin(a) * 38);
    ctx.lineTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50);
    ctx.stroke();
  }
  ctx.fillStyle = '#111';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PSI', 64, 92);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createPackLabelTex() {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#262a2e';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#d9a400';
  ctx.fillRect(0, 0, 256, 18);
  ctx.fillRect(0, 110, 256, 18);
  ctx.fillStyle = '#f2ede0';
  ctx.font = 'bold 34px Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GRABPACK MK-II', 128, 62);
  ctx.fillStyle = '#ff5252';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('UNIT #13 • 400V', 128, 92);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface ArticulatedFinger {
  base: THREE.Group;
  tip: THREE.Group;
}

export interface RealisticHand {
  group: THREE.Group;
  fingers: ArticulatedFinger[];
  thumbBase: THREE.Group;
  thumbTip: THREE.Group;
  coreMat: THREE.MeshBasicMaterial;
  coilMat: THREE.MeshBasicMaterial;
}

export function buildRealisticHand(colorHex: number, scale = 1): RealisticHand {
  const g = new THREE.Group();
  const hexStr = '#' + colorHex.toString(16).padStart(6, '0');
  const shellMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    map: createRubberGripTex(hexStr),
    roughness: 0.34,
    metalness: 0.22,
    emissive: colorHex,
    emissiveIntensity: 0.18,
  });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1d2024, metalness: 0.9, roughness: 0.34 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xb89648, metalness: 0.92, roughness: 0.28 });
  const padMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.95 });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  const coilMat = new THREE.MeshBasicMaterial({ color: colorHex, fog: false });

  // Heavy articulated wrist collar with brass coupler & hex bolts
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.046, 0.11, 12), darkMetal);
  wrist.rotation.x = Math.PI / 2;
  wrist.position.z = 0.068;
  g.add(wrist);

  const coupler = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.025, 12), brass);
  coupler.rotation.x = Math.PI / 2;
  coupler.position.z = 0.03;
  g.add(coupler);

  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 16), coilMat);
  coil.position.z = 0.048;
  g.add(coil);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.02, 6), brass);
    bolt.position.set(Math.cos(a) * 0.043, Math.sin(a) * 0.043, 0.07);
    bolt.rotation.x = Math.PI / 2;
    g.add(bolt);
  }

  // Sculpted armored palm housing + side hydraulic plates + glowing suction emitter
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.038, 0.125), shellMat);
  palm.position.z = -0.04;
  g.add(palm);

  const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.015, 0.095), darkMetal);
  backPlate.position.set(0, 0.022, -0.038);
  g.add(backPlate);

  // Back-of-hand high voltage knuckle strip
  const emitter = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.008, 0.018), coilMat);
  emitter.position.set(0, 0.03, -0.082);
  g.add(emitter);

  // Rubber grip palm pad & central electric contact core
  const gripRing = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.007, 6, 14), padMat);
  gripRing.rotation.x = Math.PI / 2;
  gripRing.position.set(0, -0.021, -0.042);
  const core = new THREE.Mesh(new THREE.CircleGeometry(0.021, 12), coreMat);
  core.rotation.x = Math.PI / 2;
  core.position.set(0, -0.022, -0.042);
  g.add(gripRing, core);

  // 4 Articulated two-joint mechanical fingers
  const fingers: ArticulatedFinger[] = [];
  const fLengths = [0.042, 0.048, 0.046, 0.038];
  for (let i = 0; i < 4; i++) {
    const base = new THREE.Group();
    base.position.set(-0.042 + i * 0.028, 0, -0.102);

    const knuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.024, 8), darkMetal);
    knuckle.rotation.z = Math.PI / 2;
    base.add(knuckle);

    const len1 = fLengths[i];
    const seg1 = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.022, len1), shellMat);
    seg1.position.z = -len1 / 2;
    base.add(seg1);

    const tip = new THREE.Group();
    tip.position.z = -len1;
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.022, 6), brass);
    pin.rotation.z = Math.PI / 2;
    tip.add(pin);

    const len2 = len1 * 0.85;
    const seg2 = new THREE.Mesh(new THREE.BoxGeometry(0.017, 0.019, len2), shellMat);
    seg2.position.z = -len2 / 2;
    const fPad = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.006, len2 * 0.72), padMat);
    fPad.position.set(0, -0.01, -len2 * 0.55);
    tip.add(seg2, fPad);

    base.add(tip);
    g.add(base);
    fingers.push({ base, tip });
  }

  // Articulated opposable thumb
  const thumbBase = new THREE.Group();
  thumbBase.position.set(0.06, 0, -0.03);
  thumbBase.rotation.y = -0.68;
  const tKnuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.024, 8), darkMetal);
  tKnuckle.rotation.z = Math.PI / 2;
  const tSeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.024, 0.038), shellMat);
  tSeg1.position.z = -0.019;
  thumbBase.add(tKnuckle, tSeg1);

  const thumbTip = new THREE.Group();
  thumbTip.position.z = -0.038;
  const tSeg2 = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.021, 0.034), shellMat);
  tSeg2.position.z = -0.017;
  const tPad = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.006, 0.025), padMat);
  tPad.position.set(0, -0.011, -0.017);
  thumbTip.add(tSeg2, tPad);
  thumbBase.add(thumbTip);
  g.add(thumbBase);

  g.scale.setScalar(scale);
  return { group: g, fingers, thumbBase, thumbTip, coreMat, coilMat };
}

export interface RealisticLauncher {
  group: THREE.Group;
  piston: THREE.Mesh;
  reel: THREE.Group;
  needle: THREE.Group;
  leds: THREE.MeshBasicMaterial[];
  muzzleRing: THREE.MeshBasicMaterial;
}

export function buildRealisticLauncher(side: -1 | 1, colorHex: number): RealisticLauncher {
  const group = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    map: createBrushedSteelTex('#444b52'),
    metalness: 0.88,
    roughness: 0.34,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1d21, metalness: 0.78, roughness: 0.5 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd0d6dc, metalness: 1.0, roughness: 0.16 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb89340, metalness: 0.9, roughness: 0.28 });
  const hazMat = new THREE.MeshStandardMaterial({ map: createHazardStripeTex(), roughness: 0.55 });

  // Forearm mounting frame
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.072, 0.36), steelMat);
  body.position.set(0, -0.01, 0.04);
  group.add(body);

  // Main pneumatic launch barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.34, 14), steelMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.01, -0.06);
  group.add(barrel);

  // Yellow/black industrial caution band near muzzle
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.048, 0.04, 14), hazMat);
  band.rotation.x = Math.PI / 2;
  band.position.set(0, 0.01, -0.17);
  group.add(band);

  // Muzzle magnetic accelerator ring (glows when charging / firing)
  const muzzleRing = new THREE.MeshBasicMaterial({ color: colorHex, fog: false });
  const mRing = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.01, 8, 16), muzzleRing);
  mRing.position.set(0, 0.01, -0.22);
  group.add(mRing);

  // Dual high-voltage rails running along top flanks
  const railMat = new THREE.MeshBasicMaterial({ color: colorHex, fog: false });
  [-0.036, 0.036].forEach((rx) => {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.26), railMat);
    r.position.set(rx, 0.048, -0.04);
    group.add(r);
  });

  // Animated chrome pneumatic piston rod on outer side
  const pHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.19, 8), darkMat);
  pHousing.rotation.x = Math.PI / 2;
  pHousing.position.set(side * 0.054, 0.018, 0.05);
  const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.22, 8), chromeMat);
  piston.rotation.x = Math.PI / 2;
  piston.position.set(side * 0.054, 0.018, -0.06);
  group.add(pHousing, piston);

  // External spinning steel cable spool drum reel (on inner/bottom side)
  const reel = new THREE.Group();
  reel.position.set(-side * 0.052, -0.012, 0.02);
  const flangeGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.01, 12);
  const f1 = new THREE.Mesh(flangeGeo, brassMat);
  f1.rotation.z = Math.PI / 2;
  f1.position.x = -0.02;
  const f2 = new THREE.Mesh(flangeGeo, brassMat);
  f2.rotation.z = Math.PI / 2;
  f2.position.x = 0.02;
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.035, 10), darkMat);
  wire.rotation.z = Math.PI / 2;
  // spoke marks so spin is super obvious
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.075, 0.008), railMat);
  reel.add(f1, f2, wire, spoke);
  group.add(reel);

  // Analog PSI Pressure Gauge tilted clearly toward the player's eyes!
  const gaugeCase = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.016, 12), brassMat);
  gaugeCase.position.set(side * 0.022, 0.058, 0.09);
  gaugeCase.rotation.x = Math.PI * 0.34;
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.022, 12), new THREE.MeshBasicMaterial({ map: createGaugeDialTex() }));
  dial.position.y = 0.009;
  dial.rotation.x = -Math.PI / 2;
  const needle = new THREE.Group();
  needle.position.set(0, 0.011, 0);
  const nBlade = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.002, 0.018), new THREE.MeshBasicMaterial({ color: 0xcc0000 }));
  nBlade.position.z = -0.007;
  needle.add(nBlade);
  gaugeCase.add(dial, needle);
  group.add(gaugeCase);

  // 3-segment LED charge indicator strip
  const leds: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < 3; i++) {
    const lm = new THREE.MeshBasicMaterial({ color: colorHex, fog: false });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.008, 0.028), lm);
    led.position.set(-side * 0.02, 0.056, 0.04 - i * 0.036);
    group.add(led);
    leds.push(lm);
  }

  // Curved braided air hose underneath
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.045, -0.1),
    new THREE.Vector3(side * 0.04, -0.09, 0.02),
    new THREE.Vector3(side * 0.02, -0.07, 0.19),
  ]);
  const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 10, 0.011, 6, false), darkMat);
  group.add(hose);

  return { group, piston, reel, needle, leds, muzzleRing };
}

// ======================================================
// FULL 3D SURVIVOR PLAYER CHARACTER + GRABPACK BACKPACK (Main Menu 360° viewer)
// ======================================================
export function buildPlayerModel3D(withPedestal = true) {
  const root = new THREE.Group();

  const suitMat = new THREE.MeshStandardMaterial({ color: 0x262f34, roughness: 0.85, metalness: 0.08 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x1d2124, roughness: 0.72, metalness: 0.2 });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x453b2c, roughness: 0.8 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xbfa08a, roughness: 0.65 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.78, metalness: 0.15 });
  const steelMat = new THREE.MeshStandardMaterial({ map: createBrushedSteelTex('#474f56'), metalness: 0.85, roughness: 0.36 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd0d6dc, metalness: 0.96, roughness: 0.2 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb89340, metalness: 0.9, roughness: 0.28 });
  const hazMat = new THREE.MeshStandardMaterial({ map: createHazardStripeTex(), roughness: 0.55 });

  // Industrial circular floor turntable pedestal beneath feet
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.12, 32), steelMat);
  ped.position.y = -0.06;
  const pedRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.96, 0.018, 6, 48),
    new THREE.MeshBasicMaterial({ color: 0xff2222 })
  );
  pedRing.rotation.x = Math.PI / 2;
  pedRing.position.y = 0.0;
  if (withPedestal) root.add(ped, pedRing);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Heavy combat boots & legs
  [-0.145, 0.145].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.64, 5, 10), suitMat);
    leg.position.set(lx, 0.54, 0);
    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.13, 0.07), bootMat);
    knee.position.set(lx, 0.52, 0.09);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.13, 0.26), bootMat);
    boot.position.set(lx, 0.065, 0.045);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.098, 0.16, 10), bootMat);
    cuff.position.set(lx, 0.18, 0);
    bodyGroup.add(leg, knee, boot, cuff);
  });

  // Pelvis & survival utility belt with glowing mini battery pouch
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.24), suitMat);
  pelvis.position.y = 0.94;
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.075, 0.27), strapMat);
  belt.position.y = 1.02;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.065, 0.04), brassMat);
  buckle.position.set(0, 1.02, 0.145);
  const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.07), vestMat);
  pouch.position.set(0.22, 0.99, 0.05);
  bodyGroup.add(pelvis, belt, buckle, pouch);

  // Upper body breathing group
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 1.04;
  bodyGroup.add(torsoGroup);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.52, 0.26), suitMat);
  chest.position.y = 0.26;
  const tacVest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.29), vestMat);
  tacVest.position.y = 0.28;
  // Chest harness straps linking to GrabPack backpack
  [-0.14, 0.14].forEach((sx) => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.54, 0.31), hazMat);
    strap.position.set(sx, 0.27, 0);
    torsoGroup.add(strap);
  });
  const chestClip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.04), brassMat);
  chestClip.position.set(0, 0.32, 0.16);
  torsoGroup.add(chest, tacVest, chestClip);

  // Neck & Head with survival hood, respirator mask & glowing goggles + headlamp
  const headPivot = new THREE.Group();
  headPivot.position.y = 0.56;
  torsoGroup.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.12, 8), skinMat);
  neck.position.y = 0.04;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 14), skinMat);
  head.scale.set(0.95, 1.08, 1.0);
  head.position.y = 0.19;
  const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.164, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), vestMat);
  beanie.position.y = 0.21;
  // Respirator half-mask
  const mask = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.11), vestMat);
  mask.position.set(0, 0.13, 0.12);
  const filter = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.06, 10), steelMat);
  filter.rotation.x = Math.PI / 2;
  filter.position.set(0, 0.12, 0.185);
  // Subtle glowing eyes/goggles
  const goggleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.075, 0.06), bootMat);
  goggleFrame.position.set(0, 0.215, 0.135);
  const eyeGlowMat = new THREE.MeshBasicMaterial({ color: 0xb8eeff });
  [-0.052, 0.052].forEach((ex) => {
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.032, 10), eyeGlowMat);
    lens.position.set(ex, 0.215, 0.167);
    headPivot.add(lens);
  });
  // Head-mounted LED headlamp
  const lampMount = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.05), steelMat);
  lampMount.position.set(0, 0.295, 0.15);
  const lampBulb = new THREE.Mesh(new THREE.CircleGeometry(0.022, 10), new THREE.MeshBasicMaterial({ color: 0xfff3d0 }));
  lampBulb.position.set(0, 0.295, 0.178);
  headPivot.add(neck, head, beanie, mask, filter, goggleFrame, lampMount, lampBulb);

  // Arms holding realistic Forearm GrabPack Launchers + articulated Blue/Red Hands!
  const leftLauncher = buildRealisticLauncher(-1, 0x247bff);
  const rightLauncher = buildRealisticLauncher(1, 0xff2828);
  const leftHand = buildRealisticHand(0x247bff, 1.38);
  const rightHand = buildRealisticHand(0xff2828, 1.38);

  const armL = new THREE.Group();
  armL.position.set(-0.29, 0.44, 0);
  const armLU = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.24, 4, 8), suitMat);
  armLU.position.y = -0.14;
  armL.add(armLU);
  const foreL = new THREE.Group();
  foreL.position.set(0, -0.27, 0);
  foreL.rotation.x = -0.78;
  leftLauncher.group.scale.setScalar(1.3);
  leftLauncher.group.position.set(-0.02, -0.1, 0.02);
  leftLauncher.group.rotation.x = Math.PI / 2;
  leftHand.group.position.set(-0.02, -0.34, 0.02);
  leftHand.group.rotation.x = Math.PI / 2;
  foreL.add(leftLauncher.group, leftHand.group);
  armL.add(foreL);
  armL.rotation.z = -0.12;
  armL.rotation.x = -0.18;

  const armR = new THREE.Group();
  armR.position.set(0.29, 0.44, 0);
  const armRU = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.24, 4, 8), suitMat);
  armRU.position.y = -0.14;
  armR.add(armRU);
  const foreR = new THREE.Group();
  foreR.position.set(0, -0.27, 0);
  foreR.rotation.x = -0.72;
  rightLauncher.group.scale.setScalar(1.3);
  rightLauncher.group.position.set(0.02, -0.1, 0.02);
  rightLauncher.group.rotation.x = Math.PI / 2;
  rightHand.group.position.set(0.02, -0.34, 0.02);
  rightHand.group.rotation.x = Math.PI / 2;
  foreR.add(rightLauncher.group, rightHand.group);
  armR.add(foreR);
  armR.rotation.z = 0.12;
  armR.rotation.x = -0.15;

  torsoGroup.add(armL, armR);

  // ---------- ICONIC REALISTIC GRABPACK MK-II BACKPACK ----------
  const pack = new THREE.Group();
  pack.position.set(0, 0.28, -0.26);
  torsoGroup.add(pack);

  const packBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.22), steelMat);
  pack.add(packBox);
  const labelPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.18),
    new THREE.MeshBasicMaterial({ map: createPackLabelTex() })
  );
  labelPlate.position.set(0, 0.08, -0.114);
  labelPlate.rotation.y = Math.PI;
  pack.add(labelPlate);

  // Dual high-pressure air tanks (Blue left, Red right!)
  [-0.14, 0.14].forEach((tx, idx) => {
    const col = idx === 0 ? 0x1e6dff : 0xff2626;
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.42, 12), chromeMat);
    tank.position.set(tx, -0.02, -0.13);
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.072, 0.11, 12),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, emissive: col, emissiveIntensity: 0.3 })
    );
    band.position.set(tx, -0.02, -0.13);
    const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.08, 8), brassMat);
    valve.position.set(tx, 0.22, -0.13);
    pack.add(tank, band, valve);
  });

  // Top shoulder pneumatic conduit pipes arching forward from backpack to both launchers!
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x1f6bff, roughness: 0.4 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xff2828, roughness: 0.4 });
  [-1, 1].forEach((side) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.14, 0.24, -0.13),
      new THREE.Vector3(side * 0.25, 0.34, 0.02),
      new THREE.Vector3(side * 0.32, 0.14, 0.22),
      new THREE.Vector3(side * 0.29, -0.06, 0.36),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.022, 8, false), side < 0 ? blueMat : redMat);
    pack.add(tube);
  });

  // Side cable spool drums on backpack
  const bReels: THREE.Group[] = [];
  [-0.25, 0.25].forEach((rx, idx) => {
    const r = new THREE.Group();
    r.position.set(rx, -0.04, 0.0);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.055, 14), brassMat);
    wheel.rotation.z = Math.PI / 2;
    const hub = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.13, 0.02),
      new THREE.MeshBasicMaterial({ color: idx === 0 ? 0x247bff : 0xff2828 })
    );
    r.add(wheel, hub);
    pack.add(r);
    bReels.push(r);
  });

  // Glowing power bar along backpack bottom
  const backLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.032, 0.02),
    new THREE.MeshBasicMaterial({ color: 0x3dff88 })
  );
  backLed.position.set(0, -0.17, -0.114);
  pack.add(backLed);

  // Subtle idle hand finger posture
  const restPose = (h: RealisticHand, t: number) => {
    h.fingers.forEach((f, i) => {
      f.base.rotation.x = -0.35 - Math.sin(t * 1.4 + i * 0.35) * 0.08;
      f.tip.rotation.x = -0.45;
    });
    h.thumbBase.rotation.x = -0.25;
  };

  return {
    group: root,
    update(t: number) {
      torsoGroup.position.y = 1.04 + Math.sin(t * 1.8) * 0.012;
      headPivot.rotation.y = Math.sin(t * 0.7) * 0.14;
      armL.rotation.x = -0.18 + Math.sin(t * 1.6) * 0.04;
      armR.rotation.x = -0.15 - Math.sin(t * 1.6) * 0.04;
      restPose(leftHand, t);
      restPose(rightHand, t + 1.2);
      bReels.forEach((r, i) => {
        r.rotation.x = t * (i === 0 ? 0.35 : -0.35);
      });
      leftLauncher.reel.rotation.x = t * 0.4;
      rightLauncher.reel.rotation.x = -t * 0.4;
    },
  };
}
