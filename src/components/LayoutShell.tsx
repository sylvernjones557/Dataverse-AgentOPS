import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  Info,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  PanelLeft,
  Settings,
  Table2,
  Terminal,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useEvaluation } from '../context/EvaluationContext';
import { ViewId } from '../types/evaluation';

interface LayoutShellProps {
  children: React.ReactNode;
  hideMobileBottomTabs?: boolean;
  mobileBackLabel?: string;
  mobileBackTarget?: ViewId;
  mobileHeaderTitle?: string;
}

export function LayoutShell({
  children,
  hideMobileBottomTabs = false,
  mobileBackLabel,
  mobileBackTarget,
  mobileHeaderTitle,
}: LayoutShellProps) {
  const {
    firebaseUser,
    isAdminAccount,
    matchedJudge,
    activeWorkspaceRole,
    setWorkspaceRoleOverride,
    signOutAccount,
    eventState,
    publicConfig,
    activeView,
    activeRound,
    navigate,
    setActiveRound,
    toast,
    dismissToast,
  } = useEvaluation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarVisible, setSidebarVisible] = useState(true);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileMenuOpen]);

  const isAdminView = activeWorkspaceRole === 'admin';
  const isRound2 = activeRound === 'round2';
  const canSwitchRole = Boolean(isAdminAccount && matchedJudge && matchedJudge.active);

  const identityName = isAdminView
    ? firebaseUser?.displayName || 'Event Admin'
    : matchedJudge?.name || firebaseUser?.displayName || 'Judge';

  const identityInitials =
    identityName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || 'AG';

  const headerTitle = (() => {
    switch (activeView) {
      case 'overview':
        return 'Overview';
      case 'teams':
        return isAdminView ? 'Teams & Chits' : 'Assigned Teams';
      case 'evaluate-r1':
        return 'Round 1 Evaluation';
      case 'progress':
        return 'Evaluation Progress';
      case 'partitions':
        return 'Mode & Partitions';
      case 'shortlisting':
        return isRound2 ? 'Round 1 Results' : 'Shortlisting';
      case 'agentxec':
        return 'AgentXec · Round 2';
      case 'final-results':
        return 'Final Results';
      case 'all-teams':
        return 'All Teams';
      case 'settings':
        return 'Settings & Audit';
    }
  })();

  const headerContext = (() => {
    switch (activeView) {
      case 'partitions':
        return eventState.partitionMode === 'enabled'
          ? 'Partition Mode'
          : 'Unified Mode';
      case 'shortlisting':
        return 'Shortlisting Review';
      case 'agentxec':
        return eventState.round2ScoringMode === 'single_judge_exception'
          ? 'Single-Judge Exception'
          : 'Shortlisted Teams';
      case 'final-results':
        return 'Combined Standings';
      case 'all-teams':
        return 'All Teams Master Sheet';
      case 'settings':
        return 'Problems, Judges & Audit';
      default:
        return isRound2 ? 'Round 2 · AGENTXEC' : 'Round 1 · THINK-2-FLOW';
    }
  })();

  const navLinkClass = (active: boolean) =>
    `flex items-center gap-2.5 px-3 min-h-[38px] rounded-[10px] text-[13.5px] leading-5 font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
      active
        ? 'bg-white/[0.12] text-white shadow-[inset_0_0.5px_0_0_rgba(255,255,255,0.18)]'
        : 'text-text-secondary hover:text-on-surface hover:bg-white/[0.06]'
    }`;

  const mobileNavLinkClass = (active: boolean) =>
    `flex items-center gap-2.5 px-3 min-h-[44px] rounded-[12px] text-[14px] font-medium transition-colors whitespace-nowrap ${
      active
        ? 'bg-white/[0.13] text-white shadow-[inset_0_0.5px_0_0_rgba(255,255,255,0.18)]'
        : 'text-text-secondary hover:text-on-surface bg-white/[0.04]'
    }`;

  const iconClass = (active: boolean) =>
    `w-[17px] h-[17px] shrink-0 transition-colors ${
      active ? 'text-[#0A84FF]' : 'text-[#98989D]'
    }`;

  const handleNavClick = (view: ViewId) => {
    navigate(view);
    setMobileMenuOpen(false);
  };

  return (
    <div
      className="min-h-screen flex bg-background text-on-background print-reset"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 75% 35% at 50% -5%, rgba(10, 132, 255, 0.09), transparent 70%)',
      }}
    >
      {/* Persistent macOS Source-List Sidebar (Collapsible on Desktop) */}
      {sidebarVisible && (
        <aside className="hidden lg:flex w-[256px] shrink-0 apple-chrome-bar border-r border-white/[0.08] min-h-screen flex-col justify-between p-3.5 sticky top-0 h-screen">
          <div className="flex flex-col gap-6 overflow-y-auto no-scrollbar">
            {/* Brand */}
            <button
              type="button"
              onClick={() => handleNavClick('overview')}
              className="flex items-center gap-2.5 px-2.5 py-2 text-left rounded-[12px] hover:bg-white/[0.05] transition-colors"
            >
              <div className="w-8 h-8 rounded-[9px] bg-gradient-to-b from-[#2C2C2E] to-[#1C1C1E] border border-white/[0.12] shadow-[inset_0_0.5px_0_rgba(255,255,255,0.2)] flex items-center justify-center shrink-0">
                <svg
                  className="w-[18px] h-[18px] text-on-surface"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <rect
                    x="3"
                    y="3"
                    width="11"
                    height="11"
                    rx="3"
                    stroke="currentColor"
                    strokeWidth="1.9"
                  />
                  <rect
                    x="10"
                    y="10"
                    width="11"
                    height="11"
                    rx="3"
                    stroke="#0A84FF"
                    strokeWidth="1.9"
                  />
                </svg>
              </div>
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-on-surface tracking-[-0.02em] leading-none truncate">
                  AGENTOPS
                </p>
                <p className="text-[11px] font-medium text-text-secondary mt-1 leading-none truncate">
                  {isAdminView ? 'Admin Workspace' : 'Judge Workspace'}
                </p>
              </div>
            </button>

            {/* Navigation */}
            <nav aria-label="Main navigation" className="flex flex-col gap-5">
              <div className="flex flex-col gap-0.5">
                <p className="px-3 pb-1 text-[11px] font-semibold text-[#98989D] tracking-[0.02em]">
                  Workspace
                </p>
                <button
                  type="button"
                  onClick={() => handleNavClick('overview')}
                  aria-current={activeView === 'overview' ? 'page' : undefined}
                  className={navLinkClass(activeView === 'overview')}
                >
                  <LayoutDashboard className={iconClass(activeView === 'overview')} />
                  <span>Overview</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavClick('teams')}
                  aria-current={
                    activeView === 'teams' || activeView === 'evaluate-r1'
                      ? 'page'
                      : undefined
                  }
                  className={navLinkClass(
                    activeView === 'teams' || activeView === 'evaluate-r1'
                  )}
                >
                  <Users
                    className={iconClass(
                      activeView === 'teams' || activeView === 'evaluate-r1'
                    )}
                  />
                  <span>{isAdminView ? 'Teams & Chits' : 'Assigned Teams'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavClick('progress')}
                  aria-current={activeView === 'progress' ? 'page' : undefined}
                  className={navLinkClass(activeView === 'progress')}
                >
                  <Activity className={iconClass(activeView === 'progress')} />
                  <span>Progress</span>
                </button>
              </div>

              {isAdminView && (
                <div className="flex flex-col gap-0.5">
                  <p className="px-3 pb-1 text-[11px] font-semibold text-[#98989D] tracking-[0.02em]">
                    {eventState.round1Status === 'completed'
                      ? 'Round 1 · Locked'
                      : 'Round 1 · THINK-2-FLOW'}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleNavClick('partitions')}
                    aria-current={activeView === 'partitions' ? 'page' : undefined}
                    className={navLinkClass(activeView === 'partitions')}
                  >
                    <LayoutGrid className={iconClass(activeView === 'partitions')} />
                    <span>Mode &amp; Partitions</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavClick('shortlisting')}
                    aria-current={activeView === 'shortlisting' ? 'page' : undefined}
                    className={navLinkClass(activeView === 'shortlisting')}
                  >
                    <CheckSquare className={iconClass(activeView === 'shortlisting')} />
                    <span>
                      {eventState.round1Status === 'completed'
                        ? 'Shortlisting & Scores'
                        : 'Shortlisting'}
                    </span>
                  </button>
                </div>
              )}

              <div className="flex flex-col gap-0.5">
                <p className="px-3 pb-1 text-[11px] font-semibold text-[#98989D] tracking-[0.02em]">
                  Round 2 · AGENTXEC
                </p>
                <button
                  type="button"
                  onClick={() => handleNavClick('agentxec')}
                  aria-current={activeView === 'agentxec' ? 'page' : undefined}
                  className={navLinkClass(activeView === 'agentxec')}
                >
                  <Terminal className={iconClass(activeView === 'agentxec')} />
                  <span>AgentXec</span>
                </button>
                {(isAdminView || publicConfig.finalResultsPublished) && (
                  <button
                    type="button"
                    onClick={() => handleNavClick('final-results')}
                    aria-current={activeView === 'final-results' ? 'page' : undefined}
                    className={navLinkClass(activeView === 'final-results')}
                  >
                    <Trophy className={iconClass(activeView === 'final-results')} />
                    <span>Final Results</span>
                  </button>
                )}
              </div>

              {isAdminView && (
                <div className="flex flex-col gap-0.5">
                  <p className="px-3 pb-1 text-[11px] font-semibold text-[#98989D] tracking-[0.02em]">
                    Administration
                  </p>
                  <button
                    type="button"
                    onClick={() => handleNavClick('all-teams')}
                    aria-current={activeView === 'all-teams' ? 'page' : undefined}
                    className={navLinkClass(activeView === 'all-teams')}
                  >
                    <Table2 className={iconClass(activeView === 'all-teams')} />
                    <span>All Teams Sheet</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavClick('settings')}
                    aria-current={activeView === 'settings' ? 'page' : undefined}
                    className={navLinkClass(activeView === 'settings')}
                  >
                    <Settings className={iconClass(activeView === 'settings')} />
                    <span>Settings &amp; Audit</span>
                  </button>
                </div>
              )}
            </nav>
          </div>

          {/* Bottom Identity / Sign Out */}
          <div className="pt-3 border-t border-white/[0.08] px-2 flex flex-col gap-2.5 shrink-0">
            {canSwitchRole && (
              <div
                className="grid grid-cols-2 bg-white/[0.06] border border-white/[0.08] rounded-[9px] p-[2px]"
                role="group"
                aria-label="Workspace role switcher"
              >
                <button
                  type="button"
                  onClick={() => {
                    setWorkspaceRoleOverride('admin');
                    handleNavClick('overview');
                  }}
                  className={`py-1 rounded-[7px] text-[11.5px] font-medium transition-colors ${
                    isAdminView
                      ? 'bg-[#3A3A3C] text-white'
                      : 'text-text-secondary hover:text-on-surface'
                  }`}
                >
                  Admin
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWorkspaceRoleOverride('judge');
                    handleNavClick('teams');
                  }}
                  className={`py-1 rounded-[7px] text-[11.5px] font-medium transition-colors ${
                    !isAdminView
                      ? 'bg-[#3A3A3C] text-white'
                      : 'text-text-secondary hover:text-on-surface'
                  }`}
                >
                  Judge
                </button>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-text-secondary truncate">
                {isAdminView
                  ? firebaseUser?.email
                  : matchedJudge?.username
                  ? `@${matchedJudge.username}`
                  : firebaseUser?.email}
              </span>
              <button
                type="button"
                onClick={signOutAccount}
                title="Sign out"
                className="p-2 rounded-[8px] text-text-secondary hover:text-on-surface hover:bg-white/[0.07] transition-colors shrink-0"
                aria-label="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Main Column */}
      <div
        className={`flex-1 flex flex-col min-w-0 ${
          hideMobileBottomTabs ? 'pb-20 lg:pb-0' : 'pb-20 lg:pb-0'
        }`}
      >
        {/* Unified macOS Vibrancy Toolbar */}
        <header className="hidden lg:flex h-[52px] sticky top-0 z-20 border-b border-white/[0.08] px-6 xl:px-8 items-center justify-between apple-chrome-bar shrink-0">
          {activeView === 'evaluate-r1' ? (
            <>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSidebarVisible((v) => !v)}
                  aria-label={sidebarVisible ? 'Hide sidebar' : 'Show sidebar'}
                  title={sidebarVisible ? 'Hide sidebar' : 'Show sidebar'}
                  className="p-1.5 rounded-[8px] text-text-secondary hover:text-on-surface hover:bg-white/[0.08] transition-colors"
                >
                  <PanelLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('teams')}
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0A84FF] hover:opacity-80 transition-opacity whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Teams</span>
                </button>
              </div>
              <span className="text-[13px] font-medium text-text-secondary">
                Round 1 · THINK-2-FLOW · Max 50 pts
              </span>
            </>
          ) : (
            <>
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setSidebarVisible((v) => !v)}
                  aria-label={sidebarVisible ? 'Hide sidebar' : 'Show sidebar'}
                  title={sidebarVisible ? 'Hide sidebar' : 'Show sidebar'}
                  className="p-1.5 rounded-[8px] text-text-secondary hover:text-on-surface hover:bg-white/[0.08] transition-colors shrink-0"
                >
                  <PanelLeft className="w-4 h-4" />
                </button>
                {!sidebarVisible && (
                  <span className="text-[13.5px] font-semibold text-on-surface tracking-[-0.02em] whitespace-nowrap pr-1">
                    AGENTOPS
                  </span>
                )}
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-[13px] font-semibold text-on-surface tracking-[-0.01em] whitespace-nowrap truncate">
                    {headerTitle}
                  </span>
                  <span className="text-white/20" aria-hidden="true">
                    /
                  </span>
                  <span className="text-[13px] font-medium text-text-secondary whitespace-nowrap truncate">
                    {headerContext}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <div
                  className="inline-flex items-center bg-white/[0.07] border border-white/[0.06] rounded-[9px] p-[2.5px]"
                  role="group"
                  aria-label="Active round selector"
                >
                  <button
                    type="button"
                    onClick={() => setActiveRound('round1')}
                    className={`px-3 py-1 rounded-[7px] text-[12px] font-medium transition-all duration-150 whitespace-nowrap ${
                      !isRound2
                        ? 'bg-[#3A3A3C] text-white shadow-[0_1px_2px_rgba(0,0,0,0.45),inset_0_0.5px_0_rgba(255,255,255,0.16)]'
                        : 'text-text-secondary hover:text-on-surface'
                    }`}
                  >
                    Round 1
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveRound('round2')}
                    className={`px-3 py-1 rounded-[7px] text-[12px] font-medium transition-all duration-150 whitespace-nowrap ${
                      isRound2
                        ? 'bg-[#3A3A3C] text-white shadow-[0_1px_2px_rgba(0,0,0,0.45),inset_0_0.5px_0_rgba(255,255,255,0.16)]'
                        : 'text-text-secondary hover:text-on-surface'
                    }`}
                  >
                    Round 2
                  </button>
                </div>

                <div className="flex items-center gap-2 pl-2 border-l border-white/[0.08]">
                  <div className="w-6 h-6 rounded-full bg-[#2C2C2E] border border-white/[0.12] flex items-center justify-center text-[10px] font-semibold text-on-surface">
                    {identityInitials}
                  </div>
                  <span className="text-[12.5px] font-medium text-text-secondary whitespace-nowrap">
                    {identityName}
                  </span>
                </div>
              </div>
            </>
          )}
        </header>

        {/* iOS-Style Frosted Mobile & Tablet Navigation Bar */}
        <header className="lg:hidden h-[52px] sticky top-0 z-30 apple-chrome-bar border-b border-white/[0.08] px-4 flex items-center justify-between shrink-0">
          {mobileBackLabel && mobileBackTarget ? (
            <>
              <button
                type="button"
                onClick={() => navigate(mobileBackTarget)}
                className="inline-flex items-center gap-0.5 min-h-[44px] text-[15px] font-medium text-[#0A84FF]"
              >
                <ChevronLeft className="w-5 h-5 -ml-1" />
                <span>{mobileBackLabel}</span>
              </button>
              <span className="text-[13px] font-semibold text-on-surface tracking-[-0.01em] truncate max-w-[55%]">
                {mobileHeaderTitle}
              </span>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleNavClick('overview')}
                className="flex items-center gap-2 min-h-[44px]"
              >
                <div className="w-7 h-7 rounded-[8px] bg-[#2C2C2E] border border-white/[0.12] flex items-center justify-center shrink-0">
                  <svg
                    className="w-4 h-4 text-on-surface"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                  >
                    <rect
                      x="3"
                      y="3"
                      width="11"
                      height="11"
                      rx="3"
                      stroke="currentColor"
                      strokeWidth="1.9"
                    />
                    <rect
                      x="10"
                      y="10"
                      width="11"
                      height="11"
                      rx="3"
                      stroke="#0A84FF"
                      strokeWidth="1.9"
                    />
                  </svg>
                </div>
                <span className="text-[16px] font-semibold text-on-surface tracking-[-0.02em]">
                  AGENTOPS
                </span>
              </button>
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-medium text-text-secondary">
                  {isRound2 ? 'Round 2' : 'Round 1'}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen((v) => !v)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] text-text-secondary hover:text-on-surface hover:bg-white/[0.08] -mr-2"
                  aria-label={mobileMenuOpen ? 'Close workspace menu' : 'Open workspace menu'}
                  aria-expanded={mobileMenuOpen}
                >
                  {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </button>
              </div>
            </>
          )}
        </header>

        {/* Responsive Mobile / Tablet Liquid Glass Sheet Drawer */}
        {mobileMenuOpen && (
          <div
            className="lg:hidden fixed inset-0 top-[52px] z-30 bg-black/60 backdrop-blur-sm flex flex-col"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileMenuOpen(false);
            }}
          >
            <div className="apple-glass apple-sheet-enter border-x-0 border-t-0 rounded-b-[22px] p-4 flex flex-col gap-4 max-h-[82dvh] overflow-y-auto">
              {/* Round Selector on Mobile */}
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] font-semibold text-text-secondary">
                  Active Round
                </span>
                <div
                  className="inline-flex items-center bg-white/[0.07] border border-white/[0.08] rounded-[9px] p-[2.5px]"
                  role="group"
                  aria-label="Mobile active round selector"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveRound('round1');
                      setMobileMenuOpen(false);
                    }}
                    className={`px-3 py-1.5 rounded-[7px] text-[12px] font-medium ${
                      !isRound2 ? 'bg-[#3A3A3C] text-white' : 'text-text-secondary'
                    }`}
                  >
                    Round 1
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveRound('round2');
                      setMobileMenuOpen(false);
                    }}
                    className={`px-3 py-1.5 rounded-[7px] text-[12px] font-medium ${
                      isRound2 ? 'bg-[#3A3A3C] text-white' : 'text-text-secondary'
                    }`}
                  >
                    Round 2
                  </button>
                </div>
              </div>

              {/* All Workspace Destinations */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleNavClick('overview')}
                  className={mobileNavLinkClass(activeView === 'overview')}
                >
                  <LayoutDashboard className={iconClass(activeView === 'overview')} />
                  <span>Overview</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavClick('teams')}
                  className={mobileNavLinkClass(
                    activeView === 'teams' || activeView === 'evaluate-r1'
                  )}
                >
                  <Users
                    className={iconClass(
                      activeView === 'teams' || activeView === 'evaluate-r1'
                    )}
                  />
                  <span>{isAdminView ? 'Teams & Chits' : 'Teams'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavClick('progress')}
                  className={mobileNavLinkClass(activeView === 'progress')}
                >
                  <Activity className={iconClass(activeView === 'progress')} />
                  <span>Progress</span>
                </button>
                {isAdminView && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleNavClick('partitions')}
                      className={mobileNavLinkClass(activeView === 'partitions')}
                    >
                      <LayoutGrid className={iconClass(activeView === 'partitions')} />
                      <span>Partitions</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNavClick('shortlisting')}
                      className={mobileNavLinkClass(activeView === 'shortlisting')}
                    >
                      <CheckSquare className={iconClass(activeView === 'shortlisting')} />
                      <span>Shortlisting</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => handleNavClick('agentxec')}
                  className={mobileNavLinkClass(activeView === 'agentxec')}
                >
                  <Terminal className={iconClass(activeView === 'agentxec')} />
                  <span>AgentXec</span>
                </button>
                {(isAdminView || publicConfig.finalResultsPublished) && (
                  <button
                    type="button"
                    onClick={() => handleNavClick('final-results')}
                    className={mobileNavLinkClass(activeView === 'final-results')}
                  >
                    <Trophy className={iconClass(activeView === 'final-results')} />
                    <span>Final Results</span>
                  </button>
                )}
                {isAdminView && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleNavClick('all-teams')}
                      className={mobileNavLinkClass(activeView === 'all-teams')}
                    >
                      <Table2 className={iconClass(activeView === 'all-teams')} />
                      <span>All Teams Sheet</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNavClick('settings')}
                      className={mobileNavLinkClass(activeView === 'settings')}
                    >
                      <Settings className={iconClass(activeView === 'settings')} />
                      <span>Settings &amp; Audit</span>
                    </button>
                  </>
                )}
              </div>

              {canSwitchRole && (
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
                  <span className="text-[12px] font-medium text-text-secondary">
                    Workspace Mode
                  </span>
                  <div className="inline-flex bg-white/[0.07] border border-white/[0.08] rounded-[9px] p-[2.5px]">
                    <button
                      type="button"
                      onClick={() => {
                        setWorkspaceRoleOverride('admin');
                        handleNavClick('overview');
                      }}
                      className={`px-3 py-1 rounded-[7px] text-[12px] font-medium ${
                        isAdminView ? 'bg-[#3A3A3C] text-white' : 'text-text-secondary'
                      }`}
                    >
                      Admin
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWorkspaceRoleOverride('judge');
                        handleNavClick('teams');
                      }}
                      className={`px-3 py-1 rounded-[7px] text-[12px] font-medium ${
                        !isAdminView ? 'bg-[#3A3A3C] text-white' : 'text-text-secondary'
                      }`}
                    >
                      Judge
                    </button>
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-on-surface truncate">
                    {identityName}
                  </p>
                  <p className="text-[11px] text-text-secondary truncate">
                    {isAdminView
                      ? firebaseUser?.email
                      : matchedJudge?.username
                      ? `@${matchedJudge.username}`
                      : firebaseUser?.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void signOutAccount();
                    setMobileMenuOpen(false);
                  }}
                  className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 text-[12.5px] font-medium px-3.5 rounded-[10px] shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Page Content */}
        {children}
      </div>

      {/* iOS Frosted Tab Bar (Compact <=15% combined viewport height + safe-area inset) */}
      {!hideMobileBottomTabs && (
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-20 apple-chrome-bar border-t border-white/[0.08] px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] grid grid-cols-4 gap-1"
        >
          <button
            type="button"
            onClick={() => handleNavClick('overview')}
            aria-current={activeView === 'overview' ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-[10px] ${
              activeView === 'overview' ? 'text-[#0A84FF]' : 'text-[#98989D]'
            }`}
          >
            <LayoutDashboard className="w-[19px] h-[19px]" />
            <span className="text-[10.5px] font-medium leading-none">Overview</span>
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('teams')}
            aria-current={
              activeView === 'teams' || activeView === 'evaluate-r1'
                ? 'page'
                : undefined
            }
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-[10px] ${
              activeView === 'teams' || activeView === 'evaluate-r1'
                ? 'text-[#0A84FF]'
                : 'text-[#98989D]'
            }`}
          >
            <Users className="w-[19px] h-[19px]" />
            <span className="text-[10.5px] font-medium leading-none">Teams</span>
          </button>
          <button
            type="button"
            onClick={() =>
              handleNavClick(isAdminView ? 'shortlisting' : 'progress')
            }
            aria-current={
              (isAdminView
                ? activeView === 'shortlisting'
                : activeView === 'progress')
                ? 'page'
                : undefined
            }
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-[10px] ${
              (isAdminView
                ? activeView === 'shortlisting'
                : activeView === 'progress')
                ? 'text-[#0A84FF]'
                : 'text-[#98989D]'
            }`}
          >
            {isAdminView ? (
              <CheckSquare className="w-[19px] h-[19px]" />
            ) : (
              <Activity className="w-[19px] h-[19px]" />
            )}
            <span className="text-[10.5px] font-medium leading-none">
              {isAdminView ? 'Shortlist' : 'Progress'}
            </span>
          </button>
          <button
            type="button"
            onClick={() =>
              handleNavClick(isAdminView ? 'final-results' : 'agentxec')
            }
            aria-current={
              activeView === 'final-results' || activeView === 'agentxec'
                ? 'page'
                : undefined
            }
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-[10px] ${
              activeView === 'final-results' || activeView === 'agentxec'
                ? 'text-[#0A84FF]'
                : 'text-[#98989D]'
            }`}
          >
            <Trophy className="w-[19px] h-[19px]" />
            <span className="text-[10.5px] font-medium leading-none">
              {isAdminView ? 'Results' : 'Round 2'}
            </span>
          </button>
        </nav>
      )}

      {/* Apple-style Floating Liquid Glass HUD */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-[14px] apple-glass text-[13px] font-medium text-on-surface max-w-[calc(100vw-2rem)]"
        >
          {toast.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
          ) : toast.tone === 'warning' ? (
            <AlertTriangle className="w-4 h-4 text-warning shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-[#0A84FF] shrink-0" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={dismissToast}
            className="text-text-secondary hover:text-on-surface ml-0.5 p-1 rounded-[6px] shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
