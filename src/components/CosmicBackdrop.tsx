import { memo, useEffect, useRef } from 'react';

interface Star {
  x: number;
  y: number;
  r: number;
  alpha: number;
  twinkleSpeed: number;
  phase: number;
  tint: string;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  length: number;
}

export const CosmicBackdrop = memo(function CosmicBackdrop({ showMandala = true }: { showMandala?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let stars: Star[] = [];
    let meteors: ShootingStar[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const isMobile = width < 768;
      const densityDivisor = isMobile ? 28000 : 22000;
      const maxStars = isMobile ? 18 : 45;
      const count = Math.min(maxStars, Math.max(10, Math.floor((width * height) / densityDivisor)));
      const tints = ['#FFFFFF', '#F9E8B0', '#DDD6FE', '#E2E8F0'];
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.35 + 0.3,
        alpha: Math.random() * 0.55 + 0.2,
        twinkleSpeed: Math.random() * 0.015 + 0.005,
        phase: Math.random() * Math.PI * 2,
        tint: tints[Math.floor(Math.random() * tints.length)],
      }));
    };

    const spawnMeteor = () => {
      const startX = Math.random() * width * 0.85;
      const startY = Math.random() * height * 0.38;
      const angle = Math.PI / 5 + Math.random() * 0.25;
      const speed = 7 + Math.random() * 4;
      meteors.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: 46 + Math.random() * 24,
        length: 70 + Math.random() * 55,
      });
    };

    resize();
    window.addEventListener('resize', resize);

    let tick = 0;
    let isHidden = document.hidden;

    const render = () => {
      if (isHidden) {
        rafId = 0;
        return;
      }
      tick += 1;
      ctx.clearRect(0, 0, width, height);

      // Draw stars
      for (const s of stars) {
        const a = prefersReduced
          ? s.alpha
          : s.alpha + Math.sin(tick * s.twinkleSpeed + s.phase) * 0.22;
        ctx.globalAlpha = Math.max(0.08, Math.min(0.92, a));
        ctx.fillStyle = s.tint;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rare shooting stars (throttled further on mobile)
      const meteorInterval = width < 768 ? 360 : 210;
      if (!prefersReduced && tick % meteorInterval === 0 && meteors.length < 2) {
        spawnMeteor();
      }

      ctx.globalAlpha = 1;
      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        m.life += 1;
        m.x += m.vx;
        m.y += m.vy;
        const progress = m.life / m.maxLife;
        const opacity = progress < 0.2 ? progress * 5 : (1 - progress) * 1.1;
        const tailX = m.x - (m.vx / Math.hypot(m.vx, m.vy)) * m.length;
        const tailY = m.y - (m.vy / Math.hypot(m.vx, m.vy)) * m.length;

        const grad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
        grad.addColorStop(0, `rgba(249, 232, 176, ${Math.max(0, opacity * 0.85)})`);
        grad.addColorStop(0.5, `rgba(167, 139, 250, ${Math.max(0, opacity * 0.35)})`);
        grad.addColorStop(1, 'rgba(5, 6, 15, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();

        if (m.life >= m.maxLife) {
          meteors.splice(i, 1);
        }
      }

      if (!prefersReduced && !isHidden) {
        rafId = requestAnimationFrame(render);
      } else {
        rafId = 0;
      }
    };

    const handleVisibility = () => {
      isHidden = document.hidden;
      if (isHidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!isHidden && !prefersReduced && !rafId) {
        rafId = requestAnimationFrame(render);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    render();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {/* Deep obsidian to midnight cosmos base */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at 50% -10%, rgba(109, 40, 217, 0.20) 0%, rgba(11, 16, 38, 0.65) 45%, #05060F 100%)',
        }}
      />
      <div
        className="absolute -bottom-32 -right-32 h-[520px] w-[520px] rounded-full opacity-20 blur-[120px]"
        style={{ background: 'radial-gradient(circle, #6D28D9 0%, transparent 70%)' }}
      />
      <div
        className="absolute top-1/3 -left-40 h-[440px] w-[440px] rounded-full opacity-12 blur-[120px]"
        style={{ background: 'radial-gradient(circle, #E5C158 0%, transparent 70%)' }}
      />

      {/* Slowly rotating geometric Navagraha Orbital Mandala */}
      {showMandala && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.08]">
          <svg
            width="860"
            height="860"
            viewBox="0 0 860 860"
            className="animate-[spin_180s_linear_infinite]"
            fill="none"
          >
            <circle cx="430" cy="430" r="410" stroke="#E5C158" strokeWidth="0.7" />
            <circle cx="430" cy="430" r="360" stroke="#E5C158" strokeWidth="0.5" strokeDasharray="3 8" />
            <circle cx="430" cy="430" r="300" stroke="#A78BFA" strokeWidth="0.6" />
            <circle cx="430" cy="430" r="240" stroke="#E5C158" strokeWidth="0.5" />
            <circle cx="430" cy="430" r="175" stroke="#E5C158" strokeWidth="0.7" strokeDasharray="2 6" />
            <circle cx="430" cy="430" r="110" stroke="#A78BFA" strokeWidth="0.6" />
            {Array.from({ length: 12 }).map((_, i) => {
              const ang = (i * 30 * Math.PI) / 180;
              const x1 = 430 + Math.cos(ang) * 110;
              const y1 = 430 + Math.sin(ang) * 110;
              const x2 = 430 + Math.cos(ang) * 410;
              const y2 = 430 + Math.sin(ang) * 410;
              return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#E5C158" strokeWidth="0.4" />;
            })}
            {Array.from({ length: 9 }).map((_, i) => {
              const ang = (i * 40 * Math.PI) / 180;
              const r = 175 + (i % 3) * 62;
              return (
                <circle
                  key={`p-${i}`}
                  cx={430 + Math.cos(ang) * r}
                  cy={430 + Math.sin(ang) * r}
                  r={4 + (i % 2) * 2}
                  fill="#E5C158"
                />
              );
            })}
          </svg>
        </div>
      )}

      {/* Animated deep-space starfield */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
});
