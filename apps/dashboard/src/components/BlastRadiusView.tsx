import React, { useState } from 'react';
import {
  Share2,
  CheckCircle2,
  Flame,
  Play,
  Pause,
  RotateCcw,
  Copy,
  Check,
  ShieldCheck,
} from 'lucide-react';
import { SpotlightCard } from './SpotlightCard.js';

interface BlastRadiusViewProps {
  onNotify?: (message: string, tone?: 'mint' | 'ember' | 'ultra' | 'ice') => void;
}

interface ShockScenario {
  id: string;
  name: string;
  category: string;
  shockMagnitude: string;
  description: string;
  nodes: {
    id: string;
    label: string;
    type: 'trigger' | 'service' | 'storage' | 'external';
    status: 'critical' | 'warning' | 'nominal';
    impact: string;
    details: string;
    guardrailRule: string;
  }[];
}

const SCENARIOS: ShockScenario[] = [
  {
    id: 'sqli',
    name: 'Unsanitized Raw SQL Query',
    category: 'Security Injection',
    shockMagnitude: '+85% Blast Risk',
    description: 'Direct string interpolation in auth query permits arbitrary execution across database tenants.',
    nodes: [
      {
        id: 'pr',
        label: 'PR #104: Auth Query',
        type: 'trigger',
        status: 'critical',
        impact: 'Direct Cause',
        details: 'Introduced raw db.$queryRawUnsafe() with string concatenation',
        guardrailRule: `rules:\n  - id: SEC-SQLI-001\n    severity: critical\n    paths: ["src/auth/**"]\n    forbid_pattern: "\\$queryRawUnsafe\\("\n    action: block_and_comment`,
      },
      {
        id: 'auth',
        label: 'Auth Gateway',
        type: 'service',
        status: 'critical',
        impact: '-95% Security',
        details: 'Session tokens forged; bypasses RBAC permission checks',
        guardrailRule: `rules:\n  - id: GATEWAY-AUTH-GUARD\n    severity: critical\n    require_middleware: ["verifyJwtSignature", "enforceRbac"]\n    target_service: auth-gateway`,
      },
      {
        id: 'db',
        label: 'PostgreSQL Primary',
        type: 'storage',
        status: 'critical',
        impact: 'Critical Leak',
        details: 'Full schema read access; potential table drop injection',
        guardrailRule: `rules:\n  - id: DB-PARAMETERIZED-ONLY\n    severity: critical\n    require_prepared_statements: true\n    disallow_dynamic_sql: true`,
      },
      {
        id: 'billing',
        label: 'Stripe Webhook',
        type: 'external',
        status: 'nominal',
        impact: 'Isolated',
        details: 'Webhook signatures verify independently',
        guardrailRule: `rules:\n  - id: WEBHOOK-HMAC-VERIFY\n    severity: high\n    enforce_timing_safe_hmac: true\n    target_service: stripe-webhook`,
      },
      {
        id: 'cache',
        label: 'Redis Session Store',
        type: 'storage',
        status: 'warning',
        impact: 'Stale Sessions',
        details: 'Poisoned auth tokens cached for 24h TTL',
        guardrailRule: `rules:\n  - id: SESSION-TTL-CAP\n    severity: medium\n    max_session_ttl_seconds: 3600\n    invalidate_on_role_change: true`,
      },
    ],
  },
  {
    id: 'race',
    name: 'Concurrent Ledger Race Condition',
    category: 'Concurrency Shock',
    shockMagnitude: '+62% Blast Risk',
    description: 'Missing optimistic lock on credit balances allows double-spend under high load.',
    nodes: [
      {
        id: 'pr',
        label: 'PR #112: Wallet Deduct',
        type: 'trigger',
        status: 'critical',
        impact: 'Direct Cause',
        details: 'Removed SELECT FOR UPDATE lock during async refactor',
        guardrailRule: `rules:\n  - id: CONC-TOCTOU-004\n    severity: critical\n    paths: ["src/services/ledger*"]\n    require_transaction_lock: true`,
      },
      {
        id: 'auth',
        label: 'Checkout API',
        type: 'service',
        status: 'warning',
        impact: 'Latency Spike',
        details: 'Retrying deadlocked transactions elevates CPU by 40%',
        guardrailRule: `rules:\n  - id: CHECKOUT-IDEMPOTENCY\n    severity: high\n    require_idempotency_key: true\n    max_retry_attempts: 3`,
      },
      {
        id: 'db',
        label: 'PostgreSQL Ledger',
        type: 'storage',
        status: 'critical',
        impact: 'Data Drift',
        details: 'Negative balance anomalies detected in test benchmark',
        guardrailRule: `rules:\n  - id: LEDGER-ATOMIC-DECREMENT\n    severity: critical\n    enforce_where_gte_guard: true\n    isolation_level: serializable`,
      },
      {
        id: 'billing',
        label: 'Payment Gateway',
        type: 'external',
        status: 'warning',
        impact: 'Duplicate Captures',
        details: 'Double charge calls sent to payment provider',
        guardrailRule: `rules:\n  - id: OUTBOX-BEFORE-WEBHOOK\n    severity: high\n    forbid_external_io_in_tx: true\n    require_outbox_pattern: true`,
      },
      {
        id: 'cache',
        label: 'Redis Rate Limiter',
        type: 'storage',
        status: 'nominal',
        impact: 'Normal',
        details: 'Sliding window counters operate as expected',
        guardrailRule: `rules:\n  - id: RATE-LIMIT-ATOMIC\n    severity: low\n    require_lua_atomic_eval: true`,
      },
    ],
  },
  {
    id: 'schema',
    name: 'Breaking Schema Column Drop',
    category: 'Architecture Shock',
    shockMagnitude: '+45% Blast Risk',
    description: 'Renamed legacy foreign key without backward-compatible dual-write migration.',
    nodes: [
      {
        id: 'pr',
        label: 'PR #98: Rename OrgId',
        type: 'trigger',
        status: 'critical',
        impact: 'Direct Cause',
        details: 'Dropped organization_id in favor of tenant_id',
        guardrailRule: `rules:\n  - id: SCHEMA-EXPAND-CONTRACT\n    severity: high\n    paths: ["prisma/migrations/**"]\n    require_dual_write_phase: true`,
      },
      {
        id: 'auth',
        label: 'Mobile GraphQL API',
        type: 'service',
        status: 'critical',
        impact: '500 Crashes',
        details: 'Old iOS/Android clients crash requesting deprecated field',
        guardrailRule: `rules:\n  - id: GRAPHQL-NON-BREAKING\n    severity: critical\n    forbid_column_drop_within_days: 30\n    keep_alias_resolver: true`,
      },
      {
        id: 'db',
        label: 'Database Replica',
        type: 'storage',
        status: 'nominal',
        impact: 'Synced',
        details: 'Replication lag remains nominal at 12ms',
        guardrailRule: `rules:\n  - id: REPLICA-LAG-GUARD\n    severity: medium\n    max_migration_lock_ms: 250`,
      },
      {
        id: 'billing',
        label: 'Reporting Pipeline',
        type: 'external',
        status: 'warning',
        impact: 'Job Failure',
        details: 'Nightly ETL pipeline fails due to missing column',
        guardrailRule: `rules:\n  - id: ETL-CONTRACT-CHECK\n    severity: medium\n    verify_downstream_views: true`,
      },
      {
        id: 'cache',
        label: 'Redis Cache',
        type: 'storage',
        status: 'warning',
        impact: 'Key Invalidation',
        details: 'Cache serialization errors spike across clusters',
        guardrailRule: `rules:\n  - id: CACHE-KEY-VERSIONING\n    severity: medium\n    require_schema_version_prefix: true`,
      },
    ],
  },
];

