import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Bus, ChevronRight, Compass, MapPin, Shield } from 'lucide-react';
import { BusCoachArtwork } from './BusCoachArtwork';
import { BUS_LIVERIES } from '../game/constants';

const LOADING_STAGES = [
  'Initializing Tamil Nadu 5×5 State Highway & Mountain Grid...',
  'Sculpting Nilgiri, Valparai & Kodaikanal Ghat Hairpins...',
  'Spawning 23 Bus Terminals (Chennai CMBT to Kanyakumari)...',
  'Calibrating Ashok Leyland 6-Speed Gearbox, Air Brakes & Cockpit...',
  'Deploying TNSTC / SETC Fleet, FASTag Tolls & AI Traffic...',
  'Ready for Departure — Have a Safe Journey!',
];

const DRIVER_TIPS = [
  'Always follow Left-Hand Traffic (LHT). Stay in your left kerb lane on highways and hairpin bends.',
  'Use [G] and [F] (or on-screen Gear +/-) with Clutch to climb steep Ooty, Valparai, and Kodaikanal ghats.',
  'Engage Parking Brake before opening doors at passenger stops to board riders and issue tickets.',
  'Refuel Diesel at Bharat Petroleum or IndianOil highway bunks before crossing to Kanyakumari.',
  'Drag anywhere on the driving viewport to look around, and pick from 8 cameras including Cockpit & Dashboard View.',
  'Test Sunny, Cloudy, Hill Fog, and Monsoon Rain anytime to experience real wet-grip physics.',
];

export function IntroSequence({ onComplete }: { onComplete: () => void }) {
  const [countdown, setCountdown] = useState(5);

  useEffect(() => {
    const startMs = performance.now();
    const interval = window.setInterval(() => {
      const elapsedSec = (performance.now() - startMs) / 1000;
      const rem = Math.max(0, Math.ceil(5 - elapsedSec));
      setCountdown(rem);
      if (elapsedSec >= 5) {
        window.clearInterval(interval);
        onComplete();
      }
    }, 100);
    return () => window.clearInterval(interval);
  }, [onComplete]);

  return (
    <div className="fixed inset-0 h-[100dvh] z-50 bg-[#101318] text-[#F8FAFC] flex flex-col items-center justify-between overflow-hidden safe-area-screen lg:py-6 lg:px-8 select-none">
      {/* Electric Blue & Cyan Spotlight over Deep Charcoal */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 34%, rgba(22, 139, 255, 0.18), rgba(27, 34, 44, 0.80) 48%, rgba(16, 19, 24, 0.99) 82%)',
        }}
      />

      <div className="flex-1 flex items-center justify-center w-full min-h-0 relative z-10">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.65, ease: 'easeOut' }}
          className="flex flex-col items-center text-center max-w-3xl"
        >
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12, duration: 0.45 }}
            className="flex items-center gap-3 mb-2 lg:mb-5"
          >
            <div className="px-2.5 py-0.5 lg:px-3 lg:py-1 rounded-lg bg-gradient-to-r from-[#168BFF] to-[#00D4E8] text-white font-mono font-black text-xs lg:text-sm tracking-widest shadow-md">
              TN
            </div>
            <div className="h-4 w-px bg-[#CBD5E1]/25" />
            <div className="flex items-center gap-2 text-[11px] lg:text-xs uppercase tracking-[0.22em] text-[#00D4E8] font-semibold">
              <Compass className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#168BFF]" />
              <span>TNSTC · SETC · Regional Fleet</span>
            </div>
          </motion.div>

          <motion.div
            initial={{ scale: 0.88, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="w-12 h-12 short:w-10 short:h-10 lg:w-20 lg:h-20 rounded-2xl sim-card border-[#168BFF]/45 flex items-center justify-center mb-2 lg:mb-5 shadow-2xl"
          >
            <Bus className="w-6 h-6 short:w-5 short:h-5 lg:w-10 lg:h-10 text-[#00D4E8]" />
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35, duration: 0.55 }}
            className="font-heading text-3xl short:text-3xl sm:text-5xl lg:text-7xl font-bold tracking-wider text-[#F8FAFC] uppercase leading-none"
          >
            Tamil Nadu
            <span className="block mt-0.5 text-transparent bg-clip-text bg-gradient-to-r from-[#CBD5E1] via-[#168BFF] to-[#00D4E8]">
              Bus Simulator
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.65, duration: 0.5 }}
            className="mt-1.5 lg:mt-3 text-xs lg:text-base text-[#CBD5E1] font-medium tracking-wide"
          >
            தமிழ்நாடு பேருந்து சிமுலேட்டர் · Highways, Ghats &amp; Coast
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.9, duration: 0.45 }}
            className="mt-2.5 lg:mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] lg:text-xs text-[#CBD5E1]"
          >
            {['Coimbatore', 'Chennai CMBT', 'Ooty Ghats', 'Valparai', 'Kodaikanal', 'Madurai', 'Kanyakumari'].map(
              (hub, idx) => (
                <span key={hub} className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[#00D4E8]" />
                  <span>{hub}</span>
                  {idx < 6 && <span className="text-[#94A3B8]/60 ml-1 hidden lg:inline">·</span>}
                </span>
              )
            )}
          </motion.div>
        </motion.div>
      </div>

      {/* Bottom 5s Progress Sweep & Skip */}
      <div className="w-full max-w-xl mx-auto flex items-center justify-between gap-4 z-10 pt-2 shrink-0">
        <div className="flex-1">
          <div className="flex items-center justify-between text-[11px] font-mono text-[#94A3B8] mb-1">
            <span>STARTING SIMULATION ENGINE</span>
            <span className="tabular-nums text-[#00D4E8] font-bold">{countdown}s</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 5, ease: 'linear' }}
              style={{ transformOrigin: 'left' }}
              className="h-full w-full bg-gradient-to-r from-[#168BFF] via-[#0EA5E9] to-[#00D4E8]"
            />
          </div>
        </div>
        <button
          onClick={onComplete}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl sim-card hover:border-[#00D4E8]/50 text-xs font-bold text-[#F8FAFC] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          Skip
          <ChevronRight className="w-3.5 h-3.5 text-[#00D4E8]" />
        </button>
      </div>
    </div>
  );
}

