import { useEffect, useRef, useState } from 'react';
import { GameEngine } from '../game/Engine';
import type { HudState } from '../game/Engine';
import { FLOOR_NAMES } from '../game/monsters';
import { net } from '../net/net';
import type { MonsterType } from '../game/audio';
import type { Settings } from './MainMenu';

interface Props {
  settings: Settings;
  onCaught: (t: MonsterType) => void;
  onWin: (s: number) => void;
  onExit: () => void;
}

interface Msg {
  id: number;
  text: string;
  kind: 'info' | 'warn' | 'good';
}

const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);

function HandIcon({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 64 64" className="w-[56%] h-[56%]" style={{ filter: `drop-shadow(0 0 6px ${color})` }}>
      <path
        d="M20 58 C14 50 10 42 10 34 L10 26 C10 23 14 22 15 25 L17 32 L17 12 C17 8 22 8 22 12 L22 28 L24 8 C24 4 30 4 30 8 L30 28 L32 10 C32 6 38 6 38 10 L37 30 L41 16 C42 12 47 13 46 17 L42 40 C40 50 36 56 34 58 Z"
        fill={color}
        stroke="#000"
        strokeWidth="2"
      />
    </svg>
  );
}

export default function Game({ settings, onCaught, onWin, onExit }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const touchRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudState | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [paused, setPaused] = useState(false);
  const [mp, setMp] = useState({ on: false, n: 0, mic: false, avail: false });
  useEffect(() => {
    const t = window.setInterval(
      () => setMp({ on: net.active, n: net.players.size, mic: net.micOn, avail: net.micAvailable }),
      700
    );
    return () => window.clearInterval(t);
  }, []);
  const [joy, setJoy] = useState<{ x: number; y: number; kx: number; ky: number } | null>(null);
  const [sprint, setSprint] = useState(false);
  const [gasHeld, setGasHeld] = useState<0 | 1 | -1>(0);
  const cbRef = useRef({ onCaught, onWin });
  cbRef.current = { onCaught, onWin };

  useEffect(() => {
    const el = mountRef.current!;
    let id = 0;
    const engine = new GameEngine(
      el,
      {
        onHud: (s) => setHud(s),
        onMessage: (text, kind = 'info') => {
          const m = { id: ++id, text, kind };
          setMsgs((prev) => [...prev.slice(-2), m]);
          window.setTimeout(() => setMsgs((prev) => prev.filter((p) => p.id !== m.id)), 3800);
        },
        onCaught: (t) => cbRef.current.onCaught(t),
        onWin: (s) => cbRef.current.onWin(s),
      },
      { sensitivity: settings.sensitivity, quality: settings.quality }
    );
    engineRef.current = engine;
    engine.start();
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = touchRef.current!;
    let joyId: number | null = null;
    let lookId: number | null = null;
    let origin = { x: 0, y: 0 };
    let lastLook = { x: 0, y: 0 };
    const R = 60;
    const start = (e: TouchEvent) => {
      e.preventDefault();
      const eng = engineRef.current;
      if (!eng) return;
      for (const t of Array.from(e.changedTouches)) {
        if (t.clientX < window.innerWidth * 0.42 && joyId === null) {
          joyId = t.identifier;
          origin = { x: t.clientX, y: t.clientY };
          setJoy({ x: origin.x, y: origin.y, kx: 0, ky: 0 });
        } else if (lookId === null) {
          lookId = t.identifier;
          lastLook = { x: t.clientX, y: t.clientY };
        }
      }
    };
    const move = (e: TouchEvent) => {
      e.preventDefault();
      const eng = engineRef.current;
      if (!eng) return;
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === joyId) {
          let dx = t.clientX - origin.x;
          let dy = t.clientY - origin.y;
          const l = Math.hypot(dx, dy);
          if (l > R) {
            dx = (dx / l) * R;
            dy = (dy / l) * R;
          }
          eng.input.moveX = dx / R;
          eng.input.moveY = -dy / R;
          setJoy({ x: origin.x, y: origin.y, kx: dx, ky: dy });
        } else if (t.identifier === lookId) {
          eng.input.lookDX += (t.clientX - lastLook.x) * 1.3;
          eng.input.lookDY += (t.clientY - lastLook.y) * 1.3;
          lastLook = { x: t.clientX, y: t.clientY };
        }
      }
    };
    const end = (e: TouchEvent) => {
      const eng = engineRef.current;
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === joyId) {
          joyId = null;
          if (eng) {
            eng.input.moveX = 0;
            eng.input.moveY = 0;
          }
          setJoy(null);
        } else if (t.identifier === lookId) lookId = null;
      }
    };
    el.addEventListener('touchstart', start, { passive: false });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    return () => {
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', end);
    };
  }, []);

  const togglePause = (v: boolean) => {
    setPaused(v);
    if (engineRef.current) engineRef.current.paused = v;
    if (v && document.pointerLockElement) document.exitPointerLock();
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') togglePause(!engineRef.current?.paused);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  const fire = (side: 'L' | 'R') => (e: React.PointerEvent) => {
    e.stopPropagation();
    const eng = engineRef.current;
    if (!eng) return;
    if (side === 'L') eng.input.fireLeft = true;
    else eng.input.fireRight = true;
  };

  const doJump = (e: React.PointerEvent) => {
    e.stopPropagation();
    const eng = engineRef.current;
    if (eng) eng.input.jump = true;
  };

  const setSprintState = (v: boolean) => {
    setSprint(v);
    if (engineRef.current) engineRef.current.input.sprint = v;
  };

  const setPedal = (val: 0 | 1 | -1) => {
    setGasHeld(val);
    if (engineRef.current) engineRef.current.input.gas = val;
  };

  const danger = hud?.danger ?? 0;
  const aimColor =
    hud?.aim === 'item' || hud?.aim === 'carpart'
      ? hud.currentObjColor || '#ffe14d'
      : hud?.aim === 'battery'
        ? '#22ff99'
        : hud?.aim === 'note'
          ? '#ffdfaa'
          : hud?.aim === 'liftLock' || hud?.aim === 'parkDoor' || hud?.aim === 'car'
            ? '#4dff88'
            : hud?.aim === 'elevBtn'
              ? '#66e0ff'
              : hud?.aim === 'monster'
                ? '#ff2a2a'
                : 'rgba(255,255,255,0.75)';

  return (
    <div className="absolute inset-0 bg-black">
      <div ref={mountRef} className="absolute inset-0" />

      {mp.on && (
        <div className="absolute top-[1.5vh] left-1/2 -translate-x-1/2 z-30 flex items-center gap-[1.2vw] pointer-events-auto">
          <div className="font-type text-[1.8vh] text-emerald-300 bg-black/60 rounded px-3 py-1">👥 {mp.n}/10</div>
          <button
            onPointerDown={(e) => {
              e.stopPropagation();
              net.toggleMic();
              setMp((m) => ({ ...m, mic: net.micOn }));
            }}
            className="font-type text-[2vh] rounded px-3 py-1 border"
            style={{
              background: mp.mic ? 'rgba(20,120,60,0.85)' : 'rgba(120,20,20,0.85)',
              borderColor: mp.mic ? '#5dff8a' : '#ff6666',
              color: '#fff',
            }}
          >
            {mp.avail ? (mp.mic ? '🎤 AÇYK' : '🔇 ÖÇÜK') : '🎤 ÝOK'}
          </button>
        </div>
      )}

      {/* screen FX */}
      <div className="vignette" />
      <div
        className={`absolute inset-0 pointer-events-none ${hud?.chased ? 'chase' : ''}`}
        style={{
          opacity: Math.min(1, danger * 1.2),
          background: 'radial-gradient(ellipse at center, transparent 35%, rgba(140,0,0,0.75) 100%)',
          transition: 'opacity 0.3s',
        }}
      />
      <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-25">
        <div className="grain" />
      </div>
      <div className="scanlines opacity-25" />

      {/* touch layer */}
      <div
        ref={touchRef}
        className="absolute inset-0"
        style={{ touchAction: 'none' }}
        onMouseDown={(e) => {
          engineRef.current?.onMouseDown({ button: e.button });
        }}
        onContextMenu={(e) => e.preventDefault()}
      />

      {/* crosshair */}
      {!hud?.camZoom && !hud?.inCar && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div
            className="rounded-full transition-all duration-150"
            style={{
              width: hud?.aim ? 28 : 6,
              height: hud?.aim ? 28 : 6,
              border: hud?.aim ? `2px solid ${aimColor}` : 'none',
              background: hud?.aim ? 'transparent' : aimColor,
              boxShadow: `0 0 12px ${aimColor}`,
            }}
          />
          {hud?.aim && hud.aimLabel && (
            <div
              className="absolute top-9 left-1/2 -translate-x-1/2 whitespace-nowrap font-type text-[2vh] bg-black/70 px-2.5 py-0.5 rounded border border-white/15"
              style={{ color: aimColor }}
            >
              {hud.aimLabel}
            </div>
          )}
        </div>
      )}

      {/* top HUD */}
      <div className="absolute top-[2vh] left-[2vw] right-[2vw] flex items-start justify-between pointer-events-none">
        <div className="flex items-center gap-[1vw]">
          <button
            className="pointer-events-auto w-[6.4vh] h-[6.4vh] rounded-lg bg-black/60 border border-white/20 text-gray-200 font-bold text-[2.8vh] flex items-center justify-center"
            onPointerDown={(e) => {
              e.stopPropagation();
              togglePause(true);
            }}
          >
            ❚❚
          </button>

          {/* Current Stage Item Slots (3 items on Floors 1..5, 4 car parts on Stage 6) */}
          <div className="bg-black/65 border border-white/15 rounded-lg px-[1vw] py-[0.55vh] flex items-center gap-1.5">
            {Array.from({ length: hud?.stageRequired ?? 3 }).map((_, i) => {
              const found = i < (hud?.stageFound ?? 0);
              const inst = i < (hud?.stageInstalled ?? 0);
              const col = hud?.currentObjColor || '#ffe14d';
              return (
                <div
                  key={i}
                  className="w-[3.6vh] h-[4.1vh] rounded border flex items-center justify-center leading-none"
                  style={{
                    background: inst ? '#124a24' : found ? `${col}33` : 'rgba(255,255,255,0.05)',
                    borderColor: inst ? '#4dff88' : found ? col : 'rgba(255,255,255,0.2)',
                    boxShadow: inst ? '0 0 10px #4dff88' : found ? `0 0 10px ${col}` : 'none',
                    opacity: found || inst ? 1 : 0.4,
                  }}
                >
                  <span className="text-[1.9vh]">{inst ? '✓' : hud?.currentObjIcon || '⚡'}</span>
                </div>
              );
            })}
            <span className="font-type text-yellow-300 text-[1.95vh] ml-1">
              {hud?.stageFound ?? 0}/{hud?.stageRequired ?? 3}
            </span>
          </div>

          {/* 6-Stage Linear Journey Indicator: 1 -> 2 -> 3 -> 4 -> 5 -> 🚗 */}
          <div className="hidden md:flex bg-black/55 border border-white/10 rounded-lg px-2.5 py-[0.65vh] items-center gap-1.5 font-type text-[1.55vh]">
            {[1, 2, 3, 4, 5, 6].map((st) => {
              const cur = (hud?.floor ?? 1) === st;
              const passed = (hud?.floor ?? 1) > st;
              return (
                <span
                  key={st}
                  className="px-1.5 py-0.5 rounded"
                  style={{
                    background: cur ? 'rgba(220,30,30,0.45)' : passed ? 'rgba(40,160,80,0.3)' : 'transparent',
                    color: cur ? '#ffaa88' : passed ? '#6dff9e' : 'rgba(255,255,255,0.35)',
                    border: cur ? '1px solid #ff5544' : '1px solid transparent',
                  }}
                >
                  {st === 6 ? '🚗' : st}
                </span>
              );
            })}
          </div>
        </div>

        {/* Right top: Current Floor World Name & Dynamic Objective */}
        <div className="flex flex-col items-end gap-1">
          <div className="bg-black/70 border border-red-900/65 rounded-lg px-[1.2vw] py-[0.55vh] font-type text-[1.9vh] flex items-center gap-2">
            <span className="text-red-500 font-bold">
              {hud?.floor === 6 ? (hud.inForest ? '🌲 TOKAÝ' : '🅿 PARKOFKA') : `${hud?.floor ?? 1}-NJI ETAŽ`}
            </span>
            <span className="text-gray-200 font-bold">• {hud?.floorName ?? 'HASSAHANA'}</span>
          </div>
          {hud?.objectiveTitle && (
            <div
              className="bg-black/70 border rounded-lg px-[1vw] py-[0.38vh] font-type text-[1.65vh]"
              style={{
                borderColor: hud.stageUnlocked ? '#4dff8888' : 'rgba(255,200,80,0.45)',
                color: hud.stageUnlocked ? '#6dff9e' : '#ffe27a',
              }}
            >
              {hud.objectiveTitle}
            </div>
          )}
          {hud?.inCamRoom && (
            <div className="bg-black/65 border border-green-700/60 rounded-lg px-[1vw] py-[0.4vh] font-type text-[1.65vh] text-green-400 flex items-center gap-2">
              📹 KAMERA OTAGY
              {hud.anomalySeenCam !== null && (
                <span className="text-red-400 chase font-bold">• ⚠ CAM-0{hud.anomalySeenCam}</span>
              )}
            </div>
          )}
          {hud?.chased && <div className="chase font-horror text-red-600 text-[4.5vh] tracking-widest title-glow">YLGA!</div>}
        </div>
      </div>

      {/* stamina bar (or Speedometer when driving!) */}
      <div className="absolute top-[10.5vh] left-[2vw] w-[20vw] max-w-[240px] pointer-events-none flex flex-col gap-0.5">
        {hud?.inCar ? (
          <div className="bg-black/70 border border-emerald-500/50 rounded-lg px-3 py-1 font-type text-[2vh] text-emerald-300 flex items-center justify-between">
            <span>🚗 TIZLIK</span>
            <span className="font-bold text-white">{hud.carSpeedKmh} KM/S</span>
          </div>
        ) : (
          <>
            <div className="h-[1.1vh] bg-black/65 rounded-full overflow-hidden border border-white/20">
              <div
                className="h-full transition-[width] duration-100"
                style={{
                  width: `${hud?.stamina ?? 100}%`,
                  background:
                    (hud?.stamina ?? 100) < 25
                      ? '#e22'
                      : hud?.boostActive
                        ? 'linear-gradient(90deg,#22ff99,#aaffdd)'
                        : 'linear-gradient(90deg,#5db8ff,#e6f5ff)',
                }}
              />
            </div>
            {hud?.boostActive && (
              <div className="font-type text-[1.4vh] text-emerald-300 chase">⚡ FONAR GÜÝÇLENDIRILDI</div>
            )}
          </>
        )}
      </div>

      {/* messages */}
      {msgs.map((m, i) => (
        <div
          key={m.id}
          className="msg absolute left-1/2 font-type text-center px-5 py-1.5 rounded bg-black/80 border border-white/15 pointer-events-none whitespace-nowrap text-[2.2vh]"
          style={{
            top: `${18 + i * 6.5}vh`,
            color: m.kind === 'warn' ? '#ff4a4a' : m.kind === 'good' ? '#ffe14d' : '#e0e0e0',
            textShadow: m.kind === 'warn' ? '0 0 12px #f00' : 'none',
          }}
        >
          {m.text}
        </div>
      ))}

      {/* ELEVATOR 5-BUTTON PANEL (ONLY next floor is unlocked; other floors are LOCKED!) */}
      {hud?.inElevator && !hud?.camZoom && (
        <div className="absolute left-1/2 bottom-[11.5vh] -translate-x-1/2 bg-zinc-950/92 border-2 border-emerald-700/75 rounded-xl px-[1.6vw] py-[1.2vh] shadow-[0_0_32px_rgba(0,180,80,0.35)] flex flex-col items-center gap-[0.9vh] pointer-events-auto">
          <div className="font-type text-[1.5vh] text-emerald-300 tracking-[0.2em]">
            {hud.elevMoving
              ? `LIFT BARÝAR → ${hud.elevTarget}: ${FLOOR_NAMES[hud.elevTarget]}`
              : `LIFT AÇYLDY • DIŇE ${hud.elevAllowedFloor === 6 ? 'PARKOFKA' : hud.elevAllowedFloor + '-NJI ETAŽ'} AÇYK`}
          </div>
          <div className="flex items-center gap-[1vw]">
            {(hud.floor === 1 ? [1, 2] : [6]).map((f) => {
              const isCur = hud.floor === f;
              const isAllowed = f === hud.elevAllowedFloor;
              const isPassed = f < hud.floor;
              return (
                <button
                  key={f}
                  disabled={hud.elevMoving}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    engineRef.current?.requestElevatorFloor(f);
                  }}
                  className="relative px-2 py-1.5 min-w-[9vh] rounded-xl border-2 transition active:scale-90 flex flex-col items-center justify-center"
                  style={{
                    background: isAllowed
                      ? 'linear-gradient(#1f8a42,#083316)'
                      : isCur
                        ? 'linear-gradient(#663314,#240e04)'
                        : 'linear-gradient(#242024,#100e12)',
                    borderColor: isAllowed ? '#5dff8a' : isCur ? '#ffaa55' : '#552222',
                    color: isAllowed ? '#fff' : isCur ? '#ffcc88' : '#885555',
                    boxShadow: isAllowed ? '0 0 20px rgba(60,255,120,0.75)' : 'none',
                    opacity: hud.elevMoving ? 0.55 : 1,
                  }}
                >
                  <span className="font-horror text-[3.3vh] leading-none">{f === 6 ? 'P' : f}</span>
                  <span className="font-type text-[1.1vh] leading-tight mt-0.5 truncate max-w-[11vh]">
                    {isAllowed ? FLOOR_NAMES[f].split(' ')[0] : isCur ? 'ŞU ÝER' : isPassed ? 'GEÇILDI' : 'GULPLY'}
                  </span>
                  <span className="absolute -top-1.5 -right-1 text-[1.5vh]">
                    {isAllowed ? '▶' : isPassed ? '✓' : isCur ? '●' : '🔒'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* STAGE 6: GETAWAY CAR REPAIR / ENTER BUTTON */}
      {hud?.nearCar && !hud?.inCar && !hud?.camZoom && (
        <div className="absolute left-1/2 bottom-[11.5vh] -translate-x-1/2 z-20 pointer-events-auto">
          <button
            onPointerDown={(e) => {
              e.stopPropagation();
              engineRef.current?.interactWithCarButton();
            }}
            className={`px-6 py-2.5 rounded-xl border-2 font-horror text-[3.5vh] tracking-widest transition active:scale-95 ${
              hud.carRepaired ? 'chase' : ''
            }`}
            style={{
              background: hud.carRepaired ? 'linear-gradient(#1b8a3e,#073014)' : 'rgba(18,32,48,0.9)',
              borderColor: hud.carRepaired ? '#5dff8a' : '#44c8ff',
              color: '#fff',
              boxShadow: hud.carRepaired ? '0 0 26px rgba(60,255,120,0.7)' : '0 0 18px rgba(60,180,255,0.45)',
            }}
          >
            {hud.carRepaired ? '🚗 MAŞYNA MÜN WE SÜR!' : `🔧 BÖLEKLERI DAK (${hud.stageInstalled}/4)`}
          </button>
        </div>
      )}

      {/* SECURITY ROOM CCTV ZOOM BUTTON */}
      {hud?.inCamRoom && !hud?.inCar && (
        <div className="absolute left-1/2 bottom-[11.5vh] -translate-x-1/2 pointer-events-auto">
          <button
            onPointerDown={(e) => {
              e.stopPropagation();
              engineRef.current?.toggleCamZoom();
            }}
            className="px-6 py-2.5 rounded-lg border-2 font-horror text-[3.4vh] tracking-widest transition active:scale-95"
            style={{
              background: hud.camZoom ? 'rgba(130,10,10,0.85)' : 'rgba(8,48,20,0.85)',
              borderColor: hud.camZoom ? '#ff5555' : '#4dff88',
              color: '#eafff0',
              boxShadow: hud.camZoom ? '0 0 18px rgba(255,0,0,0.5)' : '0 0 18px rgba(50,255,120,0.45)',
            }}
          >
            {hud.camZoom ? '✕ KAMERADAN ÇYK' : '📺 KAMERALARA ÝAKYNLAŞ'}
          </button>
        </div>
      )}

      {/* joystick visual */}
      {!hud?.camZoom && isTouch && !joy && (
        <div className="absolute left-[6vw] bottom-[8vh] w-[20vh] h-[20vh] rounded-full border-2 border-white/15 bg-white/5 pointer-events-none flex items-center justify-center">
          <div className="w-[8vh] h-[8vh] rounded-full bg-white/15" />
        </div>
      )}
      {!hud?.camZoom && joy && (
        <div
          className="absolute w-[120px] h-[120px] rounded-full border-2 border-white/25 bg-white/5 pointer-events-none"
          style={{ left: joy.x - 60, top: joy.y - 60 }}
        >
          <div
            className="absolute w-[52px] h-[52px] rounded-full bg-white/30 border border-white/40"
            style={{ left: 34 + joy.kx, top: 34 + joy.ky }}
          />
        </div>
      )}

      {/* RIGHT ACTION CLUSTER: Driving Pedals when inCar, otherwise GrabPack R/L + Jump + Sprint */}
      {!hud?.camZoom && hud?.inCar && (
        <div className="absolute right-[2.5vw] bottom-[4vh] pointer-events-none" style={{ width: '34vh', height: '34vh' }}>
          <button
            className="pointer-events-auto absolute right-0 bottom-0 w-[16vh] h-[18vh] rounded-2xl font-horror text-[3.4vh] tracking-wider border-4 active:scale-95 transition flex flex-col items-center justify-center"
            style={{
              background: gasHeld === 1 ? 'linear-gradient(#28c858,#0b4d1e)' : 'linear-gradient(#1b7a38,#082b12)',
              borderColor: '#6dff9e',
              color: '#fff',
              boxShadow: '0 0 22px rgba(60,255,120,0.5)',
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
              setPedal(1);
            }}
            onPointerUp={() => setPedal(0)}
            onPointerCancel={() => setPedal(0)}
            onPointerLeave={() => setPedal(0)}
          >
            <span>▲</span>
            <span>GAZ</span>
          </button>

          <button
            className="pointer-events-auto absolute right-[17.5vh] bottom-0 w-[13vh] h-[13vh] rounded-2xl font-horror text-[2.6vh] tracking-wider border-3 active:scale-95 transition flex flex-col items-center justify-center"
            style={{
              background: gasHeld === -1 ? 'rgba(200,30,30,0.85)' : 'rgba(90,15,15,0.75)',
              borderColor: '#ff7777',
              color: '#ffdddd',
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
              setPedal(-1);
            }}
            onPointerUp={() => setPedal(0)}
            onPointerCancel={() => setPedal(0)}
            onPointerLeave={() => setPedal(0)}
          >
            <span>▼</span>
            <span>YZA</span>
          </button>

          <button
            className="pointer-events-auto absolute right-[2vh] bottom-[19.5vh] w-[11.5vh] h-[10vh] rounded-full font-horror text-[2.5vh] border-2 active:scale-90 transition"
            style={{
              background: 'rgba(40,35,15,0.75)',
              borderColor: '#ffd444',
              color: '#ffe688',
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
              engineRef.current?.honkCarHorn();
            }}
          >
            📯 SES
          </button>
        </div>
      )}

      {!hud?.camZoom && !hud?.inCar && (
        <div className="absolute right-[2.5vw] bottom-[4vh] pointer-events-none" style={{ width: '38vh', height: '38vh' }}>
          <button
            className="pointer-events-auto absolute right-0 bottom-0 w-[16vh] h-[16vh] rounded-full flex items-center justify-center border-4 active:scale-90 transition-transform"
            style={{
              background: 'radial-gradient(circle at 35% 30%, #ff6060, #8a0000)',
              borderColor: hud?.rightReady === false ? '#333' : '#ff9a9a',
              opacity: hud?.rightReady === false ? 0.5 : 0.92,
              boxShadow: '0 0 22px rgba(255,0,0,0.55)',
            }}
            onPointerDown={fire('R')}
          >
            <HandIcon color="#ffdada" />
          </button>

          <button
            className="pointer-events-auto absolute right-[17.5vh] bottom-[2.5vh] w-[14vh] h-[14vh] rounded-full flex items-center justify-center border-4 active:scale-90 transition-transform"
            style={{
              background: 'radial-gradient(circle at 35% 30%, #5a9bff, #002a8a)',
              borderColor: hud?.leftReady === false ? '#333' : '#9ac0ff',
              opacity: hud?.leftReady === false ? 0.5 : 0.92,
              boxShadow: '0 0 22px rgba(0,80,255,0.55)',
            }}
            onPointerDown={fire('L')}
          >
            <HandIcon color="#dae8ff" />
          </button>

          <button
            className="pointer-events-auto absolute right-[1vh] bottom-[17.5vh] w-[11vh] h-[11vh] rounded-full font-horror text-[2.8vh] tracking-wider border-2 active:scale-90 transition"
            style={{
              background: 'rgba(20,30,45,0.65)',
              borderColor: 'rgba(130,210,255,0.65)',
              color: '#dff4ff',
              boxShadow: '0 0 12px rgba(80,190,255,0.35)',
            }}
            onPointerDown={doJump}
          >
            BÖK
          </button>

          <button
            className="pointer-events-auto absolute right-[13.5vh] bottom-[18vh] w-[10.5vh] h-[10.5vh] rounded-full font-horror text-[2.6vh] tracking-wider border-2 active:scale-90 transition"
            style={{
              background: sprint ? 'rgba(255,255,255,0.38)' : 'rgba(0,0,0,0.5)',
              borderColor: 'rgba(255,255,255,0.4)',
              color: '#fff',
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
              setSprintState(!sprint);
            }}
          >
            YLGA
          </button>
        </div>
      )}

      {/* 9-SLOT SQUARE INVENTORY HOTBAR (bottom center — collects EVERYTHING!) */}
      {!hud?.camZoom && (
        <div className="absolute bottom-[1.5vh] left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-[0.5vh] pointer-events-auto">
          {!isTouch && !hud?.inElevator && !hud?.nearCar && (
            <div className="font-type text-[1.35vh] text-white/40 pointer-events-none whitespace-nowrap">
              {hud?.inCar
                ? 'WASD / Oklar = Maşyny sür • Space = Signal • Rampadan tokaýa çyk!'
                : 'WASD • Shift = Ylga • Space = Bök • Q/E ýa-da Syçan = GrabPack • 1–9 = Enwanter • C = Kamera'}
            </div>
          )}
          <div className="flex items-center gap-[0.55vh] bg-black/78 border border-white/20 backdrop-blur-sm px-[0.8vh] py-[0.55vh] rounded-lg shadow-[0_0_24px_rgba(0,0,0,0.85)]">
            {Array.from({ length: 9 }).map((_, idx) => {
              const slot = hud?.inventory?.[idx] ?? null;
              const active = hud?.selectedSlot === idx;
              return (
                <button
                  key={idx}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    engineRef.current?.useInventorySlot(idx);
                  }}
                  title={slot ? `${idx + 1}: ${slot.name}` : `Öýjük ${idx + 1}`}
                  className="relative w-[5.8vh] h-[5.8vh] sm:w-[6.4vh] sm:h-[6.4vh] rounded border-2 flex items-center justify-center transition active:scale-90"
                  style={{
                    background: slot
                      ? `linear-gradient(145deg, ${slot.color}30, rgba(15,15,20,0.92))`
                      : 'rgba(18,18,22,0.72)',
                    borderColor: active
                      ? slot?.color || '#ff4444'
                      : slot
                        ? `${slot.color}99`
                        : 'rgba(255,255,255,0.2)',
                    boxShadow: active
                      ? `0 0 12px ${slot?.color || '#ff4444'}`
                      : slot
                        ? `inset 0 0 8px ${slot.color}28`
                        : 'none',
                  }}
                >
                  <span className="absolute top-[0.2vh] left-[0.38vh] font-type text-[1.1vh] leading-none text-white/45">
                    {idx + 1}
                  </span>
                  {slot && (
                    <>
                      <span
                        className="text-[2.8vh] leading-none select-none"
                        style={{ filter: `drop-shadow(0 0 5px ${slot.color})` }}
                      >
                        {slot.icon}
                      </span>
                      {slot.qty > 1 && (
                        <span className="absolute bottom-[0.18vh] right-[0.3vh] font-type text-[1.2vh] font-bold leading-none text-white bg-black/80 px-1 rounded">
                          ×{slot.qty}
                        </span>
                      )}
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* pause */}
      {paused && (
        <div className="absolute inset-0 z-40 bg-black/85 flex flex-col items-center justify-center gap-[3vh] fadein" style={{ animationDuration: '0.3s' }}>
          <div className="font-horror text-red-600 text-[10vh] title-glow">DURUZYLDY</div>
          <button onClick={() => togglePause(false)} className="menu-btn font-horror text-[5vh] text-gray-200 tracking-widest">
            DOWAM ET
          </button>
          <button onClick={onExit} className="menu-btn font-horror text-[5vh] text-gray-400 tracking-widest">
            BAŞ MENÝU
          </button>
        </div>
      )}
    </div>
  );
}
