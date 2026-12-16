// LAN multiplayer: host runs a WebSocket server (cordova-plugin-wsserver) on the phone with the hotspot,
// every player (incl. host, via loopback) is a client. Voice chat = WebRTC mesh signalled through the host.

export const PORT = 8765;
export const MAX_PLAYERS = 10;
export const MIN_PLAYERS = 2;

export interface RoomInfo {
  host: string;
  name: string;
  count: number;
  max: number;
}

export interface RemoteState {
  id: number;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  floor: number;
  mv: number;
  at: number;
}

interface Player {
  id: number;
  name: string;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type Json = any;

interface SrvConn {
  id: number;
  uuid: string;
  joined: boolean;
}

class Net {
  active = false;
  isHost = false;
  myId = 0;
  myName = 'Oýunçy';
  roomName = '';
  players = new Map<number, Player>();
  remote = new Map<number, RemoteState>();
  micOn = false;
  micAvailable = false;
  lastError = '';

  onPlayersChanged: (() => void) | null = null;
  onGameStart: (() => void) | null = null;
  onClosed: (() => void) | null = null;

  private ws: WebSocket | null = null;
  private joinResolve: (() => void) | null = null;
  private joinReject: ((e: string) => void) | null = null;
  private started = false;

  // ---- host server side ----
  private conns = new Map<string, SrvConn>();
  private byId = new Map<number, SrvConn>();
  private nextId = 0;
  private srvPlayers = new Map<number, Player>();

  // ---- voice ----
  private localStream: MediaStream | null = null;
  private peers = new Map<number, { pc: RTCPeerConnection; audio: HTMLAudioElement; pending: RTCIceCandidateInit[] }>();

  // =================== SERVER (host) ===================
  private wsplugin(): Json {
    return (window as Json).cordova?.plugins?.wsserver;
  }

  async startServer(roomName: string): Promise<void> {
    await this.waitForCordova();
    const plug = this.wsplugin();
    if (!plug) throw new Error('Server plugin tapylmady (diňe APK-da işleýär)');
    this.roomName = roomName;
    this.conns.clear();
    this.byId.clear();
    this.srvPlayers.clear();
    this.nextId = 0;
    await new Promise<void>((resolve, reject) => {
      plug.start(
        PORT,
        {
          onFailure: (_a: string, _p: number, reason: string) => {
            this.lastError = String(reason);
          },
          onOpen: (conn: Json) => this.srvOpen(conn),
          onMessage: (conn: Json, msg: string) => this.srvMessage(conn, msg),
          onClose: (conn: Json) => this.srvClose(conn),
        },
        () => resolve(),
        (reason: string) => reject(new Error('Server başlamady: ' + reason))
      );
    });
    this.isHost = true;
  }

  stopServer() {
    const plug = this.wsplugin();
    if (this.isHost && plug) {
      try {
        plug.stop(
          () => undefined,
          () => undefined
        );
      } catch {
        /* ignore */
      }
    }
    this.isHost = false;
  }

  private waitForCordova(): Promise<void> {
    return new Promise((resolve) => {
      let n = 0;
      const t = window.setInterval(() => {
        if (this.wsplugin() || ++n > 40) {
          window.clearInterval(t);
          resolve();
        }
      }, 100);
    });
  }

  private srvSendUuid(uuid: string, obj: Json) {
    try {
      this.wsplugin()?.send({ uuid }, JSON.stringify(obj));
    } catch {
      /* ignore */
    }
  }
  private srvSendId(id: number, obj: Json) {
    const c = this.byId.get(id);
    if (c) this.srvSendUuid(c.uuid, obj);
  }
  private srvBroadcast(obj: Json, exceptId = -1) {
    this.conns.forEach((c) => {
      if (c.joined && c.id !== exceptId) this.srvSendUuid(c.uuid, obj);
    });
  }

