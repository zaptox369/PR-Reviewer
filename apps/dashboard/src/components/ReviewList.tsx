import React, { useEffect, useRef, useState } from 'react';
import { ReviewSummary } from '../types/index.js';
import {
  GitPullRequest,
  Search,
  RotateCcw,
  ChevronRight,
  ChevronDown,
  Lock,
  X,
  Clock,
  Layers,
  ArrowUpDown,
} from 'lucide-react';

interface ReviewListProps {
  reviews: ReviewSummary[];
  loading: boolean;
  onSelectReview: (review: ReviewSummary) => void;
  onRefresh: () => void;
  canRefresh?: boolean;
  riskFilter?: string;
  onRiskFilterChange?: (risk: string) => void;
}

type SortMode = 'newest' | 'riskiest' | 'issues';

const RISK_WEIGHT: Record<string, number> = { high: 3, medium: 2, low: 1 };

export const ReviewList: React.FC<ReviewListProps> = ({
  reviews,
  loading,
  onSelectReview,
  onRefresh,
  canRefresh = true,
  riskFilter: controlledRiskFilter,
  onRiskFilterChange,
}) => {
  const [search, setSearch] = useState('');
  const [internalRiskFilter, setInternalRiskFilter] = useState<string>('all');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const riskFilter = controlledRiskFilter ?? internalRiskFilter;
  const setRiskFilter = (value: string) => {
    setInternalRiskFilter(value);
    onRiskFilterChange?.(value);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const filtered = reviews
    .filter((r) => {
      const q = search.toLowerCase();
      const matchSearch =
        !q ||
        r.prTitle.toLowerCase().includes(q) ||
        r.repo.toLowerCase().includes(q) ||
        r.prAuthor.toLowerCase().includes(q);
      const matchRisk = riskFilter === 'all' || r.risk === riskFilter;
      return matchSearch && matchRisk;
    })
    .sort((a, b) => {
      if (sortMode === 'riskiest') {
        const diff = (RISK_WEIGHT[b.risk] ?? 0) - (RISK_WEIGHT[a.risk] ?? 0);
        if (diff !== 0) return diff;
        return a.score - b.score;
      }
      if (sortMode === 'issues') {
        return b.commentsCount - a.commentsCount;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  return (
    <div className="surface overflow-hidden">
      <div className="p-4 md:p-5 border-b border-line flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-ultra/20 border border-ultra/40 flex items-center justify-center shrink-0">
            <GitPullRequest size={16} className="text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="head text-base text-white">Pull Request Reviews</h3>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-white/10 text-ice border border-line">
                {filtered.length}
              </span>
            </div>
            <p className="text-xs text-ice/60">
              Evaluated against safety policies, credential scanners, and multi-agent consensus
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
          <div className="flex items-center gap-1 bg-ink/70 p-1 rounded-full border border-line">
            {(['all', 'high', 'medium', 'low'] as const).map((r) => {
              const active = riskFilter === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRiskFilter(r)}
                  className={`px-3 py-1 text-xs font-semibold rounded-full capitalize transition-all ${
                    active
                      ? 'bg-white text-ink font-bold shadow-sm'
                      : 'text-ice/70 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {r}
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center gap-1 bg-ink/70 px-2.5 py-1 rounded-full border border-line text-xs text-ice/75">
            <ArrowUpDown size={12} className="text-ice/50" />
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="Sort pull requests"
              className="bg-transparent text-xs font-medium text-white focus:outline-none cursor-pointer"
            >
              <option value="newest" className="bg-ink text-white">Newest</option>
              <option value="riskiest" className="bg-ink text-white">Riskiest</option>
              <option value="issues" className="bg-ink text-white">Most Issues</option>
            </select>
          </div>

          <div className="relative flex-1 sm:flex-initial md:w-52">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-ice/50 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              className="input-field pl-8 pr-8 py-1 text-xs h-8"
              placeholder="Search title, repo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-ice/60 hover:text-white"
                aria-label="Clear search"
              >
                <X size={12} />
              </button>
            ) : (
              <kbd className="kbd text-[10px] py-0 px-1.5 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
                /
              </kbd>
            )}
          </div>

          {canRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="p-2 rounded-full border border-line text-ice/70 hover:text-white hover:bg-white/10 transition-colors"
              title="Refresh reviews"
            >
              <RotateCcw size={13} className={loading ? 'animate-spin' : ''} />
            </button>
          )}
        </div>
      </div>

      <div className="divide-y divide-line">
        {loading ? (
          <div className="p-8 space-y-4">
            <div className="shimmer h-14 w-full rounded-xl" />
            <div className="shimmer h-14 w-full rounded-xl" />
            <div className="shimmer h-14 w-full rounded-xl" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-ice/60 text-sm">
            <Layers size={36} className="text-ice/30 mx-auto mb-3" />
            <p className="font-semibold text-white">No pull requests match your criteria</p>
            <p className="text-xs text-ice/50 mt-1">
              Try adjusting the risk filter or run a simulation shock in the simulator.
            </p>
          </div>
        ) : (
          filtered.map((rev) => {
            const isHigh = rev.risk === 'high';
            const isMed = rev.risk === 'medium';
            const isExpanded = expandedId === rev.id;
            return (
              <div
                key={rev.id}
                onClick={() => onSelectReview(rev)}
                className="group p-4 md:p-5 hover:bg-ink-hover/60 transition-colors cursor-pointer space-y-3"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center font-mono font-bold text-sm shrink-0 border ${
                        isHigh
                          ? 'bg-ember/15 border-ember/30 text-ember'
                          : isMed
                          ? 'bg-amber/15 border-amber/30 text-amber'
                          : 'bg-mint/15 border-mint/30 text-mint'
                      }`}
                    >
                      {rev.score}
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-white text-sm group-hover:underline">
                          {rev.prTitle}
                        </span>
                        <span className="text-xs font-mono text-ice/50">
                          #{rev.prNumber || '1'}
                        </span>
                        <span
                          className={`badge uppercase text-[9px] ${
                            isHigh ? 'risk-high' : isMed ? 'risk-medium' : 'risk-low'
                          }`}
                        >
                          {rev.risk} Risk
                        </span>
                        {rev.secretsRedactedCount && rev.secretsRedactedCount > 0 ? (
                          <span className="badge bg-mint/15 text-mint border-mint/30 text-[9px]">
                            <Lock size={10} /> {rev.secretsRedactedCount} Secrets Masked
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-3 text-xs text-ice/60 flex-wrap">
                        <span className="font-mono text-ice/80">{rev.repo}</span>
                        <span>•</span>
                        <span>
                          by <strong className="text-white font-normal">{rev.prAuthor}</strong>
                        </span>
                        <span>•</span>
                        <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-ink border border-line text-ice/70">
                          {rev.prBranch}
                        </span>
                        <span>•</span>
                        <span>{rev.commentsCount} comments</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0 text-xs text-ice/60 self-end md:self-auto">
                    <span className="flex items-center gap-1 font-mono text-[11px] mr-1">
                      <Clock size={12} className="text-ice/40" />
                      {new Date(rev.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpandedId(isExpanded ? null : rev.id);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 border border-line text-[11px] font-medium text-ice/75 hover:text-white transition-colors"
                      aria-expanded={isExpanded}
                      title="Toggle summary preview"
                    >
                      <span>{isExpanded ? 'Hide' : 'Preview'}</span>
                      <ChevronDown
                        size={12}
                        className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                      />
                    </button>
                    <div className="w-7 h-7 rounded-full bg-white/5 border border-line flex items-center justify-center group-hover:bg-white/10 group-hover:translate-x-0.5 transition-all">
                      <ChevronRight size={14} className="text-ice/70 group-hover:text-white" />
                    </div>
                  </div>
                </div>

                {isExpanded && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="ml-0 md:ml-14 p-3.5 rounded-xl bg-ink/80 border border-line space-y-2.5 text-xs slide-up cursor-default"
                  >
                    <p className="text-ice/85 leading-relaxed">{rev.summary}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap gap-1.5">
                        {rev.securityConcerns.slice(0, 2).map((concern, i) => (
                          <span
                            key={i}
                            className="px-2 py-0.5 rounded bg-ember/15 border border-ember/30 text-ember text-[10px] font-mono"
                          >
                            {concern}
                          </span>
                        ))}
                        {rev.securityConcerns.length === 0 &&
                          rev.keyChanges.slice(0, 2).map((change, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded bg-white/5 border border-line text-ice/75 text-[10px] font-mono"
                            >
                              {change}
                            </span>
                          ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectReview(rev)}
                        className="btn-ghost text-[11px] py-1 px-3"
                      >
                        Inspect Full Verdict
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
