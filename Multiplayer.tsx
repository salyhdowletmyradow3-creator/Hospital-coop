import { useEffect, useRef, useState } from 'react';
import { net, MAX_PLAYERS, MIN_PLAYERS } from '../net/net';
import type { RoomInfo } from '../net/net';

interface Props {
  onStart: () => void;
  onBack: () => void;
}

type Mode = 'home' | 'create' | 'join';

const loadName = () => localStorage.getItem('h13-name') || 'Oýunçy' + Math.floor(Math.random() * 90 + 10);

export default function Multiplayer({ onStart, onBack }: Props) {
  const [mode, setMode] = useState<Mode>('home');
  const [name, setName] = useState(loadName);
  const [roomName, setRoomName] = useState(() => (loadName() + ' otagy').slice(0, 20));
  const [rooms, setRooms] = useState<RoomInfo[]>([]);
  const [scanning, setScanning] = useState(false);
  const [manualIp, setManualIp] = useState('');
  const [status, setStatus] = useState('');
  const [players, setPlayers] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const scanRef = useRef({ cancelled: false });

  useEffect(() => {
    localStorage.setItem('h13-name', name);
  }, [name]);

  useEffect(() => {
    net.onPlayersChanged = () => setPlayers(Array.from(net.players.values()).map((p) => p.name));
    net.onGameStart = () => onStart();
    return () => {
      net.onPlayersChanged = null;
      net.onGameStart = null;
      scanRef.current.cancelled = true;
    };
  }, [onStart]);

  const create = async () => {
    setBusy(true);
    setStatus('Mikrofon soralýar...');
    await net.enableMic();
    setStatus('Otag döredilýär...');
    try {
      await net.startServer(roomName.trim() || 'Otag');
      await net.connect('127.0.0.1', name.trim() || 'Oýunçy');
      setMode('create');
      setStatus(net.micAvailable ? '🎤 Mikrofon işleýär' : '⚠ Mikrofon rugsat berilmedi (diňe diňläp bolar)');
    } catch (e) {
      net.disconnect();
      setStatus('❌ ' + (e instanceof Error ? e.message : String(e)));
    }
    setBusy(false);
  };

  const scan = async () => {
    scanRef.current.cancelled = true;
    const sig = { cancelled: false };
    scanRef.current = sig;
    setRooms([]);
    setScanning(true);
    await net.scanRooms((r) => {
      setRooms((prev) => (prev.some((p) => p.host === r.host) ? prev : [...prev, r]));
    }, sig);
    if (!sig.cancelled) setScanning(false);
  };

  const openJoin = async () => {
    setMode('join');
    setStatus('Mikrofon soralýar...');
    await net.enableMic();
    setStatus(net.micAvailable ? '🎤 Mikrofon taýyn' : '⚠ Mikrofon rugsat berilmedi');
    scan();
  };

  const joinRoom = async (host: string) => {
    scanRef.current.cancelled = true;
    setBusy(true);
    setStatus('Birigýär...');
    try {
      await net.connect(host, name.trim() || 'Oýunçy');
      setStatus('Birigildi! Oýun başlaýar...');
    } catch (e) {
      setStatus('❌ ' + (e instanceof Error ? e.message : String(e)));
      setBusy(false);
      scan();
    }
  };

  const back = () => {
    scanRef.current.cancelled = true;
    if (mode !== 'home') net.disconnect();
    if (mode === 'home') onBack();
    else {
      setMode('home');
      setStatus('');
      setPlayers([]);
    }
  };

  const btn = 'menu-btn font-horror text-[4.6vh] text-gray-100 tracking-widest px-4 py-1 text-left';

  return (
    <div className="absolute inset-0 z-40 bg-black/95 overflow-y-auto">
      <div className="min-h-full flex flex-col items-center justify-center gap-[2.4vh] py-[4vh] px-[5vw]">
        <h1 className="font-horror text-red-600 text-[8vh] title-glow leading-none">MULTIPLAYER</h1>
        <div className="font-type text-gray-500 text-[1.9vh]">
          {MIN_PLAYERS}–{MAX_PLAYERS} oýunçy • sesli gürrüň • hotspot / Wi‑Fi
        </div>

        <input
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, 16))}
          placeholder="Adyň"
          className="font-type bg-zinc-900 border border-zinc-600 text-gray-100 text-[2.4vh] px-4 py-2 rounded w-[60vw] max-w-[420px] text-center"
        />

        {mode === 'home' && (
          <div className="flex flex-col gap-[2vh] items-start">
            <button disabled={busy} onClick={create} className={btn}>
              <span className="text-red-600 mr-3">▶</span>OTAG DÖRET <span className="font-type text-[1.8vh] text-gray-500">(hotspot açdym)</span>
            </button>
            <button disabled={busy} onClick={openJoin} className={btn}>
              <span className="text-red-600 mr-3">▶</span>OTAGA GOŞUL <span className="font-type text-[1.8vh] text-gray-500">(Wi‑Fi birikdi)</span>
            </button>
            <input
              value={roomName}
              onChange={(e) => setRoomName(e.target.value.slice(0, 20))}
              placeholder="Otagyň ady"
              className="font-type bg-zinc-900 border border-zinc-700 text-gray-300 text-[2vh] px-3 py-1.5 rounded w-[60vw] max-w-[420px] text-center"
            />
          </div>
        )}

        {mode === 'create' && (
          <div className="flex flex-col items-center gap-[1.6vh]">
            <div className="font-type text-emerald-400 text-[2.6vh]">Otag: {roomName}</div>
            <div className="font-type text-gray-400 text-[2vh] text-center max-w-[70vw]">
              Beýleki telefonlar hotspotyňa birikip «OTAGA GOŞUL» basmaly. Iň az {MIN_PLAYERS} adam bolanda oýun özi başlaýar.
            </div>
            <div className="font-type text-yellow-300 text-[2.6vh]">
              Oýunçylar {players.length}/{MAX_PLAYERS}
            </div>
            <div className="flex flex-wrap gap-2 justify-center max-w-[70vw]">
              {players.map((p, i) => (
                <span key={i} className="font-type text-[2vh] px-3 py-1 rounded bg-zinc-800 text-gray-200">
                  👤 {p}
                </span>
              ))}
            </div>
          </div>
        )}

        {mode === 'join' && (
          <div className="flex flex-col items-center gap-[1.4vh] w-full max-w-[640px]">
            <div className="font-type text-gray-400 text-[2vh]">{scanning ? '🔎 Otaglar gözlenýär...' : 'Otaglar:'}</div>
            {rooms.length === 0 && !scanning && <div className="font-type text-red-400 text-[2vh]">Otag tapylmady</div>}
            {rooms.map((r) => (
              <button
                key={r.host}
                disabled={busy || r.count >= r.max}
                onClick={() => joinRoom(r.host)}
                className="w-full font-type text-left bg-zinc-900 hover:bg-red-950 border-2 border-emerald-700 rounded-xl px-5 py-3 flex items-center justify-between active:scale-95"
              >
                <span className="font-horror text-[4vh] text-emerald-300 tracking-wider">{r.name}</span>
                <span className="text-[2vh] text-gray-400">
                  {r.count}/{r.max} • {r.host}
                </span>
              </button>
            ))}
            <div className="flex gap-2 w-full">
              <input
                value={manualIp}
                onChange={(e) => setManualIp(e.target.value.trim())}
                placeholder="IP (elde): 192.168.43.1"
                className="flex-1 font-type bg-zinc-900 border border-zinc-700 text-gray-300 text-[2vh] px-3 py-1.5 rounded"
              />
              <button disabled={!manualIp || busy} onClick={() => joinRoom(manualIp)} className="font-type bg-zinc-800 text-gray-100 px-4 rounded text-[2vh]">
                Goşul
              </button>
            </div>
            <button disabled={scanning || busy} onClick={scan} className="font-type bg-zinc-800 text-gray-100 px-5 py-2 rounded text-[2.2vh]">
              🔄 Täzeden gözle
            </button>
          </div>
        )}

        {status && <div className="font-type text-gray-300 text-[2.1vh] text-center">{status}</div>}

        <button onClick={back} className="menu-btn font-horror text-[4vh] text-gray-400 tracking-widest mt-[1vh]">
          ← yza
        </button>
      </div>
    </div>
  );
}
