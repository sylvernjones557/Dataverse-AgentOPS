/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LayoutShell } from './components/LayoutShell';
import { AllTeamsView } from './views/AllTeamsView';
import { EvaluationProvider, useEvaluation } from './context/EvaluationContext';
import { FinalResultsView } from './views/FinalResultsView';
import { LandingPageView } from './views/LandingPageView';
import { OverviewView } from './views/OverviewView';
import { ProgressView } from './views/ProgressView';
import { QrTeamRegistrationView } from './views/QrTeamRegistrationView';
import { Round1EvaluationView } from './views/Round1EvaluationView';
import { Round2AgentXecView } from './views/Round2AgentXecView';
import { SettingsView } from './views/SettingsView';
import { ShortlistingView } from './views/ShortlistingView';
import { TeamsView } from './views/TeamsView';

function readQrTokenFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const val = params.get('qr');
    return val ? val.trim() : null;
  } catch {
    return null;
  }
}

function WorkspaceRouter() {
  const [qrToken, setQrToken] = useState<string | null>(() => readQrTokenFromUrl());
  const {
    authLoading,
    authRole,
    activeWorkspaceRole,
    activeView,
    publicConfig,
  } = useEvaluation();

  if (qrToken !== null) {
    return (
      <QrTeamRegistrationView
        token={qrToken}
        onExit={() => {
          try {
            const url = new URL(window.location.href);
            url.searchParams.delete('qr');
            window.history.replaceState({}, '', url.pathname + url.search + url.hash);
          } catch {
            // ignore history error
          }
          setQrToken(null);
        }}
      />
    );
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background text-on-background flex items-center justify-center">
        <div className="apple-glass rounded-[16px] px-6 py-4 flex items-center gap-3">
          <Loader2 className="w-4 h-4 text-[#0A84FF] motion-safe:animate-spin" />
          <span className="text-[14px] font-medium text-text-secondary">
            Connecting to DATAVERSE — AGENTOPS
          </span>
        </div>
      </div>
    );
  }

  if (authRole === 'public' || authRole === 'unauthorized' || !activeWorkspaceRole) {
    return <LandingPageView />;
  }

  const isAdmin = activeWorkspaceRole === 'admin';

  const renderView = () => {
    switch (activeView) {
      case 'overview':
        return <OverviewView />;
      case 'teams':
        return <TeamsView />;
      case 'evaluate-r1':
        return <Round1EvaluationView />;
      case 'progress':
        return <ProgressView />;
      case 'shortlisting':
        return isAdmin ? <ShortlistingView /> : <OverviewView />;
      case 'agentxec':
        return <Round2AgentXecView />;
      case 'final-results':
        return isAdmin || publicConfig.finalResultsPublished ? (
          <FinalResultsView />
        ) : (
          <OverviewView />
        );
      case 'all-teams':
        return isAdmin ? <AllTeamsView /> : <OverviewView />;
      case 'settings':
        return isAdmin ? <SettingsView /> : <OverviewView />;
    }
  };

  const isMobileEvalFooter =
    activeView === 'evaluate-r1' || activeView === 'agentxec';

  const mobileBackLabel =
    activeView === 'evaluate-r1'
      ? isAdmin
        ? 'Teams'
        : 'Overview'
      : activeView === 'agentxec'
      ? isAdmin
        ? 'Shortlist'
        : 'Overview'
      : undefined;

  const mobileBackTarget =
    activeView === 'evaluate-r1'
      ? isAdmin
        ? 'teams'
        : 'overview'
      : activeView === 'agentxec'
      ? isAdmin
        ? 'shortlisting'
        : 'overview'
      : undefined;

  const mobileHeaderTitle =
    activeView === 'evaluate-r1'
      ? 'THINK-2-FLOW'
      : activeView === 'agentxec'
      ? 'Round 2 · AGENTXEC'
      : undefined;

  return (
    <LayoutShell
      hideMobileBottomTabs={isMobileEvalFooter}
      mobileBackLabel={mobileBackLabel}
      mobileBackTarget={mobileBackTarget}
      mobileHeaderTitle={mobileHeaderTitle}
    >
      {renderView()}
    </LayoutShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <EvaluationProvider>
        <WorkspaceRouter />
      </EvaluationProvider>
    </ErrorBoundary>
  );
}
