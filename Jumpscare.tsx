import { useEffect, useMemo, useRef, useState } from 'react';
import type { MonsterType } from '../game/audio';
import { audio } from '../game/audio';
import { JS_IMAGES } from './images';

interface Props {
  type: MonsterType;
  onDone: () => void;
}

function StaticNoise({ opacity }: { opacity: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext('2d')!;
    c.width = 160;
    c.height = 90;
    const img = ctx.createImageData(160, 90);
    let raf = 0;
    const draw = () => {
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.random() * 255;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <canvas
      ref={ref}
      className="absolute inset-0 w-full h-full pointer-events-none mix-blend-screen"
      style={{ opacity, imageRendering: 'pixelated' }}
    />
  );
}

export default function Jumpscare({ type, onDone }: Props) {
  const [phase, setPhase] = useState(0);
  const img = JS_IMAGES[type];
  const doctorEyes = useMemo(
    () =>
      Array.from({ length: 24 }, () => ({
        top: 10 + Math.random() * 75,
        left: 5 + Math.random() * 88,
        size: 6 + Math.random() * 14,
        delay: Math.random() * 0.9,
      })),
    []
  );
  const scratches = useMemo(
    () =>
      Array.from({ length: 5 }, (_, i) => ({
        top: 20 + i * 12 + Math.random() * 5,
        left: 10 + Math.random() * 20,
        width: 50 + Math.random() * 30,
        rot: -25 + Math.random() * 15,
      })),
    []
  );

  useEffect(() => {
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    const vib = (p: number[]) => {
      try {
        navigator.vibrate?.(p);
      } catch {
        /* */
      }
    };
    if (type === 'doctor') {
      audio.staticBurst(0.2);
      at(280, () => audio.whisper());
      at(580, () => audio.whisper());
      at(950, () => {
        audio.scream('doctor');
        setPhase(1);
        vib([400, 80, 600]);
      });
      at(2950, onDone);
    } else if (type === 'butcher') {
      audio.metalScrape();
      audio.scream('butcher');
      vib([120, 40, 200, 50, 750]);
      at(300, () => setPhase(1));
      at(800, () => setPhase(2));
      at(2800, onDone);
    } else if (type === 'nurse') {
      audio.scream('nurse');
      audio.staticBurst(0.5);
      vib([100, 50, 100, 50, 100, 50, 500]);
      setPhase(1);
      at(2650, onDone);
    } else if (type === 'spider') {
      audio.scream('spider');
      vib([80, 40, 80, 40, 700]);
      at(1150, () => setPhase(1));
      at(2650, onDone);
    } else {
      audio.scream('long');
      vib([700, 60, 400]);
      at(420, () => setPhase(1));
      at(2650, onDone);
    }
    return () => timers.forEach(clearTimeout);
  }, [type, onDone]);

  return (
    <div className="absolute inset-0 z-50 bg-black overflow-hidden">
      {type === 'long' && (
        <div className={`absolute inset-0 ${phase ? 'shake' : ''}`}>
          <img src={img} className="js-long absolute inset-0 w-full h-full object-contain" alt="" />
          {phase === 1 && <div className="redflash absolute inset-0 bg-white" />}
          <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, transparent 28%, rgba(0,0,0,0.92) 100%)' }} />
          <StaticNoise opacity={0.14} />
        </div>
      )}

      {type === 'nurse' && (
        <div className="absolute inset-0 shake" style={{ animationDuration: '0.09s' }}>
          <img src={img} className="js-nurse-main absolute inset-0 w-full h-full object-contain" alt="" />
          <img src={img} className="js-nurse-r absolute inset-0 w-full h-full object-contain" alt="" />
          <img src={img} className="js-nurse-b absolute inset-0 w-full h-full object-contain" alt="" />
          <img src={img} className="slices absolute inset-0 w-full h-full object-contain opacity-80" alt="" />
          <div className="strobe absolute inset-0 bg-red-700/40 mix-blend-multiply" />
          <StaticNoise opacity={0.38} />
          <div className="absolute inset-0 flex items-end justify-center pb-[8vh] pointer-events-none">
            <div className="font-type text-red-500 text-[4vh] tracking-[0.6em] strobe">GÖZÜŇI AÝYRDYŇ</div>
          </div>
        </div>
      )}

      {type === 'spider' && (
        <div className={`absolute inset-0 ${phase ? 'shake' : ''}`}>
          <img src={img} className="js-spider absolute inset-0 w-full h-full object-contain" alt="" />
          <div className="absolute inset-0 bg-green-900/20 mix-blend-color" />
          {phase === 1 && (
            <>
              <div className="redflash absolute inset-0 bg-red-800" />
              {scratches.map((s, i) => (
                <div
                  key={i}
                  className="scratch absolute h-[1.5vh] rounded-full bg-gradient-to-r from-red-950 via-red-600 to-transparent"
                  style={{
                    top: `${s.top}%`,
                    left: `${s.left}%`,
                    width: `${s.width}%`,
                    transform: `rotate(${s.rot}deg)`,
                    animationDelay: `${i * 0.04}s`,
                    boxShadow: '0 0 12px rgba(150,0,0,0.9)',
                  }}
                />
              ))}
            </>
          )}
          <StaticNoise opacity={0.16} />
        </div>
      )}

      {type === 'doctor' && (
        <div className={`absolute inset-0 ${phase ? 'shake' : ''}`}>
          <div className="eyesvanish absolute inset-0">
            {doctorEyes.map((e, i) => (
              <div key={i} className="absolute flex" style={{ top: `${e.top}%`, left: `${e.left}%`, gap: e.size * 0.8 }}>
                {[0, 1].map((k) => (
                  <span
                    key={k}
                    className="eyeopen block rounded-full"
                    style={{
                      width: e.size,
                      height: e.size * 0.55,
                      background: '#ffd000',
                      boxShadow: `0 0 ${e.size * 2}px #ffb000, 0 0 ${e.size * 4}px #ff8000`,
                      animationDelay: `${e.delay}s`,
                    }}
                  />
                ))}
              </div>
            ))}
          </div>
          <img src={img} className="js-doctor absolute inset-0 w-full h-full object-contain" alt="" />
          {phase === 1 && <div className="redflash absolute inset-0 bg-red-600" />}
          <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, transparent 35%, rgba(60,0,0,0.85) 100%)' }} />
          <StaticNoise opacity={phase ? 0.14 : 0.05} />
        </div>
      )}

      {type === 'butcher' && (
        <div className={`absolute inset-0 ${phase ? 'shake' : ''}`} style={{ animationDuration: '0.1s' }}>
          <img src={img} className="js-butcher absolute inset-0 w-full h-full object-contain" alt="" />
          {/* icy cold morgue flash then crimson blood slash */}
          {phase === 1 && <div className="redflash absolute inset-0 bg-cyan-300/70" />}
          {phase >= 2 && (
            <>
              <div className="redflash absolute inset-0 bg-red-700/80" />
              <div
                className="hookslash absolute top-[45%] left-[-10%] w-[125%] h-[2.4vh] rounded-full bg-gradient-to-r from-red-950 via-red-500 to-cyan-200"
                style={{ boxShadow: '0 0 24px #ff0000, 0 0 40px #22e6ff' }}
              />
              <div
                className="hookslash absolute top-[55%] left-[-10%] w-[125%] h-[1.4vh] rounded-full bg-gradient-to-r from-transparent via-red-700 to-red-950"
                style={{ animationDelay: '0.07s', boxShadow: '0 0 18px #990000' }}
              />
            </>
          )}
          <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, transparent 28%, rgba(4,24,42,0.92) 100%)' }} />
          <StaticNoise opacity={0.22} />
          <div className="absolute inset-0 flex items-end justify-center pb-[7vh] pointer-events-none">
            <div className="font-type text-cyan-300 text-[4vh] tracking-[0.55em] strobe" style={{ textShadow: '0 0 14px #00e5ff' }}>
              MORGDA GALARSÝŇ
            </div>
          </div>
        </div>
      )}

      <div className="scanlines opacity-60" />
    </div>
  );
}
