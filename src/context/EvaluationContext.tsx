import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { EMPTY_R1_SCORES, EMPTY_R2_SCORES, INITIAL_STATE } from '../data/seedData';
import {
  ActivityItem,
  EvaluationState,
  Partition,
  Round1Scores,
  Round2Scores,
  RoundPhase,
  Team,
  ViewId,
} from '../types/evaluation';
import { sumRound1, sumRound2 } from '../utils/scoring';

const STORAGE_KEY = 'agentops_evaluation_hub_v1';

interface ToastMessage {
  id: string;
  message: string;
  tone: 'success' | 'info' | 'warning';
}

interface EvaluationContextValue {
  state: EvaluationState;
  activeView: ViewId;
  selectedTeamId: string;
  selectedAgentXecTeamId: string;
  toast: ToastMessage | null;
  navigate: (view: ViewId, teamId?: string) => void;
  setSelectedAgentXecTeamId: (teamId: string) => void;
  setActiveRound: (round: RoundPhase) => void;
  saveRound1Draft: (teamId: string, scores: Round1Scores, remarks: string) => void;
  submitRound1Evaluation: (teamId: string, scores: Round1Scores, remarks: string) => void;
  reopenRound1Evaluation: (teamId: string) => void;
  saveRound2Draft: (teamId: string, scores: Round2Scores, remarks: string) => void;
  submitRound2Evaluation: (teamId: string, scores: Round2Scores, remarks: string) => void;
  toggleShortlist: (teamId: string) => void;
  confirmShortlist: () => void;
  generatePartitions: (totalTeamsCount: number, partitionCount: number) => void;
  reassignPartitionJudge: (partitionId: string, judgeId: string) => void;
  resetDemoData: () => void;
  dismissToast: () => void;
}

const EvaluationContext = createContext<EvaluationContextValue | null>(null);

function loadInitialState(): EvaluationState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as EvaluationState;
    if (!parsed || !Array.isArray(parsed.teams) || !Array.isArray(parsed.partitions)) {
      return INITIAL_STATE;
    }
    return parsed;
  } catch {
    return INITIAL_STATE;
  }
}

