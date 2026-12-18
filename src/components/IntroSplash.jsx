import React, { useCallback, useEffect, useRef, useState } from 'react';

const INTRO_SEEN_KEY = 'nyaya_intro_seen';

function shouldShowIntroOnMount() {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return false;
    }
    return sessionStorage.getItem(INTRO_SEEN_KEY) !== '1';
  } catch {
    return false;
  }
}

function markIntroSeen() {
  try {
    sessionStorage.setItem(INTRO_SEEN_KEY, '1');
  } catch {
    void 0;
  }
}

function GoldenScalesIcon() {
  return (
    <svg
      viewBox="0 0 64 64"
      className="h-9 w-9 sm:h-14 sm:w-14 md:h-16 md:w-16 shrink-0"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="nyayaGoldGrad" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF3C7" />
          <stop offset="35%" stopColor="#FBBF24" />
          <stop offset="72%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#FDE68A" />
        </linearGradient>
      </defs>
      <path
        d="M32 9V51"
        stroke="url(#nyayaGoldGrad)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="32" cy="9" r="3.2" fill="url(#nyayaGoldGrad)" />
      <path
        d="M14 19H50"
        stroke="url(#nyayaGoldGrad)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M21 52H43M25 48H39"
        stroke="url(#nyayaGoldGrad)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M15 20L9.5 34.5M15 20L20.5 34.5"
        stroke="url(#nyayaGoldGrad)"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M8 34.5C9.4 40 20.6 40 22 34.5H8Z"
        fill="url(#nyayaGoldGrad)"
        fillOpacity="0.9"
      />
      <path
        d="M49 20L43.5 34.5M49 20L54.5 34.5"
        stroke="url(#nyayaGoldGrad)"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M42 34.5C43.4 40 54.6 40 56 34.5H42Z"
        fill="url(#nyayaGoldGrad)"
        fillOpacity="0.9"
      />
    </svg>
  );
}

export default function IntroSplash() {
  const [visible, setVisible] = useState(shouldShowIntroOnMount);
  const [isExiting, setIsExiting] = useState(false);
  const canvasRef = useRef(null);
  const exitStartedRef = useRef(false);
  const unmountTimerRef = useRef(null);

  const dismiss = useCallback(() => {
    if (exitStartedRef.current) return;
    exitStartedRef.current = true;
    markIntroSeen();
    setIsExiting(true);
    unmountTimerRef.current = setTimeout(() => {
      setVisible(false);
    }, 460);
  }, []);

  useEffect(() => {
    if (!visible) return undefined;

    const seenTimer = setTimeout(() => {
      markIntroSeen();
    }, 120);

    const fadeTimer = setTimeout(() => {
      dismiss();
    }, 2750);

    const safetyTimer = setTimeout(() => {
      markIntroSeen();
      setVisible(false);
    }, 4000);

    return () => {
      clearTimeout(seenTimer);
      clearTimeout(fadeTimer);
      clearTimeout(safetyTimer);
      if (unmountTimerRef.current) {
        clearTimeout(unmountTimerRef.current);
      }
    };
  }, [visible, dismiss]);

  useEffect(() => {
    if (!visible) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = 0;
    let height = 0;
    let rafId = 0;

    const setupSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    setupSize();

    const particles = Array.from({ length: 30 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.9 + Math.random() * 1.9,
      vx: (Math.random() - 0.5) * 0.28,
      vy: -(0.14 + Math.random() * 0.34),
      alpha: 0.22 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
    }));

    const renderFrame = (now) => {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -8) p.y = height + 8;
        if (p.x < -8) p.x = width + 8;
        if (p.x > width + 8) p.x = -8;

        const twinkle = 0.65 + 0.35 * Math.sin(now * 0.002 + p.phase);
        const opacity = p.alpha * twinkle;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(253, 224, 71, ${opacity.toFixed(3)})`;
        ctx.fill();
      }
      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    window.addEventListener('resize', setupSize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', setupSize);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      role="presentation"
      onClick={dismiss}
      style={{
        background: 'radial-gradient(circle at 50% 42%, #0c1426 0%, #04060d 55%, #000000 100%)',
      }}
      className={`no-print fixed inset-0 z-[9999] h-[100dvh] w-screen overflow-hidden flex items-center justify-center select-none cursor-pointer transition-all duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isExiting ? 'scale-[1.03] opacity-0 pointer-events-none' : 'scale-100 opacity-100'
      }`}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      <div
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(circle, rgba(251, 191, 36, 0.22) 0%, rgba(234, 88, 12, 0.09) 42%, rgba(0, 0, 0, 0) 72%)',
        }}
        className="intro-aura pointer-events-none absolute left-1/2 top-[44%] h-72 w-72 sm:h-96 sm:w-96 rounded-full"
      />

      <div className="relative z-10 px-6 max-w-2xl text-center">
        <div
          dir="ltr"
          className="relative inline-flex items-center justify-center gap-2 sm:gap-4 overflow-hidden py-1"
        >
          <span
            aria-hidden="true"
            style={{
              background:
                'linear-gradient(110deg, transparent 15%, rgba(255, 255, 255, 0.28) 46%, rgba(253, 230, 138, 0.42) 52%, transparent 85%)',
            }}
            className="intro-light-sweep pointer-events-none absolute inset-y-0 left-0 w-24 sm:w-32 mix-blend-screen"
          />

          <span
            style={{
              fontFamily: 'Georgia, "Times New Roman", "Noto Serif", serif',
              background: 'linear-gradient(135deg, #FEF08A 0%, #F59E0B 48%, #EA580C 100%)',
              backgroundClip: 'text',
              WebkitBackgroundClip: 'text',
              color: 'transparent',
              WebkitTextFillColor: 'transparent',
            }}
            className="intro-word-left font-extrabold tracking-tight text-4xl sm:text-6xl md:text-7xl leading-none"
          >
            Nyaya
          </span>

          <span className="intro-scales inline-flex items-center justify-center">
            <GoldenScalesIcon />
          </span>

          <span
            style={{
              fontFamily: 'Georgia, "Times New Roman", "Noto Serif", serif',
              background: 'linear-gradient(135deg, #FFFFFF 0%, #E2E8F0 55%, #A7F3D0 100%)',
              backgroundClip: 'text',
              WebkitBackgroundClip: 'text',
              color: 'transparent',
              WebkitTextFillColor: 'transparent',
            }}
            className="intro-word-right font-extrabold tracking-tight text-4xl sm:text-6xl md:text-7xl leading-none"
          >
            Assist
          </span>
        </div>

        <div
          aria-hidden="true"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, #FF9933 18%, #FFFFFF 50%, #10B981 82%, transparent 100%)',
            boxShadow: '0 0 14px rgba(255, 255, 255, 0.35), 0 0 8px rgba(251, 146, 60, 0.3)',
          }}
          className="intro-beam mx-auto mt-4 sm:mt-5 h-[2px] w-48 sm:w-72 rounded-full"
        />

        <p className="intro-subtitle italic font-medium tracking-wide text-lg sm:text-2xl text-amber-200/90 mt-3">
          Your Legal Guide
        </p>

        <p className="intro-footer text-[11px] sm:text-xs tracking-[0.2em] uppercase text-white/45 mt-8">
          Bharatiya Nyaya Sanhita • BNSS 2023
        </p>
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          dismiss();
        }}
        className="absolute bottom-5 right-5 sm:bottom-7 sm:right-8 z-20 px-3 py-1.5 text-xs font-medium text-white/50 hover:text-white/90 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70 rounded-lg"
      >
        Skip →
      </button>
    </div>
  );
}
