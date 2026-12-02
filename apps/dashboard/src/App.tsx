import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Navbar, Tab } from './components/Navbar.js';
import { StatsCards } from './components/StatsCards.js';
import { ReviewList } from './components/ReviewList.js';
import { ReviewDetailModal } from './components/ReviewDetailModal.js';
import { SandboxSimulator } from './components/SandboxSimulator.js';
import { BlastRadiusView } from './components/BlastRadiusView.js';
import { SecurityAuditView } from './components/SecurityAuditView.js';
import { RepoSettingsView } from './components/RepoSettingsView.js';
import { OverviewShowcase } from './components/OverviewShowcase.js';
import { CommandPalette } from './components/CommandPalette.js';
import { HeroFlightDeck } from './components/HeroFlightDeck.js';
import { SpotlightCard } from './components/SpotlightCard.js';
import { ToastStack, ToastItem } from './components/ToastStack.js';
import { 
  fetchAuthStatus, 
  fetchReviews, 
  fetchStats, 
  fetchAuditLogs, 
  fetchRepos, 
  fetchGithubIntegration, 
  rerunReview 
} from './services/api.js';
import { ReviewSummary, SystemStats, SecurityAuditEntry, RepoSettings } from './types/index.js';
import { 
  Lock, 
  Shield, 
  Zap, 
  Flame, 
  ArrowRight, 
  Share2, 
  Terminal, 
  Sparkles,
  Search,
  X
} from 'lucide-react';

const pageMeta: Record<Tab, { eyebrow: string; title: string; description: string }> = {
  overview: { 
    eyebrow: 'Workspace Overview', 
    title: 'Rehearse the merge before it breaks production.', 
    description: 'A flight simulator for your pull requests. Simulate shocks, detect regressions, and hear three AI reviewers argue over the commit.' 
  },
  reviews: { 
    eyebrow: 'Pull Request Activity', 
    title: 'Pull request reviews', 
    description: 'Inspect automated code reviews, consensus verdicts, and line-level diff suggestions.' 
  },
  sandbox: { 
    eyebrow: 'PR Flight Simulator', 
    title: 'Test code shocks safely', 
    description: 'Inject vulnerability scenarios and observe multi-agent reviewer debates in real-time.' 
  },
  blast: { 
    eyebrow: 'Propagation Map', 
    title: 'PR Blast radius & dependencies', 
    description: 'Trace how diff modifications travel through microservices, caches, and storage tiers.' 
  },
  audit: { 
    eyebrow: 'Security & Compliance', 
    title: 'Immutable audit trail', 
    description: 'Explore the cryptographic HMAC verifications, prompt injection shields, and secret scrubs.' 
  },
  settings: { 
    eyebrow: 'Guardrail Configuration', 
    title: 'Review rules & engine', 
    description: 'Tune sensitivity thresholds, AI providers, and strict privacy mode across repositories.' 
  },
};