export function EvaluationProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<EvaluationState>(loadInitialState);
  const [activeView, setActiveView] = useState<ViewId>('overview');
  const [selectedTeamId, setSelectedTeamId] = useState<string>('AG-01');
  const [selectedAgentXecTeamId, setSelectedAgentXecTeamId] = useState<string>('AG-01');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (message: string, tone: ToastMessage['tone'] = 'success') => {
    setToast({ id: String(Date.now()), message, tone });
  };

  const pushActivity = (
    prev: EvaluationState,
    entry: Omit<ActivityItem, 'id' | 'timestampLabel'>
  ): ActivityItem[] => {
    const next: ActivityItem = {
      ...entry,
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestampLabel: 'Just now',
    };
    return [next, ...prev.activities].slice(0, 10);
  };

  const navigate = (view: ViewId, teamId?: string) => {
    if (teamId) {
      if (view === 'agentxec') {
        setSelectedAgentXecTeamId(teamId);
      } else {
        setSelectedTeamId(teamId);
      }
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const setActiveRound = (round: RoundPhase) => {
    setState((prev) => ({
      ...prev,
      activeRound: round,
      activities: pushActivity(prev, {
        type: 'primary',
        title:
          round === 'round2'
            ? 'Workspace switched to Round 2 · AGENTXEC'
            : 'Workspace switched to Round 1 · THINK-2-FLOW',
        subtitle: 'Admin · Dr. Marcus Chen',
      }),
    }));
    showToast(
      round === 'round2' ? 'Round 2 (AGENTXEC) active' : 'Round 1 (THINK-2-FLOW) active',
      'info'
    );
  };

  const saveRound1Draft = (teamId: string, scores: Round1Scores, remarks: string) => {
    setState((prev) => {
      const team = prev.teams.find((t) => t.id === teamId);
      const partition = prev.partitions.find((p) => p.id === team?.partitionId);
      const judge = prev.judges.find((j) => j.id === partition?.judgeId);
      return {
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === teamId
            ? {
                ...t,
                round1Status: t.round1Status === 'Evaluated' ? 'Evaluated' : 'Draft',
                round1Scores: scores,
                round1Remarks: remarks,
              }
            : t
        ),
        activities: pushActivity(prev, {
          type: 'warning',
          title: 'Marks updated for',
          teamId,
          subtitle: `${judge?.name ?? 'Judge'} · Draft saved (${sumRound1(scores)} / 50)`,
        }),
      };
    });
    showToast(`Draft saved for ${teamId}`, 'info');
  };

  const submitRound1Evaluation = (teamId: string, scores: Round1Scores, remarks: string) => {
    const total = sumRound1(scores);
    setState((prev) => {
      const team = prev.teams.find((t) => t.id === teamId);
      const partition = prev.partitions.find((p) => p.id === team?.partitionId);
      const judge = prev.judges.find((j) => j.id === partition?.judgeId);
      return {
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === teamId
            ? {
                ...t,
                round1Status: 'Evaluated',
                round1Scores: scores,
                round1Remarks: remarks,
              }
            : t
        ),
        activities: pushActivity(prev, {
          type: 'success',
          title: 'Evaluation submitted for',
          teamId,
          subtitle: `${judge?.name ?? 'Judge'} · ${total} / 50`,
        }),
      };
    });
    showToast(`Round 1 evaluation submitted for ${teamId} (${total} / 50)`, 'success');
  };

  const reopenRound1Evaluation = (teamId: string) => {
    setState((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.id === teamId ? { ...t, round1Status: 'Draft' } : t
      ),
    }));
    showToast(`${teamId} reopened for editing`, 'info');
  };

  const saveRound2Draft = (teamId: string, scores: Round2Scores, remarks: string) => {
    const total = sumRound2(scores);
    setState((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.id === teamId
          ? {
              ...t,
              round2Status: t.round2Status === 'Evaluated' ? 'Evaluated' : 'Draft',
              round2Scores: scores,
              round2Remarks: remarks,
            }
          : t
      ),
      activities: pushActivity(prev, {
        type: 'warning',
        title: 'Round 2 draft saved for',
        teamId,
        subtitle: `Admin · ${total} / 50`,
      }),
    }));
    showToast(`Round 2 draft saved for ${teamId}`, 'info');
  };

  const submitRound2Evaluation = (teamId: string, scores: Round2Scores, remarks: string) => {
    const r2Total = sumRound2(scores);
    setState((prev) => {
      const team = prev.teams.find((t) => t.id === teamId);
      const r1Total = team ? sumRound1(team.round1Scores) : 0;
      const combined = Math.round((r1Total + r2Total) * 10) / 10;
      return {
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === teamId
            ? {
                ...t,
                round2Status: 'Evaluated',
                round2Scores: scores,
                round2Remarks: remarks,
              }
            : t
        ),
        activities: pushActivity(prev, {
          type: 'success',
          title: 'Round 2 submitted for',
          teamId,
          subtitle: `Combined ${combined} / 100`,
        }),
      };
    });
    showToast(`Round 2 evaluation submitted for ${teamId} (${r2Total} / 50)`, 'success');
  };

  const toggleShortlist = (teamId: string) => {
    setState((prev) => {
      const target = prev.teams.find((t) => t.id === teamId);
      if (!target) return prev;
      const nextShortlisted = !target.shortlisted;
      return {
        ...prev,
        shortlistConfirmed: false,
        teams: prev.teams.map((t) =>
          t.id === teamId ? { ...t, shortlisted: nextShortlisted } : t
        ),
        activities: pushActivity(prev, {
          type: nextShortlisted ? 'primary' : 'neutral',
          title: nextShortlisted ? 'Team marked shortlisted' : 'Team removed from shortlist',
          teamId,
          subtitle: 'Admin · Round 1 Review',
        }),
      };
    });
  };

  const confirmShortlist = () => {
    setState((prev) => {
      const shortlisted = prev.teams.filter((t) => t.shortlisted);
      const firstShortlisted = shortlisted[0]?.id ?? prev.teams[0]?.id ?? 'AG-01';
      setSelectedAgentXecTeamId(firstShortlisted);
      return {
        ...prev,
        shortlistConfirmed: true,
        activeRound: 'round2',
        activities: pushActivity(prev, {
          type: 'primary',
          title: `Shortlist confirmed (${shortlisted.length} teams)`,
          subtitle: 'Round 2 · AGENTXEC unlocked',
        }),
      };
    });
    showToast('Shortlist confirmed · Round 2 AGENTXEC is now active', 'success');
  };

  const generatePartitions = (totalTeamsCount: number, partitionCount: number) => {
    const safeTeamCount = Math.max(1, Math.min(48, Math.round(totalTeamsCount)));
    const safePartitionCount = Math.max(1, Math.min(12, Math.round(partitionCount)));

    setState((prev) => {
      const judges = prev.judges;
      const newPartitions: Partition[] = Array.from({ length: safePartitionCount }, (_, idx) => {
        const existing = prev.partitions[idx];
        return {
          id: `p${idx + 1}`,
          name: `Partition ${idx + 1}`,
          judgeId: existing?.judgeId ?? judges[idx % judges.length].id,
        };
      });

      const baseTeams: Team[] = Array.from({ length: safeTeamCount }, (_, idx) => {
        const idNum = String(idx + 1).padStart(2, '0');
        const teamId = `AG-${idNum}`;
        const existing = prev.teams.find((t) => t.id === teamId);
        if (existing) return existing;
        return {
          id: teamId,
          problemCode: `AP-${idNum}`,
          name: `Agent Squad ${idNum}`,
          members: ['Team Lead', 'Systems Engineer'],
          partitionId: 'p1',
          round1Status: 'Pending',
          round1Scores: { ...EMPTY_R1_SCORES },
          round1Remarks: '',
          shortlisted: false,
          round2Status: 'Pending',
          round2Scores: { ...EMPTY_R2_SCORES },
          round2Remarks: '',
        };
      });

      const sortedTeams = [...baseTeams].sort((a, b) => a.id.localeCompare(b.id));
      const chunkSize = Math.ceil(sortedTeams.length / safePartitionCount);
      const assignedTeams = sortedTeams.map((team, idx) => {
        const pIdx = Math.min(safePartitionCount - 1, Math.floor(idx / chunkSize));
        return {
          ...team,
          partitionId: newPartitions[pIdx].id,
        };
      });

      return {
        ...prev,
        partitions: newPartitions,
        teams: assignedTeams,
        activities: pushActivity(prev, {
          type: 'neutral',
          title: `Generated ${safePartitionCount} partitions across ${safeTeamCount} teams`,
          subtitle: 'Sequential Team ID distribution',
        }),
      };
    });

    showToast(
      `Generated ${safePartitionCount} partitions across ${safeTeamCount} teams`,
      'success'
    );
  };

  const reassignPartitionJudge = (partitionId: string, judgeId: string) => {
    setState((prev) => {
      const judge = prev.judges.find((j) => j.id === judgeId);
      const partition = prev.partitions.find((p) => p.id === partitionId);
      return {
        ...prev,
        partitions: prev.partitions.map((p) =>
          p.id === partitionId ? { ...p, judgeId } : p
        ),
        activities: pushActivity(prev, {
          type: 'neutral',
          title: `Judge assignment changed for ${partition?.name ?? partitionId}`,
          subtitle: `Assigned to ${judge?.name ?? 'Judge'}`,
        }),
      };
    });
    showToast('Partition judge updated', 'success');
  };

  const resetDemoData = () => {
    setState(INITIAL_STATE);
    setSelectedTeamId('AG-01');
    setSelectedAgentXecTeamId('AG-01');
    showToast('Workspace reset to initial evaluation dataset', 'info');
  };

  const value = useMemo<EvaluationContextValue>(
    () => ({
      state,
      activeView,
      selectedTeamId,
      selectedAgentXecTeamId,
      toast,
      navigate,
      setSelectedAgentXecTeamId,
      setActiveRound,
      saveRound1Draft,
      submitRound1Evaluation,
      reopenRound1Evaluation,
      saveRound2Draft,
      submitRound2Evaluation,
      toggleShortlist,
      confirmShortlist,
      generatePartitions,
      reassignPartitionJudge,
      resetDemoData,
      dismissToast: () => setToast(null),
    }),
    [state, activeView, selectedTeamId, selectedAgentXecTeamId, toast]
  );

  return <EvaluationContext.Provider value={value}>{children}</EvaluationContext.Provider>;
}

export function useEvaluation() {
  const ctx = useContext(EvaluationContext);
  if (!ctx) {
    throw new Error('useEvaluation must be used inside EvaluationProvider');
  }
  return ctx;
}
