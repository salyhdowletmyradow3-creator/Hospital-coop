import { useMemo, useState } from 'react';
import menuBg from '../assets/menu_bg.jpg';
import { MONSTERS } from '../game/monsters';
import { JS_IMAGES } from './images';
import type { MonsterType } from '../game/audio';
import { audio } from '../game/audio';
import PlayerViewer3D from './PlayerViewer3D';

export interface Settings {
  sensitivity: number;
  volume: number;
  quality: 'low' | 'high';
}

interface Props {
  onPlay: () => void;
  onNewGame: () => void;
  onMultiplayer: () => void;
  hasProgress: boolean;
  settings: Settings;
  setSettings: (s: Settings) => void;
  best: number | null;
}

type Panel = null | 'monsters' | 'help' | 'settings';

function Eyes() {
  const eyes = useMemo(
    () =>
      Array.from({ length: 7 }, () => ({
        top: 25 + Math.random() * 45,
        left: 45 + Math.random() * 50,
        size: 3 + Math.random() * 4,
        d: 6 + Math.random() * 10,
        delay: Math.random() * 10,
        color: ['#ff2020', '#ffd000', '#ffffff', '#ff2020'][Math.floor(Math.random() * 4)],
      })),
    []
  );
  return (
    <>
      {eyes.map((e, i) => (
        <div
          key={i}
          className="eyes absolute flex pointer-events-none"
          style={{
            top: `${e.top}%`,
            left: `${e.left}%`,
            gap: e.size * 2.2,
            ['--d' as string]: `${e.d}s`,
            animationDelay: `${e.delay}s`,
            opacity: 0,
          }}
        >
          {[0, 1].map((k) => (
            <span
              key={k}
              className="block rounded-full"
              style={{
                width: e.size,
                height: e.size * 0.7,
                background: e.color,
                boxShadow: `0 0 ${e.size * 3}px ${e.color}, 0 0 ${e.size * 6}px ${e.color}`,
              }}
            />
          ))}
        </div>
      ))}
    </>
  );
}

function Dust() {
  const parts = useMemo(
    () =>
      Array.from({ length: 36 }, () => ({
        left: Math.random() * 100,
        top: 30 + Math.random() * 70,
        size: 1 + Math.random() * 2.5,
        dur: 6 + Math.random() * 10,
        delay: -Math.random() * 15,
        dx: `${(Math.random() - 0.5) * 120}px`,
      })),
    []
  );
  return (
    <>
      {parts.map((p, i) => (
        <span
          key={i}
          className="dust"
          style={{
            left: `${p.left}%`,
            top: `${p.top}%`,
            width: p.size,
            height: p.size,
            animationDuration: `${p.dur}s`,
            animationDelay: `${p.delay}s`,
            ['--dx' as string]: p.dx,
          }}
        />
      ))}
    </>
  );
}

function Bar({ v, color }: { v: number; color: string }) {
  return (
    <div className="h-1.5 w-full bg-white/10 rounded">
      <div className="h-full rounded" style={{ width: `${v * 100}%`, background: color, boxShadow: `0 0 8px ${color}` }} />
    </div>
  );
}