  private srvOpen(conn: Json) {
    const id = ++this.nextId;
    const c: SrvConn = { id, uuid: conn.uuid, joined: false };
    this.conns.set(conn.uuid, c);
    this.byId.set(id, c);
    this.srvSendUuid(conn.uuid, { t: 'info', name: this.roomName, count: this.srvPlayers.size, max: MAX_PLAYERS });
  }

  private srvMessage(conn: Json, raw: string) {
    const c = this.conns.get(conn.uuid);
    if (!c) return;
    let m: Json;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (m.t === 'hello') {
      if (this.srvPlayers.size >= MAX_PLAYERS) {
        this.srvSendUuid(c.uuid, { t: 'full' });
        return;
      }
      c.joined = true;
      const name = String(m.name || 'Oýunçy').slice(0, 16);
      this.srvPlayers.set(c.id, { id: c.id, name });
      this.srvSendUuid(c.uuid, {
        t: 'welcome',
        id: c.id,
        room: this.roomName,
        players: Array.from(this.srvPlayers.values()),
      });
      this.srvBroadcast({ t: 'join', id: c.id, name }, c.id);
      return;
    }
    if (!c.joined) return;
    m.from = c.id;
    if (typeof m.to === 'number') this.srvSendId(m.to, m);
    else this.srvBroadcast(m, c.id);
  }

  private srvClose(conn: Json) {
    const c = this.conns.get(conn.uuid);
    if (!c) return;
    this.conns.delete(conn.uuid);
    this.byId.delete(c.id);
    if (c.joined) {
      this.srvPlayers.delete(c.id);
      this.srvBroadcast({ t: 'leave', id: c.id });
    }
  }

  // =================== CLIENT ===================
  /** Look for a room at `host` (returns null if nobody answers). */
  probe(host: string, timeoutMs = 1400): Promise<RoomInfo | null> {
    return new Promise((resolve) => {
      let done = false;
      let ws: WebSocket;
      const finish = (r: RoomInfo | null) => {
        if (done) return;
        done = true;
        try {
          ws.close();
        } catch {
          /* ignore */
        }
        resolve(r);
      };
      try {
        ws = new WebSocket(`ws://${host}:${PORT}`);
      } catch {
        resolve(null);
        return;
      }
      const to = window.setTimeout(() => finish(null), timeoutMs);
      ws.onmessage = (ev) => {
        try {
          const m = JSON.parse(String(ev.data));
          if (m.t === 'info') {
            window.clearTimeout(to);
            finish({ host, name: m.name, count: m.count, max: m.max });
          }
        } catch {
          /* ignore */
        }
      };
      ws.onerror = () => {
        window.clearTimeout(to);
        finish(null);
      };
    });
  }

  /** Find rooms: scan the /24 networks of this phone plus the usual hotspot gateways. */
  async scanRooms(onFound: (r: RoomInfo) => void, signal: { cancelled: boolean }): Promise<void> {
    const hosts = new Set<string>(['192.168.43.1', '192.168.49.1', '192.168.137.1', '172.20.10.1', '192.168.0.1', '192.168.1.1', '10.0.0.1']);
    const ips = await this.localIps();
    ips.forEach((ip) => {
      const p = ip.split('.');
      if (p.length !== 4) return;
      hosts.add(`${p[0]}.${p[1]}.${p[2]}.1`);
    });
    const list: string[] = [];
    const seen = new Set<string>();
    hosts.forEach((h) => {
      list.push(h);
      seen.add(h);
    });
    ips.forEach((ip) => {
      const p = ip.split('.');
      if (p.length !== 4) return;
      for (let i = 2; i < 255; i++) {
        const h = `${p[0]}.${p[1]}.${p[2]}.${i}`;
        if (h !== ip && !seen.has(h)) {
          seen.add(h);
          list.push(h);
        }
      }
    });
    let idx = 0;
    const worker = async () => {
      while (!signal.cancelled && idx < list.length) {
        const h = list[idx++];
        const r = await this.probe(h, h.endsWith('.1') ? 1800 : 1100);
        if (r && !signal.cancelled) onFound(r);
      }
    };
    await Promise.all(Array.from({ length: 48 }, worker));
  }

