import { isTeamEligible } from '../utils/teamEligibility';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LayoutGrid,
  Lock,
  LogIn,
  LogOut,
  Menu,
  Rows3,
  Shield,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { AppleModal } from '../components/AppleModal';
import { CosmicIncursionBurst } from '../components/CosmicIncursionBurst';
import { ScrubOrbHero } from '../components/ScrubOrbHero';
import { SpaceStarfieldCanvas } from '../components/SpaceStarfieldCanvas';
import { useEvaluation } from '../context/EvaluationContext';
import { formatScore } from '../utils/scoring';

const AVATAR_STYLES = [
  'bg-white/[0.05] text-white border-white/[0.22]',
  'bg-[#6366F1]/15 text-[#C7D2FE] border-[#6366F1]/40',
  'bg-white/[0.03] text-[#E4E4E7] border-white/[0.14]',
  'bg-[#4338CA]/20 text-[#A5B4FC] border-[#6366F1]/30',
];

const NAV_LINKS = [
  { href: '#rounds', id: 'rounds', label: 'Competition' },
  { href: '#event', id: 'event', label: 'Event' },
  { href: '#teams', id: 'teams', label: 'Teams' },
];

const EASE_EDITORIAL = [0.16, 1, 0.3, 1] as const;

const ROUND_SLIDE_VARIANTS = {
  enter: (dir: number) => ({
    opacity: 0,
    x: dir >= 0 ? 32 : -32,
  }),
  center: {
    opacity: 1,
    x: 0,
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir >= 0 ? -32 : 32,
  }),
};

const BRIEF_SLIDE_VARIANTS = {
  enter: (dir: number) => ({
    opacity: 0,
    y: dir >= 0 ? 16 : -16,
  }),
  center: {
    opacity: 1,
    y: 0,
  },
  exit: (dir: number) => ({
    opacity: 0,
    y: dir >= 0 ? -16 : 16,
  }),
};

function useCountdown(targetIso: string, endIso: string, activeRoundEndsIso?: string) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // When a round is actively running with a set target countdown
  if (activeRoundEndsIso) {
    const roundEndMs = Date.parse(activeRoundEndsIso);
    if (!Number.isNaN(roundEndMs)) {
      const diff = Math.max(0, roundEndMs - now);
      return {
        phase: diff > 0 ? ('round_live' as const) : ('round_ended' as const),
        isRoundActive: true,
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((diff / (1000 * 60)) % 60),
        seconds: Math.floor((diff / 1000) % 60),
        totalSeconds: Math.floor(diff / 1000),
      };
    }
  }

  const startMs = Date.parse(targetIso);
  const endMs = Date.parse(endIso);

  if (Number.isNaN(startMs)) {
    return {
      phase: 'upcoming' as const,
      isRoundActive: false,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      totalSeconds: 0,
    };
  }

  if (now < startMs) {
    const diff = Math.max(0, startMs - now);
    return {
      phase: 'upcoming' as const,
      isRoundActive: false,
      days: Math.floor(diff / (1000 * 60 * 60 * 24)),
      hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
      minutes: Math.floor((diff / (1000 * 60)) % 60),
      seconds: Math.floor((diff / 1000) % 60),
      totalSeconds: Math.floor(diff / 1000),
    };
  }

  if (!Number.isNaN(endMs) && now <= endMs) {
    const diff = Math.max(0, endMs - now);
    return {
      phase: 'live' as const,
      isRoundActive: false,
      days: Math.floor(diff / (1000 * 60 * 60 * 24)),
      hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
      minutes: Math.floor((diff / (1000 * 60)) % 60),
      seconds: Math.floor((diff / 1000) % 60),
      totalSeconds: Math.floor(diff / 1000),
    };
  }

  return {
    phase: 'ended' as const,
    isRoundActive: false,
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    totalSeconds: 0,
  };
}

function EditorialSection({
  id,
  className = '',
  children,
}: {
  id?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <motion.section
      id={id}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.section>
  );
}

