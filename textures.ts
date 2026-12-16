import * as THREE from 'three';

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function grime(ctx: CanvasRenderingContext2D, w: number, h: number, count: number, alpha: number) {
  for (let i = 0; i < count; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const r = 5 + Math.random() * 65;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(18,14,8,${alpha * Math.random()})`);
    g.addColorStop(1, 'rgba(18,14,8,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function bloodSplat(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, drips = true) {
  ctx.fillStyle = `rgba(${85 + Math.random() * 55},0,0,0.9)`;
  ctx.beginPath();
  ctx.arc(x, y, size, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 16; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = size * (0.7 + Math.random() * 1.8);
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, size * (0.08 + Math.random() * 0.34), 0, Math.PI * 2);
    ctx.fill();
  }
  if (drips) {
    for (let i = 0; i < 6; i++) {
      const dx = x + (Math.random() - 0.5) * size * 1.6;
      const len = 28 + Math.random() * 150;
      ctx.fillRect(dx, y, 2 + Math.random() * 4, len);
      ctx.beginPath();
      ctx.arc(dx + 2, y + len, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function handprint(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = 'rgba(105,0,0,0.86)';
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.5, s * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate(-0.5 + i * 0.32);
    ctx.fillRect(-s * 0.08, -s * 1.5, s * 0.17, s * 0.9);
    ctx.restore();
  }
  ctx.save();
  ctx.rotate(1.2);
  ctx.fillRect(-s * 0.08, -s * 1.1, s * 0.18, s * 0.6);
  ctx.restore();
  ctx.fillRect(-s * 0.1, s * 0.4, s * 0.15, s * 1.2);
  ctx.restore();
}

function makeTex(c: HTMLCanvasElement, pixelated = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (pixelated) {
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestMipmapNearestFilter;
  } else {
    t.anisotropy = 4;
  }
  return t;
}

// ======================================================
// FLOOR WALL TEXTURES (1:Hospital, 2:School, 3:Mall, 4:Minecraft, 5:Labyrinth)
// ======================================================
export function wallTexture(variant = 0, floor = 1) {
  // --- FLOOR 2: HAUNTED SCHOOL ---
  if (floor === 2) {
    const [c, ctx] = canvas(512, 512);
    // dirty aged cream plaster upper wall
    ctx.fillStyle = variant ? '#8a8268' : '#968f75';
    ctx.fillRect(0, 0, 512, 512);
    // lower dark green chalkboard-paint wainscot
    const top = 268;
    ctx.fillStyle = '#2d4537';
    ctx.fillRect(0, top, 512, 512 - top);
    // vertical wood slats
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let x = 0; x < 512; x += 48) ctx.fillRect(x, top, 3, 512 - top);
    // wooden chair rail molding
    ctx.fillStyle = '#47301d';
    ctx.fillRect(0, top - 16, 512, 18);
    ctx.fillStyle = '#21140a';
    ctx.fillRect(0, top - 2, 512, 4);
    // scuff & chalk dust & damp water stains
    for (let i = 0; i < 20; i++) {
      ctx.fillStyle = `rgba(30,22,12,${0.15 + Math.random() * 0.25})`;
      ctx.fillRect(Math.random() * 512, 0, 3 + Math.random() * 8, 90 + Math.random() * 280);
    }
    grime(ctx, 512, 512, 95, 0.55);
    if (variant === 1) {
      bloodSplat(ctx, 180 + Math.random() * 180, 175, 16 + Math.random() * 18);
      for (let i = 0; i < 3; i++) handprint(ctx, 90 + i * 150, 200 + Math.random() * 80, 22, (Math.random() - 0.5) * 0.6);
    } else if (Math.random() < 0.55) {
      bloodSplat(ctx, 120 + Math.random() * 280, 220, 10 + Math.random() * 12);
    }
    return makeTex(c);
  }

  // --- FLOOR 3: ABANDONED MALL ---
  if (floor === 3) {
    const [c, ctx] = canvas(512, 512);
    ctx.fillStyle = variant ? '#3d3345' : '#4a3d4f';
    ctx.fillRect(0, 0, 512, 512);
    // faded 80s retro mall horizontal stripes
    ctx.fillStyle = '#1f5761';
    ctx.fillRect(0, 210, 512, 34);
    ctx.fillStyle = '#75294b';
    ctx.fillRect(0, 248, 512, 22);
    ctx.fillStyle = '#1b1d24';
    ctx.fillRect(0, 274, 512, 238);
    // vertical mall ceramic panels
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 3;
    for (let x = 0; x < 512; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 274);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    // broken plaster cracks
    ctx.strokeStyle = 'rgba(10,5,12,0.75)';
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      let x = Math.random() * 512;
      let y = Math.random() * 200;
      ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (Math.random() - 0.5) * 60;
        y += Math.random() * 50;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    grime(ctx, 512, 512, 100, 0.55);
    if (variant === 1) {
      bloodSplat(ctx, 240, 190, 24);
      handprint(ctx, 130, 260, 24, -0.2);
      handprint(ctx, 380, 235, 24, 0.3);
    }
    return makeTex(c);
  }

  // --- FLOOR 4: CORRUPTED MINECRAFT / VOXEL WORLD ---
  if (floor === 4) {
    const [c, ctx] = canvas(16, 16);
    // Chunky pixel-art stone brick base
    ctx.fillStyle = '#4f5256';
    ctx.fillRect(0, 0, 16, 16);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const mortar = y % 4 === 0 || (y < 4 && x % 8 === 0) || (y >= 4 && y < 8 && (x + 4) % 8 === 0) || (y >= 8 && y < 12 && x % 8 === 0) || (y >= 12 && (x + 4) % 8 === 0);
        if (mortar) {
          ctx.fillStyle = '#1f2024';
        } else {
          const v = 64 + Math.floor(Math.random() * 32);
          // occasional mossy pixel or corrupted redstone blood pixel
          if (variant === 1 && Math.random() < 0.08 && y < 10) ctx.fillStyle = '#750b0b';
          else if (Math.random() < 0.08) ctx.fillStyle = '#2d4726';
          else ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // dripping red corruption pixels on variant 1
    if (variant === 1) {
      ctx.fillStyle = '#a80000';
      for (const x of [3, 4, 11, 12]) {
        const len = 3 + Math.floor(Math.random() * 7);
        for (let y = 0; y < len; y++) ctx.fillRect(x, y, 1, 1);
      }
      // scary faint glowing white pixel eyes hiding inside the wall!
      ctx.fillStyle = '#ff2222';
      ctx.fillRect(6, 6, 1, 1);
      ctx.fillRect(9, 6, 1, 1);
    }
    const t = makeTex(c, true);
    t.repeat.set(2, 2);
    return t;
  }

  // --- FLOOR 6: UNDERGROUND PARKING GARAGE ---
  if (floor === 6) {
    const [c, ctx] = canvas(512, 512);
    ctx.fillStyle = variant ? '#3b3e42' : '#45494e';
    ctx.fillRect(0, 0, 512, 512);
    // concrete form seams
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 3;
    for (let y = 0; y < 512; y += 128) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    // industrial yellow/black caution stripe band along mid-lower wall
    ctx.fillStyle = '#141414';
    ctx.fillRect(0, 290, 512, 42);
    ctx.fillStyle = '#d9a400';
    for (let x = -48; x < 560; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 290);
      ctx.lineTo(x + 24, 290);
      ctx.lineTo(x + 4, 332);
      ctx.lineTo(x - 20, 332);
      ctx.fill();
    }
    ctx.fillStyle = '#26292d';
    ctx.fillRect(0, 332, 512, 180);
    grime(ctx, 512, 512, 110, 0.58);
    if (variant === 1) bloodSplat(ctx, 240, 220, 24);
    return makeTex(c);
  }

  // --- FLOOR 5: NIGHTMARE STONE LABYRINTH ---
  if (floor === 5) {
    const [c, ctx] = canvas(512, 512);
    ctx.fillStyle = '#1d1c20';
    ctx.fillRect(0, 0, 512, 512);
    // Heavy irregular medieval/catacomb stone blocks
    const rows = 8;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 4;
      const bw = 512 / cols;
      const off = r % 2 === 0 ? 0 : bw / 2;
      for (let col = -1; col <= cols; col++) {
        const bx = col * bw + off + 4;
        const by = r * rh + 4;
        const v = 36 + Math.random() * 34;
        ctx.fillStyle = `rgb(${v + 4},${v},${v + 3})`;
        ctx.fillRect(bx, by, bw - 8, rh - 8);
        // subtle mossy corner
        if (Math.random() < 0.25) {
          ctx.fillStyle = 'rgba(28,42,20,0.45)';
          ctx.fillRect(bx, by + rh - 20, bw - 8, 12);
        }
        // top stone highlight bevel
        ctx.fillStyle = 'rgba(130,120,125,0.16)';
        ctx.fillRect(bx, by, bw - 8, 4);
      }
    }
    // dark moisture & blood streaks running down stone
    for (let i = 0; i < 34; i++) {
      ctx.fillStyle = Math.random() < 0.45 ? `rgba(75,0,0,${Math.random() * 0.45})` : `rgba(8,6,10,${Math.random() * 0.5})`;
      ctx.fillRect(Math.random() * 512, 0, 3 + Math.random() * 9, 100 + Math.random() * 380);
    }
    grime(ctx, 512, 512, 120, 0.7);
    if (variant === 1) {
      bloodSplat(ctx, 256, 220, 30);
      handprint(ctx, 110, 260, 26, -0.35);
      handprint(ctx, 395, 290, 26, 0.3);
    }
    return makeTex(c);
  }

  // --- FLOOR 1: ABANDONED HOSPITAL ---
  const [c, ctx] = canvas(512, 512);
  ctx.fillStyle = variant ? '#848a78' : '#96a08b';
  ctx.fillRect(0, 0, 512, 512);
  const tileTop = 250;
  for (let y = tileTop; y < 512; y += 32) {
    for (let x = 0; x < 512; x += 32) {
      const v = 68 + Math.random() * 28;
      ctx.fillStyle = `rgb(${v * 0.6},${v},${v * 0.85})`;
      ctx.fillRect(x + 1, y + 1, 30, 30);
      if (Math.random() < 0.08) {
        ctx.fillStyle = '#141410';
        ctx.fillRect(x + 1, y + 1, 30, 30);
      }
    }
  }
  ctx.fillStyle = '#2e3a2c';
  ctx.fillRect(0, tileTop - 12, 512, 14);
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = `rgba(45,40,30,${0.25 + Math.random() * 0.45})`;
    ctx.beginPath();
    const x = Math.random() * 512;
    const y = Math.random() * 240;
    ctx.moveTo(x, y);
    for (let k = 0; k < 7; k++) ctx.lineTo(x + (Math.random() - 0.5) * 90, y + (Math.random() - 0.5) * 65);
    ctx.fill();
  }
  grime(ctx, 512, 512, 95, 0.58);
  for (let i = 0; i < 28; i++) {
    ctx.fillStyle = `rgba(38,28,16,${Math.random() * 0.3})`;
    ctx.fillRect(Math.random() * 512, 0, 2 + Math.random() * 6, 120 + Math.random() * 320);
  }
  if (Math.random() < 0.82) bloodSplat(ctx, 100 + Math.random() * 300, 140 + Math.random() * 220, 12 + Math.random() * 22);
  if (variant === 1) {
    for (let i = 0; i < 4; i++) handprint(ctx, 80 + Math.random() * 350, 140 + Math.random() * 250, 22, Math.random() - 0.5);
  }
  return makeTex(c);
}

// ======================================================
// FLOOR GROUND TEXTURES
// ======================================================
export function floorTexture(floor = 1) {
  if (floor === 2) {
    // Haunted school aged linoleum
    const [c, ctx] = canvas(512, 512);
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 64) {
        const odd = ((x + y) / 64) % 2;
        const v = odd ? 95 + Math.random() * 16 : 128 + Math.random() * 16;
        ctx.fillStyle = `rgb(${v},${v * 0.9},${v * 0.68})`;
        ctx.fillRect(x, y, 64, 64);
      }
    }
    grime(ctx, 512, 512, 130, 0.62);
    return makeTex(c);
  }
  if (floor === 3) {
    // Abandoned mall checkerboard (faded pink/white/black)
    const [c, ctx] = canvas(512, 512);
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 64) {
        const odd = ((x + y) / 64) % 2;
        ctx.fillStyle = odd ? '#231f28' : '#a89fa8';
        ctx.fillRect(x, y, 64, 64);
        if (!odd && Math.random() < 0.14) {
          ctx.fillStyle = '#8b5d76';
          ctx.fillRect(x + 2, y + 2, 60, 60);
        }
      }
    }
    grime(ctx, 512, 512, 120, 0.68);
    return makeTex(c);
  }
  if (floor === 4) {
    // Pixelated Minecraft corrupted grass/dirt/deepslate cobble
    const [c, ctx] = canvas(16, 16);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const r = Math.random();
        if (r < 0.35) ctx.fillStyle = '#2d471d'; // dark cursed grass
        else if (r < 0.68) ctx.fillStyle = '#3b2b1d'; // dark dirt
        else if (r < 0.96) ctx.fillStyle = '#26381a'; // deep moss
        else ctx.fillStyle = '#751010'; // crimson spore fleck
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return makeTex(c, true);
  }
  if (floor === 6) {
    // Underground parking garage stained asphalt with yellow parking bay lines
    const [c, ctx] = canvas(512, 512);
    ctx.fillStyle = '#1f2124';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1800; i++) {
      const v = 22 + Math.floor(Math.random() * 28);
      ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
    }
    // yellow parking bay stripe
    ctx.fillStyle = 'rgba(225,180,30,0.65)';
    ctx.fillRect(10, 0, 8, 220);
    // oil & tire skid marks
    grime(ctx, 512, 512, 95, 0.72);
    return makeTex(c);
  }
  if (floor === 5) {
    // Nightmare stone labyrinth flagstones
    const [c, ctx] = canvas(512, 512);
    ctx.fillStyle = '#120f12';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 64) {
        const v = 28 + Math.random() * 26;
        ctx.fillStyle = `rgb(${v + 4},${v},${v + 2})`;
        ctx.fillRect(x + 3, y + 3, 58, 58);
      }
    }
    grime(ctx, 512, 512, 140, 0.78);
    bloodSplat(ctx, 180, 260, 28, false);
    return makeTex(c);
  }

  // Floor 1: Hospital
  const [c, ctx] = canvas(512, 512);
  for (let y = 0; y < 512; y += 64) {
    for (let x = 0; x < 512; x += 64) {
      const odd = ((x + y) / 64) % 2;
      const v = odd ? 48 + Math.random() * 14 : 102 + Math.random() * 20;
      ctx.fillStyle = `rgb(${v * 0.95},${v * 0.96},${v * 0.9})`;
      ctx.fillRect(x, y, 64, 64);
    }
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  grime(ctx, 512, 512, 130, 0.72);
  ctx.strokeStyle = 'rgba(8,8,4,0.68)';
  for (let i = 0; i < 10; i++) {
    ctx.beginPath();
    let x = Math.random() * 512;
    let y = Math.random() * 512;
    ctx.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += (Math.random() - 0.5) * 65;
      y += (Math.random() - 0.5) * 65;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  return makeTex(c);
}

export function ceilingTexture(floor = 1) {
  if (floor === 4) {
    // Minecraft bedrock / dark basalt ceiling
    const [c, ctx] = canvas(16, 16);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const v = 18 + Math.floor(Math.random() * 32);
        ctx.fillStyle = `rgb(${v},${v},${v + 4})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return makeTex(c, true);
  }
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = floor === 5 ? '#1c181a' : floor === 3 ? '#2c2732' : '#58564e';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 64)
    for (let x = 0; x < 256; x += 64) {
      const base = floor === 5 ? 28 : floor === 3 ? 44 : 80;
      const v = base + Math.random() * 24;
      ctx.fillStyle = `rgb(${v},${v},${v * 0.94})`;
      ctx.fillRect(x + 2, y + 2, 60, 60);
      if (Math.random() < 0.16) {
        ctx.fillStyle = '#09090b';
        ctx.fillRect(x + 2, y + 2, 60, 60);
      }
    }
  grime(ctx, 256, 256, 48, 0.65);
  return makeTex(c);
}

