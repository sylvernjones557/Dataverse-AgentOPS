import React, { useState } from 'react';
import {
  Activity,
  CheckSquare,
  ChevronLeft,
  LayoutDashboard,
  LayoutGrid,
  Menu,
  RotateCcw,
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
  const { state, activeView, navigate, setActiveRound, resetDemoData, toast, dismissToast } =
    useEvaluation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isRound2 = state.activeRound === 'round2';

  const headerTitle = (() => {
    switch (activeView) {
      case 'overview':
        return 'Overview';
      case 'teams':
        return 'Teams';
      case 'evaluate-r1':
        return 'Round 1 Evaluation';
      case 'progress':
        return 'Evaluation Progress';
      case 'partitions':
        return 'Partition Management';
      case 'shortlisting':
        return isRound2 ? 'Round 1 Results' : 'Shortlisting';
      case 'agentxec':
        return 'AgentXec · Round 2';
      case 'final-results':
        return 'Final Results';
    }
  })();

  const headerContext = (() => {
    switch (activeView) {
      case 'partitions':
        return 'Round 1 Exclusive';
      case 'shortlisting':
        return 'Shortlisting Review';
      case 'agentxec':
        return 'Shortlisted Teams Only';
      case 'final-results':
        return 'Combined Standings';
      default:
        return isRound2 ? 'Round 2 · AGENTXEC' : 'Round 1 · THINK-2-FLOW';
    }
  })();

  const navLinkClass = (active: boolean) =>
    `flex items-center gap-2.5 px-2.5 py-[7px] rounded-[10px] text-[13.5px] leading-5 font-medium transition-all duration-150 whitespace-nowrap shrink-0 ${
      active
        ? 'bg-white/[0.11] text-white shadow-[inset_0_0.5px_0_0_rgba(255,255,255,0.16)]'
        : 'text-text-secondary hover:text-on-surface hover:bg-white/[0.05]'
    }`;

  const iconClass = (active: boolean) =>
    `w-[17px] h-[17px] shrink-0 transition-colors ${
      active ? 'text-[#0A84FF]' : 'text-[#8E8E93]'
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
      {/* Persistent macOS Source-List Sidebar */}
      <aside className="hidden lg:flex w-[248px] shrink-0 bg-[#161618]/85 backdrop-blur-2xl backdrop-saturate-150 border-r border-white/[0.08] min-h-screen flex-col justify-between p-3.5 sticky top-0 h-screen">
        <div className="flex flex-col gap-6">
          {/* Brand */}
          <button
            type="button"
            onClick={() => handleNavClick('overview')}
            className="flex items-center gap-2.5 px-2.5 py-2 text-left rounded-[12px] hover:bg-white/[0.04] transition-colors"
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
            <div>
              <p className="text-[15px] font-semibold text-on-surface tracking-[-0.02em] leading-none">
                AGENTOPS
              </p>
              <p className="text-[11px] font-medium text-text-secondary mt-1 leading-none">
                Evaluation Hub
              </p>
            </div>
          </button>

          {/* Navigation */}
          <nav aria-label="Main navigation" className="flex flex-col gap-5">
            <div className="flex flex-col gap-0.5">
              <p className="px-2.5 pb-1 text-[11px] font-semibold text-[#8E8E93] tracking-[0.02em]">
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
                  activeView === 'teams' || activeView === 'evaluate-r1' ? 'page' : undefined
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
                <span>Teams</span>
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

            <div className="flex flex-col gap-0.5">
              <p className="px-2.5 pb-1 text-[11px] font-semibold text-[#8E8E93] tracking-[0.02em]">
                {isRound2 ? 'Round 1 · Closed' : 'Round 1 · THINK-2-FLOW'}
              </p>
              <button
                type="button"
                onClick={() => handleNavClick('partitions')}
                aria-current={activeView === 'partitions' ? 'page' : undefined}
                className={navLinkClass(activeView === 'partitions')}
              >
                <LayoutGrid className={iconClass(activeView === 'partitions')} />
                <span>Partitions</span>
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('shortlisting')}
                aria-current={activeView === 'shortlisting' ? 'page' : undefined}
                className={navLinkClass(activeView === 'shortlisting')}
              >
                <CheckSquare className={iconClass(activeView === 'shortlisting')} />
                <span>{isRound2 ? 'Round 1 Results' : 'Shortlisting'}</span>
              </button>
            </div>

            <div className="flex flex-col gap-0.5">
              <p className="px-2.5 pb-1 text-[11px] font-semibold text-[#8E8E93] tracking-[0.02em]">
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
              <button
                type="button"
                onClick={() => handleNavClick('final-results')}
                aria-current={activeView === 'final-results' ? 'page' : undefined}
                className={navLinkClass(activeView === 'final-results')}
              >
                <Trophy className={iconClass(activeView === 'final-results')} />
                <span>Final Results</span>
              </button>
            </div>
          </nav>
        </div>

        {/* Bottom Identity / Reset */}
        <div className="pt-3 border-t border-white/[0.08] px-2 flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-[#8E8E93]">
            Evaluate. Compare. Execute.
          </span>
          <button
            type="button"
            onClick={resetDemoData}
            title="Reset evaluation data"
            className="p-1.5 rounded-[8px] text-[#8E8E93] hover:text-on-surface hover:bg-white/[0.07] transition-colors"
            aria-label="Reset evaluation data"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div
        className={`flex-1 flex flex-col min-w-0 ${
          hideMobileBottomTabs ? 'pb-24 lg:pb-0' : 'pb-20 lg:pb-0'
        }`}
      >
        {/* Unified macOS Vibrancy Toolbar */}
        <header className="hidden lg:flex h-[52px] sticky top-0 z-20 border-b border-white/[0.08] px-8 items-center justify-between bg-black/70 backdrop-blur-2xl backdrop-saturate-150 shrink-0">
          {activeView === 'evaluate-r1' ? (
            <>
              <button
                type="button"
                onClick={() => navigate('teams')}
                className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0A84FF] hover:opacity-80 transition-opacity whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Teams</span>
              </button>
              <span className="text-[13px] font-medium text-text-secondary">
                Round 1 · THINK-2-FLOW · Max 50 pts
              </span>
            </>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <span className="text-[13px] font-semibold text-on-surface tracking-[-0.01em] whitespace-nowrap">
                  {headerTitle}
                </span>
                <span className="text-white/20" aria-hidden="true">
                  /
                </span>
                <span className="text-[13px] font-medium text-text-secondary whitespace-nowrap">
                  {headerContext}
                </span>
              </div>

              <div className="flex items-center gap-4">
                {/* Apple Segmented Control for Round Switching */}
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
                    MC
                  </div>
                  <span className="text-[12.5px] font-medium text-text-secondary whitespace-nowrap">
                    Dr. Marcus Chen
                  </span>
                </div>
              </div>
            </>
          )}
        </header>

        {/* iOS-Style Frosted Mobile Navigation Bar */}
        <header className="lg:hidden h-14 sticky top-0 z-20 bg-[#1C1C1E]/78 backdrop-blur-2xl backdrop-saturate-180 border-b border-white/[0.08] px-4 flex items-center justify-between shrink-0">
          {mobileBackLabel && mobileBackTarget ? (
            <>
              <button
                type="button"
                onClick={() => navigate(mobileBackTarget)}
                className="inline-flex items-center gap-0.5 text-[15px] font-medium text-[#0A84FF]"
              >
                <ChevronLeft className="w-5 h-5 -ml-1" />
                <span>{mobileBackLabel}</span>
              </button>
              <span className="text-[13px] font-semibold text-on-surface tracking-[-0.01em]">
                {mobileHeaderTitle}
              </span>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleNavClick('overview')}
                className="flex items-center gap-2"
              >
                <div className="w-7 h-7 rounded-[8px] bg-[#2C2C2E] border border-white/[0.12] flex items-center justify-center">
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
              <div className="flex items-center gap-2.5">
                <span className="text-[12px] font-medium text-text-secondary">
                  {isRound2 ? 'Round 2' : 'Round 1'}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen((v) => !v)}
                  className="p-2 rounded-[9px] text-text-secondary hover:text-on-surface hover:bg-white/[0.08]"
                  aria-label="Toggle workspace menu"
                >
                  {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </button>
              </div>
            </>
          )}
        </header>

        {/* Mobile Frosted Sheet Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-x-0 top-14 z-30 bg-[#1C1C1E]/95 backdrop-blur-2xl border-b border-white/[0.1] p-4 flex flex-col gap-3 shadow-2xl">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleNavClick('partitions')}
                className={navLinkClass(activeView === 'partitions')}
              >
                <LayoutGrid className={iconClass(activeView === 'partitions')} />
                <span>Partitions</span>
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('shortlisting')}
                className={navLinkClass(activeView === 'shortlisting')}
              >
                <CheckSquare className={iconClass(activeView === 'shortlisting')} />
                <span>Shortlisting</span>
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('agentxec')}
                className={navLinkClass(activeView === 'agentxec')}
              >
                <Terminal className={iconClass(activeView === 'agentxec')} />
                <span>AgentXec</span>
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('final-results')}
                className={navLinkClass(activeView === 'final-results')}
              >
                <Trophy className={iconClass(activeView === 'final-results')} />
                <span>Final Results</span>
              </button>
            </div>
            <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-[12px] text-text-secondary">
                Admin · Dr. Marcus Chen
              </span>
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setMobileMenuOpen(false);
                }}
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-on-surface px-3 py-1.5 rounded-[8px] bg-white/[0.08]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Data</span>
              </button>
            </div>
          </div>
        )}

        {/* Page Content */}
        {children}
      </div>

      {/* iOS Frosted Tab Bar */}
      {!hideMobileBottomTabs && (
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-20 bg-[#1C1C1E]/82 backdrop-blur-2xl backdrop-saturate-180 border-t border-white/[0.08] px-2 py-2 grid grid-cols-4 gap-1"
        >
          <button
            type="button"
            onClick={() => handleNavClick('overview')}
            aria-current={activeView === 'overview' ? 'page' : undefined}
            className={`flex flex-col items-center gap-0.5 py-1 ${
              activeView === 'overview' ? 'text-[#0A84FF]' : 'text-[#8E8E93]'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span className="text-[10px] font-medium">Overview</span>
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('teams')}
            aria-current={
              activeView === 'teams' || activeView === 'evaluate-r1' ? 'page' : undefined
            }
            className={`flex flex-col items-center gap-0.5 py-1 ${
              activeView === 'teams' || activeView === 'evaluate-r1'
                ? 'text-[#0A84FF]'
                : 'text-[#8E8E93]'
            }`}
          >
            <Users className="w-5 h-5" />
            <span className="text-[10px] font-medium">Teams</span>
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('progress')}
            aria-current={activeView === 'progress' ? 'page' : undefined}
            className={`flex flex-col items-center gap-0.5 py-1 ${
              activeView === 'progress' ? 'text-[#0A84FF]' : 'text-[#8E8E93]'
            }`}
          >
            <Activity className="w-5 h-5" />
            <span className="text-[10px] font-medium">Progress</span>
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('final-results')}
            aria-current={
              activeView === 'final-results' || activeView === 'shortlisting'
                ? 'page'
                : undefined
            }
            className={`flex flex-col items-center gap-0.5 py-1 ${
              activeView === 'final-results' || activeView === 'shortlisting'
                ? 'text-[#0A84FF]'
                : 'text-[#8E8E93]'
            }`}
          >
            <Trophy className="w-5 h-5" />
            <span className="text-[10px] font-medium">Results</span>
          </button>
        </nav>
      )}

      {/* Apple-style Floating HUD Banner */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 flex items-center gap-3 px-4 py-2.5 rounded-full bg-[#2C2C2E]/92 backdrop-blur-2xl border border-white/[0.12] shadow-[0_12px_32px_rgba(0,0,0,0.55)] text-[13px] font-medium text-on-surface"
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              toast.tone === 'success'
                ? 'bg-success'
                : toast.tone === 'warning'
                ? 'bg-warning'
                : 'bg-[#0A84FF]'
            }`}
          />
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={dismissToast}
            className="text-text-secondary hover:text-on-surface ml-0.5"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
