/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { LayoutShell } from './components/LayoutShell';
import { EvaluationProvider, useEvaluation } from './context/EvaluationContext';
import { FinalResultsView } from './views/FinalResultsView';
import { OverviewView } from './views/OverviewView';
import { PartitionsView } from './views/PartitionsView';
import { ProgressView } from './views/ProgressView';
import { Round1EvaluationView } from './views/Round1EvaluationView';
import { Round2AgentXecView } from './views/Round2AgentXecView';
import { ShortlistingView } from './views/ShortlistingView';
import { TeamsView } from './views/TeamsView';

function WorkspaceRouter() {
  const { activeView } = useEvaluation();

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
      case 'partitions':
        return <PartitionsView />;
      case 'shortlisting':
        return <ShortlistingView />;
      case 'agentxec':
        return <Round2AgentXecView />;
      case 'final-results':
        return <FinalResultsView />;
    }
  };

  const isMobileEvalFooter =
    activeView === 'evaluate-r1' || activeView === 'agentxec';

  const mobileBackLabel =
    activeView === 'evaluate-r1'
      ? 'Teams'
      : activeView === 'agentxec'
      ? 'Shortlist'
      : undefined;

  const mobileBackTarget =
    activeView === 'evaluate-r1'
      ? 'teams'
      : activeView === 'agentxec'
      ? 'shortlisting'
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
    <EvaluationProvider>
      <WorkspaceRouter />
    </EvaluationProvider>
  );
}
