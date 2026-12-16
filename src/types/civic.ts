export const ISSUE_CATEGORIES = [
  'Roads & Potholes',
  'Streetlights & Power',
  'Sanitation & Waste',
  'Water & Drainage',
  'Parks & Trees',
  'Traffic & Signage',
  'Other',
] as const;

export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];

export const ISSUE_SEVERITIES = ['Low', 'Medium', 'High', 'Critical'] as const;
export type IssueSeverity = (typeof ISSUE_SEVERITIES)[number];

export const ISSUE_STATUSES = [
  'Reported',
  'Triaged',
  'In Progress',
  'Resolved',
  'Closed',
] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];

export const MUNICIPAL_DEPARTMENTS = [
  'Public Works & Streets',
  'Street Lighting & Electrical',
  'Sanitation & Solid Waste',
  'Water & Stormwater',
  'Parks & Urban Forestry',
  'Traffic & Mobility',
  'Neighborhood Services',
] as const;

export const BLUEPRINT_LIMITS = {
  TITLE_MIN: 5,
  TITLE_MAX: 140,
  DESCRIPTION_MIN: 10,
  DESCRIPTION_MAX: 2000,
  ADDRESS_MIN: 3,
  ADDRESS_MAX: 240,
  DEPARTMENT_MIN: 2,
  DEPARTMENT_MAX: 80,
  AI_SUMMARY_MAX: 400,
  NOTE_MIN: 2,
  NOTE_MAX: 600,
  PHOTO_URL_MAX: 500,
} as const;

export interface CivicIssue {
  id: string;
  title: string;
  description: string;
  category: IssueCategory;
  severity: IssueSeverity;
  status: IssueStatus;
  department: string;
  aiSummary?: string;
  latitude: number;
  longitude: number;
  address: string;
  photoUrl?: string;
  reporterId: string;
  reporterName: string;
  upvoteCount: number;
  createdAtMs: number;
  updatedAtMs: number;
  trackingCode?: string;
  isDemo?: boolean;
}

export interface IssueTimelineEvent {
  id: string;
  status: IssueStatus;
  note: string;
  actorId: string;
  actorName: string;
  actorRole: 'citizen' | 'staff';
  createdAtMs: number;
}

export interface TriageSuggestion {
  category: IssueCategory;
  severity: IssueSeverity;
  department: string;
  summary: string;
  rationale: string;
}

export type SortOption = 'priority' | 'upvotes' | 'recent';

export interface IssueFilters {
  searchQuery: string;
  status: IssueStatus | 'All';
  category: IssueCategory | 'All';
  severity: IssueSeverity | 'All';
  sortBy: SortOption;
  reporterId?: string;
}

export interface IssueDraftInput {
  title: string;
  description: string;
  category: IssueCategory;
  severity: IssueSeverity;
  department: string;
  aiSummary?: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  photoUrl?: string;
}
