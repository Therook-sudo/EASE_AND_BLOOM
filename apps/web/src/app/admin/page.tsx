'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { 
  ShieldAlert, 
  HeartHandshake, 
  Eye, 
  CheckCircle2, 
  AlertTriangle, 
  Send, 
  Sparkles, 
  RefreshCw, 
  Trash2, 
  ArrowLeft, 
  ShieldCheck, 
  Clock, 
  Lock, 
  Users, 
  FileText, 
  Search,
  Activity,
  Heart,
  Trophy
} from 'lucide-react';
import { useAuthStore } from '../../lib/auth-store';
import { apiRequest } from '../../lib/api';
import { ReportsQueue } from '../../components/moderation/ReportsQueue';
import { FlaggedPostsQueue } from '../../components/moderation/FlaggedPostsQueue';
import { MembersPanel } from '../../components/admin/MembersPanel';
import { InsightsPanel } from '../../components/admin/InsightsPanel';
import { ChallengePanel } from '../../components/admin/ChallengePanel';
import { NotesPanel } from '../../components/admin/NotesPanel';
import { ActiveMembersCard, type ActivityStats } from '../../components/admin/ActiveMembersCard';

interface OverviewResponse {
  mailConfigured: boolean;
  generatedAt: string;
  activity?: ActivityStats;
  totals: {
    users: number;
    posts: number;
    comments: number;
    conversations: number;
    messages: number;
    communities: number;
    openReports: number;
    quizVerified: number;
  };
  signups: {
    today: number;
    last7Days: number;
    last30Days: number;
    series: Array<{ date: string; count: number }>;
  };
  recentSignups: Array<{
    id: string;
    email: string;
    displayName: string | null;
    username: string | null;
    createdAt: string;
    quizVerified: boolean;
    isSuspended: boolean;
    hasPassword: boolean;
  }>;
}

interface CrisisAlert {
  id: string;
  userId: string;
  subgroupId: string;
  decryptedSnippet: string;
  outreachStatus: string;
  createdAt: string;
  elapsedMinutes: number;
  slaRemainingMinutes: number;
  isSlaBreached: boolean;
  suggestedWarmDraft: string;
}

interface FlagItem {
  id: string;
  contentId: string;
  category: string;
  tier: string;
  confidenceScore: number;
  reviewerNotes: string;
  createdAt: string;
  post?: {
    id: string;
    content: string;
    isAnonymous: boolean;
    status: string;
    authorName: string;
    authorHandle: string;
  };
}

