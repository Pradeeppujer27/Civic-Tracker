import React, { useEffect, useState } from 'react';
import {
  ArrowBigUp,
  Building2,
  Camera,
  Loader2,
  MapPin,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  AppUser,
  getIssueTimelineEvents,
  updateLocalIssueStatus,
} from '../services/civicLocalStore';
import {
  CivicIssue,
  ISSUE_SEVERITIES,
  ISSUE_STATUSES,
  IssueSeverity,
  IssueStatus,
  IssueTimelineEvent,
  MUNICIPAL_DEPARTMENTS,
} from '../types/civic';
import {
  formatCoordinatePair,
  formatRelativeTime,
  getDefaultStatusChangeNote,
  getIssueTrackingCode,
  getStatusDisplayLabel,
  validateStaffNote,
} from '../utils/civicLogic';
import { getSeverityMeta, getStatusMeta } from './StatusMeta';

interface IssueDetailDrawerProps {
  issue: CivicIssue | null;
  onClose: () => void;
  user: AppUser | null;
  isAdmin: boolean;
  isUpvoted: boolean;
  isUpvoting: boolean;
  onToggleUpvote: (issue: CivicIssue) => void;
  onStaffUpdated: (updatedIssue?: CivicIssue) => void;
}

export const IssueDetailDrawer: React.FC<IssueDetailDrawerProps> = ({
  issue,
  onClose,
  user,
  isAdmin,
  isUpvoted,
  isUpvoting,
  onToggleUpvote,
  onStaffUpdated,
}) => {
  const [timeline, setTimeline] = useState<IssueTimelineEvent[]>([]);
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [verifiedUpvoted, setVerifiedUpvoted] = useState(isUpvoted);

  // Staff update controls
  const [nextStatus, setNextStatus] = useState<IssueStatus>('Triaged');
  const [nextSeverity, setNextSeverity] = useState<IssueSeverity>('Medium');
  const [nextDepartment, setNextDepartment] = useState('');
  const [staffNote, setStaffNote] = useState('');
  const [savingUpdate, setSavingUpdate] = useState(false);
  const [staffError, setStaffError] = useState<string | null>(null);

  useEffect(() => {
    setVerifiedUpvoted(isUpvoted);
  }, [isUpvoted]);

  useEffect(() => {
    if (!issue) return;
    setImgError(false);
    setNextStatus(issue.status);
    setNextSeverity(issue.severity);
    setNextDepartment(issue.department);
    setStaffNote('');
    setStaffError(null);

    setTimeline(getIssueTimelineEvents(issue.id));
    setTimelineLoading(false);
  }, [issue]);

  useEffect(() => {
    if (!issue) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [issue, onClose]);

  if (!issue) return null;

  const statusMeta = getStatusMeta(issue.status);
  const severityMeta = getSeverityMeta(issue.severity);
  const StatusIcon = statusMeta.Icon;
  const SeverityIcon = severityMeta.Icon;

  const applyDrawerStatusUpdate = (
    targetStatus: IssueStatus,
    targetSeverity: IssueSeverity,
    targetDepartment: string,
    rawNote: string
  ) => {
    setStaffError(null);
    if (!user || !isAdmin) return;

    const trimmed = rawNote.trim();
    const effectiveNote = trimmed.length > 0 ? trimmed : getDefaultStatusChangeNote(targetStatus);
    const noteError = trimmed.length > 0 ? validateStaffNote(trimmed) : null;
    if (noteError) {
      setStaffError(noteError);
      return;
    }

    setSavingUpdate(true);
    try {
      const { updatedIssue, updatedTimeline } = updateLocalIssueStatus(
        issue.id,
        {
          status: targetStatus,
          severity: targetSeverity,
          department: targetDepartment,
        },
        effectiveNote,
        user
      );
      setTimeline(updatedTimeline);
      setNextStatus(targetStatus);
      setStaffNote('');
      onStaffUpdated(updatedIssue ?? undefined);
    } catch (err) {
      setStaffError(
        err instanceof Error ? err.message : 'Unable to save status update.'
      );
    } finally {
      setSavingUpdate(false);
    }
  };

  const handleStaffSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    applyDrawerStatusUpdate(nextStatus, nextSeverity, nextDepartment, staffNote);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-900/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-issue-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <aside className="relative z-10 w-full md:max-w-xl bg-white h-[90vh] md:h-full mt-auto md:mt-0 rounded-t-2xl md:rounded-none border-t md:border-t-0 md:border-l border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0">
            <span className="font-mono tabular-nums font-semibold text-blue-700 whitespace-nowrap">
              {getIssueTrackingCode(issue)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{issue.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums whitespace-nowrap">
              {formatRelativeTime(issue.createdAtMs)}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close issue detail drawer"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Title & Semantic Row */}
          <div className="space-y-3">
            <h2
              id="drawer-issue-title"
              className="text-xl font-bold text-slate-900 leading-snug text-balance"
            >
              {issue.title}
            </h2>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border ${statusMeta.bgClass} ${statusMeta.textClass} ${statusMeta.borderClass}`}
                >
                  <StatusIcon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{statusMeta.label}</span>
                </span>

                <span
                  className={`inline-flex items-center gap-1 ${severityMeta.textClass}`}
                >
                  <SeverityIcon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{severityMeta.label} Severity</span>
                </span>
              </div>

              <button
                type="button"
                disabled={isUpvoting}
                onClick={() => onToggleUpvote(issue)}
                aria-pressed={verifiedUpvoted}
                className={`inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-lg border text-xs font-semibold font-mono tabular-nums transition-colors cursor-pointer ${
                  verifiedUpvoted
                    ? 'bg-blue-50 border-blue-300 text-blue-800'
                    : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                } disabled:opacity-60`}
              >
                <ArrowBigUp
                  className={`w-4 h-4 ${
                    verifiedUpvoted ? 'fill-blue-700 text-blue-700' : ''
                  }`}
                  aria-hidden="true"
                />
                <span>{verifiedUpvoted ? 'Upvoted' : 'Upvote'}</span>
                <span>·</span>
                <span>{issue.upvoteCount}</span>
              </button>
            </div>
          </div>

          {/* Photo Evidence */}
          {issue.photoUrl && !imgError ? (
            <div className="rounded-xl overflow-hidden border border-slate-200 aspect-[4/3] bg-slate-100">
              <img
                src={issue.photoUrl}
                alt={issue.title}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50 py-8 flex flex-col items-center justify-center text-slate-400">
              <Camera className="w-6 h-6 mb-1" aria-hidden="true" />
              <span className="text-xs">No photo attached</span>
            </div>
          )}

          {/* Location & Metadata */}
          <div className="space-y-2 text-sm text-slate-700 border-t border-slate-200 pt-4">
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-medium text-slate-900">{issue.address}</p>
                <p className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                  {formatCoordinatePair(issue.latitude, issue.longitude)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              <span className="text-xs text-slate-600">
                Routed to <strong className="font-semibold text-slate-900">{issue.department}</strong> · Reported by {issue.reporterName}
              </span>
            </div>
          </div>

          {/* Description & AI Triage Summary */}
          <div className="space-y-3 border-t border-slate-200 pt-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Citizen Description
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {issue.description}
            </p>

            {issue.aiSummary && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1">
                <p className="text-xs font-semibold text-slate-800">
                  AI Triage Summary
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {issue.aiSummary}
                </p>
              </div>
            )}
          </div>

          {/* Live Status Timeline */}
          <div className="space-y-3 border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Status & Resolution Timeline
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {timeline.length} {timeline.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>

            {timelineLoading ? (
              <div className="py-4 flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Syncing live updates...</span>
              </div>
            ) : timeline.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                No timeline entries logged yet.
              </p>
            ) : (
              <ol className="space-y-4">
                {timeline.map((evt) => {
                  const evtStatus = getStatusMeta(evt.status);
                  const EvtIcon = evtStatus.Icon;
                  return (
                    <li
                      key={evt.id}
                      className="relative pl-6 border-l border-slate-200 ml-2 space-y-1"
                    >
                      <span
                        className="absolute -left-[9px] top-0.5 w-4 h-4 rounded-full bg-white border border-slate-300 flex items-center justify-center"
                        aria-hidden="true"
                      >
                        <EvtIcon className={`w-2.5 h-2.5 ${evtStatus.textClass}`} />
                      </span>
                      <div className="flex flex-wrap items-center gap-x-2 text-xs">
                        <span className={`font-semibold ${evtStatus.textClass}`}>
                          {getStatusDisplayLabel(evt.status)}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-600">{evt.actorName}</span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono tabular-nums text-slate-400">
                          {formatRelativeTime(evt.createdAtMs)}
                        </span>
                      </div>
                      <p className="text-sm text-slate-700 leading-snug">
                        {evt.note}
                      </p>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          {/* Municipal Staff Triage Action Form */}
          {isAdmin && (
            <form
              onSubmit={(e) => void handleStaffSubmit(e)}
              className="border-t border-slate-200 pt-4 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <ShieldCheck className="w-4 h-4 text-blue-700" aria-hidden="true" />
                <span>Municipal Staff Status Update</span>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-medium text-slate-700">
                  Quick 1-Click Status Change
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {ISSUE_STATUSES.map((st) => {
                    const isCurrent = issue.status === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        disabled={savingUpdate || isCurrent}
                        onClick={() =>
                          applyDrawerStatusUpdate(
                            st,
                            nextSeverity,
                            nextDepartment,
                            staffNote
                          )
                        }
                        className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg border transition-colors ${
                          isCurrent
                            ? 'bg-slate-900 text-white border-slate-900 cursor-default'
                            : st === 'Resolved'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100 cursor-pointer'
                              : st === 'In Progress'
                                ? 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100 cursor-pointer'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50 cursor-pointer'
                        } disabled:opacity-75`}
                      >
                        {getStatusDisplayLabel(st)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="staff-status-select"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    New Status
                  </label>
                  <select
                    id="staff-status-select"
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as IssueStatus)}
                    className="w-full min-h-[40px] px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900"
                  >
                    {ISSUE_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {getStatusDisplayLabel(st)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="staff-severity-select"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Severity
                  </label>
                  <select
                    id="staff-severity-select"
                    value={nextSeverity}
                    onChange={(e) =>
                      setNextSeverity(e.target.value as IssueSeverity)
                    }
                    className="w-full min-h-[40px] px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900"
                  >
                    {ISSUE_SEVERITIES.map((sev) => (
                      <option key={sev} value={sev}>
                        {sev}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="staff-dept-select"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Department
                  </label>
                  <select
                    id="staff-dept-select"
                    value={nextDepartment}
                    onChange={(e) => setNextDepartment(e.target.value)}
                    className="w-full min-h-[40px] px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900"
                  >
                    {MUNICIPAL_DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                    {nextDepartment &&
                      !MUNICIPAL_DEPARTMENTS.includes(
                        nextDepartment as (typeof MUNICIPAL_DEPARTMENTS)[number]
                      ) && <option value={nextDepartment}>{nextDepartment}</option>}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="staff-note-input"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Public Resolution / Dispatch Note (optional — auto-fills if blank)
                </label>
                <textarea
                  id="staff-note-input"
                  rows={2}
                  value={staffNote}
                  onChange={(e) => setStaffNote(e.target.value)}
                  placeholder="Describe crew dispatch, inspection findings, or completion confirmation..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                />
              </div>

              {staffError && (
                <p className="text-xs text-red-700">{staffError}</p>
              )}

              <button
                type="submit"
                disabled={savingUpdate}
                className="min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {savingUpdate && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Publish Official Update</span>
              </button>
            </form>
          )}
        </div>
      </aside>
    </div>
  );
};