export function LoadingScreen({
  onLoaded,
  externalProgress,
  statusLabel,
  routeSummary,
}: {
  onLoaded: () => void;
  externalProgress?: number;
  statusLabel?: string;
  routeSummary?: {
    code: string;
    title: string;
    subtitle?: string;
  };
}) {
  const [percent, setPercent] = useState(0);
  const [tipIndex] = useState(() => Math.floor(Math.random() * DRIVER_TIPS.length));
  const externalRef = useRef<number | undefined>(externalProgress);
  externalRef.current = externalProgress;
  const showcaseCoach = BUS_LIVERIES[2] || BUS_LIVERIES[0];

  useEffect(() => {
    const start = performance.now();
    const minDuration = 1600;
    let raf = 0;
    let finished = false;
    let finishTimer: number | undefined;

    const step = (now: number) => {
      const elapsed = now - start;
      const timerPct = Math.min(100, (elapsed / minDuration) * 100);
      const ext = externalRef.current;
      const blended =
        ext === undefined
          ? timerPct
          : ext >= 100
            ? timerPct
            : Math.min(timerPct, Math.max(12, ext * 0.96));
      const pct = Math.min(100, Math.round(blended));
      setPercent(pct);

      const preloadDone = ext === undefined || ext >= 100;
      if (pct < 100 || !preloadDone) {
        raf = requestAnimationFrame(step);
      } else if (!finished) {
        finished = true;
        finishTimer = window.setTimeout(onLoaded, 160);
      }
    };

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      if (finishTimer !== undefined) window.clearTimeout(finishTimer);
    };
  }, [onLoaded]);

  const stageIdx = Math.min(
    LOADING_STAGES.length - 1,
    Math.floor((percent / 100) * LOADING_STAGES.length)
  );

  return (
    <div className="fixed inset-0 h-[100dvh] z-50 bg-[#101318] text-[#F8FAFC] flex flex-col justify-between safe-area-screen lg:p-8 overflow-hidden select-none">
      {/* Electric Blue & Cyan Horizon Ambient */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 18%, rgba(22, 139, 255, 0.16), rgba(27, 34, 44, 0.74) 55%, rgba(16, 19, 24, 0.99) 92%)',
        }}
      />

      <header className="relative z-10 flex items-center justify-between border-b border-[#CBD5E1]/15 pb-2 lg:pb-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#168BFF] to-[#00D4E8] text-white font-mono font-black text-xs tracking-wider shadow">
            TN
          </div>
          <div>
            <h2 className="font-heading text-lg lg:text-2xl tracking-wide text-[#F8FAFC] leading-none">
              Tamil Nadu Bus Simulator
            </h2>
            <p className="text-[11px] lg:text-xs text-[#94A3B8]">Open-World Highway &amp; Western Ghats Sim</p>
          </div>
        </div>
        <div className="hidden lg:flex items-center gap-2 text-xs font-mono text-[#00D4E8]">
          <Shield className="w-3.5 h-3.5 text-[#168BFF]" />
          <span>REAL-TIME 3D PHYSICS &amp; GPS</span>
        </div>
      </header>

      <div className="relative z-10 my-auto max-w-3xl mx-auto w-full space-y-2.5 lg:space-y-4 py-1 lg:py-2">
        <div className="aaa-panel p-3.5 lg:p-5 rounded-2xl grid grid-cols-12 gap-3 lg:gap-5 items-center">
          <div className="col-span-12 sm:col-span-7 space-y-1.5 lg:space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#00D4E8] font-bold">
                {routeSummary ? `Dispatch ${routeSummary.code} · Driver Briefing` : 'Driver Briefing'}
              </span>
              <span className="text-[11px] font-mono text-[#94A3B8]">TIP #{tipIndex + 1}</span>
            </div>
            {routeSummary && (
              <div className="text-sm lg:text-base font-black text-[#F8FAFC] leading-tight truncate">
                {routeSummary.title}
                {routeSummary.subtitle && (
                  <span className="block text-[11px] font-medium text-[#CBD5E1] truncate">
                    {routeSummary.subtitle}
                  </span>
                )}
              </div>
            )}
            <p className="text-xs sm:text-sm lg:text-base text-[#CBD5E1] font-medium leading-relaxed">
              {DRIVER_TIPS[tipIndex]}
            </p>
          </div>

          <div className="hidden sm:flex sm:col-span-5 rounded-xl sim-card p-2.5 items-center justify-center">
            <BusCoachArtwork livery={showcaseCoach} compact className="max-w-[210px]" />
          </div>
        </div>

        <div className="aaa-panel rounded-2xl p-3 lg:p-4">
          <div className="flex items-center justify-between text-xs mb-1.5 gap-3">
            <span className="text-[#CBD5E1] font-semibold truncate">
              {statusLabel || LOADING_STAGES[stageIdx]}
            </span>
            <span className="font-mono font-black text-[#00D4E8] tabular-nums text-sm shrink-0">
              {percent}%
            </span>
          </div>
          <div className="h-2.5 sm:h-3 w-full rounded-full bg-[#101318] border border-white/10 overflow-hidden p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#168BFF] via-[#0EA5E9] to-[#00D4E8] transition-all duration-100"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      </div>

      <footer className="relative z-10 flex items-center justify-between gap-2 text-[11px] sm:text-xs text-[#94A3B8] border-t border-white/10 pt-2.5 shrink-0">
        <span>Left-Hand Traffic (India) · 23 Regional Terminals</span>
        <span className="font-mono text-[#CBD5E1]">TNSTC · SETC · PRIVATE COACHES</span>
      </footer>
    </div>
  );
}
