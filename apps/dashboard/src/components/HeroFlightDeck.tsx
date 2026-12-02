import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Flame,
  Lock,
  RefreshCw,
  ShieldAlert,
  Terminal,
} from 'lucide-react';
import { SpotlightCard } from './SpotlightCard.js';

interface HeroFlightDeckProps {
  onLaunchSimulator: (presetId: string) => void;
  onNotify?: (message: string, tone?: 'mint' | 'ember' | 'ultra' | 'ice') => void;
}

interface DeckPreset {
  id: 'sqliAndSecrets' | 'raceCondition' | 'authBypass';
  label: string;
  repo: string;
  file: string;
  score: number;
  secretsRedacted: number;
  summary: string;
  diffLines: { type: 'add' | 'del' | 'ctx'; text: string }[];
  patchLines: string[];
  votes: { role: string; agent: string; stance: 'BLOCK' | 'WARN' | 'ADVISORY'; reason: string }[];
}

const DECK_PRESETS: DeckPreset[] = [
  {
    id: 'sqliAndSecrets',
    label: 'SQLi + Secret',
    repo: 'acme-cloud/auth-gateway',
    file: 'src/auth/login.ts:24',
    score: 22,
    secretsRedacted: 2,
    summary: 'Raw SQL string interpolation paired with hardcoded credential.',
    diffLines: [
      { type: 'add', text: '+ const apiKey = "[REDACTED_SECRET:API_KEY:9f3a]";' },
      { type: 'add', text: '+ const q = "SELECT * FROM users WHERE user = \'" + username + "\'";' },
      { type: 'del', text: '- return db.users.findUnique({ where: { username } });' },
    ],
    patchLines: [
      'const apiKey = process.env.SERVICE_API_KEY;',
      'return db.query("SELECT * FROM users WHERE username = $1", [username]);',
    ],
    votes: [
      { role: 'Security Hawk', agent: 'Alpha-Sec', stance: 'BLOCK', reason: 'Critical SQLi vector & credential literal redacted in-memory.' },
      { role: 'Arch Purist', agent: 'Beta-Arch', stance: 'BLOCK', reason: 'Bypasses parameterized ORM boundary and exposes row columns.' },
      { role: 'SRE Lead', agent: 'Gamma-Ops', stance: 'WARN', reason: 'Uncached dynamic SQL spikes Postgres query planner CPU.' },
    ],
  },
  {
    id: 'raceCondition',
    label: 'Ledger Race',
    repo: 'acme-cloud/payment-ledger',
    file: 'src/services/ledger.ts:46',
    score: 38,
    secretsRedacted: 0,
    summary: 'Non-atomic wallet balance read before external webhook dispatch.',
    diffLines: [
      { type: 'ctx', text: '  if (!wallet || wallet.balance < amount) throw new Error("Low");' },
      { type: 'add', text: '+ await sendPayoutWebhook(userId, amount);' },
      { type: 'add', text: '+ return db.wallets.update({ data: { balance: wallet.balance - amount } });' },
    ],
    patchLines: [
      'return db.$transaction(async (tx) => {',
      '  const res = await tx.wallets.updateMany({ where: { userId, balance: { gte: amount } }, data: { balance: { decrement: amount } } });',
      '  if (res.count === 0) throw new Error("Insufficient funds");',
      '});',
    ],
    votes: [
      { role: 'Security Hawk', agent: 'Alpha-Sec', stance: 'BLOCK', reason: 'TOCTOU race allows parallel payouts to double-spend funds.' },
      { role: 'Arch Purist', agent: 'Beta-Arch', stance: 'BLOCK', reason: 'External webhook executes before durable ledger debit commit.' },
      { role: 'SRE Lead', agent: 'Gamma-Ops', stance: 'BLOCK', reason: 'Concurrent balance writes clobber intermediate deposits.' },
    ],
  },
  {
    id: 'authBypass',
    label: 'Auth IDOR',
    repo: 'acme-cloud/billing-api',
    file: 'src/routes/invoices.ts:63',
    score: 31,
    secretsRedacted: 0,
    summary: 'Missing tenant orgId scope allows cross-tenant invoice reads.',
    diffLines: [
      { type: 'del', text: '- where: { id: req.params.invoiceId, orgId: req.user.orgId }' },
      { type: 'add', text: '+ const invoice = await db.invoices.findUnique({' },
      { type: 'add', text: '+   where: { id: req.params.invoiceId }' },
    ],
    patchLines: [
      'const invoice = await db.invoices.findFirst({',
      '  where: { id: req.params.invoiceId, orgId: req.user.orgId },',
      '});',
      'if (!invoice) return res.status(404).json({ error: "Not found" });',
    ],
    votes: [
      { role: 'Security Hawk', agent: 'Alpha-Sec', stance: 'BLOCK', reason: 'Unscoped lookup lets any caller enumerate foreign tenant invoices.' },
      { role: 'Arch Purist', agent: 'Beta-Arch', stance: 'BLOCK', reason: 'Violates .prreviewer.yml tenant isolation contract.' },
      { role: 'SRE Lead', agent: 'Gamma-Ops', stance: 'ADVISORY', reason: 'Missing explicit 404 handling returns HTTP 200 null payload.' },
    ],
  },
];

