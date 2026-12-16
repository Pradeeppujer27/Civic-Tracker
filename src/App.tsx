import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { onAuthStateChanged } from 'firebase/auth';
import {
  CheckCircle2,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { auth } from './firebase';
import {
  AppUser,
  isMunicipalStaffUser,
  loadLocalIssues,
  loadUserUpvotedIds,
  saveLocalIssues,
  saveUserUpvotedIds,
  signOutUser,
  updateLocalIssueStatus,
} from './services/civicLocalStore';
import {
  CivicIssue,
  ISSUE_CATEGORIES,
  ISSUE_STATUSES,
  IssueCategory,
  IssueStatus,
  SortOption,
} from './types/civic';
import {
  computeDashboardMetrics,
  filterAndSortIssues,
  getDefaultStatusChangeNote,
  getIssueTrackingCode,
  getStatusDisplayLabel,
  isUserEmailVerified,
} from './utils/civicLogic';
import { AuthPortalViews, AuthViewMode } from './components/AuthPortalViews';
import {
  CivicFooter,
  CivicHowItWorks,
  CivicServicesDirectory,
} from './components/CivicInfoSections';
import { CivicMap } from './components/CivicMap';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HeroPortalSection } from './components/HeroPortalSection';
import { IssueCard } from './components/IssueCard';
import { IssueDetailDrawer } from './components/IssueDetailDrawer';
import { MobileBottomNav } from './components/MobileBottomNav';
import { ReportIssueModal } from './components/ReportIssueModal';
import { StaffTriageDashboard } from './components/StaffTriageDashboard';
import { ActiveTab, TopBar } from './components/TopBar';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

