import { useEffect, useRef, useCallback } from 'react';
import { useTheme } from '../lib/theme-context';

interface Particle {
  x: number; y: number;
  vx: number; vy: number;
  life: number; maxLife: number;
  size: number;
  r: number; g: number; b: number;
}

export default function ParticleField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const mouseRef = useRef({ x: -100, y: -100 });
  const frameRef = useRef(0);
  const { mode, particlesEnabled, accent } = useTheme();

  // Parse accent RGB
  const accentRGB = useRef({ r: 6, g: 182, b: 212 });
  useEffect(() => {
    const el = document.documentElement;
    const raw = el.style.getPropertyValue('--accent-rgb') || '6,182,212';
    const [r, g, b] = raw.split(',').map(Number);
    accentRGB.current = { r, g, b };
  }, [accent]);

  const resize = useCallback(() => {
    const c = canvasRef.current;
    if (!c) return;
    c.width = window.innerWidth;
    c.height = window.innerHeight;
  }, []);

  useEffect(() => {
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [resize]);

  useEffect(() => {
    const h = (e: MouseEvent) => { mouseRef.current = { x: e.clientX, y: e.clientY }; };
    window.addEventListener('mousemove', h);
    return () => window.removeEventListener('mousemove', h);
  }, []);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    if (!particlesEnabled) { ctx.clearRect(0, 0, c.width, c.height); return; }

    let running = true;
    const isDark = mode === 'dark';

    const animate = () => {
      if (!running) return;
      frameRef.current = requestAnimationFrame(animate);

      const w = c.width, h = c.height;
      const mx = mouseRef.current.x, my = mouseRef.current.y;

      ctx.fillStyle = isDark ? 'rgba(5,5,5,0.10)' : 'rgba(250,250,250,0.10)';
      ctx.fillRect(0, 0, w, h);

      if (mx > 0 && my > 0 && Math.random() > 0.55) {
        const { r, g, b } = accentRGB.current;
        particlesRef.current.push({
          x: mx + (Math.random() - 0.5) * 40,
          y: my + (Math.random() - 0.5) * 40,
          vx: (Math.random() - 0.5) * 1.5,
          vy: (Math.random() - 0.5) * 1.5,
          life: 0, maxLife: 40 + Math.random() * 80,
          size: 1 + Math.random() * 3,
          r, g, b,
        });
      }

      const ps = particlesRef.current;
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        p.x += p.vx; p.y += p.vy; p.life++;
        if (p.life >= p.maxLife || p.x < -30 || p.x > w + 30 || p.y < -30 || p.y > h + 30) {
          ps.splice(i, 1); continue;
        }
        const alpha = 1 - p.life / p.maxLife;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.r},${p.g},${p.b},${alpha * 0.6})`;
        ctx.fill();
        // glow
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 3, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.r},${p.g},${p.b},${alpha * 0.1})`;
        ctx.fill();
      }
      if (ps.length > 100) ps.splice(0, ps.length - 100);
    };

    animate();
    return () => { running = false; cancelAnimationFrame(frameRef.current); };
  }, [mode, particlesEnabled, accent]);

  return <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none" style={{ zIndex: 0 }} />;
}