// ======================================================
// FLOOR-SPECIFIC SPECIAL TEXTURES
// ======================================================
export function chalkboardTexture(text: string) {
  const [c, ctx] = canvas(512, 256);
  ctx.fillStyle = '#183324';
  ctx.fillRect(0, 0, 512, 256);
  // chalk eraser smudges
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(220,235,220,${Math.random() * 0.08})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 256, 30 + Math.random() * 90, 10 + Math.random() * 25);
  }
  ctx.strokeStyle = '#5c3c20';
  ctx.lineWidth = 22;
  ctx.strokeRect(0, 0, 512, 256);
  ctx.fillStyle = 'rgba(240,245,235,0.88)';
  ctx.font = 'bold 58px "Special Elite", "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 118);
  ctx.fillStyle = 'rgba(180,20,20,0.85)';
  ctx.font = 'bold 34px "Creepster", Impact, sans-serif';
  ctx.fillText('GAÇYP BILMERSIŇ', 256, 186);
  return makeTex(c);
}

export function lockerTexture() {
  const [c, ctx] = canvas(128, 256);
  ctx.fillStyle = '#475e63';
  ctx.fillRect(0, 0, 128, 256);
  ctx.strokeStyle = '#1b2426';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 120, 248);
  // louver vents
  ctx.fillStyle = '#0f1618';
  for (let i = 0; i < 6; i++) ctx.fillRect(24, 34 + i * 11, 80, 6);
  // handle
  ctx.fillStyle = '#1e1e1e';
  ctx.fillRect(96, 128, 12, 34);
  // rust
  grime(ctx, 128, 256, 20, 0.55);
  if (Math.random() < 0.35) bloodSplat(ctx, 60, 150, 14);
  return makeTex(c);
}