export function App() {
  const [activeTab, setActiveTab] = useState<Tab>(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash.replace('#', '') as Tab;
      if (['overview', 'reviews', 'sandbox', 'blast', 'audit', 'settings'].includes(hash)) return hash;
    }
    return 'overview';
  });

  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [riskFilter, setRiskFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const reviewsSectionRef = useRef<HTMLDivElement>(null);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (message: string, tone: ToastItem['tone'] = 'mint') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    []
  );

  const handleTabChange = useCallback((tab: Tab) => {
    setActiveTab(tab);
    window.location.hash = tab;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash.replace('#', '') as Tab;
      if (['overview', 'reviews', 'sandbox', 'blast', 'audit', 'settings'].includes(hash)) {
        setActiveTab(hash);
      }
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  useEffect(() => {
    const tabs: Tab[] = ['overview', 'reviews', 'sandbox', 'blast', 'audit', 'settings'];
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((open) => !open);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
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
      if (e.key === '?') {
        e.preventDefault();
        setCommandPaletteOpen(true);
        return;
      }
      const num = Number(e.key);
      if (Number.isInteger(num) && num >= 1 && num <= tabs.length) {
        e.preventDefault();
        handleTabChange(tabs[num - 1]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleTabChange]);

  const [selectedShockPreset, setSelectedShockPreset] = useState<string>('sqliAndSecrets');
  const [reviews, setReviews] = useState<ReviewSummary[]>([]);
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [auditLogs, setAuditLogs] = useState<SecurityAuditEntry[]>([]);
  const [repos, setRepos] = useState<RepoSettings[]>([]);
  const [appInstallUrl, setAppInstallUrl] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedReview, setSelectedReview] = useState<ReviewSummary | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(() => {
    const error = new URLSearchParams(window.location.search).get('auth_error');
    if (!error) return null;
    window.history.replaceState({}, '', window.location.pathname);
    const messages: Record<string, string> = {
      not_configured: 'OAuth sign-in is not configured on the server yet. Use Email, PAT, or SSO sign-in, or configure OAuth credentials.',
      cancelled: 'Sign-in was cancelled.',
      invalid_state: 'Sign-in could not be verified. Please try again.',
      failed: 'Sign-in failed. Please try again later.',
    };
    return messages[error] ?? 'Sign-in failed. Please try again.';
  });

  const loadAllData = useCallback(async (showLoading = true) => {
    try {
      if (showLoading) setLoading(true);
      const [reviewsData, statsData, logsData, reposData] = await Promise.all([
        fetchReviews(),
        fetchStats(),
        fetchAuditLogs(),
        fetchRepos(),
      ]);
      setReviews(reviewsData.reviews);
      setStats(statsData);
      setAuditLogs(logsData.logs);
      setRepos(reposData.repos);
      setLoadError(null);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
      setLoadError('The dashboard API is not connected. Deploy and configure the server to load reviews and audit data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetchAuthStatus()
      .then(({ user }) => {
        if (!active) return;
        setSignedIn(Boolean(user));
        setAuthReady(true);
        void loadAllData();
      })
      .catch((error: unknown) => {
        console.error('Failed to check sign-in status:', error);
        if (active) {
          setAuthReady(true);
          void loadAllData();
        }
      });
    return () => { active = false; };
  }, [loadAllData]);

  useEffect(() => {
    if (!signedIn) return;
    const interval = window.setInterval(() => void loadAllData(false), 15000);
    return () => window.clearInterval(interval);
  }, [signedIn, loadAllData]);

  useEffect(() => {
    void fetchGithubIntegration()
      .then((integration) => setAppInstallUrl(integration.appConfigured ? integration.installationUrl : null))
      .catch((error: unknown) => console.error('Failed to load GitHub integration status:', error));
  }, []);

  const handleRerun = async (id: string) => {
    try {
      const updated = await rerunReview(id);
      setSelectedReview(updated);
      pushToast(`Re-evaluated PR #${updated.prNumber} (${updated.score}/100)`, 'mint');
      await loadAllData();
    } catch (error) {
      console.error('Failed to rerun review:', error);
      setLoadError('Could not rerun this review. Check that the dashboard API is available.');
    }
  };

  const handleReviewCreated = (review: ReviewSummary) => {
    setReviews((current) => [review, ...current.filter((r) => r.id !== review.id)]);
    void loadAllData(false);
  };

  const handleSignedOut = () => {
    setSignedIn(false);
    setLoadError(null);
    setSelectedReview(null);
    pushToast('Signed out of RevAI workspace', 'ice');
    void loadAllData(false);
  };

  const handleSelectRiskFilter = (risk: 'all' | 'high' | 'medium' | 'low') => {
    setRiskFilter(risk);
    if (risk !== 'all') {
      pushToast(`Filtered pull requests to ${risk} risk`, 'ultra');
      reviewsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleTriggerShock = (presetId: string) => {
    setSelectedShockPreset(presetId);
    handleTabChange('sandbox');
  };

  const currentPage = pageMeta[activeTab];

  return (
    <div className="min-h-screen flex flex-col bg-grid-canvas text-bone w-full">
      <Navbar 
        activeTab={activeTab} 
        setActiveTab={handleTabChange} 
        onOpenSandbox={() => handleTabChange('sandbox')} 
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        appInstallUrl={appInstallUrl} 
        onSignedIn={(user) => {
          setSignedIn(true);
          setAuthNotice(null);
          pushToast(`Signed in as ${user.login}`, 'mint');
          void loadAllData();
        }}
        onSignedOut={handleSignedOut} 
      />

      <main className="app-main">
        {authNotice && (
          <div className="load-error" role="alert">
            <span>{authNotice}</span>
            <button className="btn-ghost text-xs" onClick={() => setAuthNotice(null)}>Dismiss</button>
          </div>
        )}

        {activeTab !== 'overview' && (
          <section className="page-heading">
            <div>
              <div className="eyebrow">
                <span className="eyebrow-mark" />
                {currentPage.eyebrow}
              </div>
              <h1>{currentPage.title}</h1>
              <p>{currentPage.description}</p>
            </div>
            <div className="heading-meta">
              <span className="live-indicator">
                <span className={`dot-pulse${loadError ? ' offline' : ''}`} />
                {loadError ? 'API offline' : 'Live Gate Active'}
              </span>
              <span className="heading-separator" />
              <span className="heading-date">
                {new Date().toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
              </span>
            </div>
          </section>
        )}

        {authReady && !signedIn && (
          <div className="pipeline-status" role="status">
            <span>Sign in with GitHub, Google, GitLab, Email, PAT, or Enterprise SSO to view live pull requests, adjust repository policies, and run simulation shocks.</span>
          </div>
        )}

        {signedIn && loadError && (
          <div className="load-error" role="alert">
            <span>{loadError}</span>
            <button className="btn-ghost text-xs" onClick={() => void loadAllData()} disabled={loading}>Retry</button>
          </div>
        )}

        <div key={activeTab} className="tab-enter space-y-6">
          {activeTab === 'overview' && (
            <>
              <SpotlightCard
                glowColor="ultra"
                className="surface p-6 md:p-8 bg-gradient-to-r from-ink via-ink-card to-ultra/25 border-line-bright"
              >
                <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
                  <div className="max-w-3xl space-y-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 bg-white/10 text-white text-xs font-semibold border border-line">
                        <Flame size={13} className="text-ember" />
                        Autonomous Flight Simulator for Code
                      </div>
                      <span className="live-indicator">
                        <span className={`dot-pulse${loadError ? ' offline' : ''}`} />
                        {loadError ? 'API offline' : 'Live Gate Active'}
                      </span>
                      <span className="text-xs text-ice/40 font-mono">
                        {new Date().toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                    <h1 className="display text-3xl md:text-5xl text-white font-extrabold tracking-tight leading-tight">
                      Pilots rehearse failure in a simulator. Why not developers?
                    </h1>
                    <p className="serif text-base md:text-lg text-ice/90 leading-relaxed">
                      “Most tools check your linting. RevAI shows you what could break in production, why it matters, and lets three AI reviewers debate before anything is merged.”
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => handleTabChange('sandbox')}
                        className="btn-primary py-2.5 px-6 font-bold flex items-center gap-2 shadow-lg"
                      >
                        <Terminal size={15} />
                        Open PR Flight Simulator
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTabChange('blast')}
                        className="btn-ghost py-2.5 px-5 flex items-center gap-2"
                      >
                        <Share2 size={15} />
                        Inspect Blast Radius Map
                      </button>
                      <button
                        type="button"
                        onClick={() => setCommandPaletteOpen(true)}
                        className="btn-ghost py-2.5 px-4 flex items-center gap-2 text-ice/70"
                      >
                        <Search size={14} />
                        <span>Quick Jump</span>
                        <kbd className="kbd text-[10px]">⌘K</kbd>
                      </button>
                    </div>
                  </div>

                  <HeroFlightDeck
                    onLaunchSimulator={handleTriggerShock}
                    onNotify={pushToast}
                  />
                </div>
              </SpotlightCard>

              {showOnboarding && (
                <div className="surface p-4 md:p-5 border-line-bright bg-ink-soft/90 relative">
                  <button
                    type="button"
                    onClick={() => setShowOnboarding(false)}
                    className="absolute top-3.5 right-3.5 p-1 rounded-full text-ice/50 hover:text-white hover:bg-white/10 transition-colors"
                    title="Dismiss quick start guide"
                    aria-label="Dismiss quick start guide"
                  >
                    <X size={15} />
                  </button>
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pr-6">
                    <div className="space-y-0.5">
                      <div className="text-xs font-bold uppercase tracking-wider text-ember flex items-center gap-1.5">
                        <Sparkles size={13} />
                        New here? Explore RevAI in 3 clicks
                      </div>
                      <p className="text-xs text-ice/70">
                        Experience the entire workflow—from secret scrubbing and multi-agent debate to downstream service impact:
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full lg:w-auto">
                      <button
                        type="button"
                        onClick={() => handleTriggerShock('sqliAndSecrets')}
                        className="p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-line text-left transition-all flex items-center justify-between gap-3 group"
                      >
                        <div>
                          <div className="text-[10px] font-mono text-ember font-bold">STEP 1</div>
                          <div className="text-xs font-semibold text-white">Simulate a Shock</div>
                        </div>
                        <ArrowRight size={13} className="text-ice/50 group-hover:text-white group-hover:translate-x-0.5 transition-transform" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (reviews[0]) setSelectedReview(reviews[0]);
                          else handleTabChange('reviews');
                        }}
                        className="p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-line text-left transition-all flex items-center justify-between gap-3 group"
                      >
                        <div>
                          <div className="text-[10px] font-mono text-mint font-bold">STEP 2</div>
                          <div className="text-xs font-semibold text-white">Inspect PR Verdict</div>
                        </div>
                        <ArrowRight size={13} className="text-ice/50 group-hover:text-white group-hover:translate-x-0.5 transition-transform" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleTabChange('blast')}
                        className="p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-line text-left transition-all flex items-center justify-between gap-3 group"
                      >
                        <div>
                          <div className="text-[10px] font-mono text-ultra font-bold">STEP 3</div>
                          <div className="text-xs font-semibold text-white">Trace Blast Radius</div>
                        </div>
                        <ArrowRight size={13} className="text-ice/50 group-hover:text-white group-hover:translate-x-0.5 transition-transform" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {signedIn && !loadError && (
                <div className="pipeline-status">
                  <div className="pipeline-status-items">
                    <div className="pipeline-status-item">
                      <span className="status-dot" />
                      <span>API <strong>Connected</strong></span>
                    </div>
                    <span className="pipeline-divider" />
                    <div className="pipeline-status-item">
                      <Lock size={13} className="text-mint" />
                      <span>Zero-Leak Redaction <strong>Active</strong></span>
                    </div>
                    <span className="pipeline-divider" />
                    <div className="pipeline-status-item">
                      <Shield size={13} className="text-ultra" />
                      <span>Cryptographic HMAC <strong>Verified</strong></span>
                    </div>
                  </div>
                  <button className="status-action" onClick={() => handleTabChange('sandbox')}>
                    <Zap size={13} /> Try the simulator
                  </button>
                </div>
              )}

              <StatsCards
                stats={stats}
                loading={loading}
                activeRiskFilter={riskFilter}
                onSelectRiskFilter={handleSelectRiskFilter}
                onNavigateTab={handleTabChange}
              />

              <div ref={reviewsSectionRef} style={{ scrollMarginTop: 96 }}>
                <ReviewList
                  reviews={reviews}
                  loading={loading}
                  onSelectReview={setSelectedReview}
                  onRefresh={() => void loadAllData()}
                  canRefresh={signedIn}
                  riskFilter={riskFilter}
                  onRiskFilterChange={(val) => setRiskFilter(val as 'all' | 'high' | 'medium' | 'low')}
                />
              </div>

              <OverviewShowcase
                onNavigateTab={handleTabChange}
                onTriggerShock={handleTriggerShock}
                onNotify={pushToast}
              />
            </>
          )}

          {activeTab === 'reviews' && (
            <ReviewList
              reviews={reviews}
              loading={loading}
              onSelectReview={setSelectedReview}
              onRefresh={() => void loadAllData()}
              canRefresh={true}
              riskFilter={riskFilter}
              onRiskFilterChange={(val) => setRiskFilter(val as 'all' | 'high' | 'medium' | 'low')}
            />
          )}

          {activeTab === 'sandbox' && (
            <SandboxSimulator
              onReviewCreated={handleReviewCreated}
              canRun={true}
              initialPreset={selectedShockPreset}
            />
          )}

          {activeTab === 'blast' && (
            <BlastRadiusView onNotify={pushToast} />
          )}

          {activeTab === 'audit' && (
            <SecurityAuditView
              logs={auditLogs}
              loading={loading}
              onRefresh={() => void loadAllData()}
              canRefresh={true}
            />
          )}

          {activeTab === 'settings' && (
            <RepoSettingsView
              repos={repos}
              onRefresh={() => void loadAllData()}
            />
          )}
        </div>
      </main>

      <footer className="mt-auto border-t border-line bg-ink-soft/40">
        <div className="max-w-[1680px] mx-auto px-4 sm:px-8 py-12 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8">
            <div className="lg:col-span-2 space-y-3">
              <div className="flex items-center gap-3">
                <svg width="24" height="24" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                  <circle cx="12" cy="16" r="7" stroke="#cbd8ff" strokeWidth="2.2" />
                  <circle cx="20" cy="16" r="7" stroke="#1a2fd4" strokeWidth="2.2" />
                  <circle cx="16" cy="16" r="2.5" fill="#ff5a2c" />
                </svg>
                <span className="head text-lg text-white">RevAI Gatekeeper</span>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-ember/15 text-ember border border-ember/30">
                  v2.4 Enterprise
                </span>
              </div>
              <p className="text-xs text-ice/65 max-w-md leading-relaxed">
                An enterprise-grade, privacy-first AI code review engine and flight simulator for GitHub Pull Requests.
                Intercepts diffs via HMAC-SHA256 webhooks, scrubs credentials before LLM dispatch, neutralizes prompt
                injections, and synthesizes multi-agent consensus verdicts.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono text-ice/60">
                <span className="px-2.5 py-1 rounded-md bg-white/5 border border-line">HMAC-SHA256 Verified</span>
                <span className="px-2.5 py-1 rounded-md bg-white/5 border border-line">Zero-Leak Redactor</span>
                <span className="px-2.5 py-1 rounded-md bg-white/5 border border-line">100% Hunk-Snapped</span>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-white">Platform</div>
              <ul className="space-y-2 text-xs text-ice/65">
                <li>
                  <button type="button" onClick={() => handleTabChange('overview')} className="hover:text-white transition-colors">
                    Workspace Overview
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleTabChange('reviews')} className="hover:text-white transition-colors">
                    Live PR Review Feed
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleTabChange('sandbox')} className="hover:text-white transition-colors">
                    PR Flight Simulator
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleTabChange('blast')} className="hover:text-white transition-colors">
                    Blast Radius & Dependency Map
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-white">Security & Governance</div>
              <ul className="space-y-2 text-xs text-ice/65">
                <li>
                  <button type="button" onClick={() => handleTabChange('audit')} className="hover:text-white transition-colors">
                    Cryptographic Audit Trail
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleTabChange('settings')} className="hover:text-white transition-colors">
                    Repository Rules (.prreviewer.yml)
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleTriggerShock('sqliAndSecrets')} className="hover:text-white transition-colors">
                    Test Secret Scrubbing Demo
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleTriggerShock('raceCondition')} className="hover:text-white transition-colors">
                    Test Concurrency Shock
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-white">Supported AI Engines</div>
              <ul className="space-y-2 text-xs text-ice/65 font-mono">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-mint" /> Google Gemini 1.5 Pro
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-mint" /> Anthropic Claude 3.5
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-mint" /> OpenAI GPT-4o
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-ultra" /> Ollama (Local Air-Gapped)
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-ember" /> Offline Heuristic Engine
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 border-t border-line flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-ice/50">
            <div>
              © {new Date().getFullYear()} RevAI Gatekeeper. Advisory-only PR governance — never auto-merges without human sign-off.
            </div>
            <div className="flex items-center gap-4 font-mono text-[11px]">
              <span className="flex items-center gap-1.5 text-mint">
                <span className="w-2 h-2 rounded-full bg-mint animate-pulse" />
                Zero-Trust Sandbox Ready
              </span>
              <span>•</span>
              <span>MIT Licensed</span>
            </div>
          </div>
        </div>
      </footer>

      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        onSelectTab={handleTabChange}
        onTriggerShock={handleTriggerShock}
        onSelectReview={(rev) => {
          setSelectedReview(rev);
          setCommandPaletteOpen(false);
        }}
        reviews={reviews}
      />

      {selectedReview && (
        <ReviewDetailModal
          review={selectedReview}
          onClose={() => setSelectedReview(null)}
          onRerun={handleRerun}
        />
      )}

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
