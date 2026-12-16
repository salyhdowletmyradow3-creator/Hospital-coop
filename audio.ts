// Procedural horror audio & soundtrack using WebAudio (no external files)
export type MonsterType = 'long' | 'nurse' | 'spider' | 'doctor' | 'butcher';

class HorrorAudio {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  reverb: ConvolverNode | null = null;
  reverbSend: GainNode | null = null;
  volume = 0.9;
  private noiseBuf: AudioBuffer | null = null;
  private ambientNodes: AudioNode[] = [];
  private ambientGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private creakTimer: number | null = null;
  private breathTimer = 0;
  private heartTimer = 0;
  heartIntensity = 0;
  private menuNodes: AudioNode[] = [];
  private menuTimer: number | null = null;
  private currentFloor = 1;
  private elevNodes: AudioNode[] = [];
  private carOsc1: OscillatorNode | null = null;
  private carOsc2: OscillatorNode | null = null;
  private carFilter: BiquadFilterNode | null = null;
  private carGain: GainNode | null = null;

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;

    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -9;
    comp.ratio.value = 6;
    this.master.connect(comp).connect(this.ctx.destination);

    // Procedural noise buffer (2.5s)
    const len = Math.floor(this.ctx.sampleRate * 2.5);
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    // Procedural cavernous hospital hallway impulse response
    this.reverb = this.ctx.createConvolver();
    const irLen = Math.floor(this.ctx.sampleRate * 2.8);
    const ir = this.ctx.createBuffer(2, irLen, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      for (let i = 0; i < irLen; i++) {
        const t = i / irLen;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.4) * (i < 1200 ? i / 1200 : 1);
      }
    }
    this.reverb.buffer = ir;
    this.reverbSend = this.ctx.createGain();
    this.reverbSend.gain.value = 0.55;
    this.reverbSend.connect(this.reverb).connect(this.master);
  }

  setVolume(v: number) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }

  private noise(loop = false) {
    const s = this.ctx!.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = loop;
    return s;
  }

  private distortion(amount = 400) {
    const ws = this.ctx!.createWaveShaper();
    const n = 1024;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
    }
    ws.curve = curve;
    return ws;
  }

  // Haunting detuned piano / music box echo
  private playHauntNote(freq: number, vol = 0.12, dur = 3.2, panVal = 0) {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const pan = c.createStereoPanner();
    pan.pan.value = panVal;

    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    // Slightly out-of-tune double sine/triangle for creepy antique piano tone
    [1, 1.009, 2.003].forEach((mult, i) => {
      const o = c.createOscillator();
      o.type = i === 2 ? 'sine' : 'triangle';
      o.frequency.setValueAtTime(freq * mult, t);
      o.frequency.exponentialRampToValueAtTime(freq * mult * 0.985, t + dur);
      const og = c.createGain();
      og.gain.value = i === 2 ? 0.25 : 0.48;
      o.connect(og).connect(g);
      o.start(t);
      o.stop(t + dur + 0.1);
    });

    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, t);
    lp.frequency.exponentialRampToValueAtTime(320, t + dur);

    g.connect(lp).connect(pan);
    pan.connect(this.master!);
    if (this.reverbSend) pan.connect(this.reverbSend);
  }

  // ---------- MENU MUSIC ----------
  startMenu() {
    if (!this.ctx) return;
    this.stopMenu();
    const c = this.ctx;
    const g = c.createGain();
    g.gain.value = 0;
    g.gain.linearRampToValueAtTime(0.32, c.currentTime + 2.5);
    g.connect(this.master!);

    const freqs = [41.2, 43.6, 61.7, 82.4, 83.2];
    freqs.forEach((f, idx) => {
      const o = c.createOscillator();
      o.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      o.frequency.value = f;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 260;
      const lfo = c.createOscillator();
      lfo.frequency.value = 0.06 + idx * 0.02;
      const lg = c.createGain();
      lg.gain.value = 140;
      lfo.connect(lg).connect(lp.frequency);
      const og = c.createGain();
      og.gain.value = 0.24;
      o.connect(lp).connect(og).connect(g);
      o.start();
      lfo.start();
      this.menuNodes.push(o, lfo);
    });

    const n = this.noise(true);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 500;
    bp.Q.value = 0.7;
    const ng = c.createGain();
    ng.gain.value = 0.06;
    n.connect(bp).connect(ng).connect(g);
    n.start();
    this.menuNodes.push(n, g);

    // Eerie menu music box notes
    const motif = [220, 233.08, 155.56, 164.81, 146.83, 207.65];
    let step = 0;
    const schedule = () => {
      this.playHauntNote(motif[step % motif.length], 0.09, 3.8, (Math.random() - 0.5) * 0.8);
      if (Math.random() < 0.35) this.playHauntNote(motif[step % motif.length] * 0.5, 0.07, 4.5, 0);
      step++;
      this.menuTimer = window.setTimeout(schedule, 2200 + Math.random() * 1400);
    };
    this.menuTimer = window.setTimeout(schedule, 900);
  }

  stopMenu() {
    if (this.menuTimer) clearTimeout(this.menuTimer);
    this.menuTimer = null;
    this.menuNodes.forEach((n) => {
      try {
        (n as OscillatorNode).stop?.();
      } catch {
        /* */
      }
      n.disconnect();
    });
    this.menuNodes = [];
  }

  // ---------- IN-GAME HORROR SOUNDTRACK & AMBIENT ----------
  startAmbient(floor = 1) {
    if (!this.ctx) return;
    this.currentFloor = floor;
    this.stopAmbient();
    const c = this.ctx;
    const g = c.createGain();
    g.gain.value = 0;
    g.gain.linearRampToValueAtTime(0.42, c.currentTime + 2.5);
    g.connect(this.master!);
    this.ambientGain = g;

    // Darker pitch on higher/deeper floors
    const pitchDrop = 1 - (floor - 1) * 0.045;
    const baseFreqs = [36.7 * pitchDrop, 37.3 * pitchDrop, 51.9 * pitchDrop, 73.4 * pitchDrop, 77.8 * pitchDrop];
    baseFreqs.forEach((f, i) => {
      const o = c.createOscillator();
      o.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
      o.frequency.value = f;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 140 + floor * 12;
      const lfo = c.createOscillator();
      lfo.frequency.value = 0.04 + i * 0.015;
      const lg = c.createGain();
      lg.gain.value = 90;
      lfo.connect(lg).connect(lp.frequency);
      const og = c.createGain();
      og.gain.value = i < 2 ? 0.28 : 0.14;
      o.connect(lp).connect(og).connect(g);
      o.start();
      lfo.start();
      this.ambientNodes.push(o, lfo);
    });

    // Ventilation / cold morgue wind hiss
    const n = this.noise(true);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = floor === 5 ? 260 : 420;
    bp.Q.value = 1.2;
    const ng = c.createGain();
    ng.gain.value = 0.08;
    n.connect(bp).connect(ng).connect(g);
    n.start();

    // Subtle fluorescent tube / CRT hum
    const buzz = c.createOscillator();
    buzz.type = 'square';
    buzz.frequency.value = 100;
    const blp = c.createBiquadFilter();
    blp.type = 'lowpass';
    blp.frequency.value = 340;
    const bg = c.createGain();
    bg.gain.value = 0.008;
    buzz.connect(blp).connect(bg).connect(g);
    buzz.start();
    this.ambientNodes.push(n, buzz, g);

    // Unsettling background horror soundtrack loop (dissonant chords & haunting music box notes)
    const scales: number[][] = [
      [196.0, 207.65, 277.18, 185.0, 261.63, 138.59], // Floor 1: eerie reception
      [293.66, 311.13, 220.0, 207.65, 349.23, 233.08], // Floor 2: broken nursery / nurse
      [164.81, 174.61, 233.08, 155.56, 220.0, 123.47], // Floor 3: surgery dread
      [146.83, 155.56, 207.65, 138.59, 196.0, 110.0], // Floor 4: quarantine industrial
      [110.0, 116.54, 155.56, 103.83, 138.59, 82.41], // Floor 5: freezing morgue
    ];
    let step = 0;
    const scheduleMusic = () => {
      if (!this.ambientGain) return;
      const sc = scales[(this.currentFloor - 1) % scales.length];
      const f = sc[step % sc.length];
      const pan = (Math.random() - 0.5) * 1.4;
      this.playHauntNote(f, 0.075, 4.0, pan);
      // occasional dissonant minor 2nd echo or low piano slam
      if (Math.random() < 0.3) {
        window.setTimeout(() => {
          this.playHauntNote(f * 1.06, 0.045, 3.0, -pan);
        }, 480 + Math.random() * 400);
      }
      if (Math.random() < 0.22) {
        this.subBoom(0.28);
      }
      step++;
      this.musicTimer = window.setTimeout(scheduleMusic, 2800 + Math.random() * 2800);
    };
    this.musicTimer = window.setTimeout(scheduleMusic, 1400);

    // Random terrifying floor-specific environment sounds
    const scheduleCreak = () => {
      if (!this.ambientGain) return;
      const r = Math.random();
      if (this.currentFloor === 2 && r < 0.34) this.schoolBell();
      else if (this.currentFloor === 3 && r < 0.34) this.mallChime();
      else if (this.currentFloor === 4 && r < 0.38) this.caveSound();
      else if (r < 0.2) this.creak();
      else if (r < 0.4) this.distantBang();
      else if (r < 0.6) this.whisper();
      else if (r < 0.78) this.metalScrape();
      else if (r < 0.9) this.distantMoan();
      else this.drip();
      this.creakTimer = window.setTimeout(scheduleCreak, 3200 + Math.random() * 6800);
    };
    this.creakTimer = window.setTimeout(scheduleCreak, 3000 + Math.random() * 4000);
  }

  setFloorAmbient(floor: number) {
    if (floor === this.currentFloor && this.ambientGain) return;
    this.currentFloor = floor;
    if (this.ambientGain) this.startAmbient(floor);
  }

  stopAmbient() {
    if (this.creakTimer) clearTimeout(this.creakTimer);
    if (this.musicTimer) clearTimeout(this.musicTimer);
    this.creakTimer = null;
    this.musicTimer = null;
    this.ambientGain = null;
    this.ambientNodes.forEach((n) => {
      try {
        (n as OscillatorNode).stop?.();
      } catch {
        /* */
      }
      n.disconnect();
    });
    this.ambientNodes = [];
    this.heartIntensity = 0;
    this.stopCarEngine();
  }

  private subBoom(vol = 0.5) {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(75, t);
    o.frequency.exponentialRampToValueAtTime(24, t + 1.8);
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.2);
    o.connect(g).connect(this.master!);
    if (this.reverbSend) g.connect(this.reverbSend);
    o.start(t);
    o.stop(t + 2.3);
  }

  metalScrape() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(240 + Math.random() * 160, t);
    o.frequency.linearRampToValueAtTime(90 + Math.random() * 80, t + 1.6);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100, t);
    bp.frequency.linearRampToValueAtTime(480, t + 1.6);
    bp.Q.value = 12;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.2);
    g.gain.linearRampToValueAtTime(0.001, t + 1.7);
    const pan = c.createStereoPanner();
    pan.pan.value = Math.random() * 2 - 1;
    o.connect(bp).connect(g).connect(pan);
    pan.connect(this.master!);
    if (this.reverbSend) pan.connect(this.reverbSend);
    o.start(t);
    o.stop(t + 1.8);
  }

  distantMoan() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const o = c.createOscillator();
    o.type = 'triangle';
    const base = 170 + Math.random() * 90;
    o.frequency.setValueAtTime(base, t);
    o.frequency.linearRampToValueAtTime(base * 0.72, t + 1.9);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 580;
    bp.Q.value = 4;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.14, t + 0.5);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.1);
    const pan = c.createStereoPanner();
    pan.pan.value = Math.random() > 0.5 ? 0.8 : -0.8;
    o.connect(bp).connect(g).connect(pan);
    pan.connect(this.master!);
    if (this.reverbSend) pan.connect(this.reverbSend);
    o.start(t);
    o.stop(t + 2.2);
  }

  creak() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(85 + Math.random() * 60, t);
    o.frequency.linearRampToValueAtTime(145 + Math.random() * 110, t + 1.3);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 680;
    bp.Q.value = 8;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.26, t + 0.3);
    g.gain.linearRampToValueAtTime(0, t + 1.5);
    const pan = c.createStereoPanner();
    pan.pan.value = Math.random() * 2 - 1;
    o.connect(bp).connect(g).connect(pan);
    pan.connect(this.master!);
    if (this.reverbSend) pan.connect(this.reverbSend);
    o.start(t);
    o.stop(t + 1.6);
  }

  distantBang() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const n = this.noise();
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 280;
    const g = c.createGain();
    g.gain.setValueAtTime(0.95, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
    const pan = c.createStereoPanner();
    pan.pan.value = Math.random() * 2 - 1;
    n.connect(lp).connect(g).connect(pan);
    pan.connect(this.master!);
    if (this.reverbSend) pan.connect(this.reverbSend);
    n.start(t);
    n.stop(t + 1.7);
  }

  whisper() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    for (let i = 0; i < 6; i++) {
      const n = this.noise();
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1400 + Math.random() * 2600;
      bp.Q.value = 5.5;
      const g = c.createGain();
      const st = t + i * 0.16 + Math.random() * 0.1;
      g.gain.setValueAtTime(0, st);
      g.gain.linearRampToValueAtTime(0.14, st + 0.08);
      g.gain.linearRampToValueAtTime(0, st + 0.25);
      const pan = c.createStereoPanner();
      pan.pan.value = Math.random() > 0.5 ? 0.92 : -0.92;
      n.connect(bp).connect(g).connect(pan);
      pan.connect(this.master!);
      if (this.reverbSend) pan.connect(this.reverbSend);
      n.start(st, Math.random());
      n.stop(st + 0.3);
    }
  }

  drip() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    for (let i = 0; i < 3; i++) {
      const o = c.createOscillator();
      o.type = 'sine';
      const st = t + i * 0.55;
      o.frequency.setValueAtTime(1450, st);
      o.frequency.exponentialRampToValueAtTime(480, st + 0.09);
      const g = c.createGain();
      g.gain.setValueAtTime(0.16, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.14);
      o.connect(g);
      g.connect(this.master!);
      if (this.reverbSend) g.connect(this.reverbSend);
      o.start(st);
      o.stop(st + 0.16);
    }
  }

  // Floor 2: Distant haunting school bell chime
  schoolBell() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const pan = c.createStereoPanner();
    pan.pan.value = Math.random() > 0.5 ? 0.65 : -0.65;
    pan.connect(this.master!);
    if (this.reverbSend) pan.connect(this.reverbSend);
    for (let i = 0; i < 6; i++) {
      const o = c.createOscillator();
      o.type = 'square';
      const st = t + i * 0.09;
      o.frequency.setValueAtTime(1480 + (i % 2) * 140, st);
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1600;
      bp.Q.value = 3;
      const g = c.createGain();
      g.gain.setValueAtTime(0.11, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.085);
      o.connect(bp).connect(g).connect(pan);
      o.start(st);
      o.stop(st + 0.09);
    }
  }

  // Floor 3: Broken warped mall PA chime
  mallChime() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const freqs = [523.25, 659.25, 493.88];
    freqs.forEach((f, i) => {
      const o = c.createOscillator();
      o.type = 'triangle';
      const st = t + i * 0.38;
      o.frequency.setValueAtTime(f, st);
      o.frequency.linearRampToValueAtTime(f * 0.88, st + 0.9);
      const g = c.createGain();
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.09, st + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, st + 1.0);
      o.connect(g).connect(this.master!);
      if (this.reverbSend) g.connect(this.reverbSend);
      o.start(st);
      o.stop(st + 1.05);
    });
  }

  // Floor 4: Deep creepy Minecraft-style cave echo sound
  caveSound() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const freqs = [110, 116.54, 155.56, 207.65];
    freqs.forEach((f, i) => {
      const o = c.createOscillator();
      o.type = i % 2 === 0 ? 'sawtooth' : 'sine';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.72, t + 3.2);
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(600, t);
      lp.frequency.exponentialRampToValueAtTime(140, t + 3.2);
      const g = c.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.08, t + 0.5);
      g.gain.exponentialRampToValueAtTime(0.001, t + 3.5);
      o.connect(lp).connect(g).connect(this.master!);
      if (this.reverbSend) g.connect(this.reverbSend);
      o.start(t);
      o.stop(t + 3.6);
    });
  }

  // Heartbeat + scared breathing update
  updateHeart(dt: number, intensity: number, staminaRatio = 1) {
    this.heartIntensity = intensity;
    if (!this.ctx) return;
    if (intensity >= 0.05) {
      this.heartTimer -= dt;
      if (this.heartTimer <= 0) {
        const bpm = 68 + intensity * 118;
        this.heartTimer = 60 / bpm;
        this.beat(0.35 + intensity * 0.65);
      }
    }
    const stress = Math.max(intensity > 0.6 ? (intensity - 0.5) * 1.4 : 0, staminaRatio < 0.45 ? (0.45 - staminaRatio) * 1.8 : 0);
    if (stress > 0.1) {
      this.breathTimer -= dt;
      if (this.breathTimer <= 0) {
        this.breathTimer = Math.max(0.65, 1.5 - stress * 0.7);
        this.breath(Math.min(0.28, stress * 0.28));
      }
    }
  }

  private beat(vol: number) {
    const c = this.ctx!;
    const t = c.currentTime;
    [0, 0.14].forEach((off, i) => {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(i ? 48 : 64, t + off);
      o.frequency.exponentialRampToValueAtTime(28, t + off + 0.14);
      const g = c.createGain();
      g.gain.setValueAtTime(vol * (i ? 0.72 : 1), t + off);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.2);
      o.connect(g).connect(this.master!);
      o.start(t + off);
      o.stop(t + off + 0.22);
    });
  }

  private breath(vol: number) {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const n = this.noise();
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(750, t);
    bp.frequency.linearRampToValueAtTime(1100, t + 0.2);
    bp.frequency.linearRampToValueAtTime(600, t + 0.5);
    bp.Q.value = 1.8;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
    n.connect(bp).connect(g).connect(this.master!);
    n.start(t);
    n.stop(t + 0.55);
  }

  // ---------- PLAYER MOVEMENT SFX ----------
  footstep(run: boolean) {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const n = this.noise();
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = (run ? 980 : 620) + Math.random() * 140;
    const g = c.createGain();
    g.gain.setValueAtTime(run ? 0.28 : 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    n.connect(lp).connect(g).connect(this.master!);
    n.start(t, Math.random());
    n.stop(t + 0.12);
  }

  jump() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const n = this.noise();
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(280, t);
    bp.frequency.exponentialRampToValueAtTime(720, t + 0.16);
    const g = c.createGain();
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    n.connect(bp).connect(g).connect(this.master!);
    n.start(t);
    n.stop(t + 0.2);
  }

  land() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.14);
    const og = c.createGain();
    og.gain.setValueAtTime(0.45, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(og).connect(this.master!);
    o.start(t);
    o.stop(t + 0.2);
    const n = this.noise();
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 500;
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.32, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    n.connect(lp).connect(ng).connect(this.master!);
    n.start(t);
    n.stop(t + 0.16);
  }

  // ---------- ELEVATOR SFX ----------
  elevatorClick() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1100, t);
    o.frequency.setValueAtTime(840, t + 0.05);
    const g = c.createGain();
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + 0.16);
  }

  elevatorDoor(open: boolean) {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    // hydraulic hiss + rail scrape
    const n = this.noise();
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(open ? 380 : 900, t);
    bp.frequency.linearRampToValueAtTime(open ? 1200 : 280, t + 1.0);
    bp.Q.value = 1.6;
    const g = c.createGain();
    g.gain.setValueAtTime(0.01, t);
    g.gain.linearRampToValueAtTime(0.28, t + 0.15);
    g.gain.linearRampToValueAtTime(0.2, t + 0.9);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
    n.connect(bp).connect(g).connect(this.master!);
    if (this.reverbSend) g.connect(this.reverbSend);
    n.start(t);
    n.stop(t + 1.2);

    // heavy metallic latch thud at the end
    const th = c.createOscillator();
    th.type = 'sine';
    const st = t + 0.98;
    th.frequency.setValueAtTime(95, st);
    th.frequency.exponentialRampToValueAtTime(30, st + 0.18);
    const tg = c.createGain();
    tg.gain.setValueAtTime(0.45, st);
    tg.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
    th.connect(tg).connect(this.master!);
    th.start(st);
    th.stop(st + 0.25);
  }

  elevatorStartMove() {
    if (!this.ctx) return;
    this.elevatorStopMove();
    const c = this.ctx;
    const g = c.createGain();
    g.gain.setValueAtTime(0.01, c.currentTime);
    g.gain.linearRampToValueAtTime(0.32, c.currentTime + 0.4);
    g.connect(this.master!);

    const motor = c.createOscillator();
    motor.type = 'sawtooth';
    motor.frequency.value = 52;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 180;
    const mg = c.createGain();
    mg.gain.value = 0.55;
    motor.connect(lp).connect(mg).connect(g);
    motor.start();

    const rattle = this.noise(true);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 340;
    bp.Q.value = 2;
    const rg = c.createGain();
    rg.gain.value = 0.22;
    rattle.connect(bp).connect(rg).connect(g);
    rattle.start();

    this.elevNodes.push(motor, rattle, g);
  }

  elevatorStopMove() {
    this.elevNodes.forEach((n) => {
      try {
        (n as OscillatorNode).stop?.();
      } catch {
        /* */
      }
      n.disconnect();
    });
    this.elevNodes = [];
  }

  elevatorBell() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    // Slightly creepy detuned brass hospital bell DING
    [1318, 1326, 2637, 3951].forEach((f, i) => {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = c.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(i < 2 ? 0.24 : 0.08, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 2.2 - i * 0.3);
      o.connect(g);
      g.connect(this.master!);
      if (this.reverbSend) g.connect(this.reverbSend);
      o.start(t);
      o.stop(t + 2.3);
    });
  }

  // ---------- MONSTER STEPS ----------
  monsterStep(dist: number, pan: number, type: MonsterType) {
    if (!this.ctx || dist > 28) return;
    const c = this.ctx;
    const t = c.currentTime;
    const vol = Math.max(0, 1 - dist / 28) * 0.58;
    const p = c.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(this.master!);
    if (this.reverbSend) p.connect(this.reverbSend);

    if (type === 'spider') {
      for (let i = 0; i < 4; i++) {
        const n = this.noise();
        const bp = c.createBiquadFilter();
        bp.type = 'highpass';
        bp.frequency.value = 2200 + Math.random() * 800;
        const g = c.createGain();
        const st = t + i * 0.035;
        g.gain.setValueAtTime(vol * 0.55, st);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.03);
        n.connect(bp).connect(g).connect(p);
        n.start(st, Math.random());
        n.stop(st + 0.04);
      }
    } else if (type === 'nurse') {
      const o = c.createOscillator();
      o.type = 'square';
      o.frequency.value = 1750 + Math.random() * 500;
      const g = c.createGain();
      g.gain.setValueAtTime(vol * 0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      o.connect(g).connect(p);
      o.start(t);
      o.stop(t + 0.07);
    } else if (type === 'butcher') {
      // heavy boot thud + dragging steel chain & meat hook clink
      const n = this.noise();
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 220;
      const g = c.createGain();
      g.gain.setValueAtTime(vol * 1.8, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      n.connect(lp).connect(g).connect(p);
      n.start(t);
      n.stop(t + 0.3);

      const ch = c.createOscillator();
      ch.type = 'triangle';
      ch.frequency.setValueAtTime(2200 + Math.random() * 900, t + 0.04);
      ch.frequency.exponentialRampToValueAtTime(1400, t + 0.14);
      const cg = c.createGain();
      cg.gain.setValueAtTime(vol * 0.22, t + 0.04);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      ch.connect(cg).connect(p);
      ch.start(t + 0.04);
      ch.stop(t + 0.18);
    } else {
      const n = this.noise();
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = type === 'doctor' ? 320 : 190;
      const g = c.createGain();
      g.gain.setValueAtTime(vol * 1.65, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      n.connect(lp).connect(g).connect(p);
      n.start(t, Math.random());
      n.stop(t + 0.3);
    }
  }

  // ---------- GRABPACK MK-II SFX ----------
  grabShoot() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    // Pneumatic air burst
    const n = this.noise();
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3400, t);
    bp.frequency.exponentialRampToValueAtTime(520, t + 0.25);
    const g = c.createGain();
    g.gain.setValueAtTime(0.4, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    n.connect(bp).connect(g).connect(this.master!);
    n.start(t);
    n.stop(t + 0.3);

    // High-speed zipping reel whirr
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(640, t + 0.14);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1400;
    const og = c.createGain();
    og.gain.setValueAtTime(0.09, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(lp).connect(og).connect(this.master!);
    o.start(t);
    o.stop(t + 0.18);
  }

  grabHit(metal = true) {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const o = c.createOscillator();
    o.type = metal ? 'triangle' : 'sine';
    o.frequency.setValueAtTime(metal ? 920 : 230, t);
    o.frequency.exponentialRampToValueAtTime(metal ? 320 : 90, t + 0.14);
    const g = c.createGain();
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + 0.2);
  }

  grabShock() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const dist = this.distortion(700);
    dist.connect(this.master!);
    for (let i = 0; i < 6; i++) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      const st = t + i * 0.045;
      o.frequency.setValueAtTime(600 + Math.random() * 1400, st);
      o.frequency.exponentialRampToValueAtTime(140, st + 0.04);
      const g = c.createGain();
      g.gain.setValueAtTime(0.24, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.05);
      o.connect(g).connect(dist);
      o.start(st);
      o.stop(st + 0.055);
    }
    this.staticBurst(0.24);
  }

  grabRetract() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const o = c.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(520, t);
    o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
    const g = c.createGain();
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + 0.1);
  }

  pickup() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    [523, 659, 784, 1046].forEach((f, i) => {
      const o = c.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      const g = c.createGain();
      g.gain.setValueAtTime(0, t + i * 0.075);
      g.gain.linearRampToValueAtTime(0.2, t + i * 0.075 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.075 + 0.45);
      o.connect(g);
      g.connect(this.master!);
      if (this.reverbSend) g.connect(this.reverbSend);
      o.start(t + i * 0.075);
      o.stop(t + i * 0.075 + 0.5);
    });
  }

  denied() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const o = c.createOscillator();
    o.type = 'square';
    o.frequency.value = 110;
    const g = c.createGain();
    g.gain.setValueAtTime(0.14, t);
    g.gain.setValueAtTime(0, t + 0.14);
    g.gain.setValueAtTime(0.14, t + 0.22);
    g.gain.setValueAtTime(0, t + 0.36);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + 0.4);
  }

  stinger() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const freqs = [92.5, 98, 138.6, 146.8, 185];
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.38, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + 3.8);
    g.connect(this.master!);
    if (this.reverbSend) g.connect(this.reverbSend);
    freqs.forEach((f) => {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.frequency.linearRampToValueAtTime(f * 0.92, t + 3.8);
      o.connect(g);
      o.start(t);
      o.stop(t + 3.9);
    });
    this.distantBang();
  }

  chaseSting() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(55, t);
    o.frequency.exponentialRampToValueAtTime(280, t + 0.75);
    const d = this.distortion(280);
    const g = c.createGain();
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.05);
    o.connect(d).connect(g);
    g.connect(this.master!);
    if (this.reverbSend) g.connect(this.reverbSend);
    o.start(t);
    o.stop(t + 1.1);
  }

  win() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    [261, 329, 392, 523, 659].forEach((f, i) => {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = c.createGain();
      g.gain.setValueAtTime(0, t + i * 0.22);
      g.gain.linearRampToValueAtTime(0.22, t + i * 0.22 + 0.1);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.22 + 2.8);
      o.connect(g);
      g.connect(this.master!);
      if (this.reverbSend) g.connect(this.reverbSend);
      o.start(t + i * 0.22);
      o.stop(t + i * 0.22 + 2.9);
    });
  }

  // ---------- 5 UNIQUE HORRIFYING JUMPSCARE SCREAMS ----------
  scream(type: MonsterType) {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const out = c.createGain();
    out.gain.value = 1.5;
    out.connect(this.master!);
    const dist = this.distortion(type === 'doctor' || type === 'butcher' ? 1050 : 620);
    dist.connect(out);

    const env = (g: GainNode, a: number, peak: number, dur: number) => {
      g.gain.setValueAtTime(0, t + a);
      g.gain.linearRampToValueAtTime(peak, t + a + 0.018);
      g.gain.setValueAtTime(peak, t + a + dur * 0.72);
      g.gain.exponentialRampToValueAtTime(0.001, t + a + dur);
    };

    // Shockwave bass + impact hit
    const hit = this.noise();
    const hg = c.createGain();
    env(hg, 0, 1.35, 0.75);
    const hlp = c.createBiquadFilter();
    hlp.type = 'lowpass';
    hlp.frequency.value = 1500;
    hit.connect(hlp).connect(hg).connect(out);
    hit.start(t);
    hit.stop(t + 0.8);

    const sub = c.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(100, t);
    sub.frequency.exponentialRampToValueAtTime(22, t + 1.0);
    const sg = c.createGain();
    env(sg, 0, 1.4, 1.1);
    sub.connect(sg).connect(out);
    sub.start(t);
    sub.stop(t + 1.15);

    if (type === 'long') {
      for (let i = 0; i < 4; i++) {
        const o = c.createOscillator();
        o.type = 'sawtooth';
        const base = 175 + i * 9;
        o.frequency.setValueAtTime(base, t);
        o.frequency.exponentialRampToValueAtTime(base * 3.5, t + 0.35);
        o.frequency.linearRampToValueAtTime(base * 2.4, t + 1.9);
        const lfo = c.createOscillator();
        lfo.frequency.value = 32;
        const lg = c.createGain();
        lg.gain.value = 48;
        lfo.connect(lg).connect(o.frequency);
        const g = c.createGain();
        env(g, 0.02, 0.34, 2.0);
        o.connect(g).connect(dist);
        o.start(t);
        lfo.start(t);
        o.stop(t + 2.1);
        lfo.stop(t + 2.1);
      }
      const n = this.noise();
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(850, t);
      bp.frequency.linearRampToValueAtTime(2800, t + 0.45);
      bp.Q.value = 2;
      const ng = c.createGain();
      env(ng, 0, 0.95, 1.9);
      n.connect(bp).connect(ng).connect(out);
      n.start(t);
      n.stop(t + 2.1);
    } else if (type === 'nurse') {
      for (let i = 0; i < 5; i++) {
        const o = c.createOscillator();
        o.type = i % 2 ? 'square' : 'sawtooth';
        o.frequency.setValueAtTime(1150 + i * 260, t);
        o.frequency.linearRampToValueAtTime(2700 + i * 320, t + 1.7);
        const lfo = c.createOscillator();
        lfo.type = 'square';
        lfo.frequency.value = 14 + i * 3;
        const lg = c.createGain();
        lg.gain.value = 340;
        lfo.connect(lg).connect(o.frequency);
        const g = c.createGain();
        env(g, 0.01, 0.14, 1.9);
        for (let k = 0; k < 16; k++) {
          const st = t + 0.04 + k * 0.1;
          g.gain.setValueAtTime(Math.random() > 0.25 ? 0.16 : 0, st);
        }
        o.connect(g).connect(dist);
        o.start(t);
        lfo.start(t);
        o.stop(t + 2.1);
        lfo.stop(t + 2.1);
      }
    } else if (type === 'spider') {
      for (let k = 0; k < 44; k++) {
        const n = this.noise();
        const hp = c.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.value = 2900 + Math.random() * 3400;
        hp.Q.value = 3;
        const g = c.createGain();
        const st = t + k * 0.022;
        g.gain.setValueAtTime(0.95, st);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.022);
        n.connect(hp).connect(g).connect(out);
        n.start(st, Math.random());
        n.stop(st + 0.03);
      }
      for (let i = 0; i < 3; i++) {
        const o = c.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(420 + i * 16, t + 0.25);
        o.frequency.exponentialRampToValueAtTime(1900 + i * 45, t + 0.55);
        o.frequency.exponentialRampToValueAtTime(950, t + 2.1);
        const g = c.createGain();
        env(g, 0.25, 0.34, 1.85);
        o.connect(g).connect(dist);
        o.start(t + 0.25);
        o.stop(t + 2.2);
      }
    } else if (type === 'doctor') {
      for (let i = 0; i < 4; i++) {
        const o = c.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(52 + i * 2.5, t);
        o.frequency.linearRampToValueAtTime(92 + i * 3.5, t + 2.0);
        const g = c.createGain();
        env(g, 0, 0.48, 2.3);
        o.connect(g).connect(dist);
        o.start(t);
        o.stop(t + 2.4);
      }
      [1340, 1987, 2711, 3120].forEach((f) => {
        const o = c.createOscillator();
        o.type = 'sine';
        o.frequency.value = f;
        const g = c.createGain();
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 2.6);
        o.connect(g).connect(out);
        o.start(t);
        o.stop(t + 2.7);
      });
      const n = this.noise();
      const bp = c.createBiquadFilter();
      bp.type = 'lowpass';
      bp.frequency.value = 650;
      const ng = c.createGain();
      env(ng, 0, 1.1, 2.1);
      n.connect(bp).connect(ng).connect(dist);
      n.start(t);
      n.stop(t + 2.2);
    } else {
      // BUTCHER: meat hook metallic slash + bone snap + icy sub-guttural wet shriek
      const slash = this.noise();
      const sbp = c.createBiquadFilter();
      sbp.type = 'bandpass';
      sbp.frequency.setValueAtTime(4200, t);
      sbp.frequency.exponentialRampToValueAtTime(600, t + 0.35);
      const slg = c.createGain();
      env(slg, 0, 1.25, 0.45);
      slash.connect(sbp).connect(slg).connect(out);
      slash.start(t);
      slash.stop(t + 0.5);

      // metallic morgue chain ringing
      [1720, 2410, 3190].forEach((f) => {
        const o = c.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(f, t);
        o.frequency.exponentialRampToValueAtTime(f * 0.65, t + 1.4);
        const mg = c.createGain();
        mg.gain.setValueAtTime(0.22, t);
        mg.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
        o.connect(mg).connect(out);
        o.start(t);
        o.stop(t + 1.6);
      });

      // deep wet monstrous shriek
      for (let i = 0; i < 4; i++) {
        const o = c.createOscillator();
        o.type = 'sawtooth';
        const base = 78 + i * 5;
        o.frequency.setValueAtTime(base, t + 0.08);
        o.frequency.exponentialRampToValueAtTime(base * 4.2, t + 0.45);
        o.frequency.linearRampToValueAtTime(base * 1.4, t + 2.1);
        const lfo = c.createOscillator();
        lfo.frequency.value = 39;
        const lg = c.createGain();
        lg.gain.value = 60;
        lfo.connect(lg).connect(o.frequency);
        const g = c.createGain();
        env(g, 0.08, 0.42, 2.2);
        o.connect(g).connect(dist);
        o.start(t + 0.08);
        lfo.start(t + 0.08);
        o.stop(t + 2.4);
        lfo.stop(t + 2.4);
      }
    }
  }

  staticBurst(dur = 0.4) {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const n = this.noise();
    const g = c.createGain();
    g.gain.setValueAtTime(0.32, t);
    g.gain.setValueAtTime(0, t + dur);
    n.connect(g).connect(this.master!);
    n.start(t, Math.random());
    n.stop(t + dur + 0.05);
  }

  // ---------- LOCKS & GETAWAY CAR SFX ----------
  unlockLock() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    // Heavy padlock shackle clank + green latch chime
    [420, 680, 980].forEach((f, i) => {
      const o = c.createOscillator();
      o.type = i === 2 ? 'triangle' : 'square';
      const st = t + i * 0.09;
      o.frequency.setValueAtTime(f, st);
      o.frequency.exponentialRampToValueAtTime(f * 1.25, st + 0.08);
      const g = c.createGain();
      g.gain.setValueAtTime(0.22, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.16);
      o.connect(g).connect(this.master!);
      o.start(st);
      o.stop(st + 0.18);
    });
  }

  carRepair() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    // Ratchet clicks + metallic bolt thud
    for (let i = 0; i < 5; i++) {
      const o = c.createOscillator();
      o.type = 'triangle';
      const st = t + i * 0.055;
      o.frequency.setValueAtTime(1600 + (i % 2) * 350, st);
      o.frequency.exponentialRampToValueAtTime(520, st + 0.04);
      const g = c.createGain();
      g.gain.setValueAtTime(0.2, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.048);
      o.connect(g).connect(this.master!);
      o.start(st);
      o.stop(st + 0.05);
    }
    this.grabHit(true);
  }

  carStart() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    // Starter cranking whirr -> ignition roar
    for (let i = 0; i < 3; i++) {
      const cr = c.createOscillator();
      cr.type = 'sawtooth';
      const st = t + i * 0.18;
      cr.frequency.setValueAtTime(95, st);
      cr.frequency.linearRampToValueAtTime(145, st + 0.12);
      const cg = c.createGain();
      cg.gain.setValueAtTime(0.24, st);
      cg.gain.exponentialRampToValueAtTime(0.01, st + 0.16);
      cr.connect(cg).connect(this.master!);
      cr.start(st);
      cr.stop(st + 0.17);
    }
    const roar = c.createOscillator();
    roar.type = 'sawtooth';
    roar.frequency.setValueAtTime(48, t + 0.55);
    roar.frequency.exponentialRampToValueAtTime(125, t + 0.85);
    roar.frequency.exponentialRampToValueAtTime(62, t + 1.6);
    const rlp = c.createBiquadFilter();
    rlp.type = 'lowpass';
    rlp.frequency.value = 380;
    const rg = c.createGain();
    rg.gain.setValueAtTime(0.01, t + 0.54);
    rg.gain.linearRampToValueAtTime(0.45, t + 0.72);
    rg.gain.exponentialRampToValueAtTime(0.001, t + 1.7);
    roar.connect(rlp).connect(rg).connect(this.master!);
    roar.start(t + 0.54);
    roar.stop(t + 1.75);
  }

  startCarEngine() {
    if (!this.ctx || this.carOsc1) return;
    const c = this.ctx;
    this.carGain = c.createGain();
    this.carGain.gain.setValueAtTime(0.01, c.currentTime);
    this.carGain.gain.linearRampToValueAtTime(0.28, c.currentTime + 0.4);
    this.carFilter = c.createBiquadFilter();
    this.carFilter.type = 'lowpass';
    this.carFilter.frequency.value = 220;

    this.carOsc1 = c.createOscillator();
    this.carOsc1.type = 'sawtooth';
    this.carOsc1.frequency.value = 46;

    this.carOsc2 = c.createOscillator();
    this.carOsc2.type = 'triangle';
    this.carOsc2.frequency.value = 92.5;

    this.carOsc1.connect(this.carFilter);
    this.carOsc2.connect(this.carFilter);
    this.carFilter.connect(this.carGain).connect(this.master!);
    this.carOsc1.start();
    this.carOsc2.start();
  }

  updateCarEngine(speedRatio: number) {
    if (!this.ctx || !this.carOsc1 || !this.carOsc2 || !this.carFilter) return;
    const r = Math.max(0, Math.min(1.3, Math.abs(speedRatio)));
    const f = 44 + r * 72;
    this.carOsc1.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.08);
    this.carOsc2.frequency.setTargetAtTime(f * 2.01, this.ctx.currentTime, 0.08);
    this.carFilter.frequency.setTargetAtTime(200 + r * 420, this.ctx.currentTime, 0.08);
  }

  stopCarEngine() {
    [this.carOsc1, this.carOsc2].forEach((o) => {
      try {
        o?.stop();
        o?.disconnect();
      } catch {
        /* */
      }
    });
    this.carFilter?.disconnect();
    this.carGain?.disconnect();
    this.carOsc1 = null;
    this.carOsc2 = null;
    this.carFilter = null;
    this.carGain = null;
  }

  carHorn() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    [392, 493.88].forEach((f) => {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1400;
      const g = c.createGain();
      g.gain.setValueAtTime(0.01, t);
      g.gain.linearRampToValueAtTime(0.2, t + 0.03);
      g.gain.setValueAtTime(0.18, t + 0.35);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      o.connect(lp).connect(g).connect(this.master!);
      if (this.reverbSend) g.connect(this.reverbSend);
      o.start(t);
      o.stop(t + 0.5);
    });
  }
}

export const audio = new HorrorAudio();