export function neonSignTexture(text: string, color = '#ff38b8') {
  const [c, ctx] = canvas(320, 96);
  ctx.fillStyle = '#0d0610';
  ctx.fillRect(0, 0, 320, 96);
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.strokeRect(8, 8, 304, 80);
  ctx.fillStyle = color;
  ctx.font = 'bold 46px Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 160, 50);
  ctx.shadowBlur = 0;
  return makeTex(c);
}

export function mcBlockTexture(kind: 'tnt' | 'wood' | 'diamond' | 'obsidian' | 'lava') {
  const [c, ctx] = canvas(16, 16);
  if (kind === 'tnt') {
    ctx.fillStyle = '#b01e1e';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#d4d0c5';
    ctx.fillRect(0, 5, 16, 6);
    ctx.fillStyle = '#111';
    ctx.font = 'bold 6px monospace';
    ctx.fillText('TNT', 2, 10);
  } else if (kind === 'wood') {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const v = x % 4 === 0 ? 45 : 72 + Math.floor(Math.random() * 20);
        ctx.fillStyle = `rgb(${v + 16},${v - 2},${v - 18})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  } else if (kind === 'diamond') {
    ctx.fillStyle = '#1de8ff';
    ctx.fillRect(0, 0, 16, 16);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        if (x === 0 || y === 0 || x === 15 || y === 15) ctx.fillStyle = '#0c8899';
        else if ((x + y) % 5 === 0) ctx.fillStyle = '#a8ffff';
        else if (Math.random() < 0.25) ctx.fillStyle = '#08b6cc';
        else continue;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  } else if (kind === 'lava') {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const r = Math.random();
        ctx.fillStyle = r < 0.35 ? '#ffaa00' : r < 0.7 ? '#ff4400' : '#990e00';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  } else {
    // obsidian with purple/red veins
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const r = Math.random();
        ctx.fillStyle = r < 0.14 ? '#6e1975' : r < 0.24 ? '#4d0606' : '#120f17';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  return makeTex(c, true);
}

export function metalTexture(base = '#565c62') {
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`;
    ctx.fillRect(0, y, 256, 1);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 252);
  grime(ctx, 256, 256, 30, 0.45);
  return makeTex(c);
}

