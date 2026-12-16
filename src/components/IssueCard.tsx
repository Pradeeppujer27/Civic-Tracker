import React, { useState } from 'react';
import { ArrowBigUp, Camera, MapPin } from 'lucide-react';
import { CivicIssue, ISSUE_STATUSES, IssueStatus } from '../types/civic';
import {
  formatRelativeTime,
  getIssueTrackingCode,
  getStatusDisplayLabel,
} from '../utils/civicLogic';
import { getSeverityMeta, getStatusMeta } from './StatusMeta';

interface IssueCardProps {
  issue: CivicIssue;
  isSelected: boolean;
  isUpvoted: boolean;
  isUpvoting?: boolean;
  isAdmin?: boolean;
  onAdminStatusChange?: (issue: CivicIssue, nextStatus: IssueStatus) => void;
  onSelect: (issue: CivicIssue) => void;
  onToggleUpvote: (issue: CivicIssue) => void;
}

export const IssueCard: React.FC<IssueCardProps> = ({
  issue,
  isSelected,
  isUpvoted,
  isUpvoting = false,
  isAdmin = false,
  onAdminStatusChange,
  onSelect,
  onToggleUpvote,
}) => {
  const [imgError, setImgError] = useState(false);
  const statusMeta = getStatusMeta(issue.status);
  const severityMeta = getSeverityMeta(issue.severity);
  const StatusIcon = statusMeta.Icon;
  const SeverityIcon = severityMeta.Icon;
  const trackingCode = getIssueTrackingCode(issue);

  return (
    <article
      className={`bg-white border rounded-xl p-4 transition-colors ${
        isSelected
          ? 'border-blue-700 ring-1 ring-blue-700/20'
          : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      <div className="flex items-start gap-3.5">
        {/* Thumbnail / Fallback */}
        <button
          type="button"
          onClick={() => onSelect(issue)}
          className="w-20 h-20 rounded-lg overflow-hidden shrink-0 bg-slate-100 border border-slate-200 flex items-center justify-center cursor-pointer"
          aria-label={`View details for ${issue.title}`}
        >
          {issue.photoUrl && !imgError ? (
            <img
              src={issue.photoUrl}
              alt={issue.title}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center text-slate-400">
              <Camera className="w-5 h-5" aria-hidden="true" />
            </div>
          )}
        </button>

        {/* Main Content */}
        <div className="min-w-0 flex-1 space-y-1.5">
          {/* Clean unboxed metadata row */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span className="font-mono tabular-nums font-semibold text-blue-700">
              {trackingCode}
            </span>
            <span aria-hidden="true">·</span>
            <span>{issue.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {formatRelativeTime(issue.createdAtMs)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onSelect(issue)}
            className="text-left block w-full cursor-pointer group"
          >
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 leading-snug group-hover:text-blue-700 transition-colors line-clamp-2">
              {issue.title}
            </h3>
          </button>

          <p className="text-xs text-slate-600 flex items-center gap-1 truncate">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span className="truncate">{issue.address}</span>
          </p>
        </div>
      </div>

      {/* Bottom Action & Semantic Row */}
      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-xs font-medium min-w-0">
          <span
            className={`inline-flex items-center gap-1 whitespace-nowrap ${statusMeta.textClass}`}
          >
            <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{statusMeta.label}</span>
          </span>
          <span className="text-slate-300" aria-hidden="true">
            /
          </span>
          <span
            className={`inline-flex items-center gap-1 whitespace-nowrap ${severityMeta.textClass}`}
          >
            <SeverityIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{severityMeta.label}</span>
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isAdmin && onAdminStatusChange && (
            <select
              aria-label={`Change status for ${trackingCode}`}
              value={issue.status}
              onChange={(e) => {
                const nextStatus = e.target.value as IssueStatus;
                if (nextStatus !== issue.status) {
                  onAdminStatusChange(issue, nextStatus);
                }
              }}
              className={`min-h-[40px] px-2 py-1 text-xs font-semibold rounded-lg border cursor-pointer ${statusMeta.bgClass} ${statusMeta.textClass} ${statusMeta.borderClass}`}
            >
              {ISSUE_STATUSES.map((st) => (
                <option key={st} value={st} className="bg-white text-slate-900">
                  {getStatusDisplayLabel(st)}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => onSelect(issue)}
            className="min-h-[40px] px-2.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap cursor-pointer"
          >
            Details
          </button>

          <button
            type="button"
            disabled={isUpvoting}
            onClick={() => onToggleUpvote(issue)}
            aria-pressed={isUpvoted}
            aria-label={
              isUpvoted
                ? `Remove upvote from ${issue.title} (${issue.upvoteCount} upvotes)`
                : `Upvote ${issue.title} (${issue.upvoteCount} upvotes)`
            }
            className={`inline-flex items-center gap-1 min-h-[44px] min-w-[64px] justify-center px-3 py-1.5 rounded-lg border text-xs font-semibold font-mono tabular-nums transition-colors cursor-pointer ${
              isUpvoted
                ? 'bg-blue-50 border-blue-200 text-blue-800'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            } disabled:opacity-60`}
          >
            <ArrowBigUp
              className={`w-4 h-4 shrink-0 ${isUpvoted ? 'fill-blue-700 text-blue-700' : ''}`}
              aria-hidden="true"
            />
            <span>{issue.upvoteCount}</span>
          </button>
        </div>
      </div>
    </article>
  );
};
