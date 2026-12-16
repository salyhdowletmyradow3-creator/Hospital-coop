import { useCallback, useEffect, useState } from 'react';
import MainMenu from './components/MainMenu';
import type { Settings } from './components/MainMenu';
import Game from './components/Game';
import Jumpscare from './components/Jumpscare';
import Multiplayer from './components/Multiplayer';
import { net } from './net/net';
import { clearProgress, getProgress } from './game/progress';
import { JS_IMAGES } from './components/images';
import { audio } from './game/audio';
import type { MonsterType } from './game/audio';
import { MONSTERS } from './game/monsters';

type Screen = 'intro' | 'menu' | 'mp' | 'playing' | 'jumpscare' | 'gameover' | 'win';

const loadSettings = (): Settings => {
  try {
    const s = JSON.parse(localStorage.getItem('h13-settings') || '');
    if (s && typeof s.sensitivity === 'number') return s;
  } catch {
    /* */
  }
  const mobile = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
  return { sensitivity: 1.2, volume: 0.9, quality: mobile ? 'low' : 'high' };
};

async function goLandscapeFullscreen() {
  try {
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
    if (!document.fullscreenElement) {
      if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
      else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
    }
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    await o.lock?.('landscape');
  } catch {
    /* not supported */
  }
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('intro');
  const [settings, setSettingsState] = useState<Settings>(loadSettings);
  const [caught, setCaught] = useState<MonsterType>('long');
  const [winTime, setWinTime] = useState(0);
  const [gameKey, setGameKey] = useState(0);
  const [best, setBest] = useState<number | null>(() => {
    const b = localStorage.getItem('h13-best');
    return b ? +b : null;
  });
  const [deaths, setDeaths] = useState(0);
  const [showStory, setShowStory] = useState(false);

  const setSettings = (s: Settings) => {
    setSettingsState(s);
    localStorage.setItem('h13-settings', JSON.stringify(s));
  };

  useEffect(() => {
    audio.setVolume(settings.volume);
  }, [settings.volume]);

  const startIntro = () => {
    audio.init();
    audio.setVolume(settings.volume);
    audio.startMenu();
    audio.distantBang();
    setScreen('menu');
  };

  const play = () => {
    audio.init();
    goLandscapeFullscreen();
    audio.stopMenu();
    setGameKey((k) => k + 1);
    setScreen('playing');
    setShowStory(true);
    window.setTimeout(() => setShowStory(false), 5500);
  };

  const newGame = () => {
    clearProgress();
    play();
  };

  const toMenu = () => {
    net.disconnect();
    audio.stopAmbient();
    audio.startMenu();
    setScreen('menu');
  };

  const handleCaught = useCallback((t: MonsterType) => {
    setCaught(t);
    setDeaths((d) => d + 1);
    setScreen('jumpscare');
  }, []);

  const handleWin = useCallback((s: number) => {
    setWinTime(s);
    setBest((b) => {
      const nb = b === null ? s : Math.min(b, s);
      localStorage.setItem('h13-best', String(nb));
      return nb;
    });
    clearProgress();
    window.setTimeout(() => setScreen('win'), 1200);
  }, []);

  const jsDone = useCallback(() => setScreen('gameover'), []);

  return (
    <div className="fixed inset-0 bg-black overflow-hidden select-none">
      {screen === 'intro' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-[4vh] cursor-pointer" onPointerDown={startIntro}>
          <div className="absolute inset-0 overflow-hidden opacity-20 pointer-events-none">
            <div className="grain" />
          </div>
          <div className="font-type text-red-600/90 text-[2.4vh] tracking-[0.4em] fadein text-center px-6">⚠ DUÝDURYŞ ⚠</div>
          <div className="font-type text-gray-400 text-[2.6vh] max-w-[80vw] text-center leading-relaxed fadein" style={{ animationDelay: '0.4s' }}>
            Bu oýunda örän gorkunç sahnalar, birden peýda bolýan jandarlar we güýçli sesler bar.
            <br />
            Ýüregi gowşak adamlara maslahat berilmeýär.
          </div>
          <div className="font-horror text-red-600 text-[7vh] title-glow pulse-soft mt-[3vh]">EKRANA BAS</div>
          <div className="font-type text-gray-600 text-[1.8vh]">🎧 Gulaklyk bilen oýnaň</div>
        </div>
      )}

      {screen === 'menu' && (
        <MainMenu
          onPlay={play}
          onNewGame={newGame}
          onMultiplayer={() => setScreen('mp')}
          hasProgress={!!getProgress()}
          settings={settings}
          setSettings={setSettings}
          best={best}
        />
      )}
      {screen === 'mp' && <Multiplayer onStart={play} onBack={() => setScreen('menu')} />}

      {(screen === 'playing' || screen === 'jumpscare') && (
        <Game key={gameKey} settings={settings} onCaught={handleCaught} onWin={handleWin} onExit={toMenu} />
      )}

      {screen === 'playing' && showStory && (
        <div className="absolute inset-0 z-30 bg-black flex flex-col items-center justify-center pointer-events-none" style={{ animation: 'fadein 1s reverse forwards 4.2s' }}>
          <div className="font-type text-red-500/80 text-[2.2vh] tracking-[0.5em] slideup">03:13 AM</div>
          <div className="font-type text-gray-300 text-[2.6vh] mt-[2vh] max-w-[84vw] text-center leading-relaxed slideup" style={{ animationDelay: '0.6s' }}>
            Sen 1-nji etaždaky Hassahanada oýandyň. Lift gulply! Sigortalary tap, liftdäki 1/2 düwmeleri bilen 2-nji etaža çyk, gizlin lifti tap we parkofkadan maşyny oňaryp tokaýdan gaç!
          </div>
          <div className="font-type text-yellow-400/90 text-[2.3vh] mt-[3vh] slideup" style={{ animationDelay: '1.6s' }}>
            1️⃣ Hassahana → 2️⃣ Mekdep (gizlin lift) → 🚗 Parkofka & Tokaý
          </div>
        </div>
      )}

      {screen === 'jumpscare' && <Jumpscare type={caught} onDone={jsDone} />}

      {screen === 'gameover' && (
        <div className="absolute inset-0 z-50 bg-black overflow-hidden fadein" style={{ animationDuration: '0.6s' }}>
          <img src={JS_IMAGES[caught]} className="absolute right-0 top-0 h-full w-auto object-cover opacity-40 grayscale contrast-150" alt="" />
          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/80 to-red-950/40" />
          <div className="absolute inset-0 overflow-hidden opacity-30 pointer-events-none">
            <div className="grain" />
          </div>
          <div className="scanlines opacity-50" />
          <div className="relative z-10 h-full flex flex-col justify-center pl-[7vw]">
            <div className="font-type text-red-500/80 tracking-[0.4em] text-[2.2vh]">{MONSTERS[caught].title}</div>
            <h1 className="bloodin glitch font-horror text-red-600 text-[16vh] leading-none title-glow" data-text="SEN TUTULDYŇ">
              SEN TUTULDYŇ
            </h1>
            <div className="font-type text-gray-300 text-[3vh] mt-[1vh]">
              Seni <span style={{ color: MONSTERS[caught].color }}>{MONSTERS[caught].name}</span> tutdy...
            </div>
            <div className="font-type text-gray-500 text-[2vh] mt-[1vh]">Ölüm sany: {deaths}</div>
            <div className="flex flex-col items-start gap-[2vh] mt-[5vh]">
              <button onClick={play} className="menu-btn font-horror text-[6vh] text-gray-100 tracking-widest pl-3">
                <span className="text-red-600 mr-3">▶</span>TÄZEDEN SYNANYŞ
              </button>
              <button onClick={toMenu} className="menu-btn font-horror text-[5vh] text-gray-400 tracking-widest pl-3">
                BAŞ MENÝU
              </button>
            </div>
          </div>
        </div>
      )}

      {screen === 'win' && (
        <div className="absolute inset-0 z-50 bg-black flex flex-col items-center justify-center fadein">
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ background: 'radial-gradient(ellipse at center, rgba(40,255,120,0.15), transparent 60%)' }}
          />
          <div className="font-type text-green-400/80 tracking-[0.45em] text-[2.3vh]">06:00 AM — TOKAÝDAN ÇYKDYŇ!</div>
          <h1 className="font-horror text-green-400 text-[14vh] leading-none mt-[2vh]" style={{ textShadow: '0 0 30px rgba(0,255,100,0.6)' }}>
            SEN GAÇDYŇ!
          </h1>
          <div className="font-type text-emerald-200/85 text-[2.4vh] mt-[1vh]">
            🚗 Maşyny oňaryp, ýerasty parkofkadan tokaýyň daşyna çykdyň!
          </div>
          <div className="font-type text-gray-300 text-[3vh] mt-[2vh]">
            Wagt: {Math.floor(winTime / 60)}:{String(winTime % 60).padStart(2, '0')}
            {best !== null && <span className="text-yellow-400 ml-6">Iň gowy: {Math.floor(best / 60)}:{String(best % 60).padStart(2, '0')}</span>}
          </div>
          <div className="font-type text-red-500/70 text-[2.2vh] mt-[2vh] pulse-soft">...emma olar seni ýatdan çykarmaz.</div>
          <div className="flex gap-[5vw] mt-[5vh]">
            <button onClick={play} className="menu-btn font-horror text-[5.5vh] text-gray-100 tracking-widest">
              TÄZEDEN OÝNA
            </button>
            <button onClick={toMenu} className="menu-btn font-horror text-[5.5vh] text-gray-400 tracking-widest">
              BAŞ MENÝU
            </button>
          </div>
        </div>
      )}

      {/* rotate device prompt */}
      <div className="rotate-prompt fixed inset-0 z-[100] bg-black flex-col items-center justify-center gap-6 text-center p-8">
        <div className="rotatephone text-[80px]">📱</div>
        <div className="font-horror text-red-600 text-4xl title-glow">TELEFONY ÖWÜR</div>
        <div className="font-type text-gray-400 text-lg">Bu oýun diňe keseligine (landscape) oýnalýar</div>
      </div>
    </div>
  );
}