const SCAN_STAGES = ['HMAC', 'Redactor', '3 Agents'] as const;

export const HeroFlightDeck: React.FC<HeroFlightDeckProps> = ({
  onLaunchSimulator,
  onNotify,
}) => {
  const [activePresetId, setActivePresetId] = useState<DeckPreset['id']>('sqliAndSecrets');
  const [deckView, setDeckView] = useState<'diff' | 'patch' | 'votes'>('diff');
  const [scanning, setScanning] = useState(false);
  const [scanStage, setScanStage] = useState(3);
  const [copiedPatch, setCopiedPatch] = useState(false);
  const timersRef = useRef<number[]>([]);

  const preset = DECK_PRESETS.find((p) => p.id === activePresetId) ?? DECK_PRESETS[0];

  const clearTimers = () => {
    for (const t of timersRef.current) window.clearTimeout(t);
    timersRef.current = [];
  };

  useEffect(() => clearTimers, []);

  const triggerScan = (nextPresetId?: DeckPreset['id']) => {
    clearTimers();
    if (nextPresetId) setActivePresetId(nextPresetId);
    setScanning(true);
    setScanStage(0);
    timersRef.current.push(
      window.setTimeout(() => setScanStage(1), 150),
      window.setTimeout(() => setScanStage(2), 340),
      window.setTimeout(() => {
        setScanStage(3);
        setScanning(false);
      }, 550)
    );
  };

  const handleCopyPatch = () => {
    void navigator.clipboard.writeText(preset.patchLines.join('\n'));
    setCopiedPatch(true);
    onNotify?.('Copied auto-fix patch to clipboard', 'mint');
    window.setTimeout(() => setCopiedPatch(false), 1800);
  };

  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (preset.score / 100) * circumference;

  return (
    <SpotlightCard
      glowColor="ember"
      className={`w-full lg:w-[440px] shrink-0 rounded-2xl bg-ink/90 border border-line-bright p-4 sm:p-5 space-y-3.5 shadow-card ${
        scanning ? 'scan-sweep' : ''
      }`}
    >
      <div className="relative z-10 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-ember animate-pulse shrink-0" />
            <span className="text-[11px] font-bold uppercase tracking-widest text-ice/75 truncate">
              Interactive Flight Deck
            </span>
          </div>
          <button
            type="button"
            onClick={() => triggerScan()}
            disabled={scanning}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 border border-line text-[11px] font-mono text-ice hover:text-white transition-colors disabled:opacity-60"
          >
            <RefreshCw size={11} className={scanning ? 'animate-spin text-ember' : ''} />
            <span>{scanning ? 'Scanning' : 'Re-Scan'}</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {DECK_PRESETS.map((item) => {
            const active = item.id === activePresetId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => triggerScan(item.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all truncate border ${
                  active
                    ? 'bg-white text-ink border-white shadow-sm'
                    : 'bg-white/5 text-ice/75 border-line hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-ink-card border border-line">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
              <svg width="48" height="48" viewBox="0 0 48 48" className="-rotate-90" aria-hidden="true">
                <circle
                  cx="24"
                  cy="24"
                  r={radius}
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.08)"
                  strokeWidth="4"
                />
                <circle
                  cx="24"
                  cy="24"
                  r={radius}
                  fill="none"
                  stroke={preset.score < 35 ? '#ff5a2c' : '#f59e0b'}
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-500"
                />
              </svg>
              <span className="absolute font-mono text-xs font-extrabold text-white">
                {preset.score}
              </span>
            </div>

            <div className="min-w-0 space-y-0.5">
              <div className="text-xs font-mono font-semibold text-white truncate">{preset.file}</div>
              <div className="text-[11px] text-ice/65 line-clamp-1">{preset.summary}</div>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-mint/15 border border-mint/30 text-mint font-mono text-[10px] font-semibold shrink-0">
            <Lock size={10} />
            {preset.secretsRedacted} redacted
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
          <div className="flex items-center gap-1.5">
            {SCAN_STAGES.map((stage, idx) => {
              const done = scanStage > idx;
              const current = scanning && scanStage === idx;
              return (
                <span
                  key={stage}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border transition-colors ${
                    done
                      ? 'bg-mint/15 border-mint/30 text-mint'
                      : current
                      ? 'bg-ember/20 border-ember/40 text-ember'
                      : 'bg-white/5 border-line text-ice/50'
                  }`}
                >
                  {done ? <CheckCircle2 size={10} /> : <ShieldAlert size={10} />}
                  {stage}
                </span>
              );
            })}
          </div>
          <span className="text-ice/50">{preset.repo.split('/')[1]}</span>
        </div>

        <div className="rounded-xl bg-ink border border-line overflow-hidden">
          <div className="px-2.5 py-1.5 border-b border-line bg-ink-soft flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'diff', label: 'Scrubbed Diff' },
                  { id: 'patch', label: 'Auto-Fix Patch' },
                  { id: 'votes', label: '3-Agent Votes' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDeckView(tab.id)}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                    deckView === tab.id
                      ? 'bg-white/15 text-white font-semibold'
                      : 'text-ice/60 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleCopyPatch}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-mono text-ice/75 hover:text-white hover:bg-white/10 transition-colors"
              title="Copy Auto-Fix Patch"
            >
              {copiedPatch ? <Check size={11} className="text-mint" /> : <Copy size={11} />}
              <span>{copiedPatch ? 'Copied' : 'Copy Patch'}</span>
            </button>
          </div>

          <div className="p-3 min-h-[108px] text-[11px] font-mono leading-relaxed">
            {deckView === 'diff' && (
              <div className="space-y-1">
                {preset.diffLines.map((line, idx) => (
                  <div
                    key={idx}
                    className={`px-2 py-0.5 rounded truncate ${
                      line.type === 'add'
                        ? 'bg-ember/15 text-ember-soft border-l-2 border-ember'
                        : line.type === 'del'
                        ? 'bg-white/5 text-ice/45 line-through'
                        : 'text-ice/70'
                    }`}
                  >
                    {line.text}
                  </div>
                ))}
              </div>
            )}

            {deckView === 'patch' && (
              <div className="space-y-1">
                {preset.patchLines.map((line, idx) => (
                  <div key={idx} className="px-2 py-0.5 rounded bg-mint/10 text-mint-soft truncate">
                    {line}
                  </div>
                ))}
              </div>
            )}

            {deckView === 'votes' && (
              <div className="space-y-1.5 font-sans">
                {preset.votes.map((vote) => (
                  <div
                    key={vote.agent}
                    className="flex items-start justify-between gap-2 px-2 py-1 rounded bg-white/5"
                  >
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold text-white">{vote.role}</span>
                      <p className="text-[10px] text-ice/70 truncate">{vote.reason}</p>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold shrink-0 border ${
                        vote.stance === 'BLOCK'
                          ? 'bg-ember/20 text-ember border-ember/40'
                          : vote.stance === 'WARN'
                          ? 'bg-amber/15 text-amber border-amber/30'
                          : 'bg-mint/15 text-mint border-mint/30'
                      }`}
                    >
                      {vote.stance}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onLaunchSimulator(activePresetId)}
          className="btn-ember w-full py-2.5 text-xs font-bold justify-center"
        >
          <Terminal size={13} />
          <span>Open in Full Simulator</span>
          <Flame size={12} />
          <ArrowRight size={13} />
        </button>
      </div>
    </SpotlightCard>
  );
};
