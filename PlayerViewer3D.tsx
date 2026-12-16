import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buildPlayerModel3D } from '../game/grabpack';

export default function PlayerViewer3D() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = hostRef.current!;
    const w = el.clientWidth || 360;
    const h = el.clientHeight || 420;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(w, h);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 30);
    camera.position.set(0, 1.32, 3.65);
    camera.lookAt(0, 0.96, 0);

    // Dramatic horror studio 3-point lighting
    scene.add(new THREE.AmbientLight(0x283444, 0.85));
    const key = new THREE.DirectionalLight(0xffe8cc, 1.55);
    key.position.set(1.5, 4.0, 3.2);
    scene.add(key);

    const rimBlue = new THREE.PointLight(0x2f8cff, 5.2, 8);
    rimBlue.position.set(-2.6, 1.8, -1.2);
    scene.add(rimBlue);

    const rimRed = new THREE.PointLight(0xff2a2a, 5.8, 8);
    rimRed.position.set(2.6, 1.6, -1.4);
    scene.add(rimRed);

    const backFill = new THREE.DirectionalLight(0xdde8ff, 0.7);
    backFill.position.set(0, 2.0, -3.5);
    scene.add(backFill);

    const player = buildPlayerModel3D();
    // Angle slightly so both the front tactical suit & side of the GrabPack show nicely
    let rotY = -0.45;
    let velY = 0;
    let dragging = false;
    let lastX = 0;
    let idleTimer = 0;
    player.group.rotation.y = rotY;
    scene.add(player.group);

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      velY = 0;
      idleTimer = 2.6;
      el.setPointerCapture?.(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      rotY += dx * 0.012;
      velY = dx * 0.012;
      idleTimer = 2.6;
    };
    const onUp = (e: PointerEvent) => {
      dragging = false;
      try {
        el.releasePointerCapture?.(e.pointerId);
      } catch {
        /* */
      }
    };

    const onResize = () => {
      const nw = el.clientWidth;
      const nh = el.clientHeight;
      if (!nw || !nh) return;
      renderer.setSize(nw, nh);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
    };

    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('resize', onResize);

    let raf = 0;
    let last = performance.now();
    let elapsed = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;

      if (!dragging) {
        if (Math.abs(velY) > 0.0005) {
          rotY += velY;
          velY *= 0.92;
        } else if (idleTimer > 0) {
          idleTimer -= dt;
        } else {
          // Gentle slow 360° showcase auto-rotation showing front, side & GrabPack backpack
          rotY += dt * 0.36;
        }
      }
      player.group.rotation.y = rotY;
      player.update(elapsed);
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('resize', onResize);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mt = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mt)) mt.forEach((x) => x.dispose());
        else mt?.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center">
      <div
        ref={hostRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        style={{ touchAction: 'none' }}
      />
      <div className="absolute bottom-[1.5vh] left-1/2 -translate-x-1/2 pointer-events-none font-type text-[1.6vh] tracking-[0.25em] text-red-300/85 bg-black/50 border border-red-900/50 rounded-full px-3.5 py-0.5 whitespace-nowrap shadow-[0_0_16px_rgba(255,0,0,0.25)]">
        ↻ 360° AÝLAP GÖR
      </div>
    </div>
  );
}
