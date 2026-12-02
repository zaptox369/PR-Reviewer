import React, { useEffect, useState } from 'react';
import { SystemStats } from '../types/index.js';
import { GitPullRequest, Zap, TrendingUp, Lock, Activity, ArrowUpRight, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { SpotlightCard, SpotlightGlowColor } from './SpotlightCard.js';
import type { Tab } from './Navbar.js';

interface StatsCardsProps {
  stats: SystemStats | null;
  loading: boolean;
  activeRiskFilter?: 'all' | 'high' | 'medium' | 'low';
  onSelectRiskFilter?: (risk: 'all' | 'high' | 'medium' | 'low') => void;
  onNavigateTab?: (tab: Tab) => void;
}

function useAnimatedNumber(target: number, durationMs = 450): number {
  const [value, setValue] = useState(target);

  useEffect(() => {
    if (typeof window === 'undefined') {
      setValue(target);
      return;
    }
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || durationMs <= 0) {
      setValue(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const from = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(from + (target - from) * eased);
      if (progress < 1) {
        raf = window.requestAnimationFrame(tick);
      } else {
        setValue(target);
      }
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [target, durationMs]);

  return value;
}

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  badgeText,
  badgeColor = 'ice',
  glowColor = 'ice',
  loading,
  bars = false,
  onClick,
  actionHint,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  icon: LucideIcon;
  badgeText?: string;
  badgeColor?: 'ember' | 'mint' | 'ultra' | 'ice';
  glowColor?: SpotlightGlowColor;
  loading: boolean;
  bars?: boolean;
  onClick?: () => void;
  actionHint?: string;
}) {
  const badgeCls = {
    ember: 'bg-ember/15 text-ember border-ember/30',
    mint: 'bg-mint/15 text-mint border-mint/30',
    ultra: 'bg-ultra/20 text-ice border-ultra/40',
    ice: 'bg-white/10 text-ice border-line',
  }[badgeColor];

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!onClick) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  };

  return (
    <SpotlightCard
      glowColor={glowColor}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      title={actionHint}
      className={`surface surface-hover p-5 flex flex-col justify-between group ${
        onClick ? 'cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ultra' : ''
      }`}
    >
      <div className="relative z-10 flex items-center justify-between gap-2 mb-3">
        <span className="text-[11px] font-bold text-ice/60 uppercase tracking-widest flex items-center gap-1.5">
          <Icon size={13} className="text-ice/70" />
          {label}
        </span>
        {badgeText && (
          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${badgeCls}`}>
            {badgeText}
          </span>
        )}
      </div>

      {loading ? (
        <div className="shimmer h-9 w-2/3 rounded-lg my-1 relative z-10" />
      ) : (
        <div className="relative z-10 flex items-baseline justify-between gap-3">
          <div className="display text-3xl md:text-4xl text-white font-extrabold tracking-tight">
            {value}
          </div>
          {bars && (
            <div className="flex items-end gap-1 h-7 pb-1" aria-hidden="true">
              <span className="w-1.5 bg-ultra rounded-full h-3 bar-live" style={{ animationDelay: '0s' }} />
              <span className="w-1.5 bg-ice rounded-full h-5 bar-live" style={{ animationDelay: '0.2s' }} />
              <span className="w-1.5 bg-ember rounded-full h-7 bar-live" style={{ animationDelay: '0.4s' }} />
              <span className="w-1.5 bg-mint rounded-full h-4 bar-live" style={{ animationDelay: '0.1s' }} />
            </div>
          )}
        </div>
      )}

      <div className="relative z-10 mt-3 text-xs text-ice/70 flex items-center justify-between gap-2">
        {loading ? (
          <div className="shimmer h-3.5 w-1/2 rounded" />
        ) : (
          <>
            <span>{sub}</span>
            {onClick && (
              <ArrowUpRight
                size={13}
                className="text-ice/40 group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0"
              />
            )}
          </>
        )}
      </div>
    </SpotlightCard>
  );
}

export const StatsCards: React.FC<StatsCardsProps> = ({
  stats,
  loading,
  activeRiskFilter = 'all',
  onSelectRiskFilter,
  onNavigateTab,
}) => {
  const highRisk = stats?.riskDistribution.high ?? 0;
  const medRisk = stats?.riskDistribution.medium ?? 0;
  const lowRisk = stats?.riskDistribution.low ?? 0;
  const totalRisks = highRisk + medRisk + lowRisk || 1;

  const pctHigh = Math.round((highRisk / totalRisks) * 100);
  const pctMed = Math.round((medRisk / totalRisks) * 100);
  const pctLow = Math.max(0, 100 - pctHigh - pctMed);

  const animatedReviews = Math.round(useAnimatedNumber(stats?.totalReviews ?? 0));
  const animatedScore = Math.round(useAnimatedNumber(stats?.avgScore ?? 0));
  const animatedSecrets = Math.round(useAnimatedNumber(stats?.secretsRedactedTotal ?? 0));
  const targetLatency = stats?.avgDurationMs ? stats.avgDurationMs / 1000 : 1.4;
  const animatedLatency = useAnimatedNumber(targetLatency);

  const toggleRisk = (risk: 'high' | 'medium' | 'low') => {
    if (!onSelectRiskFilter) return;
    onSelectRiskFilter(activeRiskFilter === risk ? 'all' : risk);
  };

  const riskItems: {
    id: 'high' | 'medium' | 'low';
    label: string;
    short: string;
    pct: number;
    bg: string;
    dot: string;
    ring: string;
  }[] = [
    { id: 'high', label: 'High', short: 'High', pct: pctHigh, bg: 'bg-ember', dot: 'bg-ember', ring: 'ring-1 ring-ember text-white bg-ember/15' },
    { id: 'medium', label: 'Medium', short: 'Med', pct: pctMed, bg: 'bg-amber', dot: 'bg-amber', ring: 'ring-1 ring-amber text-white bg-amber/15' },
    { id: 'low', label: 'Low', short: 'Low', pct: pctLow, bg: 'bg-mint', dot: 'bg-mint', ring: 'ring-1 ring-mint text-white bg-mint/15' },
  ];

  return (
    <div className="space-y-4">
      <div className="stats-grid">
        <StatCard
          label="Total Pull Requests"
          value={animatedReviews}
          sub={`${stats?.totalComments ?? 0} AI comments posted`}
          icon={GitPullRequest}
          badgeText="Active Gate"
          badgeColor="ultra"
          glowColor="ultra"
          loading={loading}
          bars={true}
          onClick={onNavigateTab ? () => onNavigateTab('reviews') : undefined}
          actionHint="Open Pull Request Reviews"
        />

        <StatCard
          label="Health Score"
          value={stats?.totalReviews ? `${animatedScore}` : '—'}
          sub={stats?.totalReviews ? 'Normalized across repositories' : 'Awaiting initial PR'}
          icon={TrendingUp}
          badgeText={stats?.avgScore && stats.avgScore >= 80 ? 'Healthy' : 'Moderate'}
          badgeColor={stats?.avgScore && stats.avgScore >= 80 ? 'mint' : 'ember'}
          glowColor={stats?.avgScore && stats.avgScore >= 80 ? 'mint' : 'ember'}
          loading={loading}
        />

        <StatCard
          label="Secrets Redacted"
          value={animatedSecrets}
          sub="Zero credentials sent upstream"
          icon={Lock}
          badgeText="Zero Leak"
          badgeColor="mint"
          glowColor="mint"
          loading={loading}
          onClick={onNavigateTab ? () => onNavigateTab('audit') : undefined}
          actionHint="Inspect Security Audit Trail"
        />

        <StatCard
          label="Review Latency"
          value={`${animatedLatency.toFixed(1)}s`}
          sub="Parallel multi-agent evaluation"
          icon={Zap}
          badgeText="High Speed"
          badgeColor="ice"
          glowColor="ice"
          loading={loading}
          onClick={onNavigateTab ? () => onNavigateTab('sandbox') : undefined}
          actionHint="Launch PR Flight Simulator"
        />
      </div>

      <SpotlightCard
        glowColor="ember"
        className="surface p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
      >
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-ember/15 border border-ember/30 flex items-center justify-center shrink-0">
            <Activity size={16} className="text-ember" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold uppercase tracking-wider text-ice/60">
                PR Risk Exposure Distribution
              </span>
              {activeRiskFilter !== 'all' && onSelectRiskFilter && (
                <button
                  type="button"
                  onClick={() => onSelectRiskFilter('all')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/15 border border-line text-[10px] font-mono text-white transition-colors"
                >
                  <span>Filter: {activeRiskFilter}</span>
                  <X size={10} />
                </button>
              )}
            </div>
            <div className="text-sm font-medium text-white">
              {stats?.totalReviews ? (
                <span>
                  {highRisk} Critical shocks <span className="text-ice/40 mx-1">•</span> {medRisk} Moderate <span className="text-ice/40 mx-1">•</span> {lowRisk} Safe merges
                </span>
              ) : (
                <span className="text-ice/60">No pull requests analyzed yet. Run a simulator shock above.</span>
              )}
            </div>
          </div>
        </div>

        <div className="relative z-10 w-full md:w-80 space-y-2">
          <div className="h-3 w-full bg-ink rounded-full overflow-hidden flex border border-line">
            {riskItems.map((item) => {
              const isSelected = activeRiskFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleRisk(item.id)}
                  style={{ width: `${item.pct}%` }}
                  className={`${item.bg} transition-all duration-500 h-full ${
                    onSelectRiskFilter ? 'cursor-pointer hover:brightness-110' : 'cursor-default'
                  } ${
                    activeRiskFilter !== 'all' && !isSelected ? 'opacity-40' : 'opacity-100'
                  } ${isSelected ? 'ring-2 ring-white ring-inset' : ''}`}
                  title={`Filter ${item.label} Risk (${item.pct}%)`}
                  aria-label={`Filter ${item.label} Risk (${item.pct}%)`}
                  aria-pressed={isSelected}
                />
              );
            })}
          </div>
          <div className="flex justify-between text-[10px] text-ice/65 font-mono gap-1">
            {riskItems.map((item) => {
              const isSelected = activeRiskFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleRisk(item.id)}
                  className={`flex items-center gap-1 px-1.5 py-0.5 rounded-md transition-colors ${
                    onSelectRiskFilter ? 'hover:bg-white/10 hover:text-white cursor-pointer' : 'cursor-default'
                  } ${isSelected ? item.ring : ''}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${item.dot}`} />
                  <span>
                    {item.short} ({item.pct}%)
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </SpotlightCard>
    </div>
  );
};
