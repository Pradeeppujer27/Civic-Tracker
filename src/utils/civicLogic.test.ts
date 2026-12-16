import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAdminStatusUpdate,
  calculatePriorityScore,
  computeDashboardMetrics,
  filterAndSortIssues,
  findIssueByTrackingInput,
  formatVerificationPromptMessage,
  getDefaultStatusChangeNote,
  getIssueTrackingCode,
  getStatusDisplayLabel,
  isAuthorizedAdminEmail,
  isUserEmailVerified,
  isValidStatusTransition,
  validateIssueDraft,
  validateStaffNote,
} from './civicLogic';
import { CivicIssue, ISSUE_STATUSES } from '../types/civic';

const NOW = 1_760_000_000_000;

const sampleIssues: CivicIssue[] = [
  {
    id: 'iss-1',
    title: 'Deep pothole at Market St crosswalk',
    description: 'Large crater forming near pedestrian crosswalk causing cars to swerve.',
    category: 'Roads & Potholes',
    severity: 'High',
    status: 'Reported',
    department: 'Public Works & Streets',
    latitude: 37.7749,
    longitude: -122.4194,
    address: '450 Market St, San Francisco, CA',
    reporterId: 'user-1',
    reporterName: 'Elena Vance',
    upvoteCount: 14,
    createdAtMs: NOW - 10 * 3600 * 1000,
    updatedAtMs: NOW - 10 * 3600 * 1000,
  },
  {
    id: 'iss-2',
    title: 'Streetlight dark outside elementary school',
    description: 'Corner streetlamp has been completely out for three consecutive nights.',
    category: 'Streetlights & Power',
    severity: 'Critical',
    status: 'Triaged',
    department: 'Street Lighting & Electrical',
    latitude: 37.7812,
    longitude: -122.411,
    address: '120 Pine St, San Francisco, CA',
    reporterId: 'user-2',
    reporterName: 'Marcus Chen',
    upvoteCount: 22,
    createdAtMs: NOW - 24 * 3600 * 1000,
    updatedAtMs: NOW - 2 * 3600 * 1000,
  },
  {
    id: 'iss-3',
    title: 'Overflowing public waste bin cleared',
    description: 'Corner bin was overflowing onto sidewalk after weekend market.',
    category: 'Sanitation & Waste',
    severity: 'Medium',
    status: 'Resolved',
    department: 'Sanitation & Solid Waste',
    latitude: 37.769,
    longitude: -122.426,
    address: '890 Valencia St, San Francisco, CA',
    reporterId: 'user-1',
    reporterName: 'Elena Vance',
    upvoteCount: 9,
    createdAtMs: NOW - 48 * 3600 * 1000,
    updatedAtMs: NOW - 1 * 3600 * 1000,
  },
];

test('calculatePriorityScore ranks critical open issues highest and resolved at zero', () => {
  const highScore = calculatePriorityScore(sampleIssues[0], NOW);
  const criticalScore = calculatePriorityScore(sampleIssues[1], NOW);
  const resolvedScore = calculatePriorityScore(sampleIssues[2], NOW);

  assert.ok(criticalScore > highScore);
  assert.equal(resolvedScore, 0);
});

test('validateIssueDraft rejects missing title, short description, and missing coordinates', () => {
  const result = validateIssueDraft({
    title: 'Hi',
    description: 'Too short',
    category: 'Roads & Potholes',
    severity: 'High',
    department: 'Public Works & Streets',
    address: 'ab',
    latitude: null,
    longitude: null,
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.title);
  assert.ok(result.errors.description);
  assert.ok(result.errors.address);
  assert.ok(result.errors.location);
});

test('validateIssueDraft accepts complete valid grievance draft', () => {
  const result = validateIssueDraft({
    title: 'Broken curb ramp at 5th Ave',
    description: 'Concrete curb ramp is cracked and unsafe for wheelchair access.',
    category: 'Roads & Potholes',
    severity: 'High',
    department: 'Public Works & Streets',
    address: '500 5th Ave',
    latitude: 37.775,
    longitude: -122.418,
  });

  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, {});
});

test('filterAndSortIssues filters by status, search query, and sorts by priority', () => {
  const result = filterAndSortIssues(
    sampleIssues,
    {
      searchQuery: '',
      status: 'All',
      category: 'All',
      severity: 'All',
      sortBy: 'priority',
    },
    NOW
  );

  assert.equal(result[0].id, 'iss-2');
  assert.equal(result[2].id, 'iss-3');

  const resolvedOnly = filterAndSortIssues(
    sampleIssues,
    {
      searchQuery: 'valencia',
      status: 'Resolved',
      category: 'All',
      severity: 'All',
      sortBy: 'recent',
    },
    NOW
  );
  assert.equal(resolvedOnly.length, 1);
  assert.equal(resolvedOnly[0].id, 'iss-3');
});