export function bloodDecal() {
  const [c, ctx] = canvas(256, 256);
  bloodSplat(ctx, 128, 128, 32 + Math.random() * 26, false);
  ctx.fillStyle = 'rgba(75,0,0,0.68)';
  for (let i = 0; i < 32; i++) {
    ctx.beginPath();
    ctx.arc(128 + i * 3, 128 + Math.sin(i * 0.4) * 7, 15 - i * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function writingDecal(text: string) {
  const [c, ctx] = canvas(512, 256);
  ctx.font = 'bold 84px "Creepster", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(145,0,0,0.94)';
  ctx.save();
  ctx.translate(256, 118);
  ctx.rotate((Math.random() - 0.5) * 0.14);
  ctx.fillText(text, 0, 0);
  ctx.restore();
  for (let i = 0; i < 20; i++) {
    const x = 55 + Math.random() * 400;
    ctx.fillRect(x, 140, 3, 22 + Math.random() * 92);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function glowTexture(color = '255,240,120') {
  const [c, ctx] = canvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, `rgba(${color},1)`);
  g.addColorStop(0.25, `rgba(${color},0.52)`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function signTexture(text: string, bg = '#0b3d16', fg = '#5dff8a', fontSize = 44) {
  const [c, ctx] = canvas(360, 96);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 360, 96);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 352, 88);
  ctx.fillStyle = fg;
  ctx.font = `bold ${fontSize}px Impact, "Arial Black", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 180, 50);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export type ElevBtnState = 'current' | 'target' | 'done' | 'locked';

export function elevatorButtonTexture(num: number, state: ElevBtnState) {
  const [c, ctx] = canvas(128, 128);
  ctx.fillStyle =
    state === 'target'
      ? '#0a2b14'
      : state === 'current'
        ? '#2b1208'
        : state === 'done'
          ? '#16201a'
          : '#161418';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle =
    state === 'target'
      ? '#3dff7a'
      : state === 'current'
        ? '#ff8833'
        : state === 'done'
          ? '#4a7a58'
          : '#5c2222';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(64, 64, 54, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle =
    state === 'target'
      ? '#7affaa'
      : state === 'current'
        ? '#ffaa55'
        : state === 'done'
          ? '#75a884'
          : '#663333';
  ctx.font = 'bold 62px Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(num === 6 ? 'P' : String(num), 64, state === 'locked' ? 56 : 68);

  if (state === 'locked') {
    ctx.fillStyle = '#cc3333';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('GULP', 64, 96);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function forestGroundTexture() {
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = '#0d170e';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const g = 18 + Math.floor(Math.random() * 28);
    ctx.fillStyle = Math.random() < 0.3 ? `rgb(${g + 6},${g - 2},${g - 8})` : `rgb(${g - 6},${g + 8},${g - 6})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
  }
  return makeTex(c);
}

export function forestRoadTexture() {
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = '#1b1a18';
  ctx.fillRect(0, 0, 256, 256);
  // worn dirt/asphalt tracks & dashed center line
  for (let i = 0; i < 700; i++) {
    const v = 24 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v + 4},${v + 2},${v})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 5);
  }
  ctx.fillStyle = 'rgba(215,180,60,0.55)';
  ctx.fillRect(123, 20, 10, 95);
  ctx.fillRect(123, 150, 10, 85);
  return makeTex(c);
}

