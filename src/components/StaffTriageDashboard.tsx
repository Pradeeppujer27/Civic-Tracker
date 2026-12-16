import React, { useMemo, useState } from 'react';
import { ArrowUpDown, CheckCircle2, ShieldAlert, ShieldCheck, Wrench } from 'lucide-react';
import { AppUser } from '../services/civicLocalStore';
import {
  CivicIssue,
  ISSUE_SEVERITIES,
  ISSUE_STATUSES,
  IssueSeverity,
  IssueStatus,
} from '../types/civic';
import {
  calculatePriorityScore,
  filterAndSortIssues,
  formatRelativeTime,
  getIssueTrackingCode,
  getStatusDisplayLabel,
  validateStaffNote,
} from '../utils/civicLogic';
import { getSeverityMeta, getStatusMeta } from './StatusMeta';

interface StaffTriageDashboardProps {
  issues: CivicIssue[];
  user: AppUser | null;
  isAdmin: boolean;
  onSignIn: () => void;
  onSelectIssue: (issue: CivicIssue) => void;
  onAdminStatusChange: (
    issue: CivicIssue,
    nextStatus: IssueStatus,
    note?: string
  ) => void;
}

export const StaffTriageDashboard: React.FC<StaffTriageDashboardProps> = ({
  issues,
  user,
  isAdmin,
  onSignIn,
  onSelectIssue,
  onAdminStatusChange,
}) => {
  const [statusFilter, setStatusFilter] = useState<
    IssueStatus | 'All' | 'Pending' | 'Solved'
  >('All');
  const [severityFilter, setSeverityFilter] = useState<IssueSeverity | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick Solve inline state
  const [solvingIssue, setSolvingIssue] = useState<CivicIssue | null>(null);
  const [solveNote, setSolveNote] = useState('');
  const [solveError, setSolveError] = useState<string | null>(null);

  const reportStats = useMemo(() => {
    const total = issues.length;
    const pending = issues.filter(
      (i) => i.status === 'Reported' || i.status === 'Triaged'
    ).length;
    const inProgress = issues.filter((i) => i.status === 'In Progress').length;
    const solved = issues.filter(
      (i) => i.status === 'Resolved' || i.status === 'Closed'
    ).length;
    return { total, pending, inProgress, solved };
  }, [issues]);

  const prioritizedIssues = useMemo(() => {
    const base = filterAndSortIssues(issues, {
      searchQuery,
      status:
        statusFilter === 'Pending' || statusFilter === 'Solved'
          ? 'All'
          : statusFilter,
      category: 'All',
      severity: severityFilter,
      sortBy: 'priority',
    });
    if (statusFilter === 'Pending') {
      return base.filter(
        (i) => i.status === 'Reported' || i.status === 'Triaged'
      );
    }
    if (statusFilter === 'Solved') {
      return base.filter(
        (i) => i.status === 'Resolved' || i.status === 'Closed'
      );
    }
    return base;
  }, [issues, searchQuery, statusFilter, severityFilter]);

  const openQuickSolve = (issue: CivicIssue) => {
    setSolvingIssue(issue);
    setSolveNote('Field inspection completed and civic issue resolved by municipal crew.');
    setSolveError(null);
  };

  const handleConfirmQuickSolve = (e: React.FormEvent) => {
    e.preventDefault();
    if (!solvingIssue) return;
    const err = validateStaffNote(solveNote);
    if (err) {
      setSolveError(err);
      return;
    }
    onAdminStatusChange(solvingIssue, 'Resolved', solveNote);
    setSolvingIssue(null);
    setSolveNote('');
    setSolveError(null);
  };

  return (
    <section aria-label="Municipal Staff Triage Dashboard" className="space-y-5">
      {/* Header & Role Notice */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 text-balance">
            {isAdmin
              ? 'Admin Operations & Problem Resolution Dashboard'
              : 'Municipal Triage & Dispatch Queue'}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            View total submitted reports, inspect priority scores, and resolve open neighborhood issues.
          </p>
        </div>

        {!isAdmin && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2 text-xs text-amber-950">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
              <span>
                {user
                  ? 'Read-only citizen view. Sign in with the authorized administrator account to view Admin mode and solve reports.'
                  : 'Read-only view. Sign in with the authorized administrator account to view Admin mode and solve reports.'}
              </span>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              className="min-h-[36px] px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
            >
              {user ? 'Switch to Admin Login' : 'Admin Login'}
            </button>
          </div>
        )}

        {isAdmin && (
          <div className="inline-flex items-center gap-2 px-3.5 py-2 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-semibold text-emerald-900 self-start">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>Admin Mode Active ({user?.email})</span>
          </div>
        )}
      </div>

      {/* Total Report Breakdown Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setStatusFilter('All')}
          className={`text-left bg-white border rounded-xl p-3.5 transition-colors cursor-pointer ${
            statusFilter === 'All'
              ? 'border-blue-500 ring-1 ring-blue-500'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <p className="text-xs font-medium text-slate-500">Total Reports</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {reportStats.total}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('Pending')}
          className={`text-left bg-white border rounded-xl p-3.5 transition-colors cursor-pointer ${
            statusFilter === 'Pending' ||
            statusFilter === 'Reported' ||
            statusFilter === 'Triaged'
              ? 'border-amber-500 ring-1 ring-amber-500'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <p className="text-xs font-medium text-slate-500">Pending Review</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
            {reportStats.pending}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('In Progress')}
          className={`text-left bg-white border rounded-xl p-3.5 transition-colors cursor-pointer ${
            statusFilter === 'In Progress'
              ? 'border-blue-500 ring-1 ring-blue-500'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <p className="text-xs font-medium text-slate-500">In Progress</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1">
            {reportStats.inProgress}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('Solved')}
          className={`text-left bg-white border rounded-xl p-3.5 transition-colors cursor-pointer ${
            statusFilter === 'Solved' ||
            statusFilter === 'Resolved' ||
            statusFilter === 'Closed'
              ? 'border-emerald-500 ring-1 ring-emerald-500'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <p className="text-xs font-medium text-slate-500">Solved / Resolved</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {reportStats.solved}
          </p>
        </button>
      </div>

      {/* Inline Quick Solve Panel when Admin selects "Solve" */}
      {isAdmin && solvingIssue && (
        <form
          onSubmit={handleConfirmQuickSolve}
          className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-4 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-950">
              <Wrench className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>
                Resolve {getIssueTrackingCode(solvingIssue)}: {solvingIssue.title}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSolvingIssue(null)}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 self-start sm:self-auto cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div>
            <label
              htmlFor="admin-quick-solve-note"
              className="block text-xs font-medium text-emerald-900 mb-1"
            >
              Official Resolution Note (published to citizen timeline)
            </label>
            <textarea
              id="admin-quick-solve-note"
              rows={2}
              value={solveNote}
              onChange={(e) => {
                setSolveNote(e.target.value);
                if (solveError) setSolveError(null);
              }}
              className="w-full px-3 py-2 text-sm bg-white border border-emerald-300 rounded-lg text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            />
            {solveError && (
              <p role="alert" className="text-xs text-red-700 mt-1">
                {solveError}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>Confirm Marked as Solved</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const target = solvingIssue;
                setSolvingIssue(null);
                onSelectIssue(target);
              }}
              className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              Open Full Triage Drawer
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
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
          <select
            aria-label="Filter triage queue by severity"
            value={severityFilter}
            onChange={(e) =>
              setSeverityFilter(e.target.value as IssueSeverity | 'All')
            }
            className="min-h-[40px] px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800"
          >
            <option value="All">All Severities</option>
            {ISSUE_SEVERITIES.map((sev) => (
              <option key={sev} value={sev}>
                {sev}
              </option>
            ))}
          </select>

          <input
            type="search"
            aria-label="Search triage queue"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search street, department, or keyword..."
            className="min-h-[40px] px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 sm:w-64"
          />
        </div>
      </div>

      {/* Empty State */}
      {prioritizedIssues.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-900">
            No grievances match your triage filters
          </p>
          <p className="text-xs text-slate-500">
            Clear the status or severity filter to view all municipal items.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop High-Density Table */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">
                      <span className="inline-flex items-center gap-1">
                        Priority
                        <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                      </span>
                    </th>
                    <th className="py-3 px-4">Grievance & Location</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Severity</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Upvotes</th>
                    <th className="py-3 px-4 text-right">Age</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {prioritizedIssues.map((issue) => {
                    const score = calculatePriorityScore(issue);
                    const statusMeta = getStatusMeta(issue.status);
                    const severityMeta = getSeverityMeta(issue.severity);
                    const StatusIcon = statusMeta.Icon;
                    const SeverityIcon = severityMeta.Icon;
                    const isOpenIssue =
                      issue.status !== 'Resolved' && issue.status !== 'Closed';

                    return (
                      <tr
                        key={issue.id}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-3 px-4 font-mono tabular-nums text-xs font-semibold text-slate-900">
                          {score}
                        </td>
                        <td className="py-3 px-4 max-w-xs">
                          <p className="font-mono text-[11px] font-semibold text-blue-700">
                            {getIssueTrackingCode(issue)}
                          </p>
                          <p className="font-medium text-slate-900 truncate">
                            {issue.title}
                          </p>
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {issue.address}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                          {issue.department}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-medium ${severityMeta.textClass}`}
                          >
                            <SeverityIcon className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{severityMeta.label}</span>
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {isAdmin ? (
                            <select
                              aria-label={`Change status for ${getIssueTrackingCode(issue)}`}
                              value={issue.status}
                              onChange={(e) => {
                                const nextStatus = e.target.value as IssueStatus;
                                if (nextStatus !== issue.status) {
                                  onAdminStatusChange(issue, nextStatus);
                                }
                              }}
                              className={`min-h-[34px] px-2.5 py-1 text-xs font-semibold rounded-lg border cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${statusMeta.bgClass} ${statusMeta.textClass} ${statusMeta.borderClass}`}
                            >
                              {ISSUE_STATUSES.map((st) => (
                                <option key={st} value={st} className="bg-white text-slate-900">
                                  {getStatusDisplayLabel(st)}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-medium ${statusMeta.textClass}`}
                            >
                              <StatusIcon className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{statusMeta.label}</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700">
                          {issue.upvoteCount}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                          {formatRelativeTime(issue.createdAtMs)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {isAdmin && isOpenIssue && issue.status !== 'In Progress' && (
                              <button
                                type="button"
                                onClick={() => onAdminStatusChange(issue, 'In Progress')}
                                className="min-h-[34px] px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer"
                              >
                                In Progress
                              </button>
                            )}
                            {isAdmin && isOpenIssue && (
                              <button
                                type="button"
                                onClick={() => openQuickSolve(issue)}
                                className="min-h-[34px] px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors cursor-pointer"
                              >
                                Solve
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onSelectIssue(issue)}
                              className="min-h-[34px] px-3 py-1 text-xs font-semibold text-blue-700 hover:text-blue-900 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            >
                              {isAdmin ? 'Triage' : 'Inspect'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card Queue (Zero Horizontal Scroll) */}
          <div className="md:hidden space-y-3">
            {prioritizedIssues.map((issue) => {
              const score = calculatePriorityScore(issue);
              const statusMeta = getStatusMeta(issue.status);
              const severityMeta = getSeverityMeta(issue.severity);
              const isOpenIssue =
                issue.status !== 'Resolved' && issue.status !== 'Closed';

              return (
                <div
                  key={issue.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {getIssueTrackingCode(issue)} · Priority {score}
                    </span>
                    <span className="font-mono tabular-nums">
                      {issue.upvoteCount} upvotes · {formatRelativeTime(issue.createdAtMs)}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {issue.title}
                  </h3>
                  <p className="text-xs text-slate-600">{issue.address}</p>
                  <div className="pt-2 border-t border-slate-100 flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-medium">
                        {isAdmin ? (
                          <select
                            aria-label={`Change status for ${getIssueTrackingCode(issue)}`}
                            value={issue.status}
                            onChange={(e) => {
                              const nextStatus = e.target.value as IssueStatus;
                              if (nextStatus !== issue.status) {
                                onAdminStatusChange(issue, nextStatus);
                              }
                            }}
                            className={`min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-lg border cursor-pointer ${statusMeta.bgClass} ${statusMeta.textClass} ${statusMeta.borderClass}`}
                          >
                            {ISSUE_STATUSES.map((st) => (
                              <option key={st} value={st} className="bg-white text-slate-900">
                                {getStatusDisplayLabel(st)}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className={statusMeta.textClass}>{statusMeta.label}</span>
                        )}
                        <span className="text-slate-300">/</span>
                        <span className={severityMeta.textClass}>{severityMeta.label}</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectIssue(issue)}
                        className="min-h-[40px] px-3 text-xs font-semibold text-blue-700 cursor-pointer shrink-0"
                      >
                        {isAdmin ? 'Triage' : 'Inspect'}
                      </button>
                    </div>

                    {isAdmin && isOpenIssue && (
                      <div className="flex flex-wrap items-center gap-2">
                        {issue.status !== 'In Progress' && (
                          <button
                            type="button"
                            onClick={() => onAdminStatusChange(issue, 'In Progress')}
                            className="min-h-[36px] px-3 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg cursor-pointer"
                          >
                            Mark In Progress
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openQuickSolve(issue)}
                          className="min-h-[36px] px-3 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg cursor-pointer"
                        >
                          Mark Solved
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
};