test('computeDashboardMetrics calculates open, critical/high, resolved rate, and upvotes accurately', () => {
  const metrics = computeDashboardMetrics(sampleIssues);
  assert.equal(metrics.total, 3);
  assert.equal(metrics.open, 2);
  assert.equal(metrics.criticalOrHigh, 2);
  assert.equal(metrics.resolved, 1);
  assert.equal(metrics.resolutionRatePct, 33);
  assert.equal(metrics.totalUpvotes, 45);
});

test('status transitions and staff note validation enforce invariants', () => {
  assert.equal(isValidStatusTransition('Reported', 'Resolved', 'citizen'), false);
  assert.equal(isValidStatusTransition('Reported', 'Reported', 'citizen'), true);
  assert.equal(isValidStatusTransition('Reported', 'In Progress', 'staff'), true);
  assert.ok(validateStaffNote('a') !== null);
  assert.equal(validateStaffNote('Crew dispatched to replace ballast.') , null);
});

test('getIssueTrackingCode and findIssueByTrackingInput resolve grievances reliably', () => {
  const code = getIssueTrackingCode(sampleIssues[0]);
  assert.match(code, /^GRV-\d{4}-\d{4}$/);

  const customIssue: CivicIssue = { ...sampleIssues[1], trackingCode: 'GRV-2026-8910' };
  const combined = [sampleIssues[0], customIssue, sampleIssues[2]];

  assert.equal(findIssueByTrackingInput(combined, 'GRV-2026-8910')?.id, 'iss-2');
  assert.equal(findIssueByTrackingInput(combined, 'grv-2026-8910')?.id, 'iss-2');
  assert.equal(findIssueByTrackingInput(combined, 'iss-3')?.id, 'iss-3');
  assert.equal(findIssueByTrackingInput(combined, 'GRV-9999-0000'), null);
  assert.equal(
    getIssueTrackingCode({ id: 'demo-pothole-market', createdAtMs: NOW }),
    'GRV-2026-8910'
  );
});

test('isAuthorizedAdminEmail authorizes only exact case-insensitive admin email', () => {
  const adminEmail = 'pradiipujer27@gmail.com';
  assert.equal(isAuthorizedAdminEmail('pradiipujer27@gmail.com', adminEmail), true);
  assert.equal(isAuthorizedAdminEmail(' PradiiPujer27@GMAIL.com ', adminEmail), true);
  assert.equal(isAuthorizedAdminEmail('admin@civictrack.com', adminEmail), false);
  assert.equal(isAuthorizedAdminEmail('citizen@example.com', adminEmail), false);
  assert.equal(isAuthorizedAdminEmail(null, adminEmail), false);
  assert.equal(isAuthorizedAdminEmail('', adminEmail), false);
});

test('getDefaultStatusChangeNote and getStatusDisplayLabel support all statuses', () => {
  for (const status of ISSUE_STATUSES) {
    const note = getDefaultStatusChangeNote(status);
    assert.ok(note.length >= 10);
  }
  assert.equal(getStatusDisplayLabel('Resolved'), 'Solved');
  assert.equal(getStatusDisplayLabel('In Progress'), 'In Progress');
});

test('applyAdminStatusUpdate allows staff transitions to In Progress and Solved while blocking citizens', () => {
  const citizenAttempt = applyAdminStatusUpdate(sampleIssues, 'iss-1', 'Resolved', 'citizen', NOW);
  assert.equal(citizenAttempt.changedIssue, null);
  assert.equal(citizenAttempt.updatedIssues[0].status, 'Reported');

  const inProgressResult = applyAdminStatusUpdate(sampleIssues, 'iss-1', 'In Progress', 'staff', NOW + 1000);
  assert.equal(inProgressResult.changedIssue?.status, 'In Progress');
  assert.equal(inProgressResult.changedIssue?.updatedAtMs, NOW + 1000);

  const solvedResult = applyAdminStatusUpdate(inProgressResult.updatedIssues, 'iss-1', 'Resolved', 'staff', NOW + 2000);
  assert.equal(solvedResult.changedIssue?.status, 'Resolved');
  assert.equal(calculatePriorityScore(solvedResult.changedIssue!, NOW + 2000), 0);
});

test('isUserEmailVerified and formatVerificationPromptMessage enforce verified email rules', () => {
  assert.equal(isUserEmailVerified(null), false);
  assert.equal(isUserEmailVerified(undefined), false);
  assert.equal(isUserEmailVerified({ emailVerified: false }), false);
  assert.equal(isUserEmailVerified({ emailVerified: true }), true);
  assert.equal(
    formatVerificationPromptMessage(' resident@example.com '),
    'We have sent you a verification email to resident@example.com. Please verify it and log in.'
  );
});



