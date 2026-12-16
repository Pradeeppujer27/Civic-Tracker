import {
  BLUEPRINT_LIMITS,
  CivicIssue,
  ISSUE_CATEGORIES,
  ISSUE_SEVERITIES,
  ISSUE_STATUSES,
  IssueCategory,
  IssueDraftInput,
  IssueFilters,
  IssueSeverity,
  IssueStatus,
} from '../types/civic';

const SEVERITY_WEIGHT: Record<IssueSeverity, number> = {
  Critical: 100,
  High: 65,
  Medium: 35,
  Low: 15,
};

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function calculatePriorityScore(issue: Pick<CivicIssue, 'severity' | 'status' | 'upvoteCount' | 'createdAtMs'>, nowMs = Date.now()): number {
  if (issue.status === 'Resolved' || issue.status === 'Closed') {
    return 0;
  }
  const severityPoints = SEVERITY_WEIGHT[issue.severity] ?? 15;
  const upvotePoints = Math.min(Math.max(0, issue.upvoteCount) * 3, 60);
  const ageHours = Math.max(0, (nowMs - issue.createdAtMs) / (1000 * 60 * 60));
  const agePoints = Math.min(Math.round(ageHours * 0.5), 40);
  return severityPoints + upvotePoints + agePoints;
}

export function isValidStatusTransition(
  currentStatus: IssueStatus,
  nextStatus: IssueStatus,
  role: 'citizen' | 'staff'
): boolean {
  if (!ISSUE_STATUSES.includes(currentStatus) || !ISSUE_STATUSES.includes(nextStatus)) {
    return false;
  }
  if (role === 'citizen') {
    return currentStatus === 'Reported' && nextStatus === 'Reported';
  }
  // Municipal staff can transition between any valid operational states
  return true;
}

export interface IssueValidationErrors {
  title?: string;
  description?: string;
  category?: string;
  severity?: string;
  department?: string;
  address?: string;
  location?: string;
  photoUrl?: string;
}

