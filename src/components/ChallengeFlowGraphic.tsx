import { useState } from 'react';
import { ArrowRight } from 'lucide-react';

interface FlowStage {
  id: string;
  index: string;
  title: string;
  role: string;
  detail: string;
}

const FLOW_STAGES: FlowStage[] = [
  {
    id: 'problem',
    index: 'INPUT',
    title: 'Business Problem',
    role: 'Unstructured domain requirements',
    detail:
      'Real-world operational bottlenecks, service rules, and edge-case constraints enter the pipeline as structured goals.',
  },
  {
    id: 'architecture',
    index: 'STAGE 01',
    title: 'Reasoning & Plan',
    role: 'Task decomposition & state graph',
    detail:
      'The agent interprets intent, breaks objectives into verifiable steps, and selects an execution strategy.',
  },
  {
    id: 'tools',
    index: 'STAGE 02',
    title: 'Tool Orchestration',
    role: 'APIs, memory & decision logic',
    detail:
      'Autonomous tool calls, conditional branching, and validation checks coordinate multi-step execution reliably.',
  },
  {
    id: 'outcome',
    index: 'OUTPUT',
    title: 'Automated Outcome',
    role: 'Practical, auditable resolution',
    detail:
      'Produces concrete decisions, completed workflow actions, and measurable business value without manual intervention.',
  },
];

export function ChallengeFlowGraphic() {
  const [activeId, setActiveId] = useState<string>('tools');
  const activeStage =
    FLOW_STAGES.find((s) => s.id === activeId) ?? FLOW_STAGES[0];

  return (
    <div className="border border-white/[0.10] bg-[#0F0F11]">
      {/* Architectural flow bar */}
      <div className="px-4 sm:px-6 py-3 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#A1A1AA]">
          Agent Execution Architecture
        </span>
        <span className="font-mono text-[11px] text-[#8E8E93]">
          Select a stage to inspect workflow behaviour
        </span>
      </div>

      {/* Horizontal on md+, clean vertical connector on mobile */}
      <div className="grid grid-cols-1 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-white/[0.08]">
        {FLOW_STAGES.map((stage, idx) => {
          const isActive = stage.id === activeId;
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => setActiveId(stage.id)}
              aria-pressed={isActive}
              className={`group text-left p-5 transition-colors flex flex-col justify-between gap-4 min-h-[120px] ${
                isActive
                  ? 'bg-[#18181B]'
                  : 'bg-[#0F0F11] hover:bg-[#141417]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-mono text-[11px] tracking-[0.12em] ${
                    isActive ? 'text-[#6366F1]' : 'text-[#8E8E93]'
                  }`}
                >
                  {stage.index}
                </span>
                {idx < FLOW_STAGES.length - 1 && (
                  <ArrowRight
                    className={`w-3.5 h-3.5 hidden md:block transition-transform ${
                      isActive
                        ? 'text-[#6366F1] translate-x-0.5'
                        : 'text-[#8E8E93]'
                    }`}
                    aria-hidden="true"
                  />
                )}
              </div>

              <div>
                <p className="text-[15px] font-medium text-white tracking-[-0.01em]">
                  {stage.title}
                </p>
                <p className="text-[12.5px] text-[#A1A1AA] mt-1">
                  {stage.role}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Animated schematic signal line + stage detail */}
      <div className="border-t border-white/[0.08] bg-[#0A0A0A] px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <svg
            width="44"
            height="14"
            viewBox="0 0 44 14"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect
              x="1"
              y="4"
              width="6"
              height="6"
              stroke="#6366F1"
              strokeWidth="1.2"
            />
            <line
              x1="7"
              y1="7"
              x2="37"
              y2="7"
              stroke="#6366F1"
              strokeWidth="1.2"
              className="landing-flow-line"
            />
            <rect x="37" y="4" width="6" height="6" fill="#6366F1" />
          </svg>
          <p className="text-[13.5px] text-[#A1A1AA] leading-relaxed">
            <span className="text-white font-medium mr-2">
              {activeStage.title}:
            </span>
            {activeStage.detail}
          </p>
        </div>
        <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#6366F1] shrink-0">
          {activeStage.index}
        </span>
      </div>
    </div>
  );
}