export function drawElevatorDisplay(canvasEl: HTMLCanvasElement, floor: number, dir: -1 | 0 | 1) {
  const ctx = canvasEl.getContext('2d')!;
  ctx.fillStyle = '#090202';
  ctx.fillRect(0, 0, canvasEl.width, canvasEl.height);
  ctx.strokeStyle = '#331111';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, canvasEl.width - 8, canvasEl.height - 8);
  ctx.fillStyle = '#ff2a1a';
  ctx.shadowColor = '#ff0000';
  ctx.shadowBlur = 18;
  ctx.font = 'bold 76px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const arrow = dir > 0 ? ' ▲' : dir < 0 ? ' ▼' : '';
  ctx.fillText(`${floor === 6 ? 'P' : floor}${arrow}`, canvasEl.width / 2, canvasEl.height / 2 + 4);
  ctx.shadowBlur = 0;
}

export function cctvLabelTexture(camName: string, subtitle: string) {
  const [c, ctx] = canvas(256, 48);
  ctx.fillStyle = '#04140a';
  ctx.fillRect(0, 0, 256, 48);
  ctx.strokeStyle = '#1b5e35';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 254, 46);
  ctx.fillStyle = '#4bff8c';
  ctx.font = 'bold 20px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`● ${camName}`, 10, 24);
  ctx.fillStyle = '#b4ffd0';
  ctx.textAlign = 'right';
  ctx.font = 'bold 16px "Courier New", monospace';
  ctx.fillText(subtitle, 246, 24);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