export default function AdminDashboardPage() {
  const { user, isAuthenticated } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'overview' | 'insights' | 'challenge' | 'crisis' | 'queue' | 'notes' | 'members' | 'simulator'>('overview');

  // Overview / sign-up analytics
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [sendingTestEmail, setSendingTestEmail] = useState(false);
  const [testEmailResult, setTestEmailResult] = useState<string | null>(null);

  // Crisis state
  const [selectedCrisis, setSelectedCrisis] = useState<CrisisAlert | null>(null);
  const [customDraft, setCustomDraft] = useState('');
  const [sendingDm, setSendingDm] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [crisisAlerts, setCrisisAlerts] = useState<CrisisAlert[]>([]);
  const [crisisLoading, setCrisisLoading] = useState(false);
  const [crisisError, setCrisisError] = useState<string | null>(null);

  // Simulator state
  const [testText, setTestText] = useState('Today I feel completely overwhelmed and having thoughts of self-harm. I feel so alone.');
  const [simResult, setSimResult] = useState<any>(null);
  const [simulating, setSimulating] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);

  // Number of reports waiting, for the tab badge
  const [openReports, setOpenReports] = useState<number | null>(null);
  // Posts the safety check flagged, waiting for review (also counted on the Reports tab)
  const [flaggedPosts, setFlaggedPosts] = useState<number | null>(null);
  const reportsBadge = (openReports || 0) + (flaggedPosts || 0);

  /** Full dashboard: founder + crisis leads. Moderators only get the reports queue. */
  const isFullAdmin = !!user && (user.role === 'SUPER_ADMIN' || user.role === 'CRISIS_LEAD');
  const isStaff = isFullAdmin || user?.role === 'MODERATOR';

  // Moderators never land on a tab their role cannot open.
  useEffect(() => {
    if (!isStaff || isFullAdmin) return;
    if (activeTab !== 'queue' && activeTab !== 'notes' && activeTab !== 'simulator') setActiveTab('queue');
  }, [isStaff, isFullAdmin, activeTab]);

  const loadOverview = async () => {
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const data = await apiRequest<OverviewResponse>('/admin/overview');
      setOverview(data);
    } catch (err: any) {
      setOverviewError(err?.message || 'Could not load the dashboard numbers.');
    } finally {
      setOverviewLoading(false);
    }
  };

  const loadCrisisAlerts = async () => {
    setCrisisLoading(true);
    setCrisisError(null);
    try {
      const data = await apiRequest<CrisisAlert[]>('/moderation/crisis-alerts');
      setCrisisAlerts(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setCrisisError(err?.message || 'Could not load the crisis alerts.');
    } finally {
      setCrisisLoading(false);
    }
  };

  // Load analytics as soon as a full admin opens the desk
  useEffect(() => {
    if (!isAuthenticated || !isFullAdmin) return;
    loadOverview();
    loadCrisisAlerts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, isFullAdmin]);

  const handleSendTestEmail = async () => {
    setSendingTestEmail(true);
    setTestEmailResult(null);
    try {
      const res = await apiRequest<{ sent: boolean; message: string }>('/admin/test-email', {
        method: 'POST',
      });
      setTestEmailResult(res.message);
      if (overview) setOverview({ ...overview, mailConfigured: res.sent });
    } catch (err: any) {
      setTestEmailResult(err?.message || 'Could not send the test email.');
    } finally {
      setSendingTestEmail(false);
    }
  };

  // Handle Crisis Outreach
  const handleOpenOutreach = (alert: CrisisAlert) => {
    setSelectedCrisis(alert);
    setCustomDraft(alert.suggestedWarmDraft);
    setSentSuccess(false);
    setSendError(null);
  };

  const handleSendWarmDm = async () => {
    if (!selectedCrisis) return;
    if (!customDraft.trim()) {
      setSendError('Write a short check-in message first.');
      return;
    }
    setSendingDm(true);
    setSendError(null);
    setSentSuccess(false);
    try {
      const res = await apiRequest<{ message: string; status?: string }>(
        `/moderation/crisis-alerts/${selectedCrisis.id}/outreach`,
        {
          method: 'POST',
          body: JSON.stringify({ message: customDraft.trim() }),
        },
      );
      setCrisisAlerts((prev) =>
        prev.map((item) =>
          item.id === selectedCrisis.id
            ? {
                ...item,
                outreachStatus: res.status || 'outreach_sent',
                isSlaBreached: false,
              }
            : item,
        ),
      );
      setSentSuccess(true);
    } catch (err: any) {
      // Never pretend a failed check-in was sent.
      setSendError(err?.message || 'The check-in message could not be sent. Please try again.');
    } finally {
      setSendingDm(false);
    }
  };

  // Run Moderation Simulator against the real classifier
  const handleRunSimulator = async () => {
    if (!testText.trim()) return;
    setSimulating(true);
    setSimError(null);
    setSimResult(null);
    try {
      const res = await apiRequest<{
        tier: number;
        category: string;
        confidenceScore: number;
        perspective: string;
        rationale: string;
        isAllowedClinicalTerm: boolean;
        systemAction: string;
      }>('/moderation/test-scan', {
        method: 'POST',
        body: JSON.stringify({ text: testText }),
      });

      const tierLabels: Record<number, string> = {
        0: 'Tier 0: Clean',
        1: 'Tier 1: Auto-hide & review',
        2: 'Tier 2: Flag for review',
        3: 'Tier 3: Crisis escalation',
        4: 'Tier 4: Redirect',
      };

      setSimResult({
        stage1AllowlistBypassed: res.isAllowedClinicalTerm,
        stage2Classification: {
          tier: tierLabels[res.tier] || `Tier ${res.tier}`,
          intent: `${res.category} · ${res.perspective}`,
          confidence: res.confidenceScore,
          actionsTaken: [res.rationale, `System action: ${res.systemAction}`],
        },
      });
    } catch (err: any) {
      setSimError(err?.message || 'The classifier could not be reached. Please try again.');
    } finally {
      setSimulating(false);
    }
  };

  // Access Guard Barrier for Non-Admins
  if (!isAuthenticated || !isStaff) {
    return (
      <div className="min-h-screen bg-[#FAF7F5] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-[#EBE5DF] shadow-sm text-center">
          <div className="w-16 h-16 rounded-full bg-[#F5ECE9] text-[#C86D51] flex items-center justify-center mx-auto mb-4">
            <Lock className="w-8 h-8" />
          </div>
          <h1 className="font-serif text-2xl font-bold text-[#292524] mb-2">Community Admin Desk</h1>
          <p className="text-sm text-[#78716C] mb-6">
            This workspace is reserved for the founder, crisis response leads and community safety
            moderators, to protect community psychological safety and handle compassionate triage.
          </p>
          <div className="space-y-3">
            <Link
              href="/"
              className="w-full inline-flex items-center justify-center px-6 py-3 rounded-full bg-[#C86D51] text-white font-medium hover:bg-[#b35c41] transition-colors"
            >
              <ArrowLeft className="w-4 h-4 mr-2" /> Return to Community Feed
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F5] text-[#292524]">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#FAF7F5] border-b border-[#EBE5DF] px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Link
              href="/"
              className="p-2 rounded-full hover:bg-[#F5ECE9] text-[#78716C] transition-colors"
              title="Return to Feed"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <div className="flex items-center space-x-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#8BA888] animate-pulse" />
                <h1 className="font-serif text-xl font-bold text-[#292524]">
                  Community Admin & Safety Desk
                </h1>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#F5ECE9] text-[#C86D51] font-semibold">
                  {user?.role === 'SUPER_ADMIN'
                    ? 'Founder Role'
                    : user?.role === 'CRISIS_LEAD'
                      ? 'Crisis Lead'
                      : 'Moderator'}
                </span>
              </div>
              <p className="text-xs text-[#78716C]">
                4-Tier Intent Moderation Pipeline • Compassionate Crisis Care Protocol
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-semibold text-[#292524]">{user?.profile?.displayName || user?.email || 'Admin'}</p>
              <p className="text-[11px] text-[#8BA888]">Active Lead</p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Navigation Tabs */}
        <div className="flex items-center space-x-2 border-b border-[#EBE5DF] pb-4 mb-8 overflow-x-auto">
          {isFullAdmin && (
            <button
              onClick={() => setActiveTab('overview')}
              className={`flex items-center space-x-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all ${
                activeTab === 'overview'
                  ? 'bg-[#5B103F] text-white shadow-sm'
                  : 'bg-white text-[#78716C] hover:bg-stone-100'
              }`}
            >
              <Activity className="w-4 h-4" />
              <span>Overview &amp; Sign-ups</span>
            </button>
          )}

          {isFullAdmin && (
            <button
              onClick={() => setActiveTab('crisis')}
              className={`flex items-center space-x-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all ${
                activeTab === 'crisis'
                  ? 'bg-[#5B103F] text-white shadow-sm'
                  : 'bg-white text-[#78716C] hover:bg-stone-100'
              }`}
            >
              <ShieldAlert className="w-4 h-4" />
              <span>Tier 3 Crisis Care Desk</span>
              {crisisAlerts.filter((c) => c.outreachStatus === 'pending_outreach').length > 0 && (
                <span className="ml-1.5 px-2 py-0.5 rounded-full bg-white/20 text-white text-xs">
                  {crisisAlerts.filter((c) => c.outreachStatus === 'pending_outreach').length}
                </span>
              )}
            </button>
          )}

          <button
            onClick={() => setActiveTab('queue')}
            className={`flex items-center space-x-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all ${
              activeTab === 'queue'
                ? 'bg-[#5B103F] text-white shadow-sm'
                : 'bg-white text-[#78716C] hover:bg-stone-100'
            }`}
          >
            <AlertTriangle className="w-4 h-4" />
            <span>Reports</span>
            {reportsBadge ? (
              <span className="ml-1.5 px-2 py-0.5 rounded-full bg-[#EBE5DF] text-[#78716C] text-xs">{reportsBadge}</span>
            ) : null}
          </button>

          <button
            onClick={() => setActiveTab('notes')}
            className={`flex items-center space-x-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all ${
              activeTab === 'notes'
                ? 'bg-[#5B103F] text-white shadow-sm'
                : 'bg-white text-[#78716C] hover:bg-stone-100'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Community Notes</span>
          </button>

          {isFullAdmin && (
            <button
              onClick={() => setActiveTab('members')}
              className={`flex items-center space-x-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all ${
                activeTab === 'members'
                  ? 'bg-[#5B103F] text-white shadow-sm'
                  : 'bg-white text-[#78716C] hover:bg-stone-100'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Members &amp; Roles</span>
            </button>
          )}

          {isFullAdmin && (
            <button
              onClick={() => setActiveTab('insights')}
              className={`flex items-center space-x-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all ${
                activeTab === 'insights'
                  ? 'bg-[#5B103F] text-white shadow-sm'
                  : 'bg-white text-[#78716C] hover:bg-stone-100'
              }`}
            >
              <Heart className="w-4 h-4" />
              <span>What members love</span>
            </button>
          )}

          {isFullAdmin && (
            <button
              onClick={() => setActiveTab('challenge')}
              className={`flex items-center space-x-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all ${
                activeTab === 'challenge'
                  ? 'bg-[#5B103F] text-white shadow-sm'
                  : 'bg-white text-[#78716C] hover:bg-stone-100'
              }`}
            >
              <Trophy className="w-4 h-4" />
              <span>Challenge</span>
            </button>
          )}

          <button
            onClick={() => setActiveTab('simulator')}
            className={`flex items-center space-x-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all ${
              activeTab === 'simulator'
                ? 'bg-[#5B103F] text-white shadow-sm'
                : 'bg-white text-[#78716C] hover:bg-stone-100'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>2-Stage Classifier Simulator</span>
          </button>
        </div>

        {/* Tab 0: Overview & Sign-ups */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif font-bold text-lg text-[#292524]">Community overview</h2>
                <p className="text-xs text-[#78716C]">
                  Sign-ups and activity, updated live. Only the founder and crisis leads can see this page.
                </p>
              </div>
              <button
                type="button"
                onClick={loadOverview}
                disabled={overviewLoading}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#EBE5DF] text-xs font-bold text-[#292524] hover:bg-stone-50 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${overviewLoading ? 'animate-spin' : ''}`} />
                {overviewLoading ? 'Refreshing…' : 'Refresh'}
              </button>
            </div>

            {overviewError && (
              <div className="p-4 rounded-2xl bg-[#FFF0ED] border border-[#F5D5C8] text-xs text-[#9A3B22]">
                {overviewError}
              </div>
            )}

            {/* Active members */}
            <ActiveMembersCard activity={overview?.activity} loading={overviewLoading} />

            {/* Sign-up metrics */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'New today', value: overview?.signups.today },
                { label: 'Last 7 days', value: overview?.signups.last7Days },
                { label: 'Last 30 days', value: overview?.signups.last30Days },
                { label: 'All members', value: overview?.totals.users },
              ].map((card) => (
                <div key={card.label} className="p-5 rounded-2xl bg-white border border-[#EBE5DF] shadow-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#78716C]">{card.label}</p>
                  <p className="mt-2 font-serif text-3xl font-bold text-[#292524]">
                    {card.value === undefined ? (overviewLoading ? '…' : '-') : card.value.toLocaleString()}
                  </p>
                </div>
              ))}
            </div>

            {/* 30-day sign-up chart */}
            <div className="p-5 rounded-2xl bg-white border border-[#EBE5DF] shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-sm font-bold text-[#292524]">Sign-ups, last 30 days</p>
                  <p className="text-[11px] text-[#78716C]">Each bar is one day. Weekend dips are normal.</p>
                </div>
                <span className="text-xs font-semibold text-[#C86D51]">
                  {overview ? `${overview.signups.last30Days} total` : '-'}
                </span>
              </div>
              {overview ? (
                (() => {
                  const max = Math.max(1, ...overview.signups.series.map((d) => d.count));
                  return (
                    <div className="flex items-end gap-1 h-32">
                      {overview.signups.series.map((day) => (
                        <div
                          key={day.date}
                          className="flex-1 group relative flex items-end h-full"
                          title={`${day.date}: ${day.count} sign-up${day.count === 1 ? '' : 's'}`}
                        >
                          <div
                            className={`w-full rounded-t-md transition-colors ${
                              day.count > 0 ? 'bg-[#FE6CC5] group-hover:bg-[#E0399B]' : 'bg-[#F3EFEA]'
                            }`}
                            style={{ height: `${Math.max(4, (day.count / max) * 100)}%` }}
                          />
                        </div>
                      ))}
                    </div>
                  );
                })()
              ) : (
                <div className="h-32 rounded-xl bg-[#FAF7F5] flex items-center justify-center text-xs text-[#78716C]">
                  {overviewLoading ? 'Loading sign-ups…' : 'No data yet.'}
                </div>
              )}
              {overview && (
                <div className="flex justify-between mt-2 text-[10px] text-[#A8A29E]">
                  <span>{overview.signups.series[0]?.date}</span>
                  <span>{overview.signups.series[overview.signups.series.length - 1]?.date}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Recent sign-ups */}
              <div className="lg:col-span-2 rounded-2xl bg-white border border-[#EBE5DF] shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-[#F0ECE7] flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-[#292524]">Newest members</p>
                    <p className="text-[11px] text-[#78716C]">The last 15 sign-ups, newest first.</p>
                  </div>
                  <Users className="w-4 h-4 text-[#A8A29E]" />
                </div>
                <div className="divide-y divide-[#F7F4F0] max-h-[420px] overflow-y-auto">
                  {!overview ? (
                    <p className="p-5 text-xs text-[#78716C]">{overviewLoading ? 'Loading members…' : 'No data yet.'}</p>
                  ) : overview.recentSignups.length === 0 ? (
                    <p className="p-5 text-xs text-[#78716C]">No sign-ups yet.</p>
                  ) : (
                    overview.recentSignups.map((member) => (
                      <div key={member.id} className="px-5 py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#292524] truncate">
                            {member.displayName || member.email}
                          </p>
                          <p className="text-[11px] text-[#78716C] truncate">
                            {member.username ? `@${member.username} · ` : ''}
                            {member.email}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-[11px] text-[#78716C]">
                            {new Date(member.createdAt).toLocaleDateString(undefined, {
                              month: 'short',
                              day: 'numeric',
                            })}
                          </p>
                          <div className="flex items-center justify-end gap-1 mt-0.5">
                            {member.quizVerified && (
                              <span className="px-1.5 py-0.5 rounded-full bg-[#EEF6ED] text-[#4F7A4C] text-[9px] font-bold">
                                Verified
                              </span>
                            )}
                            {member.isSuspended && (
                              <span className="px-1.5 py-0.5 rounded-full bg-[#FFF0ED] text-[#9A3B22] text-[9px] font-bold">
                                Suspended
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Activity totals + email status */}
              <div className="space-y-6">
                <div className="rounded-2xl bg-white border border-[#EBE5DF] shadow-sm p-5">
                  <p className="text-sm font-bold text-[#292524] mb-3">Activity</p>
                  <div className="space-y-2">
                    {[
                      { label: 'Posts', value: overview?.totals.posts },
                      { label: 'Replies', value: overview?.totals.comments },
                      { label: 'Communities', value: overview?.totals.communities },
                      { label: 'Conversations', value: overview?.totals.conversations },
                      { label: 'Messages', value: overview?.totals.messages },
                      { label: 'Quiz verified', value: overview?.totals.quizVerified },
                      { label: 'Open reports', value: overview?.totals.openReports },
                    ].map((row) => (
                      <div key={row.label} className="flex items-center justify-between text-xs">
                        <span className="text-[#78716C]">{row.label}</span>
                        <span className="font-bold text-[#292524]">
                          {row.value === undefined ? '-' : row.value.toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div
                  className={`rounded-2xl border p-5 ${
                    overview?.mailConfigured
                      ? 'bg-[#EEF6ED] border-[#CFE3CD]'
                      : 'bg-[#FFF8F6] border-[#F5D5C8]'
                  }`}
                >
                  <p className="text-sm font-bold text-[#292524]">Password-reset email</p>
                  <p className="text-[11px] text-[#78716C] mt-1 leading-relaxed">
                    {overview?.mailConfigured
                      ? 'Email delivery is connected. “Forgot password” links will reach members.'
                      : 'Email is not connected yet. Add RESEND_API_KEY (and a verified MAIL_FROM) to the server, then redeploy. Reset emails will start working.'}
                  </p>
                  <button
                    type="button"
                    onClick={handleSendTestEmail}
                    disabled={sendingTestEmail}
                    className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#5B103F] text-white text-[11px] font-bold hover:bg-[#4a0c33] disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {sendingTestEmail ? 'Sending…' : 'Send test email'}
                  </button>
                  {testEmailResult && (
                    <p className="mt-2 text-[11px] text-[#5B103F] leading-relaxed">{testEmailResult}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 1: Tier 3 Crisis Care Desk */}
        {activeTab === 'crisis' && (
          <div className="space-y-6">
            <div className="p-5 rounded-2xl bg-[#FFF8F6] border border-[#F5D5C8] flex items-start space-x-4">
              <ShieldAlert className="w-6 h-6 text-[#C86D51] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-serif font-bold text-base text-[#292524]">
                  Tier 3 Protocol: Compassionate Support SLA
                </h2>
                <p className="text-xs text-[#78716C] mt-1 leading-relaxed">
                  Ease & Bloom never auto-deletes public crisis disclosures, because doing so isolates members in distress. 
                  When a post or reply shows signs of distress, the founder and crisis leads get an email (with no
                  private details) and a warm check-in message is ready here, with a 45-minute target to reach out.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Alert List */}
              <div className="lg:col-span-2 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-serif font-bold text-lg text-[#292524]">Active Crisis Care Incidents</h3>
                  <button
                    type="button"
                    onClick={loadCrisisAlerts}
                    disabled={crisisLoading}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#EBE5DF] text-xs font-bold text-[#292524] hover:bg-stone-50 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${crisisLoading ? 'animate-spin' : ''}`} />
                    {crisisLoading ? 'Refreshing…' : 'Refresh'}
                  </button>
                </div>
                {crisisError && (
                  <div className="p-4 rounded-2xl bg-[#FFF0ED] border border-[#F5D5C8] text-xs text-[#9A3B22]">
                    {crisisError}
                  </div>
                )}
                {!crisisError && crisisAlerts.length === 0 && (
                  <div className="p-6 rounded-2xl bg-white border border-[#EBE5DF] text-xs text-[#78716C] text-center">
                    {crisisLoading ? 'Loading crisis alerts…' : 'No crisis alerts right now.'}
                  </div>
                )}
                {crisisAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="p-6 rounded-2xl bg-white border border-[#EBE5DF] shadow-sm hover:border-[#C86D51]/40 transition-all"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center space-x-2">
                        <span className="px-2.5 py-1 rounded-full bg-[#FFF0ED] text-[#C86D51] text-xs font-bold">
                          Urgent Tier 3
                        </span>
                        <span className="text-xs text-[#78716C]">#{alert.subgroupId}</span>
                      </div>
                      <div className="flex items-center space-x-1.5 text-xs font-semibold text-[#D9A441]">
                        <Clock className="w-4 h-4" />
                        <span>{alert.slaRemainingMinutes}m SLA Remaining</span>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#FAF7F5] border border-[#EBE5DF] mb-4">
                      <p className="text-xs font-semibold text-[#78716C] mb-1 flex items-center">
                        <Lock className="w-3.5 h-3.5 mr-1 text-[#8BA888]" /> AES-256 Decrypted Member Disclosure:
                      </p>
                      <p className="text-sm text-[#292524] italic">"{alert.decryptedSnippet}"</p>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <span className="text-xs text-[#78716C]">
                        Status: <strong className="text-[#292524] uppercase">{alert.outreachStatus.replace('_', ' ')}</strong>
                      </span>
                      <button
                        onClick={() => handleOpenOutreach(alert)}
                        className="px-5 py-2 rounded-full bg-[#C86D51] text-white text-xs font-semibold hover:bg-[#b35c41] transition-colors flex items-center space-x-1.5"
                      >
                        <HeartHandshake className="w-4 h-4" />
                        <span>Send Warm Check-in DM</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Outreach Drawer / Card */}
              <div className="bg-white rounded-2xl p-6 border border-[#EBE5DF] shadow-sm h-fit">
                <h3 className="font-serif font-bold text-base text-[#292524] mb-3">1-Tap Warm Check-in Composer</h3>
                {selectedCrisis ? (
                  <div className="space-y-4">
                    <p className="text-xs text-[#78716C]">
                      Pre-filled in the authentic, supportive "sisterhood" voice with confidential hotlines included.
                    </p>
                    <textarea
                      value={customDraft}
                      onChange={(e) => setCustomDraft(e.target.value)}
                      rows={6}
                      className="w-full text-xs p-3 rounded-xl border border-[#EBE5DF] focus:border-[#C86D51] focus:ring-1 focus:ring-[#C86D51] outline-none"
                    />
                    {sentSuccess ? (
                      <div className="p-3 rounded-xl bg-[#E8F1E7] text-[#486347] text-xs font-medium flex items-center space-x-2">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Warm check-in sent to her messages.</span>
                      </div>
                    ) : (
                      <>
                      {sendError && (
                        <div className="p-3 rounded-xl bg-[#FFF0ED] border border-[#F5D5C8] text-xs text-[#9A3B22]">
                          {sendError}
                        </div>
                      )}
                      <button
                        onClick={handleSendWarmDm}
                        disabled={sendingDm}
                        className="w-full py-2.5 rounded-full bg-[#C86D51] text-white text-xs font-semibold hover:bg-[#b35c41] transition-colors flex items-center justify-center space-x-2"
                      >
                        <Send className="w-4 h-4" />
                        <span>{sendingDm ? 'Sending...' : 'Deliver Warm Check-in'}</span>
                      </button>
                      </>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[#78716C] italic text-center py-8">
                    Select an active crisis incident from the list to preview or customize the check-in message.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Content Triage Queue */}
        {activeTab === 'queue' && (
          <div className="space-y-6">
            <FlaggedPostsQueue onCount={setFlaggedPosts} />
            <ReportsQueue onCount={setOpenReports} />
          </div>
        )}

        {/* Tab 3: Community Notes oversight */}
        {activeTab === 'notes' && <NotesPanel />}

        {/* Tab 4: Members & roles (founder and crisis leads; only the founder changes roles) */}
        {/* Aggregate audience insights (founder and crisis leads) */}
        {activeTab === 'insights' && isFullAdmin && <InsightsPanel />}
        {activeTab === 'challenge' && isFullAdmin && <ChallengePanel />}

        {activeTab === 'members' && isFullAdmin && (
          <MembersPanel canEditRoles={user?.role === 'SUPER_ADMIN'} currentUserId={user?.id} />
        )}

        {/* Tab 5: 2-Stage Classifier Simulator */}
        {activeTab === 'simulator' && (
          <div className="bg-white rounded-3xl p-6 border border-[#EBE5DF] shadow-sm space-y-4">
            <div>
              <h3 className="font-serif font-bold text-lg text-[#292524]">2-Stage Moderation Classifier Simulator</h3>
              <p className="text-xs text-[#78716C] mt-1">
                Test any sentence through the Stage 1 Clinical Allowlist (&lt;5ms fast path) and Stage 2 Intent Classifier.
              </p>
            </div>
            <textarea
              value={testText}
              onChange={(e) => setTestText(e.target.value)}
              rows={4}
              className="w-full text-sm p-4 rounded-2xl border border-[#EBE5DF] focus:border-[#C86D51] focus:ring-1 focus:ring-[#C86D51] outline-none"
              placeholder="Type or paste sample text..."
            />
            <button
              onClick={handleRunSimulator}
              disabled={simulating}
              className="px-6 py-2.5 rounded-full bg-[#C86D51] text-white text-xs font-semibold hover:bg-[#b35c41] transition-colors"
            >
              {simulating ? 'Analyzing...' : 'Run 2-Stage Pipeline'}
            </button>

            {simError && (
              <div className="p-4 rounded-2xl bg-[#FFF0ED] border border-[#F5D5C8] text-xs text-[#9A3B22]">
                {simError}
              </div>
            )}

            {simResult && (
              <div className="p-5 rounded-2xl bg-[#FAF7F5] border border-[#EBE5DF] space-y-3 mt-4">
                <div className="flex items-center space-x-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                    simResult.stage1AllowlistBypassed ? 'bg-[#E8F1E7] text-[#486347]' : 'bg-[#FFF0ED] text-[#C86D51]'
                  }`}>
                    Stage 1 Allowlist: {simResult.stage1AllowlistBypassed ? 'Bypassed (Clinical)' : 'Evaluated in Stage 2'}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#F5ECE9] text-[#C86D51] text-xs font-bold">
                    Tier: {simResult.stage2Classification.tier}
                  </span>
                </div>
                <p className="text-xs text-[#78716C]">
                  <strong>Intent:</strong> {simResult.stage2Classification.intent} (Confidence: {(simResult.stage2Classification.confidence * 100).toFixed(0)}%)
                </p>
                <div>
                  <p className="text-xs font-bold text-[#292524] mb-1">Actions Taken:</p>
                  <ul className="list-disc list-inside text-xs text-[#78716C] space-y-1">
                    {simResult.stage2Classification.actionsTaken.map((act: string, idx: number) => (
                      <li key={idx}>{act}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