export const BlastRadiusView: React.FC<BlastRadiusViewProps> = ({ onNotify }) => {
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>('sqli');
  const [activeNodeId, setActiveNodeId] = useState<string>('auth');
  const [guardrailGeneratedFor, setGuardrailGeneratedFor] = useState<string | null>(null);
  const [flowPlaying, setFlowPlaying] = useState<boolean>(true);
  const [shockwaveKey, setShockwaveKey] = useState<number>(1);
  const [copiedRule, setCopiedRule] = useState<boolean>(false);

  const currentScenario = SCENARIOS.find((s) => s.id === selectedScenarioId) || SCENARIOS[0];
  const activeNode = currentScenario.nodes.find((n) => n.id === activeNodeId) || currentScenario.nodes[0];

  const regressionPct =
    activeNode.status === 'critical' ? 92 : activeNode.status === 'warning' ? 48 : 3;

  const handleCopyYaml = () => {
    void navigator.clipboard.writeText(activeNode.guardrailRule);
    setCopiedRule(true);
    onNotify?.(`Copied guardrail YAML for ${activeNode.label}`, 'mint');
    window.setTimeout(() => setCopiedRule(false), 1800);
  };

  const handleReplayShockwave = () => {
    setFlowPlaying(true);
    setShockwaveKey((k) => k + 1);
  };

  const haloFor = (nodeId: string, cx: number, cy: number, r: number, color: string) =>
    activeNodeId === nodeId ? (
      <circle
        cx={cx}
        cy={cy}
        r={r + 8}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeOpacity="0.65"
        strokeDasharray="3 3"
      />
    ) : null;

  return (
    <div className="space-y-4 slide-up">
      <div className="surface p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-ice/60 uppercase tracking-wider mr-2">
            Simulate shock scenario:
          </span>
          {SCENARIOS.map((s) => {
            const isSelected = selectedScenarioId === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSelectedScenarioId(s.id);
                  setActiveNodeId(s.nodes[1].id);
                  setGuardrailGeneratedFor(null);
                  setShockwaveKey((k) => k + 1);
                }}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all flex items-center gap-2 ${
                  isSelected
                    ? 'bg-white text-ink shadow-md font-bold'
                    : 'bg-white/5 text-ice/80 border border-line hover:bg-white/10 hover:text-white'
                }`}
              >
                <span>{s.name}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full leading-none ${
                    isSelected ? 'bg-ink/10 text-ink' : 'bg-white/10 text-ice/75'
                  }`}
                >
                  {s.category}
                </span>
              </button>
            );
          })}
        </div>

        <div className="px-3.5 py-1.5 rounded-full bg-ember/15 border border-ember/30 text-ember text-xs font-bold flex items-center gap-2 shrink-0">
          <Flame size={14} />
          {currentScenario.shockMagnitude}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <SpotlightCard
          glowColor="ultra"
          className="lg:col-span-8 surface p-6 flex flex-col justify-between"
        >
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 mb-4">
            <span className="text-xs font-bold text-ice/70 uppercase tracking-wider flex items-center gap-2">
              <Share2 size={14} className="text-ice" />
              Service Dependency Graph
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFlowPlaying((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 hover:bg-white/10 border border-line text-[11px] font-mono text-ice hover:text-white transition-colors"
              >
                {flowPlaying ? <Pause size={11} /> : <Play size={11} />}
                <span>{flowPlaying ? 'Pause Flow' : 'Play Flow'}</span>
              </button>
              <button
                type="button"
                onClick={handleReplayShockwave}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-ember/15 hover:bg-ember/25 border border-ember/30 text-[11px] font-mono text-ember transition-colors"
              >
                <RotateCcw size={11} />
                <span>Replay Shockwave</span>
              </button>
            </div>
          </div>

          <div className="relative z-10 py-6 flex items-center justify-center">
            <svg key={shockwaveKey} viewBox="0 0 700 280" className="w-full h-auto select-none">
              <defs>
                <linearGradient id="gradUltra" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#1a2fd4" stopOpacity="0.8" />
                  <stop offset="100%" stopColor="#ff5a2c" stopOpacity="0.8" />
                </linearGradient>
                <filter id="packetGlow" x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur stdDeviation="2.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              <path
                id="edge-pr-auth"
                d="M 120 140 Q 230 80 340 90"
                fill="none"
                stroke={currentScenario.nodes[1].status === 'critical' ? '#ff5a2c' : '#1a2fd4'}
                strokeWidth="2.5"
                className={`edge-flow opacity-80${flowPlaying ? '' : ' edge-flow-paused'}`}
              />
              <path
                id="edge-pr-cache"
                d="M 120 140 Q 230 200 340 190"
                fill="none"
                stroke={currentScenario.nodes[4].status === 'warning' ? '#f59e0b' : '#1fa98a'}
                strokeWidth="2"
                className={`edge-flow opacity-65${flowPlaying ? '' : ' edge-flow-paused'}`}
              />
              <path
                id="edge-auth-db"
                d="M 340 90 L 560 90"
                fill="none"
                stroke={currentScenario.nodes[2].status === 'critical' ? '#ff5a2c' : '#1fa98a'}
                strokeWidth="2.5"
                className={`edge-flow opacity-80${flowPlaying ? '' : ' edge-flow-paused'}`}
              />
              <path
                id="edge-auth-ext"
                d="M 340 90 Q 450 140 560 200"
                fill="none"
                stroke={currentScenario.nodes[3].status === 'warning' ? '#f59e0b' : 'rgba(255, 255, 255, 0.25)'}
                strokeWidth="2"
                className={`edge-flow opacity-60${flowPlaying ? '' : ' edge-flow-paused'}`}
              />

              {flowPlaying && (
                <>
                  <circle r="4" fill="#ff5a2c" filter="url(#packetGlow)">
                    <animateMotion dur="1.6s" repeatCount="indefinite">
                      <mpath href="#edge-pr-auth" />
                    </animateMotion>
                  </circle>
                  <circle r="3.5" fill="#f59e0b" filter="url(#packetGlow)">
                    <animateMotion dur="2.1s" repeatCount="indefinite">
                      <mpath href="#edge-pr-cache" />
                    </animateMotion>
                  </circle>
                  <circle
                    r="4"
                    fill={currentScenario.nodes[2].status === 'critical' ? '#ff5a2c' : '#1fa98a'}
                    filter="url(#packetGlow)"
                  >
                    <animateMotion dur="1.5s" begin="0.35s" repeatCount="indefinite">
                      <mpath href="#edge-auth-db" />
                    </animateMotion>
                  </circle>
                  <circle
                    r="3.5"
                    fill={currentScenario.nodes[3].status === 'warning' ? '#f59e0b' : '#d4d4d8'}
                    filter="url(#packetGlow)"
                  >
                    <animateMotion dur="2.3s" begin="0.5s" repeatCount="indefinite">
                      <mpath href="#edge-auth-ext" />
                    </animateMotion>
                  </circle>
                </>
              )}

              <g
                onClick={() => setActiveNodeId(currentScenario.nodes[0].id)}
                className="cursor-pointer transition-transform hover:scale-105"
              >
                {haloFor(currentScenario.nodes[0].id, 120, 140, 32, '#ff5a2c')}
                <circle cx="120" cy="140" r="32" fill="#000000" stroke="#ff5a2c" strokeWidth="2.5" />
                <circle cx="120" cy="140" r="38" fill="none" stroke="#ff5a2c" strokeWidth="1" className="orb-ring" />
                <text x="120" y="137" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="700">
                  PR DIFF
                </text>
                <text x="120" y="151" textAnchor="middle" fill="#ff5a2c" fontSize="9" fontWeight="600">
                  TRIGGER
                </text>
              </g>

              <g
                onClick={() => setActiveNodeId(currentScenario.nodes[1].id)}
                className="cursor-pointer transition-transform hover:scale-105"
              >
                {haloFor(
                  currentScenario.nodes[1].id,
                  340,
                  90,
                  30,
                  currentScenario.nodes[1].status === 'critical' ? '#ff5a2c' : '#f59e0b'
                )}
                <circle
                  cx="340"
                  cy="90"
                  r="30"
                  fill="#000000"
                  stroke={currentScenario.nodes[1].status === 'critical' ? '#ff5a2c' : '#f59e0b'}
                  strokeWidth="2.5"
                />
                <text x="340" y="87" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="700">
                  GATEWAY
                </text>
                <text
                  x="340"
                  y="101"
                  textAnchor="middle"
                  fill={currentScenario.nodes[1].status === 'critical' ? '#ff5a2c' : '#f59e0b'}
                  fontSize="8"
                  fontWeight="600"
                >
                  {currentScenario.nodes[1].status.toUpperCase()}
                </text>
              </g>

              <g
                onClick={() => setActiveNodeId(currentScenario.nodes[2].id)}
                className="cursor-pointer transition-transform hover:scale-105"
              >
                {haloFor(
                  currentScenario.nodes[2].id,
                  560,
                  90,
                  30,
                  currentScenario.nodes[2].status === 'critical' ? '#ff5a2c' : '#1fa98a'
                )}
                <circle
                  cx="560"
                  cy="90"
                  r="30"
                  fill="#000000"
                  stroke={currentScenario.nodes[2].status === 'critical' ? '#ff5a2c' : '#1fa98a'}
                  strokeWidth="2.5"
                />
                <text x="560" y="87" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="700">
                  DATABASE
                </text>
                <text
                  x="560"
                  y="101"
                  textAnchor="middle"
                  fill={currentScenario.nodes[2].status === 'critical' ? '#ff5a2c' : '#1fa98a'}
                  fontSize="8"
                  fontWeight="600"
                >
                  {currentScenario.nodes[2].status.toUpperCase()}
                </text>
              </g>

              <g
                onClick={() => setActiveNodeId(currentScenario.nodes[4].id)}
                className="cursor-pointer transition-transform hover:scale-105"
              >
                {haloFor(
                  currentScenario.nodes[4].id,
                  340,
                  190,
                  28,
                  currentScenario.nodes[4].status === 'warning' ? '#f59e0b' : '#1fa98a'
                )}
                <circle
                  cx="340"
                  cy="190"
                  r="28"
                  fill="#000000"
                  stroke={currentScenario.nodes[4].status === 'warning' ? '#f59e0b' : '#1fa98a'}
                  strokeWidth="2"
                />
                <text x="340" y="188" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="600">
                  REDIS
                </text>
                <text x="340" y="200" textAnchor="middle" fill="#d4d4d8" fontSize="8">
                  CACHE
                </text>
              </g>

              <g
                onClick={() => setActiveNodeId(currentScenario.nodes[3].id)}
                className="cursor-pointer transition-transform hover:scale-105"
              >
                {haloFor(
                  currentScenario.nodes[3].id,
                  560,
                  200,
                  28,
                  currentScenario.nodes[3].status === 'warning' ? '#f59e0b' : '#1fa98a'
                )}
                <circle
                  cx="560"
                  cy="200"
                  r="28"
                  fill="#000000"
                  stroke={currentScenario.nodes[3].status === 'warning' ? '#f59e0b' : '#1fa98a'}
                  strokeWidth="2"
                />
                <text x="560" y="198" textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="600">
                  EXTERNAL
                </text>
                <text x="560" y="210" textAnchor="middle" fill="#d4d4d8" fontSize="8">
                  WEBHOOK
                </text>
              </g>
            </svg>
          </div>

          <div className="relative z-10 pt-4 border-t border-line flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-ice/60 font-medium">Nodes in path:</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {currentScenario.nodes.map((node) => {
                const isActive = activeNodeId === node.id;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setActiveNodeId(node.id)}
                    className={`px-3 py-1 rounded-full text-xs font-mono transition-all ${
                      isActive
                        ? 'bg-white text-ink font-bold'
                        : 'bg-ink border border-line text-ice/70 hover:text-white'
                    }`}
                  >
                    {node.label}
                  </button>
                );
              })}
            </div>
          </div>
        </SpotlightCard>

        <SpotlightCard
          glowColor={activeNode.status === 'critical' ? 'ember' : 'mint'}
          className="lg:col-span-4 surface p-5 flex flex-col justify-between space-y-4"
        >
          <div className="relative z-10">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <span className="text-xs font-bold text-ice/60 uppercase tracking-widest">
                Target Node Telemetry
              </span>
              <span
                className={`badge uppercase text-[10px] ${
                  activeNode.status === 'critical'
                    ? 'risk-high'
                    : activeNode.status === 'warning'
                    ? 'risk-medium'
                    : 'risk-low'
                }`}
              >
                {activeNode.status}
              </span>
            </div>

            <div className="mt-4 space-y-3">
              <h3 className="head text-xl text-white">{activeNode.label}</h3>
              <div className="p-3 rounded-xl bg-ink/70 border border-line">
                <div className="text-[11px] font-bold uppercase text-ice/60 mb-1">
                  Expected Impact
                </div>
                <div
                  className={`text-base font-bold font-mono ${
                    activeNode.status === 'critical'
                      ? 'text-ember'
                      : activeNode.status === 'warning'
                      ? 'text-amber'
                      : 'text-mint'
                  }`}
                >
                  {activeNode.impact}
                </div>
              </div>

              <div>
                <span className="text-xs font-semibold text-ice/80 block mb-1">
                  Impact Analysis
                </span>
                <p className="text-xs text-ice/85 leading-relaxed">{activeNode.details}</p>
              </div>

              <div className="p-3 rounded-xl bg-ink/40 border border-line space-y-2.5 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-ice/70">
                    <span>Regression Probability</span>
                    <span className="font-mono font-semibold text-white">{regressionPct}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-ink overflow-hidden border border-line">
                    <div
                      style={{ width: `${regressionPct}%` }}
                      className={`h-full transition-all duration-500 ${
                        activeNode.status === 'critical'
                          ? 'bg-ember'
                          : activeNode.status === 'warning'
                          ? 'bg-amber'
                          : 'bg-mint'
                      }`}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between text-ice/70">
                  <span>Downstream Dependents</span>
                  <span className="font-mono font-semibold text-white">7 services</span>
                </div>
                <div className="flex items-center justify-between text-ice/70">
                  <span>Rollback Complexity</span>
                  <span className="font-mono font-semibold text-white">
                    {activeNode.status === 'critical' ? 'High (DB stateful)' : 'Low'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 pt-4 border-t border-line space-y-2.5">
            {guardrailGeneratedFor === activeNode.id && (
              <div className="rounded-xl bg-ink border border-mint/30 overflow-hidden slide-up">
                <div className="px-3 py-1.5 border-b border-line bg-mint/10 flex items-center justify-between text-[10px] font-mono text-mint">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <ShieldCheck size={12} /> .prreviewer.yml rule
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyYaml}
                    className="inline-flex items-center gap-1 text-ice hover:text-white transition-colors"
                  >
                    {copiedRule ? <Check size={11} className="text-mint" /> : <Copy size={11} />}
                    <span>{copiedRule ? 'Copied' : 'Copy YAML'}</span>
                  </button>
                </div>
                <pre className="p-2.5 text-[11px] font-mono text-ice/90 overflow-x-auto leading-relaxed">
                  <code>{activeNode.guardrailRule}</code>
                </pre>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setGuardrailGeneratedFor(activeNode.id);
                onNotify?.(`Generated guardrail rule for ${activeNode.label}`, 'mint');
              }}
              className="w-full btn-primary text-xs py-2.5 justify-center font-bold"
            >
              {guardrailGeneratedFor === activeNode.id ? (
                <>
                  <CheckCircle2 size={14} className="text-mint-deep" />
                  <span>Guardrail Policy Active</span>
                </>
              ) : (
                <span>Generate Guardrail Rule</span>
              )}
            </button>
          </div>
        </SpotlightCard>
      </div>
    </div>
  );
};