export function LandingPageView() {
  const {
    publicConfig,
    publicTeams,
    publicTeamsLoading,
    publicTeamsError,
    signInWithGoogle,
    signInJudgeWithCredentials,
    signOutAccount,
    firebaseUser,
    authRole,
    authLoading,
    adminOnline,
    loginError,
    clearLoginError,
  } = useEvaluation();

  const shouldReduceMotion = useReducedMotion();

  // Section 01: Brief editorial intro reveal (preserved on refresh)
  const [introStep, setIntroStep] = useState<'dataverse' | 'agentops' | 'fading' | 'done'>(() => {
    if (typeof window === 'undefined') return 'done';
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'done'
      : 'dataverse';
  });

  useEffect(() => {
    if (introStep === 'done') return;
    const t1 = window.setTimeout(
      () => setIntroStep((prev) => (prev === 'done' ? 'done' : 'agentops')),
      680
    );
    const t2 = window.setTimeout(
      () => setIntroStep((prev) => (prev === 'done' ? 'done' : 'fading')),
      1420
    );
    const t3 = window.setTimeout(() => setIntroStep('done'), 1740);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, []);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

  // Interactive Carousel 01 — Competition Rounds
  const [activeRoundIndex, setActiveRoundIndex] = useState(0);
  const [roundDirection, setRoundDirection] = useState(1);

  // Interactive Carousel 02 — Event Briefing Highlights
  const [activeBriefIndex, setActiveBriefIndex] = useState(0);
  const [briefDirection, setBriefDirection] = useState(1);
  const [briefPaused, setBriefPaused] = useState(false);

  // Interactive Carousel 03 — Participating Teams Roster
  const [teamsViewMode, setTeamsViewMode] = useState<'carousel' | 'grid'>('carousel');
  const [teamScrollProgress, setTeamScrollProgress] = useState(0);
  const [canScrollPrevTeam, setCanScrollPrevTeam] = useState(false);
  const [canScrollNextTeam, setCanScrollNextTeam] = useState(false);
  const teamsTrackRef = useRef<HTMLDivElement | null>(null);
  const [countdownExpanded, setCountdownExpanded] = useState(false);

  // Global scroll progress and active section spy
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeSection, setActiveSection] = useState<'overview' | 'rounds' | 'event' | 'teams'>('overview');

  useEffect(() => {
    const handleScroll = () => {
      const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (totalHeight > 0) {
        setScrollProgress(Math.min(1, Math.max(0, window.scrollY / totalHeight)));
      }
      const sections = ['overview', 'rounds', 'event', 'teams'] as const;
      const scrollPos = window.scrollY + 240;
      for (let i = sections.length - 1; i >= 0; i--) {
        const el = document.getElementById(sections[i]);
        if (el && el.offsetTop <= scrollPos) {
          setActiveSection(sections[i]);
          break;
        }
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Judge plain credentials modal
  const [judgeModalOpen, setJudgeModalOpen] = useState(false);
  const [judgeUsername, setJudgeUsername] = useState('judge1');
  const [judgePassword, setJudgePassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [judgeSigningIn, setJudgeSigningIn] = useState(false);
  const [judgeModalError, setJudgeModalError] = useState<string | null>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const activePublicTeams = useMemo(
    () => publicTeams.filter(isTeamEligible),
    [publicTeams]
  );

  const activeRoundEndsIso =
    publicConfig.round1Status === 'in_progress' || publicConfig.round2Status === 'in_progress'
      ? publicConfig.activeRoundCountdownEndsAtIso
      : undefined;

  // Minutes the admin configured for the round currently running.
  const roundAllowanceMinutes =
    publicConfig.round2Status === 'in_progress'
      ? publicConfig.round2DurationMinutes || 45
      : publicConfig.round1DurationMinutes || 30;

  const countdown = useCountdown(
    publicConfig.eventStartIso,
    publicConfig.eventEndIso,
    activeRoundEndsIso
  );

  // Fire a cosmic burst exactly once when a live round timer reaches zero.
  const [burstKey, setBurstKey] = useState(0);
  const previousSecondsRef = useRef<number | null>(null);
  const previousRoundRef = useRef('');
  useEffect(() => {
    const roundId =
      publicConfig.round1Status === 'in_progress'
        ? 'round1'
        : publicConfig.round2Status === 'in_progress'
        ? 'round2'
        : '';
    if (!roundId || !countdown.isRoundActive) {
      previousSecondsRef.current = null;
      previousRoundRef.current = '';
      return;
    }
    const previousSeconds = previousSecondsRef.current;
    if (
      previousRoundRef.current === roundId &&
      previousSeconds !== null &&
      previousSeconds > 0 &&
      countdown.totalSeconds === 0
    ) {
      setBurstKey((key) => key + 1);
    }
    previousSecondsRef.current = countdown.totalSeconds;
    previousRoundRef.current = roundId;
  }, [
    countdown.totalSeconds,
    countdown.isRoundActive,
    publicConfig.round1Status,
    publicConfig.round2Status,
  ]);

  const eventStatus = useMemo(() => {
    if (publicConfig.finalResultsPublished) {
      return {
        label: 'FINAL RESULTS PUBLISHED',
        accentClass: 'text-[#30D158]',
      };
    }
    if (publicConfig.round2Status === 'in_progress') {
      const dur = publicConfig.round2DurationMinutes || 45;
      return {
        label: countdown.totalSeconds > 0
          ? `ROUND 02 LIVE · ${dur}M TIMER`
          : 'ROUND 02 LIVE · TIME CONCLUDED',
        accentClass: 'text-[#818CF8]',
      };
    }
    if (publicConfig.round2Status === 'completed') {
      return {
        label: 'ROUND 02 EVALUATION COMPLETED',
        accentClass: 'text-[#30D158]',
      };
    }
    if (publicConfig.round1Status === 'in_progress') {
      const dur = publicConfig.round1DurationMinutes || 30;
      return {
        label: countdown.totalSeconds > 0
          ? `ROUND 01 LIVE · ${dur}M TIMER`
          : 'ROUND 01 LIVE · TIME CONCLUDED',
        accentClass: 'text-[#818CF8]',
      };
    }
    if (publicConfig.round1Status === 'completed') {
      return {
        label: 'ROUND 01 COMPLETE · SHORTLISTING',
        accentClass: 'text-[#A5B4FC]',
      };
    }
    return {
      label: countdown.phase === 'live' ? 'EVENT LIVE NOW' : 'UPCOMING HACKATHON',
      accentClass: 'text-[#A5B4FC]',
    };
  }, [publicConfig, countdown.phase, countdown.totalSeconds]);

  const displayDate = publicConfig.dateLabel || '04 December 2026';
  const displayTime = publicConfig.timeLabel || '11:00 AM – 02:00 PM';
  const displayVenue = publicConfig.venue || 'Loyola College, Chennai';
  const displayTitle = publicConfig.eventTitle || 'DATAVERSE — AGENTOPS';

  const roundsData = useMemo(
    () => [
      {
        id: 'round-1',
        indexLabel: '01',
        code: 'ROUND 01',
        title: 'THINK-2-FLOW',
        marks: '50 MARKS',
        statusLabel:
          publicConfig.round1Status === 'completed'
            ? 'Completed'
            : publicConfig.round1Status === 'in_progress'
            ? 'Live Now'
            : 'Stage 01',
        summary:
          'Design the agent architecture and workflow logic for your drawn problem statement.',
        flow: ['Problem Draw', 'Workflow Graph', 'Jury Defense'],
        criteria: ['Understanding', 'Architecture', 'Logic', 'Feasibility', 'Clarity'],
      },
      {
        id: 'round-2',
        indexLabel: '02',
        code: 'ROUND 02',
        title: 'AGENTXEC',
        marks: '50 MARKS',
        statusLabel:
          publicConfig.round2Status === 'completed'
            ? 'Completed'
            : publicConfig.round2Status === 'in_progress'
            ? 'Live Now'
            : 'Stage 02',
        summary:
          'Build and demonstrate the working AI agent live to earn the final combined score.',
        flow: ['Code Sprint', 'Tool Orchestration', 'Live Demo'],
        criteria: ['Implementation', 'Orchestration', 'Execution', 'Demo', 'Innovation'],
      },
    ],
    [publicConfig.round1Status, publicConfig.round2Status]
  );

  const eventBriefSlides = useMemo(
    () => [
      {
        index: '01',
        tag: 'SCHEDULE & VENUE',
        headline: displayDate,
        subheadline: displayTime,
        detail: `${displayVenue} · Department of Data Science`,
        metrics: [
          { label: 'EVENT', value: displayTitle },
          { label: 'CAMPUS', value: displayVenue },
        ],
      },
      {
        index: '02',
        tag: 'TEAM FORMAT',
        headline: '1–3 Participants',
        subheadline: 'Per competing squad',
        detail:
          'Squads draw an unrevealed problem statement and progress from architecture design in Round 01 to live execution in Round 02.',
        metrics: [
          { label: 'ALLOCATION', value: 'Randomized Problem Draw' },
          { label: 'ROSTER', value: `${activePublicTeams.length} Active Teams` },
        ],
      },
      {
        index: '03',
        tag: 'SCORING & INTEGRITY',
        headline: '100 Total Marks',
        subheadline: 'Dual-stage evaluation',
        detail:
          'Round 01 THINK-2-FLOW (50) and Round 02 AGENTXEC (50) combine into audited standings published directly to the arena.',
        metrics: [
          { label: 'WEIGHTING', value: '50 + 50 Marks' },
          {
            label: 'STANDINGS',
            value: publicConfig.finalResultsPublished ? 'Published Live' : 'Jury Verified',
          },
        ],
      },
    ],
    [
      displayDate,
      displayTime,
      displayVenue,
      displayTitle,
      activePublicTeams.length,
      publicConfig.finalResultsPublished,
    ]
  );

  const selectRound = useCallback(
    (nextIndex: number) => {
      const normalized = (nextIndex + roundsData.length) % roundsData.length;
      if (normalized === activeRoundIndex) return;
      setRoundDirection(normalized > activeRoundIndex ? 1 : -1);
      setActiveRoundIndex(normalized);
    },
    [activeRoundIndex, roundsData.length]
  );

  const stepRound = useCallback(
    (delta: number) => {
      setRoundDirection(delta >= 0 ? 1 : -1);
      setActiveRoundIndex((prev) => (prev + delta + roundsData.length) % roundsData.length);
    },
    [roundsData.length]
  );

  const selectBrief = useCallback(
    (nextIndex: number) => {
      const normalized = (nextIndex + eventBriefSlides.length) % eventBriefSlides.length;
      if (normalized === activeBriefIndex) return;
      setBriefDirection(normalized > activeBriefIndex ? 1 : -1);
      setActiveBriefIndex(normalized);
    },
    [activeBriefIndex, eventBriefSlides.length]
  );

  const stepBrief = useCallback(
    (delta: number) => {
      setBriefDirection(delta >= 0 ? 1 : -1);
      setActiveBriefIndex(
        (prev) => (prev + delta + eventBriefSlides.length) % eventBriefSlides.length
      );
    },
    [eventBriefSlides.length]
  );

  // Auto-advance Event Briefing carousel when idle
  useEffect(() => {
    if (shouldReduceMotion || briefPaused) return;
    const timer = window.setInterval(() => {
      setBriefDirection(1);
      setActiveBriefIndex((prev) => (prev + 1) % eventBriefSlides.length);
    }, 6200);
    return () => window.clearInterval(timer);
  }, [shouldReduceMotion, briefPaused, eventBriefSlides.length]);

  const updateTeamTrackMetrics = useCallback(() => {
    const el = teamsTrackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanScrollPrevTeam(el.scrollLeft > 8);
    setCanScrollNextTeam(maxScroll - el.scrollLeft > 8);
    setTeamScrollProgress(maxScroll > 0 ? Math.min(1, Math.max(0, el.scrollLeft / maxScroll)) : 1);
  }, []);

  useEffect(() => {
    if (teamsViewMode !== 'carousel') return;
    const raf = window.requestAnimationFrame(updateTeamTrackMetrics);
    const onResize = () => updateTeamTrackMetrics();
    window.addEventListener('resize', onResize);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, [teamsViewMode, activePublicTeams.length, updateTeamTrackMetrics]);

  const scrollTeamsTrack = (direction: -1 | 1) => {
    const el = teamsTrackRef.current;
    if (!el) return;
    const step = Math.max(260, Math.round(el.clientWidth * 0.78));
    el.scrollBy({
      left: direction * step,
      behavior: shouldReduceMotion ? 'auto' : 'smooth',
    });
  };

  const handleCopyUid = () => {
    if (!firebaseUser?.uid) return;
    navigator.clipboard.writeText(firebaseUser.uid);
    setCopiedUid(true);
    window.setTimeout(() => setCopiedUid(false), 2000);
  };

  const openJudgeModal = () => {
    setMobileMenuOpen(false);
    setJudgeModalError(null);
    setJudgePassword('');
    setJudgeModalOpen(true);
  };

  const handleAdminSignIn = () => {
    setMobileMenuOpen(false);
    void signInWithGoogle('admin');
  };

  const handleJudgeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJudgeModalError(null);
    if (!adminOnline) {
      setJudgeModalError(
        'Judge login is locked until an Event Admin is currently logged in on a device.'
      );
      return;
    }
    if (!judgeUsername.trim() || !judgePassword) {
      setJudgeModalError('Enter both your judge username and password.');
      return;
    }
    setJudgeSigningIn(true);
    try {
      await signInJudgeWithCredentials(judgeUsername, judgePassword);
      setJudgeModalOpen(false);
    } catch (err) {
      setJudgeModalError(
        err instanceof Error ? err.message : 'Unable to sign in.'
      );
    } finally {
      setJudgeSigningIn(false);
    }
  };

  const activeRound = roundsData[activeRoundIndex];
  const activeBrief = eventBriefSlides[activeBriefIndex];

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen bg-[#000000] text-white flex flex-col selection:bg-white/20 selection:text-white overflow-x-clip">
        {/* Continuous Deep-Space Twinkling Starfield Across Entire Pure-Black Page */}
        <SpaceStarfieldCanvas className="fixed inset-0 z-0 w-full h-full opacity-95" />
        <CosmicIncursionBurst burstKey={burstKey} />

        {/* SECTION 01 — BRIEF EDITORIAL INTRO REVEAL (Preserved on Refresh) */}
        <AnimatePresence>
          {introStep !== 'done' && (
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 1 }}
              animate={{ opacity: introStep === 'fading' ? 0 : 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.36, ease: EASE_EDITORIAL }}
              className={`fixed inset-0 z-50 bg-[#000000] flex flex-col items-center justify-center px-6 ${
                introStep === 'fading' ? 'pointer-events-none' : ''
              }`}
            >
              <div className="relative h-14 flex items-center justify-center overflow-hidden">
                <AnimatePresence mode="wait">
                  {introStep === 'dataverse' ? (
                    <motion.span
                      key="dataverse"
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -14 }}
                      transition={{ duration: 0.36, ease: EASE_EDITORIAL }}
                      className="font-mono text-[14px] sm:text-[16px] tracking-[0.36em] text-white/60"
                    >
                      DATAVERSE
                    </motion.span>
                  ) : (
                    <motion.span
                      key="agentops"
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.4, ease: EASE_EDITORIAL }}
                      className="text-[28px] sm:text-[38px] font-light tracking-[0.18em] text-white"
                    >
                      AGENT<span className="text-[#818CF8]">OPS</span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
              <button
                type="button"
                onClick={() => setIntroStep('done')}
                className="mt-8 font-mono text-[11px] uppercase tracking-[0.16em] text-white/45 hover:text-white min-h-[44px] px-5 transition-colors"
              >
                Skip
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Global Glowing Scroll Progress Bar */}
        <div className="fixed top-0 left-0 right-0 h-[2.5px] z-50 pointer-events-none bg-white/[0.04]">
          <div
            className="h-full bg-gradient-to-r from-[#6366F1] via-[#818CF8] to-[#FFFFFF] shadow-[0_0_12px_rgba(129,140,248,0.9)] transition-all duration-75"
            style={{ width: `${(scrollProgress * 100).toFixed(1)}%` }}
          />
        </div>

        {/* Floating Right Scroll Navigation Rail */}
        <nav
          aria-label="Page scroll position"
          className="hidden xl:flex fixed right-5 top-1/2 -translate-y-1/2 z-40 flex-col items-center gap-3 bg-black/60 backdrop-blur-md border border-white/[0.10] p-2.5 rounded-full shadow-[0_0_30px_rgba(0,0,0,0.8)]"
        >
          {[
            { id: 'overview', label: '00 Overview' },
            { id: 'rounds', label: '01 Competition' },
            { id: 'event', label: '02 Event Details' },
            { id: 'teams', label: '03 Live Teams' },
          ].map((sec) => {
            const isActive = activeSection === sec.id;
            return (
              <a
                key={sec.id}
                href={`#${sec.id}`}
                title={sec.label}
                aria-label={`Scroll to ${sec.label}`}
                className="group relative flex items-center justify-center p-1"
              >
                <span
                  className={`block rounded-full transition-all duration-300 ${
                    isActive
                      ? 'w-2.5 h-2.5 bg-[#818CF8] shadow-[0_0_12px_#818CF8]'
                      : 'w-1.5 h-1.5 bg-white/25 group-hover:bg-white/70'
                  }`}
                />
                <span className="pointer-events-none absolute right-7 px-2.5 py-1 rounded-[4px] bg-black/95 border border-white/[0.14] text-[10.5px] font-mono text-white tracking-wider whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-200 shadow-xl">
                  {sec.label}
                </span>
              </a>
            );
          })}
        </nav>

        {/* SECTION 02 — STICKY MINIMAL NAVIGATION */}
        <header className="sticky top-0 z-30 h-[56px] lg:h-[64px] bg-black/75 backdrop-blur-md border-b border-white/[0.08]">
          <div className="w-full max-w-[1340px] mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
            <a
              href="#overview"
              className="font-mono text-[12px] sm:text-[13px] font-medium tracking-[0.12em] text-white whitespace-nowrap shrink-0"
            >
              DATAVERSE <span className="text-white/40">/</span>{' '}
              <span className="text-[#A5B4FC]">AGENTOPS</span>
            </a>

            <nav
              aria-label="Primary sections"
              className="hidden md:flex items-center gap-6 lg:gap-8 text-[13px] font-medium"
            >
              {NAV_LINKS.map((item) => {
                const isCurrent = activeSection === item.id;
                return (
                  <a
                    key={item.href}
                    href={item.href}
                    className={`py-1.5 transition-all duration-200 whitespace-nowrap shrink-0 relative ${
                      isCurrent
                        ? 'text-white font-medium'
                        : 'text-white/60 hover:text-white'
                    }`}
                  >
                    {item.label}
                    {isCurrent && (
                      <motion.span
                        layoutId="nav-active-glow"
                        className="absolute -bottom-[1px] left-0 right-0 h-[2px] bg-[#818CF8] shadow-[0_0_8px_#818CF8]"
                      />
                    )}
                  </a>
                );
              })}
            </nav>

            <div className="hidden md:flex items-center gap-2.5 shrink-0">
              {firebaseUser && authRole === 'unauthorized' ? (
                <button
                  type="button"
                  onClick={signOutAccount}
                  className="inline-flex items-center gap-1.5 min-h-9 px-3.5 border border-white/[0.16] bg-white/[0.03] hover:border-white/[0.35] text-[12.5px] font-medium text-white rounded-[4px] whitespace-nowrap shrink-0 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={openJudgeModal}
                    className="inline-flex items-center gap-1.5 min-h-9 px-3.5 border border-white/[0.16] hover:border-white/[0.35] bg-transparent text-[12.5px] font-medium text-white rounded-[4px] whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-[#A5B4FC]" aria-hidden="true" />
                    <span>Judge Login</span>
                  </button>
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={handleAdminSignIn}
                    className="inline-flex items-center gap-1.5 min-h-9 px-3.5 bg-white text-black hover:bg-white/90 text-[12.5px] font-medium rounded-[4px] whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
                  >
                    <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Admin Login</span>
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="md:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] -mr-2 text-white hover:text-[#A5B4FC] transition-colors"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Mobile Compact Menu Drawer */}
          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
                className="md:hidden border-b border-white/[0.10] bg-black/95 backdrop-blur-xl px-4 py-4 flex flex-col gap-2"
              >
                <nav aria-label="Mobile sections" className="flex flex-col divide-y divide-white/[0.06]">
                  {NAV_LINKS.map((item) => (
                    <a
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="min-h-[44px] flex items-center justify-between text-[14px] font-medium text-white/70 hover:text-white transition-colors"
                    >
                      <span>{item.label}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-white/45" aria-hidden="true" />
                    </a>
                  ))}
                </nav>

                <div className="pt-3 border-t border-white/[0.10] grid grid-cols-2 gap-2.5">
                  {firebaseUser && authRole === 'unauthorized' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        void signOutAccount();
                      }}
                      className="col-span-2 min-h-[44px] px-4 border border-white/[0.18] bg-white/[0.04] text-[13px] font-medium text-white rounded-[4px] flex items-center justify-center gap-2"
                    >
                      <LogOut className="w-4 h-4" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={authLoading}
                        onClick={openJudgeModal}
                        className="min-h-[44px] px-3 border border-white/[0.18] bg-black text-[13px] font-medium text-white rounded-[4px] flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-[#A5B4FC]" aria-hidden="true" />
                        <span>Judge Login</span>
                      </button>
                      <button
                        type="button"
                        disabled={authLoading}
                        onClick={handleAdminSignIn}
                        className="min-h-[44px] px-3 bg-white text-black hover:bg-white/90 text-[13px] font-medium rounded-[4px] flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                      >
                        <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Admin Login</span>
                      </button>
                    </>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </header>

        <main className="relative z-10 flex-1 w-full">
          {/* Unauthorized / Access Error Banner (preserved for existing auth UX) */}
          {(loginError || (firebaseUser && authRole === 'unauthorized')) && (
            <div className="w-full max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8 pt-6">
              <section
                role="alert"
                className="border border-white/[0.18] bg-black/80 backdrop-blur-md p-5 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="flex flex-col gap-1">
                      <h2 className="text-[15px] font-semibold text-white">
                        Account Access Pending
                      </h2>
                      <p className="text-[13.5px] text-white/65 leading-relaxed">
                        {loginError ||
                          `Signed in as ${firebaseUser?.email}. This account is not currently assigned to an Admin or active Judge seat.`}
                      </p>
                    </div>
                  </div>
                  {loginError && (
                    <button
                      type="button"
                      onClick={clearLoginError}
                      className="text-[12.5px] font-medium text-white/65 hover:text-white whitespace-nowrap"
                    >
                      Dismiss
                    </button>
                  )}
                </div>

                {firebaseUser && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
                    <div className="flex flex-wrap items-center gap-2 text-[12px] text-white/65">
                      <span>Account UID:</span>
                      <code className="font-mono text-white bg-black border border-white/[0.12] px-2 py-0.5">
                        {firebaseUser.uid}
                      </code>
                      <button
                        type="button"
                        onClick={handleCopyUid}
                        className="inline-flex items-center gap-1 text-[#A5B4FC] hover:text-white"
                      >
                        {copiedUid ? (
                          <>
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Copy UID</span>
                          </>
                        )}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={signOutAccount}
                      className="min-h-9 px-3.5 border border-white/[0.16] bg-white/[0.04] text-[12.5px] font-medium text-white rounded-[4px]"
                    >
                      Sign Out
                    </button>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* SECTION 03 — PURE BLACK WEBGL SCRUB ORB HERO */}
          <section
            id="overview"
            className="relative w-full h-[calc(100svh-56px)] min-h-[640px] lg:h-[calc(100svh-64px)] lg:min-h-[680px] bg-transparent border-b border-white/[0.04] overflow-hidden"
          >
            {/* Full-Viewport Live Procedural WebGL Sphere + Scrub Timeline */}
            <ScrubOrbHero />

            {/* Top-Left Brand Composition (Clear of Upper-Center Orb) */}
            <div className="pointer-events-none absolute top-4 sm:top-6 lg:top-8 left-4 sm:left-6 lg:left-8 right-4 md:right-auto z-10 flex items-start justify-between gap-4">
              <div className="flex flex-col gap-1.5">
                <p className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-white/55">
                  DATAVERSE 2026 <span className="text-white/35">/</span> LOYOLA COLLEGE, CHENNAI
                </p>
                <h1 className="font-light tracking-[-0.04em] leading-[0.95] text-[clamp(1.65rem,3.4vw,3rem)] text-white">
                  AGENT<span className="text-white/60">OPS</span>
                  <span className="text-[#818CF8]">.</span>
                </h1>
                <p className="hidden sm:block text-[13px] text-white/55 max-w-[34ch]">
                  AI Agent Hackathon · Department of Data Science
                </p>
              </div>

              {/* Compact Mobile Countdown */}
              <div className="md:hidden text-right shrink-0">
                <span
                  className={`font-mono text-[10px] uppercase tracking-[0.12em] block ${eventStatus.accentClass}`}
                >
                  {countdown.isRoundActive
                    ? countdown.totalSeconds > 0
                      ? 'ROUND LIVE'
                      : 'TIME ELAPSED'
                    : countdown.phase === 'live'
                    ? 'LIVE NOW'
                    : 'EVENT DAY'}
                </span>
                <p className="font-mono text-[12px] font-medium text-white tabular-nums mt-0.5">
                  {countdown.isRoundActive
                    ? `${countdown.hours > 0 ? `${String(countdown.hours).padStart(2, '0')}h : ` : ''}${String(countdown.minutes).padStart(2, '0')}m : ${String(countdown.seconds).padStart(2, '0')}s`
                    : `${String(countdown.days).padStart(2, '0')}d : ${String(countdown.hours).padStart(2, '0')}h : ${String(countdown.minutes).padStart(2, '0')}m`}
                </p>
              </div>
            </div>

            {/* Top-Right Desktop Status & Live Countdown (Interactive Expandable Widget) */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => setCountdownExpanded((prev) => !prev)}
              onMouseEnter={() => setCountdownExpanded(true)}
              onMouseLeave={() => setCountdownExpanded(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setCountdownExpanded((prev) => !prev);
                }
              }}
              aria-expanded={countdownExpanded}
              aria-label="Toggle expanded countdown and event details"
              className={`pointer-events-auto cursor-pointer hidden md:flex flex-col items-end gap-2.5 absolute top-6 lg:top-8 right-6 lg:right-8 z-20 transition-all duration-300 ${
                countdownExpanded
                  ? 'scale-105 bg-black/95 border border-[#818CF8]/70 p-5 shadow-[0_0_55px_rgba(129,140,248,0.3)]'
                  : 'bg-black/60 backdrop-blur-md border border-white/[0.14] p-3 hover:border-white/[0.4] hover:shadow-[0_0_30px_rgba(255,255,255,0.15)]'
              }`}
            >
              <div className="text-right">
                <span
                  className={`font-mono text-[10.5px] uppercase tracking-[0.16em] transition-colors ${
                    countdownExpanded ? 'text-[#A5B4FC] font-semibold' : eventStatus.accentClass
                  }`}
                >
                  {eventStatus.label} {countdownExpanded ? '· [ACTIVE]' : ''}
                </span>
                <p
                  className={`font-mono text-[13px] tabular-nums mt-0.5 transition-colors ${
                    countdownExpanded ? 'text-white font-medium' : 'text-white/90'
                  }`}
                >
                  {displayDate} · {displayTime}
                </p>
                {countdown.isRoundActive && (
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#A5B4FC]/80 mt-1">
                    Time allowance · {roundAllowanceMinutes} min
                  </p>
                )}
              </div>

              <div
                aria-label="Event countdown timer"
                className={`grid grid-cols-4 divide-x divide-white/[0.10] transition-colors ${
                  countdownExpanded ? 'bg-white/[0.06] border border-white/[0.2]' : 'bg-black/60 border border-white/[0.12]'
                }`}
              >
                {[
                  { label: 'DAYS', value: countdown.days },
                  { label: 'HRS', value: countdown.hours },
                  { label: 'MIN', value: countdown.minutes },
                  { label: 'SEC', value: countdown.seconds },
                ].map((unit) => (
                  <div key={unit.label} className={`px-3 py-1.5 text-center transition-all ${countdownExpanded ? 'px-4 py-2' : ''}`}>
                    <p
                      className={`font-mono leading-none tabular-nums transition-all ${
                        countdownExpanded ? 'text-[22px] text-white font-semibold' : 'text-[16px] text-white font-medium'
                      }`}
                    >
                      {String(unit.value).padStart(2, '0')}
                    </p>
                    <p
                      className={`font-mono tracking-[0.12em] mt-1 transition-colors ${
                        countdownExpanded ? 'text-[10px] text-[#A5B4FC]' : 'text-[9.5px] text-white/45'
                      }`}
                    >
                      {unit.label}
                    </p>
                  </div>
                ))}
              </div>

              {countdownExpanded && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
                  className="w-full pt-3 mt-1 border-t border-white/[0.12] flex flex-col gap-1.5 text-right font-mono text-[11px] text-white/70"
                >
                  <p className="text-white font-medium">{displayVenue}</p>
                  <p className="text-white/50">Department of Data Science · Loyola College</p>
                  <span className="text-[#A5B4FC] text-[10px] tracking-widest uppercase mt-1">
                    Click or hover to collapse
                  </span>
                </motion.div>
              )}
            </div>

            {/* Bottom Hero Action Bar */}
            <div className="pointer-events-none absolute bottom-3 sm:bottom-5 lg:bottom-7 left-4 right-4 sm:left-6 sm:right-6 lg:left-8 lg:right-8 z-10 flex items-center justify-between gap-3">
              <div className="pointer-events-auto flex items-center gap-2.5 w-full sm:w-auto">
                <a
                  href="#rounds"
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 min-h-[44px] px-5 bg-white text-black hover:bg-white/90 text-[13px] font-medium rounded-[4px] whitespace-nowrap transition-colors"
                >
                  <span>Explore Rounds</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={openJudgeModal}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 min-h-[44px] px-4 border border-white/[0.18] hover:border-white/[0.4] bg-black/60 text-white text-[13px] font-medium rounded-[4px] whitespace-nowrap transition-colors disabled:opacity-50"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#A5B4FC]" aria-hidden="true" />
                  <span>Judge Login</span>
                </button>
              </div>

              <a
                href="#rounds"
                className="pointer-events-auto hidden md:inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-white/60 hover:text-white transition-colors min-h-[44px] px-3.5 border border-white/[0.12] hover:border-white/[0.35] bg-black/50 rounded-[4px] backdrop-blur-sm shadow-[0_0_20px_rgba(0,0,0,0.5)]"
              >
                <span>Scroll to Explore</span>
                <ArrowDown className="w-3.5 h-3.5 text-[#818CF8] animate-bounce" aria-hidden="true" />
              </a>
            </div>
          </section>

          {/* Glowing Cosmic Section Transition Beam */}
          <div className="relative w-full h-[1px] bg-gradient-to-r from-transparent via-[#818CF8]/40 to-transparent">
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-[2px] bg-[#818CF8] blur-[2px] rounded-full opacity-60" />
          </div>

          {/* SECTION 04 — TWO ROUNDS (PURE BLACK SPACE-THEMED INTERACTIVE STAGE CAROUSEL) */}
          <EditorialSection
            id="rounds"
            className="border-b border-white/[0.08] bg-transparent"
          >
            <div className="w-full lg:w-[92%] xl:w-full max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 flex flex-col gap-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="flex flex-col gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/50">
                    01 / THE COMPETITION
                  </span>
                  <h2 className="text-[clamp(1.75rem,3.2vw,2.75rem)] leading-[1.08] tracking-[-0.03em] font-light text-white">
                    Two rounds. 100 marks.
                  </h2>
                </div>

                {/* Minimal Space Switcher + Prev/Next */}
                <div className="flex flex-wrap items-center justify-between md:justify-end gap-3">
                  <div
                    role="tablist"
                    aria-label="Competition stages"
                    className="inline-flex border border-white/[0.12] bg-black/50 p-0.5"
                  >
                    {roundsData.map((round, idx) => {
                      const isActive = idx === activeRoundIndex;
                      return (
                        <button
                          key={round.id}
                          role="tab"
                          type="button"
                          aria-selected={isActive}
                          onClick={() => selectRound(idx)}
                          className={`relative min-h-[40px] px-3.5 sm:px-4 font-mono text-[11.5px] tracking-[0.08em] transition-colors whitespace-nowrap ${
                            isActive ? 'text-white' : 'text-white/45 hover:text-white'
                          }`}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="round-stage-active"
                              transition={{ duration: 0.32, ease: EASE_EDITORIAL }}
                              className="absolute inset-0 bg-white/[0.08] border-b border-white"
                              aria-hidden="true"
                            />
                          )}
                          <span className="relative z-10">
                            {round.indexLabel} · {round.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="inline-flex items-center border border-white/[0.12] bg-black/50 divide-x divide-white/[0.10]">
                    <button
                      type="button"
                      onClick={() => stepRound(-1)}
                      aria-label="Previous competition stage"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center text-white/60 hover:text-white hover:bg-white/[0.06] transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => stepRound(1)}
                      aria-label="Next competition stage"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center text-white/60 hover:text-white hover:bg-white/[0.06] transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Minimalist Space-Themed Round Carousel with Auroral Glow */}
              <div
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight') stepRound(1);
                  if (e.key === 'ArrowLeft') stepRound(-1);
                }}
                aria-roledescription="carousel"
                aria-label="Competition stages"
                className="relative overflow-hidden border border-white/[0.16] hover:border-[#818CF8]/50 bg-black/50 backdrop-blur-md shadow-[0_0_40px_rgba(99,102,241,0.12)] transition-colors duration-300 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#818CF8]"
              >
                {/* Technical HUD Corner Crosshairs */}
                <span className="absolute top-2.5 left-2.5 text-[10.5px] font-mono text-white/25 select-none pointer-events-none">+</span>
                <span className="absolute top-2.5 right-2.5 text-[10.5px] font-mono text-white/25 select-none pointer-events-none">+</span>
                <span className="absolute bottom-2.5 left-2.5 text-[10.5px] font-mono text-white/25 select-none pointer-events-none">+</span>
                <span className="absolute bottom-2.5 right-2.5 text-[10.5px] font-mono text-white/25 select-none pointer-events-none">+</span>

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#6366F1]/10 blur-[64px]"
                />
                <AnimatePresence mode="wait" custom={roundDirection}>
                  <motion.article
                    key={activeRound.id}
                    custom={roundDirection}
                    variants={ROUND_SLIDE_VARIANTS}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ duration: 0.34, ease: EASE_EDITORIAL }}
                    className="p-6 sm:p-8 lg:p-10 flex flex-col gap-6"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#A5B4FC]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#818CF8] shadow-[0_0_8px_#818CF8] animate-pulse" />
                          {activeRound.code} · {activeRound.statusLabel}
                        </span>
                        <h3 className="text-[28px] sm:text-[36px] font-light tracking-[-0.03em] text-white mt-1 leading-none">
                          {activeRound.title}
                        </h3>
                      </div>

                      <div className="text-right shrink-0 border border-[#818CF8]/50 bg-[#818CF8]/10 px-4 py-2 rounded-[4px] shadow-[0_0_20px_rgba(129,140,248,0.2)]">
                        <span className="font-mono text-[16px] font-medium text-white tabular-nums block">
                          {activeRound.marks}
                        </span>
                        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/50 block mt-0.5">
                          Stage Weight
                        </span>
                      </div>
                    </div>

                    <p className="text-[15px] sm:text-[16.5px] text-white/75 leading-relaxed max-w-2xl">
                      {activeRound.summary}
                    </p>

                    {/* 3-Step Stage Progression Flow */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                      {activeRound.flow.map((step, idx) => (
                        <div
                          key={step}
                          className="p-3 border border-white/[0.08] bg-white/[0.02] hover:border-white/[0.22] hover:bg-white/[0.05] transition-all rounded-[4px] flex items-center justify-between gap-2"
                        >
                          <span className="font-mono text-[11.5px] text-white/80">{step}</span>
                          <span className="font-mono text-[10.5px] text-[#A5B4FC]/60">0{idx + 1}</span>
                        </div>
                      ))}
                    </div>

                    {/* 5 Evaluation Criteria Chips with Glow */}
                    <div className="pt-5 border-t border-white/[0.08] flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-white/50">
                          Evaluation Criteria · 10 Marks Each
                        </span>
                        <span className="font-mono text-[11px] text-white/40 tabular-nums">
                          {activeRound.indexLabel} / 02
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {activeRound.criteria.map((item, idx) => (
                          <div
                            key={item}
                            className="px-3 py-1.5 border border-white/[0.12] bg-black/40 hover:border-[#818CF8]/60 hover:bg-[#818CF8]/10 text-white/70 hover:text-white transition-all rounded-[4px] text-[12px] font-mono flex items-center gap-1.5 cursor-default"
                          >
                            <span className="text-[#818CF8] text-[10.5px]">0{idx + 1}</span>
                            <span>{item}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </motion.article>
                </AnimatePresence>
              </div>

              {/* Minimal Hairline Total Score Summary */}
              <div className="flex flex-wrap items-center justify-between gap-3 font-mono text-[11px] uppercase tracking-[0.14em] text-white/50">
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => selectRound(0)}
                    className={`transition-colors ${
                      activeRoundIndex === 0 ? 'text-white' : 'hover:text-white'
                    }`}
                  >
                    01 THINK-2-FLOW (50)
                  </button>
                  <span aria-hidden="true" className="text-white/25">
                    +
                  </span>
                  <button
                    type="button"
                    onClick={() => selectRound(1)}
                    className={`transition-colors ${
                      activeRoundIndex === 1 ? 'text-white' : 'hover:text-white'
                    }`}
                  >
                    02 AGENTXEC (50)
                  </button>
                </div>
                <span className="text-white tabular-nums">100 MARKS TOTAL</span>
              </div>
            </div>
          </EditorialSection>

          {/* SECTION 05 — EVENT INFORMATION (PURE BLACK SPACE SPLIT + BRIEFING CAROUSEL) */}
          <EditorialSection
            id="event"
            className="border-b border-white/[0.08] bg-transparent"
          >
            <div className="w-full lg:w-[92%] xl:w-full max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 flex flex-col gap-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
                {/* Left Column: Editorial Headline + Hairline Fact List */}
                <div className="lg:col-span-5 flex flex-col gap-6">
                  <div className="flex flex-col gap-2.5">
                    <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/50">
                      02 / EVENT DETAILS
                    </span>
                    <h2 className="text-[clamp(1.75rem,3.2vw,2.75rem)] leading-[1.08] tracking-[-0.03em] font-light text-white">
                      One afternoon. Real-world AI innovation.
                    </h2>
                  </div>

                  <dl className="border-t border-white/[0.10] divide-y divide-white/[0.08]">
                    {[
                      { label: 'DATE', value: displayDate },
                      { label: 'TIME', value: displayTime },
                      { label: 'VENUE', value: displayVenue },
                      { label: 'ORGANISER', value: 'Department of Data Science' },
                      { label: 'TEAM SIZE', value: '1–3 participants' },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="py-3.5 flex items-baseline justify-between gap-4"
                      >
                        <dt className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/45 shrink-0">
                          {row.label}
                        </dt>
                        <dd className="text-[14.5px] sm:text-[15.5px] font-medium text-white text-right">
                          {row.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>

                {/* Right Column: Pure Black Space-Themed Event Briefing Carousel with Auroral Glow */}
                <div
                  className="relative overflow-hidden lg:col-span-7 border border-white/[0.16] hover:border-[#818CF8]/50 bg-black/50 backdrop-blur-md shadow-[0_0_40px_rgba(99,102,241,0.12)] transition-colors duration-300 flex flex-col"
                  onMouseEnter={() => setBriefPaused(true)}
                  onMouseLeave={() => setBriefPaused(false)}
                  onFocusCapture={() => setBriefPaused(true)}
                  onBlurCapture={() => setBriefPaused(false)}
                  aria-roledescription="carousel"
                  aria-label="Event briefing highlights"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-[#6366F1]/10 blur-[64px]"
                  />
                  {/* Carousel Header Bar */}
                  <div className="px-5 sm:px-6 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#A5B4FC]">
                        EVENT BRIEFING
                      </span>
                      <span className="font-mono text-[11px] text-white/45 tabular-nums">
                        {activeBrief.index} / 0{eventBriefSlides.length}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => stepBrief(-1)}
                        aria-label="Previous event highlight"
                        className="min-w-[44px] min-h-[44px] -my-2 flex items-center justify-center text-white/60 hover:text-white transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => stepBrief(1)}
                        aria-label="Next event highlight"
                        className="min-w-[44px] min-h-[44px] -my-2 -mr-2 flex items-center justify-center text-white/60 hover:text-white transition-colors"
                      >
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Animated Slide Body */}
                  <div className="relative overflow-hidden min-h-[245px] sm:min-h-[265px] flex flex-col justify-between p-6 sm:p-8">
                    <AnimatePresence mode="wait" custom={briefDirection}>
                      <motion.div
                        key={activeBrief.index}
                        custom={briefDirection}
                        variants={BRIEF_SLIDE_VARIANTS}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        transition={{ duration: 0.34, ease: EASE_EDITORIAL }}
                        className="flex flex-col justify-between gap-6 flex-1"
                      >
                        <div className="flex flex-col gap-3">
                          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#A5B4FC]">
                            {activeBrief.tag}
                          </span>
                          <div>
                            <h3 className="text-[28px] sm:text-[36px] font-light tracking-[-0.03em] leading-[1.08] text-white">
                              {activeBrief.headline}
                            </h3>
                            <p className="font-mono text-[13px] text-white/55 mt-1.5">
                              {activeBrief.subheadline}
                            </p>
                          </div>
                          <p className="text-[14.5px] sm:text-[15.5px] text-white/75 leading-relaxed max-w-xl">
                            {activeBrief.detail}
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-white/[0.08]">
                          {activeBrief.metrics.map((metric) => (
                            <div
                              key={metric.label}
                              className="border border-white/[0.08] bg-white/[0.02] px-4 py-3"
                            >
                              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/45">
                                {metric.label}
                              </p>
                              <p className="text-[14px] font-medium text-white mt-1 truncate">
                                {metric.value}
                              </p>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    </AnimatePresence>
                  </div>

                  {/* Slide Stepper Tabs */}
                  <div className="grid grid-cols-3 border-t border-white/[0.08] divide-x divide-white/[0.08]">
                    {eventBriefSlides.map((slide, idx) => {
                      const active = idx === activeBriefIndex;
                      return (
                        <button
                          key={slide.index}
                          type="button"
                          onClick={() => selectBrief(idx)}
                          className={`relative min-h-[44px] px-3 py-2.5 text-left transition-colors ${
                            active
                              ? 'bg-white/[0.06] text-white'
                              : 'text-white/45 hover:text-white hover:bg-white/[0.03]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="brief-active-bar"
                              transition={{ duration: 0.3, ease: EASE_EDITORIAL }}
                              className="absolute top-0 left-0 right-0 h-[1.5px] bg-white"
                              aria-hidden="true"
                            />
                          )}
                          <span className="font-mono text-[10.5px] block text-[#A5B4FC]">
                            {slide.index}
                          </span>
                          <span className="font-mono text-[11px] uppercase tracking-[0.08em] block truncate mt-0.5">
                            {slide.tag}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </EditorialSection>

          {/* SECTION 06 — REGISTERED TEAMS (SPACE-THEMED ROSTER CAROUSEL + FULL GRID TOGGLE) */}
          <EditorialSection
            id="teams"
            className="border-b border-white/[0.08] bg-transparent"
          >
            <div className="w-full lg:w-[92%] xl:w-full max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 min-[1440px]:py-24 flex flex-col gap-8">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
                <div className="flex flex-col gap-2.5">
                  <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/50">
                    03 / PARTICIPATING TEAMS
                  </span>
                  <h2 className="text-[clamp(1.85rem,3.4vw,3rem)] leading-[1.08] tracking-[-0.03em] font-light text-white">
                    The teams entering the arena.
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-3 self-start lg:self-auto">
                  {/* Live Roster Counter */}
                  <div className="border border-white/[0.10] bg-black/50 px-4 py-2">
                    <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/45">
                      Live Roster
                    </p>
                    <p className="font-mono text-[18px] font-medium text-white tabular-nums leading-tight mt-0.5">
                      {publicTeamsLoading
                        ? '—'
                        : String(activePublicTeams.length).padStart(2, '0')}
                      <span className="text-[11.5px] text-white/55 ml-2 font-normal">
                        {activePublicTeams.length === 1 ? 'Team' : 'Teams'}
                      </span>
                    </p>
                  </div>

                  {/* Carousel vs All-Grid Switcher + Track Arrows */}
                  {!publicTeamsLoading && !publicTeamsError && activePublicTeams.length > 0 && (
                    <div className="flex items-center gap-2">
                      <div
                        role="group"
                        aria-label="Roster layout mode"
                        className="inline-flex border border-white/[0.12] bg-black/50 p-0.5"
                      >
                        <button
                          type="button"
                          onClick={() => setTeamsViewMode('carousel')}
                          aria-pressed={teamsViewMode === 'carousel'}
                          className={`min-h-[40px] px-3 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.08em] transition-colors ${
                            teamsViewMode === 'carousel'
                              ? 'bg-white/[0.10] text-white'
                              : 'text-white/45 hover:text-white'
                          }`}
                        >
                          <Rows3 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Deck</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setTeamsViewMode('grid')}
                          aria-pressed={teamsViewMode === 'grid'}
                          className={`min-h-[40px] px-3 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.08em] transition-colors ${
                            teamsViewMode === 'grid'
                              ? 'bg-white/[0.10] text-white'
                              : 'text-white/45 hover:text-white'
                          }`}
                        >
                          <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Grid</span>
                        </button>
                      </div>

                      {teamsViewMode === 'carousel' && (
                        <div className="inline-flex border border-white/[0.12] bg-black/50 divide-x divide-white/[0.10]">
                          <button
                            type="button"
                            onClick={() => scrollTeamsTrack(-1)}
                            disabled={!canScrollPrevTeam}
                            aria-label="Scroll teams left"
                            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-white/60 hover:text-white hover:bg-white/[0.06] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                          >
                            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => scrollTeamsTrack(1)}
                            disabled={!canScrollNextTeam}
                            aria-label="Scroll teams right"
                            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-white/60 hover:text-white hover:bg-white/[0.06] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                          >
                            <ChevronRight className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {publicTeamsLoading ? (
                <div
                  aria-label="Loading registered teams"
                  className="grid grid-cols-1 min-[380px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 min-[1440px]:grid-cols-5 gap-3"
                >
                  {Array.from({ length: 8 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="border border-white/[0.08] bg-black/40 p-4 flex items-center gap-3.5 animate-pulse"
                    >
                      <div className="w-10 h-10 bg-white/[0.06] border border-white/[0.08] shrink-0" />
                      <div className="flex-1 flex flex-col gap-2">
                        <div className="h-3 w-14 bg-white/[0.06]" />
                        <div className="h-4 w-28 bg-white/[0.06]" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : publicTeamsError ? (
                <div
                  role="alert"
                  className="border border-[#EF4444]/40 bg-black/60 p-6 flex items-start gap-3"
                >
                  <AlertCircle className="w-5 h-5 text-[#EF4444] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <h3 className="text-[15px] font-medium text-white">
                      Unable to Load Participating Teams
                    </h3>
                    <p className="text-[13.5px] text-white/65 mt-1">
                      {publicTeamsError}
                    </p>
                  </div>
                </div>
              ) : activePublicTeams.length === 0 ? (
                <div className="border border-white/[0.10] bg-black/45 p-10 text-center flex flex-col items-center gap-2">
                  <p className="text-[16px] font-medium text-white">
                    No Teams Registered Yet
                  </p>
                  <p className="text-[14px] text-white/60 max-w-md">
                    Teams registered through the Admin Portal appear here in real time with their Team ID and emblem.
                  </p>
                </div>
              ) : (
                <AnimatePresence mode="wait">
                  {teamsViewMode === 'carousel' ? (
                    <motion.div
                      key="teams-carousel"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
                      className="flex flex-col gap-4"
                    >
                      <div
                        ref={teamsTrackRef}
                        onScroll={updateTeamTrackMetrics}
                        role="region"
                        aria-label="Registered teams horizontal carousel"
                        className="flex gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1"
                      >
                        {activePublicTeams.map((team, idx) => {
                          const avatarTone = AVATAR_STYLES[idx % AVATAR_STYLES.length];
                          return (
                            <motion.article
                              key={team.teamId}
                              initial={{ opacity: 0, y: 14, scale: 0.97 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: -10, scale: 0.98 }}
                              whileHover={{ y: -5, scale: 1.015 }}
                              transition={{
                                duration: 0.42,
                                delay: Math.min(idx * 0.035, 0.28),
                                ease: EASE_EDITORIAL,
                              }}
                              className="snap-start shrink-0 w-[250px] sm:w-[270px] lg:w-[285px] group relative overflow-hidden rounded-[16px] border border-white/[0.09] bg-gradient-to-br from-white/[0.055] via-white/[0.02] to-transparent backdrop-blur-md p-5 flex flex-col justify-between gap-6 shadow-[0_8px_30px_rgba(0,0,0,0.35)] transition-[border-color,box-shadow] duration-300 hover:border-[#818CF8]/50 hover:shadow-[0_18px_50px_rgba(99,102,241,0.18)]"
                            >
                              <span className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-[#818CF8]/10 blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                              <span className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent opacity-60" />
                              <div className="relative flex items-start justify-between gap-3">
                                <div
                                  className={`relative w-12 h-12 rounded-[12px] border flex items-center justify-center font-mono text-[14px] font-semibold tracking-tight shrink-0 transition-transform duration-500 group-hover:scale-105 ${avatarTone}`}
                                  aria-hidden="true"
                                >
                                  {team.initials}
                                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#30D158] border-2 border-[#0B0B0D]" />
                                </div>
                                <span className="font-mono text-[10.5px] font-medium text-[#A5B4FC] tabular-nums rounded-[6px] border border-[#818CF8]/25 bg-[#818CF8]/10 px-2.5 py-1 tracking-wide">
                                  {team.teamId}
                                </span>
                              </div>
                              <div className="relative min-w-0 pt-4 border-t border-white/[0.07]">
                                <p className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-white/40">
                                  Registered Squad
                                </p>
                                <h3 className="text-[17px] font-medium leading-snug text-white truncate tracking-[-0.015em] mt-1.5 transition-colors duration-300 group-hover:text-[#C7D2FE]">
                                  {team.name}
                                </h3>
                                <div className="mt-3 flex items-center gap-2">
                                  <span className="h-[3px] w-8 rounded-full bg-[#818CF8]/70 transition-all duration-500 group-hover:w-14" />
                                  <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/30">
                                    {team.registrationStatus}
                                  </span>
                                </div>
                              </div>
                            </motion.article>
                          );
                        })}
                      </div>

                      {/* Sleek Carousel Progress Track */}
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex-1 h-[1.5px] bg-white/[0.09] overflow-hidden">
                          <div
                            className="h-full bg-white transition-transform duration-150 origin-left"
                            style={{
                              transform: `scaleX(${Math.max(0.12, teamScrollProgress)})`,
                            }}
                          />
                        </div>
                        <span className="font-mono text-[11px] text-white/45 tabular-nums shrink-0">
                          SWIPE OR USE ARROWS
                        </span>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="teams-grid"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
                      className="grid grid-cols-1 min-[380px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 min-[1440px]:grid-cols-5 gap-3"
                    >
                      {activePublicTeams.map((team, idx) => {
                        const avatarTone = AVATAR_STYLES[idx % AVATAR_STYLES.length];
                        return (
                          <motion.article
                            key={team.teamId}
                            initial={{ opacity: 0, y: 12, scale: 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -8, scale: 0.98 }}
                            whileHover={{ y: -4, scale: 1.01 }}
                            transition={{
                              duration: 0.4,
                              delay: Math.min(idx * 0.025, 0.2),
                              ease: EASE_EDITORIAL,
                            }}
                            className="group relative overflow-hidden rounded-[14px] border border-white/[0.08] bg-gradient-to-br from-white/[0.05] via-white/[0.02] to-transparent backdrop-blur-md p-4 flex items-center gap-3.5 shadow-[0_6px_24px_rgba(0,0,0,0.3)] transition-[border-color,box-shadow] duration-300 hover:border-[#818CF8]/45 hover:shadow-[0_12px_34px_rgba(99,102,241,0.15)]"
                          >
                            <span className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-[#818CF8]/10 blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                            <span className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent opacity-60" />
                            <div
                              className={`relative w-11 h-11 rounded-[11px] border flex items-center justify-center font-mono text-[13px] font-semibold tracking-tight shrink-0 transition-transform duration-500 group-hover:scale-105 ${avatarTone}`}
                              aria-hidden="true"
                            >
                              {team.initials}
                              <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#30D158] border-2 border-[#0B0B0D]" />
                            </div>
                            <div className="relative min-w-0">
                              <p className="font-mono text-[11px] font-medium text-[#A5B4FC] tabular-nums tracking-wide">
                                {team.teamId}
                              </p>
                              <h3 className="text-[15px] font-medium text-white truncate tracking-[-0.01em] mt-0.5 transition-colors duration-300 group-hover:text-[#C7D2FE]">
                                {team.name}
                              </h3>
                              <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/30 mt-1">
                                {team.registrationStatus}
                              </p>
                            </div>
                          </motion.article>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              )}

              {/* Published Final Results (only displayed after Admin publishes standings) */}
              {publicConfig.finalResultsPublished &&
                publicConfig.publishedStandings &&
                publicConfig.publishedStandings.length > 0 && (
                  <div className="mt-4 border border-white/[0.22] bg-black/60 backdrop-blur-[2px]">
                    <header className="px-5 py-4 border-b border-white/[0.10] flex flex-wrap items-center justify-between gap-2 bg-white/[0.03]">
                      <div className="flex items-center gap-2.5">
                        <Award className="w-4 h-4 text-[#A5B4FC]" aria-hidden="true" />
                        <h3 className="text-[16px] font-medium text-white">
                          Official Final Standings
                        </h3>
                      </div>
                      <span className="font-mono text-[11.5px] text-white/60">
                        COMBINED SCORE / 100
                      </span>
                    </header>

                    {/* Mobile Official Standings */}
                    <div className="md:hidden divide-y divide-white/[0.08]">
                      {publicConfig.publishedStandings.map((row) => (
                        <div key={row.teamId} className="p-4 flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <span className="font-mono text-[12px] text-[#A5B4FC]">
                                #{row.rank} · {row.teamId}
                              </span>
                              <h4 className="text-[15px] font-medium text-white truncate">
                                {row.teamName}
                              </h4>
                            </div>
                            <span className="font-mono text-[16px] font-semibold text-white tabular-nums shrink-0">
                              {formatScore(row.finalScore)} / 100
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-3 pt-1 font-mono text-[12px] text-white/60 tabular-nums">
                            <span>R1: {formatScore(row.round1Score)} / 50</span>
                            <span className="text-right">R2: {formatScore(row.round2Score)} / 50</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Official Standings Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-white/[0.08]">
                            <th className="py-3 px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-white/45">
                              Rank
                            </th>
                            <th className="py-3 px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-white/45">
                              Team ID
                            </th>
                            <th className="py-3 px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-white/45">
                              Team Name
                            </th>
                            <th className="py-3 px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-white/45 text-right">
                              R1 / 50
                            </th>
                            <th className="py-3 px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-white/45 text-right">
                              R2 / 50
                            </th>
                            <th className="py-3 px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-white/45 text-right">
                              Final / 100
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.06]">
                          {publicConfig.publishedStandings.map((row) => (
                            <tr key={row.teamId} className="hover:bg-white/[0.03]">
                              <td className="py-3 px-4 font-mono text-[13px] font-medium text-[#A5B4FC] tabular-nums">
                                #{row.rank}
                              </td>
                              <td className="py-3 px-4 font-mono text-[13px] text-white/60">
                                {row.teamId}
                              </td>
                              <td className="py-3 px-4 text-[14px] font-medium text-white">
                                {row.teamName}
                              </td>
                              <td className="py-3 px-4 font-mono text-[13px] text-white/60 text-right tabular-nums">
                                {formatScore(row.round1Score)}
                              </td>
                              <td className="py-3 px-4 font-mono text-[13px] text-white/60 text-right tabular-nums">
                                {formatScore(row.round2Score)}
                              </td>
                              <td className="py-3 px-4 font-mono text-[14.5px] font-semibold text-white text-right tabular-nums">
                                {formatScore(row.finalScore)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
            </div>
          </EditorialSection>

          {/* SECTION 09 — FINAL CALL TO ACTION */}
          <EditorialSection className="border-b border-white/[0.08] bg-transparent">
            <div className="w-full lg:w-[92%] xl:w-full max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 text-center flex flex-col items-center gap-6">
              <h2 className="text-[clamp(1.75rem,3.6vw,3.15rem)] leading-[1.08] tracking-[-0.03em] font-light text-white max-w-3xl text-balance">
                THE FUTURE IS NOT JUST INTELLIGENT.{' '}
                <span className="text-[#A5B4FC]">IT IS AUTONOMOUS.</span>
              </h2>
              <p className="text-[15.5px] sm:text-[17px] text-white/60 max-w-xl">
                Bring your ideas. Build your agents. Make automation real.
              </p>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 w-full sm:w-auto pt-2">
                <a
                  href="#overview"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 bg-white text-black hover:bg-white/90 text-[13.5px] font-medium rounded-[4px] whitespace-nowrap transition-colors"
                >
                  <span>Explore the Event</span>
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={handleAdminSignIn}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 border border-white/[0.16] hover:border-white/[0.36] bg-black/50 text-white text-[13.5px] font-medium rounded-[4px] whitespace-nowrap transition-colors disabled:opacity-50"
                >
                  <Shield className="w-4 h-4 text-white/60" aria-hidden="true" />
                  <span>Admin Login</span>
                </button>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={openJudgeModal}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 border border-white/[0.16] hover:border-white/[0.36] bg-black/50 text-white text-[13.5px] font-medium rounded-[4px] whitespace-nowrap transition-colors disabled:opacity-50"
                >
                  <KeyRound className="w-4 h-4 text-[#A5B4FC]" aria-hidden="true" />
                  <span>Judge Login</span>
                </button>
              </div>
            </div>
          </EditorialSection>
        </main>

        {/* SECTION 10 — MINIMAL FOOTER */}
        <footer className="relative z-10 bg-transparent py-10">
          <div className="w-full lg:w-[92%] xl:w-full max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex flex-col gap-1.5">
              <p className="font-mono text-[13px] font-medium tracking-[0.12em] text-white">
                DATAVERSE — AGENTOPS
              </p>
              <p className="text-[13px] text-white/45">
                Department of Data Science · {displayVenue} · {displayDate}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-white/60">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="hover:text-white transition-colors whitespace-nowrap"
                >
                  {item.label}
                </a>
              ))}
              <button
                type="button"
                onClick={openJudgeModal}
                className="hover:text-white transition-colors whitespace-nowrap"
              >
                Judge Login
              </button>
              <button
                type="button"
                onClick={handleAdminSignIn}
                className="hover:text-white transition-colors whitespace-nowrap"
              >
                Admin Login
              </button>
            </div>
          </div>
        </footer>

        {/* Existing Judge Plain Credentials Sign-In Modal */}
        <AppleModal
          open={judgeModalOpen}
          onClose={() => setJudgeModalOpen(false)}
          labelledBy="judge-login-title"
          maxWidthClass="max-w-md"
        >
          <form onSubmit={handleJudgeSubmit} className="flex flex-col gap-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[11.5px] uppercase tracking-[0.12em] text-[#818CF8]">
                  DATAVERSE — AGENTOPS
                </p>
                <h2
                  id="judge-login-title"
                  className="text-[20px] font-semibold text-white tracking-[-0.015em] mt-1"
                >
                  Judge Panel Sign In
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setJudgeModalOpen(false)}
                aria-label="Close judge sign in"
                className="p-2 rounded-[8px] text-[#A1A1AA] hover:text-white hover:bg-white/[0.08]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-[13.5px] text-[#A1A1AA] leading-relaxed">
              Sign in with the judge username and password provided by the event administrator.
            </p>

            <div
              role="status"
              className={`rounded-[10px] border px-3.5 py-2.5 flex items-start gap-2.5 text-[12.5px] ${
                adminOnline
                  ? 'bg-[#30D158]/10 border-[#30D158]/30 text-[#6EE7B7]'
                  : 'bg-[#FF9F0A]/12 border-[#FF9F0A]/35 text-[#FFD60A]'
              }`}
            >
              {adminOnline ? (
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#30D158]" aria-hidden="true" />
              ) : (
                <Lock className="w-4 h-4 shrink-0 mt-0.5 text-[#FF9F0A]" aria-hidden="true" />
              )}
              <span>
                {adminOnline
                  ? 'Admin session active · Judge portal unlocked.'
                  : 'Admin Login Required — An Event Admin must be logged in on a device before Judges can sign in.'}
              </span>
            </div>

            {judgeModalError && (
              <div
                role="alert"
                className="rounded-[10px] bg-danger/12 border border-danger/30 px-3.5 py-2.5 flex items-start gap-2 text-[13px] text-[#FF6961]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{judgeModalError}</span>
              </div>
            )}

            <div className="flex flex-col gap-3.5">
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium text-[#A1A1AA]">
                  Username
                </span>
                <input
                  type="text"
                  autoFocus
                  autoCapitalize="none"
                  autoCorrect="off"
                  autoComplete="username"
                  value={judgeUsername}
                  onChange={(e) => setJudgeUsername(e.target.value)}
                  placeholder="judge1, judge2, or judge3"
                  className="min-h-11 px-3.5 rounded-[10px] bg-white/[0.07] border border-white/[0.11] font-mono text-[14px] text-white placeholder:text-[#8E8E93] focus:border-[#6366F1] focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium text-[#A1A1AA]">
                  Password
                </span>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={judgePassword}
                    onChange={(e) => setJudgePassword(e.target.value)}
                    placeholder="Enter judge password"
                    className="w-full min-h-11 pl-3.5 pr-11 rounded-[10px] bg-white/[0.07] border border-white/[0.11] text-[14px] text-white placeholder:text-[#8E8E93] focus:border-[#6366F1] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#A1A1AA] hover:text-white"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setJudgeModalOpen(false)}
                className="apple-btn-secondary min-h-10 px-4 rounded-[10px] text-[13.5px] font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={judgeSigningIn || !adminOnline}
                className="inline-flex items-center gap-1.5 min-h-10 px-5 rounded-[10px] bg-[#6366F1] hover:bg-[#4F46E5] text-white text-[13.5px] font-semibold disabled:opacity-50 transition-colors"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>{judgeSigningIn ? 'Signing In...' : 'Sign In'}</span>
              </button>
            </div>
          </form>
        </AppleModal>
      </div>
    </MotionConfig>
  );
}