export function validateIssueDraft(input: IssueDraftInput): {
  valid: boolean;
  errors: IssueValidationErrors;
} {
  const errors: IssueValidationErrors = {};
  const title = input.title.trim();
  const description = input.description.trim();
  const address = input.address.trim();
  const department = input.department.trim();

  if (title.length < BLUEPRINT_LIMITS.TITLE_MIN) {
    errors.title = `Title must be at least ${BLUEPRINT_LIMITS.TITLE_MIN} characters.`;
  } else if (title.length > BLUEPRINT_LIMITS.TITLE_MAX) {
    errors.title = `Title must be ${BLUEPRINT_LIMITS.TITLE_MAX} characters or fewer.`;
  }

  if (description.length < BLUEPRINT_LIMITS.DESCRIPTION_MIN) {
    errors.description = `Please provide at least ${BLUEPRINT_LIMITS.DESCRIPTION_MIN} characters describing the issue.`;
  } else if (description.length > BLUEPRINT_LIMITS.DESCRIPTION_MAX) {
    errors.description = `Description must be ${BLUEPRINT_LIMITS.DESCRIPTION_MAX} characters or fewer.`;
  }

  if (!ISSUE_CATEGORIES.includes(input.category as IssueCategory)) {
    errors.category = 'Select a valid issue category.';
  }

  if (!ISSUE_SEVERITIES.includes(input.severity as IssueSeverity)) {
    errors.severity = 'Select a valid severity level.';
  }

  if (department.length < BLUEPRINT_LIMITS.DEPARTMENT_MIN || department.length > BLUEPRINT_LIMITS.DEPARTMENT_MAX) {
    errors.department = 'Specify a responsible municipal department.';
  }

  if (address.length < BLUEPRINT_LIMITS.ADDRESS_MIN) {
    errors.address = 'Enter or select a street address or intersection.';
  } else if (address.length > BLUEPRINT_LIMITS.ADDRESS_MAX) {
    errors.address = `Address must be ${BLUEPRINT_LIMITS.ADDRESS_MAX} characters or fewer.`;
  }

  if (
    input.latitude === null ||
    input.longitude === null ||
    !Number.isFinite(input.latitude) ||
    !Number.isFinite(input.longitude) ||
    input.latitude < -90 ||
    input.latitude > 90 ||
    input.longitude < -180 ||
    input.longitude > 180
  ) {
    errors.location = 'Pin an exact location on the map or pick a suggested address.';
  }

  if (input.photoUrl && input.photoUrl.length > BLUEPRINT_LIMITS.PHOTO_URL_MAX) {
    errors.photoUrl = 'Photo URL exceeds maximum length.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateStaffNote(note: string): string | null {
  const trimmed = note.trim();
  if (trimmed.length < BLUEPRINT_LIMITS.NOTE_MIN) {
    return `Resolution note must be at least ${BLUEPRINT_LIMITS.NOTE_MIN} characters.`;
  }
  if (trimmed.length > BLUEPRINT_LIMITS.NOTE_MAX) {
    return `Resolution note must be ${BLUEPRINT_LIMITS.NOTE_MAX} characters or fewer.`;
  }
  return null;
}

export function filterAndSortIssues(
  issues: CivicIssue[],
  filters: IssueFilters,
  nowMs = Date.now()
): CivicIssue[] {
  const query = filters.searchQuery.trim().toLowerCase();

  const filtered = issues.filter((issue) => {
    if (filters.reporterId && issue.reporterId !== filters.reporterId) {
      return false;
    }
    if (filters.status !== 'All' && issue.status !== filters.status) {
      return false;
    }
    if (filters.category !== 'All' && issue.category !== filters.category) {
      return false;
    }
    if (filters.severity !== 'All' && issue.severity !== filters.severity) {
      return false;
    }
    if (query) {
      const trackingCode = getIssueTrackingCode(issue).toLowerCase();
      const haystack = `${trackingCode} ${issue.id} ${issue.title} ${issue.description} ${issue.address} ${issue.department} ${issue.category}`.toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (filters.sortBy === 'upvotes') {
      if (b.upvoteCount !== a.upvoteCount) return b.upvoteCount - a.upvoteCount;
      return b.createdAtMs - a.createdAtMs;
    }
    if (filters.sortBy === 'priority') {
      const scoreDiff = calculatePriorityScore(b, nowMs) - calculatePriorityScore(a, nowMs);
      if (scoreDiff !== 0) return scoreDiff;
      return b.upvoteCount - a.upvoteCount;
    }
    return b.createdAtMs - a.createdAtMs;
  });
}

export interface DashboardMetrics {
  total: number;
  open: number;
  criticalOrHigh: number;
  resolved: number;
  resolutionRatePct: number;
  totalUpvotes: number;
}

export function computeDashboardMetrics(issues: CivicIssue[]): DashboardMetrics {
  const total = issues.length;
  let open = 0;
  let criticalOrHigh = 0;
  let resolved = 0;
  let totalUpvotes = 0;

  for (const issue of issues) {
    totalUpvotes += issue.upvoteCount;
    if (issue.status === 'Resolved' || issue.status === 'Closed') {
      resolved += 1;
    } else {
      open += 1;
      if (issue.severity === 'Critical' || issue.severity === 'High') {
        criticalOrHigh += 1;
      }
    }
  }

  const resolutionRatePct = total > 0 ? Math.round((resolved / total) * 100) : 0;

  return {
    total,
    open,
    criticalOrHigh,
    resolved,
    resolutionRatePct,
    totalUpvotes,
  };
}

export function formatRelativeTime(timestampMs: number, nowMs = Date.now()): string {
  const diffSeconds = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSeconds < 60) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(timestampMs).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function formatCoordinatePair(lat: number, lng: number): string {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

const DEMO_TRACKING_CODES: Record<string, string> = {
  'demo-pothole-market': 'GRV-2026-8910',
  'demo-streetlight-elm': 'GRV-2026-8911',
  'demo-sanitation-corner': 'GRV-2026-8912',
  'demo-tree-limb-bike': 'GRV-2026-8913',
};

export function getIssueTrackingCode(
  issue: Pick<CivicIssue, 'id' | 'createdAtMs' | 'trackingCode'>
): string {
  if (issue.trackingCode && issue.trackingCode.trim().length > 0) {
    return issue.trackingCode.trim().toUpperCase();
  }
  if (DEMO_TRACKING_CODES[issue.id]) {
    return DEMO_TRACKING_CODES[issue.id];
  }
  const year = new Date(issue.createdAtMs || Date.now()).getUTCFullYear();
  let hash = 0;
  for (let i = 0; i < issue.id.length; i += 1) {
    hash = (hash * 31 + issue.id.charCodeAt(i)) % 9000;
  }
  const suffix = String(1000 + Math.abs(hash)).padStart(4, '0');
  return `GRV-${year}-${suffix}`;
}

export function findIssueByTrackingInput(
  issues: CivicIssue[],
  rawInput: string
): CivicIssue | null {
  const normalized = rawInput.trim().toLowerCase();
  if (!normalized) return null;

  // Prefer exact tracking code or document ID match first
  const exact = issues.find((issue) => {
    const code = getIssueTrackingCode(issue).toLowerCase();
    return code === normalized || issue.id.toLowerCase() === normalized;
  });
  if (exact) return exact;

  // Fallback to suffix or substring match
  return (
    issues.find((issue) => {
      const code = getIssueTrackingCode(issue).toLowerCase();
      return code.includes(normalized) || issue.title.toLowerCase().includes(normalized);
    }) ?? null
  );
}

export function isAuthorizedAdminEmail(
  email: string | null | undefined,
  authorizedAdminEmail: string
): boolean {
  if (!email || !authorizedAdminEmail) return false;
  return email.trim().toLowerCase() === authorizedAdminEmail.trim().toLowerCase();
}

export function getStatusDisplayLabel(status: IssueStatus): string {
  return status === 'Resolved' ? 'Solved' : status;
}

export function getDefaultStatusChangeNote(status: IssueStatus): string {
  switch (status) {
    case 'Reported':
      return 'Issue status reset to Reported for fresh intake verification.';
    case 'Triaged':
      return 'Report reviewed and prioritized by Municipal Admin for crew assignment.';
    case 'In Progress':
      return 'Municipal field crew dispatched; repair work is currently In Progress.';
    case 'Resolved':
      return 'Field work completed and neighborhood issue marked as Solved.';
    case 'Closed':
      return 'Grievance verified complete and formally Closed by Municipal Admin.';
  }
}

export function applyAdminStatusUpdate(
  issues: CivicIssue[],
  issueId: string,
  nextStatus: IssueStatus,
  role: 'citizen' | 'staff',
  nowMs = Date.now()
): { updatedIssues: CivicIssue[]; changedIssue: CivicIssue | null } {
  if (role !== 'staff') {
    return { updatedIssues: issues, changedIssue: null };
  }
  const target = issues.find((item) => item.id === issueId);
  if (!target || !isValidStatusTransition(target.status, nextStatus, role)) {
    return { updatedIssues: issues, changedIssue: null };
  }
  let changedIssue: CivicIssue | null = null;
  const updatedIssues = issues.map((item) => {
    if (item.id !== issueId) return item;
    changedIssue = {
      ...item,
      status: nextStatus,
      updatedAtMs: nowMs,
    };
    return changedIssue;
  });
  return { updatedIssues, changedIssue };
}

export function isUserEmailVerified(
  user: { emailVerified?: boolean } | null | undefined
): boolean {
  return Boolean(user && user.emailVerified === true);
}

export function formatVerificationPromptMessage(email: string): string {
  return `We have sent you a verification email to ${email.trim()}. Please verify it and log in.`;
}