function CivicTrackContent() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AppUser | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const [issues, setIssues] = useState<CivicIssue[]>(() => loadLocalIssues());
  const issuesLoading = false;
  const issuesError: string | null = null;

  const [upvotedIds, setUpvotedIds] = useState<Set<string>>(new Set());
  const [upvotingId, setUpvotingId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('explore');
  const [authView, setAuthView] = useState<'none' | AuthViewMode>('none');
  const [postAuthTarget, setPostAuthTarget] = useState<'portal' | 'mine' | 'report'>('portal');
  const [selectedIssue, setSelectedIssue] = useState<CivicIssue | null>(null);
  const [detailIssue, setDetailIssue] = useState<CivicIssue | null>(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportPreset, setReportPreset] = useState<{
    category: IssueCategory;
    department: string;
  } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const trackingInputRef = useRef<HTMLInputElement | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<IssueStatus | 'All'>('All');
  const [categoryFilter, setCategoryFilter] = useState<IssueCategory | 'All'>('All');
  const [sortBy, setSortBy] = useState<SortOption>('priority');

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  // Listen for Google Maps Platform quota exhaustion events
  useEffect(() => {
    const handler = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  // Firebase Authentication listener (Auth-only mode: no Firestore or Storage)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      const verifiedUser = isUserEmailVerified(currentUser) ? currentUser : null;
      setUser(verifiedUser);
      setAuthReady(true);

      if (verifiedUser) {
        setIsAdmin(isMunicipalStaffUser(verifiedUser));
        setUpvotedIds(loadUserUpvotedIds(verifiedUser.uid));
      } else {
        setIsAdmin(false);
        setUpvotedIds(new Set());
        if (currentUser && authView === 'none') {
          void signOutUser();
        }
      }
    });
    return unsubscribe;
  }, [authView]);

  const activeDataset = issues;

  // Keep detail drawer synced with latest issue updates
  useEffect(() => {
    if (!detailIssue) return;
    const updated = activeDataset.find((item) => item.id === detailIssue.id);
    if (updated && updated !== detailIssue) {
      setDetailIssue(updated);
    }
  }, [activeDataset, detailIssue]);

  const metrics = useMemo(
    () => computeDashboardMetrics(activeDataset),
    [activeDataset]
  );

  const visibleIssues = useMemo(() => {
    return filterAndSortIssues(activeDataset, {
      searchQuery,
      status: statusFilter,
      category: categoryFilter,
      severity: 'All',
      sortBy,
      reporterId: activeTab === 'mine' ? user?.uid : undefined,
    });
  }, [activeDataset, searchQuery, statusFilter, categoryFilter, sortBy, activeTab, user?.uid]);

  const openAuthView = useCallback(
    (mode: AuthViewMode, target: 'portal' | 'mine' | 'report' = 'portal') => {
      setPostAuthTarget(target);
      setAuthView(mode);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const handleSignOut = useCallback(async () => {
    try {
      await signOutUser();
      setUser(null);
      setIsAdmin(false);
      setUpvotedIds(new Set());
      showToast('Signed out.');
    } catch {
      showToast('Unable to sign out right now. Please try again.');
    }
  }, [showToast]);

  const scrollToSection = useCallback((sectionId: string) => {
    const tryScroll = (attemptsLeft: number) => {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (attemptsLeft > 0) {
        window.requestAnimationFrame(() => tryScroll(attemptsLeft - 1));
      }
    };
    window.requestAnimationFrame(() => tryScroll(4));
  }, []);

  const focusHeroTracking = useCallback(() => {
    setActiveTab('explore');
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      window.setTimeout(() => {
        trackingInputRef.current?.focus();
      }, 150);
    });
  }, []);

  const handleFoundIssueByTracking = useCallback(
    (issue: CivicIssue) => {
      setActiveTab('explore');
      setSelectedIssue(issue);
      setDetailIssue(issue);
      showToast(`Loaded live timeline for ${getIssueTrackingCode(issue)}.`);
    },
    [showToast]
  );

  const handleOpenCitizenDashboard = useCallback(() => {
    if (user) {
      setActiveTab('mine');
      scrollToSection('civic-workspace');
      return;
    }
    openAuthView('login', 'mine');
  }, [user, openAuthView, scrollToSection]);

  const openReportWithPreset = useCallback(
    (preset?: { category: IssueCategory; department: string }) => {
      setReportPreset(preset ?? null);
      setReportModalOpen(true);
    },
    []
  );

  const handleToggleUpvote = useCallback(
    async (issue: CivicIssue) => {
      if (!user) {
        showToast('Sign in to upvote neighborhood grievances.');
        openAuthView('login', 'portal');
        return;
      }

      const currentlyUpvoted = upvotedIds.has(issue.id);
      setUpvotingId(issue.id);
      try {
        const delta = currentlyUpvoted ? -1 : 1;
        setIssues((prev) => {
          const next = prev.map((item) =>
            item.id === issue.id
              ? {
                  ...item,
                  upvoteCount: Math.max(0, item.upvoteCount + delta),
                  updatedAtMs: Date.now(),
                }
              : item
          );
          saveLocalIssues(next);
          return next;
        });

        setUpvotedIds((prev) => {
          const next = new Set(prev);
          if (currentlyUpvoted) {
            next.delete(issue.id);
          } else {
            next.add(issue.id);
          }
          saveUserUpvotedIds(user.uid, next);
          return next;
        });
      } finally {
        setUpvotingId(null);
      }
    },
    [user, upvotedIds, openAuthView, showToast]
  );

  const handleAdminStatusChange = useCallback(
    (issue: CivicIssue, nextStatus: IssueStatus, customNote?: string) => {
      if (!user || !isAdmin) return;
      const noteToSave =
        customNote && customNote.trim().length > 0
          ? customNote.trim()
          : getDefaultStatusChangeNote(nextStatus);
      const { updatedIssue } = updateLocalIssueStatus(
        issue.id,
        {
          status: nextStatus,
          severity: issue.severity,
          department: issue.department,
        },
        noteToSave,
        user
      );
      if (updatedIssue) {
        setIssues((prev) =>
          prev.map((item) => (item.id === updatedIssue.id ? updatedIssue : item))
        );
        setSelectedIssue((prev) =>
          prev?.id === updatedIssue.id ? updatedIssue : prev
        );
      } else {
        setIssues(loadLocalIssues());
      }
      showToast(
        `${getIssueTrackingCode(issue)} updated to ${getStatusDisplayLabel(nextStatus)}.`
      );
    },
    [user, isAdmin, showToast]
  );

  const mapFocusCoords = selectedIssue
    ? { lat: selectedIssue.latitude, lng: selectedIssue.longitude }
    : null;

  if (authView !== 'none') {
    return (
      <AuthPortalViews
        mode={authView}
        onChangeMode={(nextMode) => setAuthView(nextMode)}
        onBackToPortal={() => {
          setAuthView('none');
          setPostAuthTarget('portal');
        }}
        onAuthSuccess={(message, signedInUser) => {
          if (signedInUser && !isUserEmailVerified(signedInUser)) {
            return;
          }
          setAuthView('none');
          if (signedInUser) {
            setUser(signedInUser);
            setIsAdmin(isMunicipalStaffUser(signedInUser));
            setUpvotedIds(loadUserUpvotedIds(signedInUser.uid));
          }
          showToast(message);

          const adminSignedIn = signedInUser
            ? isMunicipalStaffUser(signedInUser)
            : isAdmin;

          if (postAuthTarget === 'mine') {
            setActiveTab('mine');
            scrollToSection('civic-workspace');
          } else if (postAuthTarget === 'report') {
            setReportModalOpen(true);
          } else if (adminSignedIn) {
            setActiveTab('triage');
          }
          setPostAuthTarget('portal');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col pb-20 md:pb-8">
      {/* Mandatory Demo Quota Exhaustion Banner (non-intrusive sticky top bar) */}
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <TopBar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onScrollToSection={scrollToSection}
        onQuickTrack={focusHeroTracking}
        user={user}
        isAdmin={isAdmin}
        onOpenAdminLogin={() => openAuthView('admin')}
        onOpenLogin={() => openAuthView('login')}
        onOpenRegister={() => openAuthView('register')}
        onSignOut={() => void handleSignOut()}
      />

      {/* Portal Hero + Track Status Card on primary Home/Explore view */}
      {activeTab === 'explore' && (
        <HeroPortalSection
          issues={activeDataset}
          trackingInputRef={trackingInputRef}
          onOpenReportModal={() => setReportModalOpen(true)}
          onTrackComplaintFocus={focusHeroTracking}
          onFoundIssue={handleFoundIssueByTracking}
          onOpenCitizenDashboard={() => void handleOpenCitizenDashboard()}
        />
      )}

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 lg:px-8 pt-8 space-y-8">
        {/* 6-Card Department Grievance Directory directly below Hero & Track Status */}
        {activeTab === 'explore' && (
          <CivicServicesDirectory onReportCategory={openReportWithPreset} />
        )}

        {/* Compact Civic KPI Strip (hidden on Admin Dashboard which shows its own Total Reports breakdown) */}
        {activeTab !== 'triage' && (
          <section
            aria-label="Neighborhood issue summary"
            className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4"
          >
            <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4">
              <p className="text-xs font-medium text-slate-500">Active Open Issues</p>
              <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {metrics.open}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4">
              <p className="text-xs font-medium text-slate-500">High & Critical</p>
              <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-red-700 mt-1">
                {metrics.criticalOrHigh}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4">
              <p className="text-xs font-medium text-slate-500">Resolved Rate</p>
              <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                {metrics.resolutionRatePct}%
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4">
              <p className="text-xs font-medium text-slate-500">Community Upvotes</p>
              <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1">
                {metrics.totalUpvotes}
              </p>
            </div>
          </section>
        )}

        {/* Active View Routing */}
        {activeTab === 'triage' ? (
          <StaffTriageDashboard
            issues={activeDataset}
            user={user}
            isAdmin={isAdmin}
            onSignIn={() => openAuthView('admin', 'portal')}
            onSelectIssue={(issue) => setDetailIssue(issue)}
            onAdminStatusChange={handleAdminStatusChange}
          />
        ) : (
          <div className="space-y-8">
            {/* How Transparent Redressal Works */}
            {activeTab === 'explore' && <CivicHowItWorks />}

            <div id="civic-workspace" className="space-y-4 scroll-mt-20">
            {/* Workspace Heading */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                  {activeTab === 'mine'
                    ? 'My Submitted Grievances'
                    : 'Live Neighborhood Grievance Feed & Map'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Filter active city reports by status, category, or tracking code and inspect geotagged pins.
                </p>
              </div>
            </div>

            {/* Search & Filter Controls */}
            <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['All', ...ISSUE_STATUSES] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      statusFilter === st
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    {st === 'All' ? 'All' : getStatusDisplayLabel(st)}
                  </button>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative flex-1 sm:w-60">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label="Search civic grievances"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search GRV code, street, or issue..."
                    className="w-full min-h-[40px] pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
                  />
                </div>

                <select
                  aria-label="Filter by category"
                  value={categoryFilter}
                  onChange={(e) =>
                    setCategoryFilter(e.target.value as IssueCategory | 'All')
                  }
                  className="min-h-[40px] px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800"
                >
                  <option value="All">All Categories</option>
                  {ISSUE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>

                <div className="inline-flex items-center gap-1.5">
                  <SlidersHorizontal
                    className="w-3.5 h-3.5 text-slate-400 hidden sm:block"
                    aria-hidden="true"
                  />
                  <select
                    aria-label="Sort grievances"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    className="w-full sm:w-auto min-h-[40px] px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800"
                  >
                    <option value="priority">Sort: Priority</option>
                    <option value="upvotes">Sort: Most Upvoted</option>
                    <option value="recent">Sort: Most Recent</option>
                  </select>
                </div>
              </div>
            </div>

            {activeTab === 'mine' && !user ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
                <h3 className="text-base font-semibold text-slate-900">
                  Sign in to view your submitted grievances
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Track real-time municipal review, department routing, and resolution notes for every issue you file.
                </p>
                <div className="flex items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => openAuthView('login', 'mine')}
                    className="min-h-[44px] px-5 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 cursor-pointer"
                  >
                    Sign In to Account
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthView('register', 'mine')}
                    className="min-h-[44px] px-5 py-2 text-xs font-semibold text-blue-700 bg-white border border-blue-200 rounded-lg hover:bg-blue-50 cursor-pointer"
                  >
                    Register as Citizen
                  </button>
                </div>
              </div>
            ) : (
              /* Desktop Split View (Feed + Interactive Map) / Mobile Tab Switching */
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Grievance List Column */}
                <div
                  className={`lg:col-span-5 space-y-3 ${
                    activeTab === 'map' ? 'hidden lg:block' : 'block'
                  }`}
                >
                  {issuesLoading ? (
                    <div className="space-y-3" aria-label="Loading grievances">
                      {[1, 2, 3].map((n) => (
                        <div
                          key={n}
                          className="bg-white border border-slate-200 rounded-xl p-4 h-36 animate-pulse"
                        />
                      ))}
                    </div>
                  ) : issuesError ? (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-xs text-red-800">
                      Unable to sync live neighborhood grievances right now. Please refresh or check your connection.
                    </div>
                  ) : visibleIssues.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
                      <p className="text-sm font-semibold text-slate-900">
                        {activeTab === 'mine'
                          ? 'You have not reported any issues yet'
                          : 'No civic issues match your current filters'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {activeTab === 'mine'
                          ? 'Submit your first neighborhood issue with a map pin and photo.'
                          : 'Try clearing the category or status filter, or report a new issue.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          if (activeTab === 'mine') {
                            setReportModalOpen(true);
                          } else {
                            setSearchQuery('');
                            setStatusFilter('All');
                            setCategoryFilter('All');
                          }
                        }}
                        className="min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 cursor-pointer"
                      >
                        {activeTab === 'mine' ? 'Report First Issue' : 'Reset Filters'}
                      </button>
                    </div>
                  ) : (
                    visibleIssues.map((issue) => (
                      <IssueCard
                        key={issue.id}
                        issue={issue}
                        isSelected={selectedIssue?.id === issue.id}
                        isUpvoted={upvotedIds.has(issue.id)}
                        isUpvoting={upvotingId === issue.id}
                        isAdmin={isAdmin}
                        onAdminStatusChange={(item, nextStatus) =>
                          handleAdminStatusChange(item, nextStatus)
                        }
                        onSelect={(item) => {
                          setSelectedIssue(item);
                          setDetailIssue(item);
                        }}
                        onToggleUpvote={(item) => void handleToggleUpvote(item)}
                      />
                    ))
                  )}
                </div>

                {/* Interactive Map Column */}
                <div
                  className={`lg:col-span-7 lg:sticky lg:top-[80px] h-[62vh] lg:h-[calc(100vh-140px)] min-h-[420px] ${
                    activeTab === 'map' ? 'block' : 'hidden lg:block'
                  }`}
                >
                  <CivicMap
                    issues={visibleIssues}
                    selectedIssue={selectedIssue}
                    onSelectIssue={(item) => setSelectedIssue(item)}
                    onOpenDetail={(item) => setDetailIssue(item)}
                    focusCoords={mapFocusCoords}
                    className="h-full w-full"
                  />
                </div>
              </div>
            )}
            </div>

            {/* Quiet Civic Footer (directly beneath Live Feed & Map) */}
            <CivicFooter
              onOpenReportModal={() => setReportModalOpen(true)}
              onChangeTab={(tab) => {
                setActiveTab(tab);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </div>
        )}
      </main>

      {/* Mobile Bottom Thumb-Zone Navigation */}
      <MobileBottomNav
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onOpenReportModal={() => setReportModalOpen(true)}
      />

      {/* Detail Slide-Over Drawer / Bottom Sheet */}
      <IssueDetailDrawer
        issue={detailIssue}
        onClose={() => setDetailIssue(null)}
        user={user}
        isAdmin={isAdmin}
        isUpvoted={detailIssue ? upvotedIds.has(detailIssue.id) : false}
        isUpvoting={detailIssue ? upvotingId === detailIssue.id : false}
        onToggleUpvote={(item) => void handleToggleUpvote(item)}
        onStaffUpdated={(updatedIssue) => {
          if (updatedIssue) {
            setIssues((prev) =>
              prev.map((item) => (item.id === updatedIssue.id ? updatedIssue : item))
            );
            setSelectedIssue((prev) =>
              prev?.id === updatedIssue.id ? updatedIssue : prev
            );
          } else {
            setIssues(loadLocalIssues());
          }
          showToast('Official status update published to timeline.');
        }}
      />

      {/* Citizen Grievance Submission Modal */}
      <ReportIssueModal
        isOpen={reportModalOpen}
        onClose={() => {
          setReportModalOpen(false);
          setReportPreset(null);
        }}
        user={user}
        initialCategory={reportPreset?.category}
        initialDepartment={reportPreset?.department}
        onRequireSignIn={() => {
          setReportModalOpen(false);
          openAuthView('login', 'report');
        }}
        onSubmitted={(_issueId, createdIssue) => {
          if (createdIssue) {
            setIssues((prev) => [createdIssue, ...prev]);
          } else {
            setIssues(loadLocalIssues());
          }
          setReportModalOpen(false);
          setReportPreset(null);
          setActiveTab('explore');
          showToast('Grievance submitted and pinned to the neighborhood map.');
        }}
      />

      {/* Non-blocking Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 right-4 z-50 max-w-sm bg-slate-900 text-white text-xs font-medium px-4 py-3 rounded-xl shadow-lg flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Keep authReady tracked cleanly */}
      {!authReady && <span className="sr-only">Initializing session</span>}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <APIProvider
        apiKey={MAPS_API_KEY}
        libraries={['places', 'marker']}
        language="en"
        region="US"
      >
        <CivicTrackContent />
      </APIProvider>
    </ErrorBoundary>
  );
}