  private localIps(): Promise<string[]> {
    return new Promise((resolve) => {
      const out = new Set<string>();
      try {
        const pc = new RTCPeerConnection({ iceServers: [] });
        pc.createDataChannel('x');
        pc.onicecandidate = (e) => {
          if (!e.candidate) return;
          const m = /(\d{1,3}(?:\.\d{1,3}){3})/.exec(e.candidate.candidate);
          if (m && !m[1].startsWith('127.') && !m[1].startsWith('0.')) out.add(m[1]);
        };
        pc.createOffer().then((o) => pc.setLocalDescription(o));
        window.setTimeout(() => {
          try {
            pc.close();
          } catch {
            /* ignore */
          }
          resolve(Array.from(out));
        }, 900);
      } catch {
        resolve([]);
      }
    });
  }

  async enableMic(): Promise<boolean> {
    if (this.localStream) return true;
    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      this.micAvailable = true;
      this.micOn = true;
      return true;
    } catch {
      this.micAvailable = false;
      this.micOn = false;
      return false;
    }
  }

  toggleMic(): boolean {
    if (!this.localStream) return false;
    this.micOn = !this.micOn;
    this.localStream.getAudioTracks().forEach((t) => (t.enabled = this.micOn));
    return this.micOn;
  }

  /** Connect as a player to the room at `host`. Resolves after `welcome`. */
  connect(host: string, name: string): Promise<void> {
    this.myName = name;
    this.started = false;
    this.players.clear();
    this.remote.clear();
    return new Promise<void>((resolve, reject) => {
      this.joinResolve = resolve;
      this.joinReject = reject;
      let ws: WebSocket;
      try {
        ws = new WebSocket(`ws://${host}:${PORT}`);
      } catch (e) {
        reject(new Error(String(e)));
        return;
      }
      this.ws = ws;
      const to = window.setTimeout(() => {
        if (!this.active) {
          this.joinReject?.('Wagt gutardy');
          this.joinReject = null;
          try {
            ws.close();
          } catch {
            /* ignore */
          }
        }
      }, 6000);
      ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', name }));
      ws.onerror = () => {
        window.clearTimeout(to);
        this.joinReject?.('Baglanyp bolmady');
        this.joinReject = null;
      };
      ws.onclose = () => {
        window.clearTimeout(to);
        const was = this.active;
        this.active = false;
        this.closeAllPeers();
        if (was) this.onClosed?.();
      };
      ws.onmessage = (ev) => {
        let m: Json;
        try {
          m = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        window.clearTimeout(to);
        this.handle(m);
      };
    });
  }

  private handle(m: Json) {
    switch (m.t) {
      case 'full':
        this.joinReject?.('Otag doly (10/10)');
        this.joinReject = null;
        break;
      case 'welcome': {
        this.myId = m.id;
        this.roomName = m.room;
        this.players.clear();
        (m.players as Player[]).forEach((p) => this.players.set(p.id, p));
        this.active = true;
        this.joinResolve?.();
        this.joinResolve = null;
        this.players.forEach((p) => {
          if (p.id !== this.myId) this.ensurePeer(p.id);
        });
        this.onPlayersChanged?.();
        this.checkStart();
        break;
      }
      case 'join':
        this.players.set(m.id, { id: m.id, name: m.name });
        this.ensurePeer(m.id);
        this.onPlayersChanged?.();
        this.checkStart();
        break;
      case 'leave':
        this.players.delete(m.id);
        this.remote.delete(m.id);
        this.closePeer(m.id);
        this.onPlayersChanged?.();
        break;
      case 'st': {
        const p = this.players.get(m.from);
        this.remote.set(m.from, {
          id: m.from,
          name: p?.name || '?',
          x: m.x,
          y: m.y,
          z: m.z,
          yaw: m.yaw,
          pitch: m.pitch,
          floor: m.f,
          mv: m.mv,
          at: performance.now(),
        });
        break;
      }
      case 'sig':
        this.onSignal(m);
        break;
    }
  }

  private checkStart() {
    if (!this.started && this.players.size >= MIN_PLAYERS) {
      this.started = true;
      this.onGameStart?.();
    }
  }

  send(obj: Json) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(obj));
  }

  private lastSend = 0;
  sendState(s: { x: number; y: number; z: number; yaw: number; pitch: number; floor: number; mv: number }) {
    if (!this.active) return;
    const now = performance.now();
    if (now - this.lastSend < 90) return;
    this.lastSend = now;
    const r = (v: number) => Math.round(v * 100) / 100;
    this.send({ t: 'st', x: r(s.x), y: r(s.y), z: r(s.z), yaw: r(s.yaw), pitch: r(s.pitch), f: s.floor, mv: r(s.mv) });
  }

  disconnect() {
    this.active = false;
    this.started = false;
    try {
      this.ws?.close();
    } catch {
      /* ignore */
    }
    this.ws = null;
    this.closeAllPeers();
    this.stopServer();
    this.players.clear();
    this.remote.clear();
    this.localStream?.getTracks().forEach((t) => t.stop());
    this.localStream = null;
    this.micOn = false;
  }

  // =================== VOICE (WebRTC mesh) ===================
  private ensurePeer(id: number) {
    if (this.peers.has(id) || id === this.myId) return this.peers.get(id);
    const pc = new RTCPeerConnection({ iceServers: [] });
    const audio = new Audio();
    audio.autoplay = true;
    const entry = { pc, audio, pending: [] as RTCIceCandidateInit[] };
    this.peers.set(id, entry);
    this.localStream?.getTracks().forEach((t) => pc.addTrack(t, this.localStream!));
    if (!this.localStream) pc.addTransceiver('audio', { direction: 'recvonly' });
    pc.onicecandidate = (e) => {
      if (e.candidate) this.send({ t: 'sig', to: id, k: 'ice', d: e.candidate.toJSON() });
    };
    pc.ontrack = (e) => {
      audio.srcObject = e.streams[0] || new MediaStream([e.track]);
      audio.play().catch(() => undefined);
    };
    if (this.myId < id) {
      pc.createOffer()
        .then((o) => pc.setLocalDescription(o))
        .then(() => this.send({ t: 'sig', to: id, k: 'offer', d: pc.localDescription }))
        .catch(() => undefined);
    }
    return entry;
  }

  private async onSignal(m: Json) {
    const id = m.from as number;
    const entry = this.ensurePeer(id);
    if (!entry) return;
    const pc = entry.pc;
    try {
      if (m.k === 'offer') {
        await pc.setRemoteDescription(m.d);
        for (const c of entry.pending.splice(0)) await pc.addIceCandidate(c);
        const ans = await pc.createAnswer();
        await pc.setLocalDescription(ans);
        this.send({ t: 'sig', to: id, k: 'answer', d: pc.localDescription });
      } else if (m.k === 'answer') {
        await pc.setRemoteDescription(m.d);
        for (const c of entry.pending.splice(0)) await pc.addIceCandidate(c);
      } else if (m.k === 'ice') {
        if (pc.remoteDescription) await pc.addIceCandidate(m.d);
        else entry.pending.push(m.d);
      }
    } catch {
      /* ignore */
    }
  }

  private closePeer(id: number) {
    const e = this.peers.get(id);
    if (!e) return;
    try {
      e.pc.close();
    } catch {
      /* ignore */
    }
    e.audio.srcObject = null;
    this.peers.delete(id);
  }

  private closeAllPeers() {
    Array.from(this.peers.keys()).forEach((id) => this.closePeer(id));
  }
}

export const net = new Net();