export default function MainMenu({ onPlay, onNewGame, onMultiplayer, hasProgress, settings, setSettings, best }: Props) {
  const [panel, setPanel] = useState<Panel>(null);
  const [sel, setSel] = useState<MonsterType>('long');

  const items: { label: string; action: () => void }[] = [
    { label: hasProgress ? 'DOWAM ET' : 'OÝNA', action: onPlay },
    ...(hasProgress ? [{ label: 'TÄZE OÝUN', action: onNewGame }] : []),
    { label: 'MULTIPLAYER', action: onMultiplayer },
    { label: 'ANOMALIÝALAR', action: () => setPanel('monsters') },
    { label: 'NÄDIP OÝNAMALY', action: () => setPanel('help') },
    { label: 'SAZLAMALAR', action: () => setPanel('settings') },
  ];

  const m = MONSTERS[sel];

  return (
    <div className="absolute inset-0 overflow-hidden bg-black">
      {/* background */}
      <img src={menuBg} className="menu-bg absolute inset-0 w-full h-full object-cover" alt="" />
      <div className="absolute inset-0 bg-gradient-to-r from-black via-black/60 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/60" />
      <div className="redpulse absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 70% 40%, rgba(255,0,0,0.25), transparent 60%)' }} />
      <div className="fog" style={{ bottom: '-10%' }} />
      <div className="fog f2" style={{ bottom: '5%' }} />
      <Eyes />
      <Dust />
      <div className="vignette" />
      <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-30">
        <div className="grain" />
      </div>
      <div className="scanlines opacity-40" />

      {/* CENTER: Interactive 360° 3D Player Character wearing realistic GrabPack MK-II */}
      <div className="absolute inset-y-[3vh] left-[54%] lg:left-1/2 -translate-x-1/2 w-[44vw] max-w-[560px] z-10 pointer-events-auto">
        <PlayerViewer3D />
      </div>

      {/* LEFT content */}
      <div className="relative z-20 h-full w-fit max-w-[34vw] flex flex-col justify-center pl-[3.5vw] pr-2 pointer-events-none">
        <div className="fadein">
          <div className="font-type text-red-500/80 tracking-[0.35em] text-[1.7vh] mb-1 whitespace-nowrap">— ANOMALIÝA PROTOKOLY —</div>
          <h1
            className="glitch title-glow title-flick font-horror text-red-600 leading-[0.88] text-[8.5vh] lg:text-[12vh] whitespace-nowrap"
            data-text="HASSAHANA 13"
          >
            HASSAHANA 13
          </h1>
          <svg className="w-[32vh] lg:w-[40vh] h-[4.5vh] -mt-[0.8vh]" viewBox="0 0 300 40" preserveAspectRatio="none">
            <path d="M0 2 H300 V6 H0 Z" fill="#8b0000" />
            {[20, 55, 90, 140, 180, 230, 270].map((x, i) => (
              <rect key={i} className="drip" style={{ animationDelay: `${i * 0.4}s` }} x={x} y={4} width={3 + (i % 3)} height={10 + ((i * 13) % 26)} rx={2} fill="#8b0000" />
            ))}
          </svg>
          <div className="font-type text-gray-300/80 tracking-[0.24em] text-[1.9vh] mt-0.5 whitespace-nowrap">ANOMALIÝALAR OÝANDY...</div>
        </div>

        <nav className="mt-[3vh] flex flex-col items-start gap-[1.1vh] pointer-events-auto">
          {items.map((it, i) => (
            <button
              key={it.label}
              onClick={() => {
                audio.grabHit(true);
                it.action();
              }}
              className="menu-btn slideup font-horror text-left tracking-widest text-gray-200 pl-2 pr-6 py-0.5 text-[4.6vh] lg:text-[5.2vh] whitespace-nowrap"
              style={{ animationDelay: `${0.6 + i * 0.15}s` }}
            >
              {i === 0 && <span className="text-red-600 mr-2.5">▶</span>}
              {it.label}
            </button>
          ))}
        </nav>

        {best !== null && (
          <div className="mt-[2.5vh] font-type text-[2vh] text-yellow-500/80 fadein">
            Iň gowy gaçyş: {Math.floor(best / 60)}:{String(best % 60).padStart(2, '0')}
          </div>
        )}
      </div>

      {/* RIGHT subtle spec card for our character's GrabPack MK-II */}
      <div className="hidden md:flex absolute right-[3vw] top-1/2 -translate-y-1/2 z-10 flex-col gap-2 bg-black/50 border border-red-900/45 rounded-lg p-3.5 max-w-[21vw] pointer-events-none">
        <div className="font-type text-[1.5vh] text-red-400 tracking-[0.3em]">GRABPACK MK-II</div>
        <div className="font-horror text-[3.1vh] text-gray-100 leading-none">EKIPAJ #13</div>
        <div className="font-type text-[1.55vh] text-gray-300/85 leading-snug">
          • 2 bogunly mehaniki eller
          <br />
          • Pnewmatik piston we barometr
          <br />
          • 400V elektrik şok ulgamy
          <br />
          • 9 bölekli enwanter
        </div>
      </div>

      <div className="absolute bottom-[2vh] right-[3vw] z-10 font-type text-[1.8vh] text-gray-400/70 text-right pulse-soft">
        🎧 Gulaklyk dakyň • 📱 Telefony keseligine tutuň
      </div>
      <div className="absolute top-[2vh] right-[3vw] z-10 font-type text-[1.6vh] text-red-500/60 tracking-widest">
        ● REC 03:13 AM
      </div>

      {/* PANELS */}
      {panel && (
        <div className="absolute inset-0 z-20 bg-black/85 backdrop-blur-sm fadein flex items-center justify-center p-[3vh]" style={{ animationDuration: '0.3s' }}>
          <div className="relative w-full max-w-5xl h-full max-h-[94vh] border border-red-900/60 bg-gradient-to-b from-zinc-950 to-black rounded-lg shadow-[0_0_60px_rgba(150,0,0,0.35)] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-[3vh] py-[1.5vh] border-b border-red-900/40">
              <h2 className="font-horror text-red-600 text-[5vh] tracking-wider title-glow">
                {panel === 'monsters' ? 'ANOMALIÝALAR' : panel === 'help' ? 'NÄDIP OÝNAMALY' : 'SAZLAMALAR'}
              </h2>
              <button onClick={() => setPanel(null)} className="font-horror text-[4.5vh] text-gray-400 hover:text-red-500 px-3">
                ✕
              </button>
            </div>

            {panel === 'monsters' && (
              <div className="flex-1 flex min-h-0">
                <div className="w-[32%] flex flex-col gap-[1vh] p-[2vh] overflow-y-auto">
                  {(Object.keys(MONSTERS) as MonsterType[]).map((k) => (
                    <button
                      key={k}
                      onClick={() => {
                        setSel(k);
                        audio.staticBurst(0.08);
                      }}
                      className={`flex items-center gap-3 p-[1vh] rounded border text-left transition ${
                        sel === k ? 'border-red-600 bg-red-950/40' : 'border-white/10 hover:border-red-800'
                      }`}
                    >
                      <img src={JS_IMAGES[k]} className={`w-[9vh] h-[9vh] object-cover rounded ${sel === k ? '' : 'grayscale brightness-50'}`} alt="" />
                      <div>
                        <div className="font-type text-[1.6vh] text-red-500/80">{MONSTERS[k].title}</div>
                        <div className="font-horror text-[2.8vh] text-gray-100 leading-tight">{MONSTERS[k].name}</div>
                      </div>
                    </button>
                  ))}
                </div>
                <div className="flex-1 flex gap-[3vh] p-[2vh] min-h-0">
                  <div className="relative h-full aspect-square max-w-[48%] overflow-hidden rounded border border-red-900/50">
                    <img key={sel} src={JS_IMAGES[sel]} className="w-full h-full object-cover bloodin" alt="" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                    <div className="absolute inset-0 overflow-hidden opacity-30">
                      <div className="grain" />
                    </div>
                  </div>
                  <div className="flex-1 flex flex-col gap-[1.5vh] overflow-y-auto">
                    <div className="font-type text-red-500 text-[2vh]">{m.title}</div>
                    <div className="font-horror text-[5vh] leading-none" style={{ color: m.color, textShadow: `0 0 20px ${m.color}` }}>
                      {m.name}
                    </div>
                    <p className="font-type text-gray-300 text-[2.3vh] leading-relaxed">{m.desc}</p>
                    <div className="mt-auto space-y-[1.2vh] font-type text-[1.8vh] text-gray-400">
                      <div>
                        TIZLIK <Bar v={m.chaseSpeed / 10} color="#ff3030" />
                      </div>
                      <div>
                        GÖRÜŞ <Bar v={m.sight / 40} color="#ffd000" />
                      </div>
                      <div>
                        EŞIDIŞ <Bar v={m.hearing / 20} color="#30c0ff" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {panel === 'help' && (
              <div className="flex-1 overflow-y-auto p-[3vh] grid grid-cols-2 gap-[3vh] font-type text-[2.2vh] text-gray-300">
                <div className="space-y-[1.3vh]">
                  <h3 className="font-horror text-[3.5vh] text-yellow-500">GAÇYŞ TERTIBI</h3>
                  <p>1️⃣ <b>HASSAHANA:</b> 3 <span className="text-yellow-300">⚡ Sigorta</span> tap → Liftiň gulpuny aç → <b>2-nji etaža</b> git (beýleki etažlar gulply!).</p>
                  <p>2️⃣ <b>MEKDEP:</b> 3 <span className="text-amber-300">🗝 Açar</span> tap → <b>Başga lift</b> tap we aç → 3-nji etaž.</p>
                  <p>3️⃣ <b>SÖWDA MERKEZI:</b> 3 <span className="text-cyan-300">💳 Kart</span> tap → <b>Başga lift</b> aç → 4-nji etaž.</p>
                  <p>4️⃣ <b>MINECRAFT:</b> 3 <span className="text-cyan-400">💎 Göwher</span> tap → <b>Başga lift</b> aç → 5-nji etaž.</p>
                  <p>5️⃣ <b>LABIRINT:</b> 3 <span className="text-pink-400">🔮 Kristal</span> tap → <b>PARKOFKA GAPYSYNY</b> aç!</p>
                  <p>🚗 <b>PARKOFKA & TOKAÝ:</b> Maşynyň 4 bölegini (🛞🔋⛽🔑) tapyp maşyny oňar, rampadan ýokaryk çyk we garaňky <b>tokaýdan</b> sür!</p>
                </div>
                <div className="space-y-[1.4vh]">
                  <h3 className="font-horror text-[3.5vh] text-yellow-500">DOLANDYRYŞ</h3>
                  <p className="text-red-400">📱 TELEFON (keseligine):</p>
                  <p>• Çep tarap — ýöremek (joystick)</p>
                  <p>• Sag tarap — barmak bilen sürüp seretmek</p>
                  <p>• <span className="text-blue-400">GÖK EL</span> / <span className="text-red-400">GYZYL EL</span> — GrabPack MK-II</p>
                  <p>• <span className="text-cyan-300">BÖK</span> — bökmek • <b>YLGA</b> — ylgamak</p>
                  <p>• Liftde <b>1–5</b> düwmelerine bas ýa-da GrabPack at</p>
                  <p className="text-red-400 pt-1">💻 KOMPÝUTER:</p>
                  <p>• WASD — ýöremek • Shift — ylgamak • Space — bökmek</p>
                  <p>• Syçan / Q, E — GrabPack • 1–5 — Lift • C — Kameralar</p>
                </div>
              </div>
            )}

            {panel === 'settings' && (
              <div className="flex-1 overflow-y-auto p-[4vh] space-y-[4vh] font-type text-[2.4vh] text-gray-300 max-w-2xl">
                <label className="block">
                  Seretmek duýgurlygy: {settings.sensitivity.toFixed(1)}
                  <input
                    type="range"
                    min={0.3}
                    max={3}
                    step={0.1}
                    value={settings.sensitivity}
                    onChange={(e) => setSettings({ ...settings, sensitivity: +e.target.value })}
                    className="w-full mt-2"
                  />
                </label>
                <label className="block">
                  Ses: {Math.round(settings.volume * 100)}%
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.volume}
                    onChange={(e) => {
                      setSettings({ ...settings, volume: +e.target.value });
                      audio.setVolume(+e.target.value);
                    }}
                    className="w-full mt-2"
                  />
                </label>
                <div>
                  Grafika hili:
                  <div className="flex gap-3 mt-2">
                    {(['low', 'high'] as const).map((q) => (
                      <button
                        key={q}
                        onClick={() => setSettings({ ...settings, quality: q })}
                        className={`px-6 py-2 rounded border font-horror text-[3vh] tracking-wider ${
                          settings.quality === q ? 'border-red-600 bg-red-900/40 text-red-300' : 'border-white/20 text-gray-400'
                        }`}
                      >
                        {q === 'low' ? 'PES (çalt)' : 'ÝOKARY'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
