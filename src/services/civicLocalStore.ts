import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { DEMO_ISSUES, DEMO_TIMELINES } from '../data/demoIssues';
import { AUTH_CONTINUE_URL, auth, googleProvider } from '../firebase';
import {
  BLUEPRINT_LIMITS,
  CivicIssue,
  IssueDraftInput,
  IssueSeverity,
  IssueStatus,
  IssueTimelineEvent,
} from '../types/civic';
import {
  getIssueTrackingCode,
  isAuthorizedAdminEmail,
  isUserEmailVerified,
  sanitizeText,
} from '../utils/civicLogic';

const STAFF_ADMIN_EMAIL = 'pradiipujer27@gmail.com';
const ISSUES_STORAGE_KEY = 'civictrack_local_issues_v1';
const TIMELINES_STORAGE_KEY = 'civictrack_local_timelines_v1';
const UPVOTES_STORAGE_PREFIX = 'civictrack_local_upvotes_v1_';
const PROFILES_STORAGE_KEY = 'civictrack_citizen_profiles_v1';

export type AppUser = User;

export interface CitizenProfile {
  uid: string;
  fullName: string;
  email: string;
  createdAtMs: number;
}

export function formatFirebaseAuthError(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = String((err as { code?: unknown }).code || '');
    switch (code) {
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/user-not-found':
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        return 'Invalid email address or password. Please check your credentials and try again.';
      case 'auth/email-already-in-use':
        return 'An account with this email address already exists. Please sign in instead.';
      case 'auth/weak-password':
        return 'Password must be at least 6 characters long.';
      case 'auth/too-many-requests':
        return 'Too many requests in a short time. Firebase temporarily rate-limits repeat verification emails—please wait 1–2 minutes and check your Inbox and Spam/Junk folder before trying again.';
      case 'auth/unauthorized-continue-uri':
      case 'auth/invalid-continue-uri':
      case 'auth/missing-continue-uri':
        return 'Firebase verification link domain configuration error. Please check Authorized domains in Firebase Console.';
      case 'auth/operation-not-allowed':
        return 'Email/Password sign-in is not enabled in Firebase Authentication yet. Enable it in Firebase Console or sign in with Google below.';
      case 'auth/popup-closed-by-user':
        return 'Sign-in popup was closed before completing authentication.';
      case 'auth/popup-blocked':
        return 'Your browser blocked the Google sign-in popup. Allow popups for this site and try again.';
      case 'auth/cancelled-popup-request':
        return 'Sign-in was cancelled because another sign-in popup was opened.';
      case 'auth/unauthorized-domain':
        return 'This domain is not authorized for Google Sign-In in Firebase Console. Sign in with email and password, or add this domain under Firebase Authentication > Settings > Authorized domains.';
      case 'auth/network-request-failed':
        return 'Network error while contacting Firebase Authentication. Please check your connection and try again.';
      case 'auth/user-disabled':
        return 'This account has been disabled.';
      default:
        break;
    }
  }
  return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
}

export function saveCitizenProfile(profile: CitizenProfile): void {
  try {
    const raw = window.localStorage.getItem(PROFILES_STORAGE_KEY);
    const existing = raw ? (JSON.parse(raw) as Record<string, CitizenProfile>) : {};
    window.localStorage.setItem(
      PROFILES_STORAGE_KEY,
      JSON.stringify({ ...existing, [profile.uid]: profile })
    );
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadCitizenProfile(uid: string): CitizenProfile | null {
  try {
    const raw = window.localStorage.getItem(PROFILES_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, CitizenProfile>;
    return parsed[uid] ?? null;
  } catch {
    return null;
  }
}

export async function signInWithGoogle(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function signInWithEmail(
  email: string,
  password: string,
  keepSignedIn = true
): Promise<User> {
  await setPersistence(
    auth,
    keepSignedIn ? browserLocalPersistence : browserSessionPersistence
  );
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  try {
    await credential.user.reload();
  } catch {
    // Ignore transient reload error and fall back to fresh sign-in user payload
  }
  return auth.currentUser ?? credential.user;
}

export async function registerCitizenWithEmail(input: {
  fullName: string;
  email: string;
  password: string;
}): Promise<string> {
  const cleanName = sanitizeText(input.fullName, 100);
  const cleanEmail = input.email.trim();

  if (isReservedAdminEmail(cleanEmail)) {
    throw new Error(
      'This email is reserved for the Municipal Administrator. Please use Admin Login instead.'
    );
  }

  const credential = await createUserWithEmailAndPassword(
    auth,
    cleanEmail,
    input.password
  );
  try {
    if (cleanName) {
      await updateProfile(credential.user, { displayName: cleanName });
    }
    saveCitizenProfile({
      uid: credential.user.uid,
      fullName: cleanName || cleanEmail,
      email: cleanEmail,
      createdAtMs: Date.now(),
    });
    await sendEmailVerification(credential.user, { url: AUTH_CONTINUE_URL });
    return credential.user.email || cleanEmail;
  } finally {
    await signOut(auth);
  }
}

export async function resendVerificationAndSignOut(
  user: User
): Promise<{ sent: boolean; rateLimited: boolean }> {
  try {
    await sendEmailVerification(user, { url: AUTH_CONTINUE_URL });
    return { sent: true, rateLimited: false };
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (code === 'auth/too-many-requests') {
      return { sent: false, rateLimited: true };
    }
    throw err;
  } finally {
    await signOut(auth);
  }
}

export async function resendVerificationWithCredentials(
  email: string,
  password: string
): Promise<{ alreadyVerified: boolean; user?: User; sent: boolean; rateLimited: boolean }> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  try {
    await credential.user.reload();
  } catch {
    // Use credential user directly if reload fails
  }
  const activeUser = auth.currentUser ?? credential.user;
  if (isUserEmailVerified(activeUser)) {
    return { alreadyVerified: true, user: activeUser, sent: false, rateLimited: false };
  }
  const result = await resendVerificationAndSignOut(activeUser);
  return { alreadyVerified: false, ...result };
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function isReservedAdminEmail(email: string): boolean {
  return isAuthorizedAdminEmail(email, STAFF_ADMIN_EMAIL);
}

export function isMunicipalStaffUser(user: User | null): boolean {
  if (!user || !isUserEmailVerified(user)) return false;
  return isAuthorizedAdminEmail(user.email, STAFF_ADMIN_EMAIL);
}

export function isAdminEmailPendingVerification(user: User | null): boolean {
  return Boolean(user && !isUserEmailVerified(user));
}

export async function sendAdminVerificationEmail(user: User): Promise<void> {
  await sendEmailVerification(user);
}

export function loadLocalIssues(): CivicIssue[] {
  try {
    const raw = window.localStorage.getItem(ISSUES_STORAGE_KEY);
    if (!raw) return DEMO_ISSUES.map((item) => ({ ...item, isDemo: false }));
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEMO_ISSUES.map((item) => ({ ...item, isDemo: false }));
    }
    return parsed as CivicIssue[];
  } catch {
    return DEMO_ISSUES.map((item) => ({ ...item, isDemo: false }));
  }
}

export function saveLocalIssues(issues: CivicIssue[]): void {
  try {
    window.localStorage.setItem(ISSUES_STORAGE_KEY, JSON.stringify(issues));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadLocalTimelines(): Record<string, IssueTimelineEvent[]> {
  try {
    const raw = window.localStorage.getItem(TIMELINES_STORAGE_KEY);
    if (!raw) return { ...DEMO_TIMELINES };
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEMO_TIMELINES };
    }
    return parsed as Record<string, IssueTimelineEvent[]>;
  } catch {
    return { ...DEMO_TIMELINES };
  }
}

export function saveLocalTimelines(timelines: Record<string, IssueTimelineEvent[]>): void {
  try {
    window.localStorage.setItem(TIMELINES_STORAGE_KEY, JSON.stringify(timelines));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function getIssueTimelineEvents(issueId: string): IssueTimelineEvent[] {
  const all = loadLocalTimelines();
  return all[issueId] ?? DEMO_TIMELINES[issueId] ?? [];
}

export function loadUserUpvotedIds(uid: string): Set<string> {
  try {
    const raw = window.localStorage.getItem(`${UPVOTES_STORAGE_PREFIX}${uid}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((v): v is string => typeof v === 'string'));
  } catch {
    return new Set();
  }
}

export function saveUserUpvotedIds(uid: string, ids: Set<string>): void {
  try {
    window.localStorage.setItem(
      `${UPVOTES_STORAGE_PREFIX}${uid}`,
      JSON.stringify([...ids])
    );
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function createLocalIssue(
  draft: IssueDraftInput,
  user: AppUser
): { issue: CivicIssue; timeline: IssueTimelineEvent[] } {
  const now = Date.now();
  const id = `iss-${now}-${Math.random().toString(36).slice(2, 7)}`;
  const reporterName =
    sanitizeText(user.displayName || user.email || 'Civic Resident', 100) ||
    'Civic Resident';

  const newIssue: CivicIssue = {
    id,
    title: sanitizeText(draft.title, BLUEPRINT_LIMITS.TITLE_MAX),
    description: sanitizeText(draft.description, BLUEPRINT_LIMITS.DESCRIPTION_MAX),
    category: draft.category,
    severity: draft.severity,
    status: 'Reported',
    department: sanitizeText(draft.department, BLUEPRINT_LIMITS.DEPARTMENT_MAX),
    aiSummary:
      draft.aiSummary && draft.aiSummary.trim().length > 0
        ? sanitizeText(draft.aiSummary, BLUEPRINT_LIMITS.AI_SUMMARY_MAX)
        : undefined,
    latitude: draft.latitude ?? 37.7765,
    longitude: draft.longitude ?? -122.4194,
    address: sanitizeText(draft.address, BLUEPRINT_LIMITS.ADDRESS_MAX),
    photoUrl:
      draft.photoUrl && draft.photoUrl.trim().length > 0
        ? sanitizeText(draft.photoUrl, BLUEPRINT_LIMITS.PHOTO_URL_MAX)
        : undefined,
    reporterId: user.uid,
    reporterName,
    upvoteCount: 0,
    createdAtMs: now,
    updatedAtMs: now,
  };
  newIssue.trackingCode = getIssueTrackingCode(newIssue);

  const initialEvent: IssueTimelineEvent = {
    id: `evt-${now}`,
    status: 'Reported',
    note: 'Grievance submitted by citizen with location pin.',
    actorId: user.uid,
    actorName: reporterName,
    actorRole: 'citizen',
    createdAtMs: now,
  };

  const existingIssues = loadLocalIssues();
  saveLocalIssues([newIssue, ...existingIssues]);

  const existingTimelines = loadLocalTimelines();
  const updatedTimeline = [initialEvent];
  saveLocalTimelines({ ...existingTimelines, [id]: updatedTimeline });

  return { issue: newIssue, timeline: updatedTimeline };
}

export function updateLocalIssueStatus(
  issueId: string,
  updates: {
    status: IssueStatus;
    severity: IssueSeverity;
    department: string;
  },
  note: string,
  staffUser: AppUser
): { updatedIssue: CivicIssue | null; updatedTimeline: IssueTimelineEvent[] } {
  const now = Date.now();
  const issues = loadLocalIssues();
  let updatedIssue: CivicIssue | null = null;

  const nextIssues = issues.map((item) => {
    if (item.id !== issueId) return item;
    updatedIssue = {
      ...item,
      status: updates.status,
      severity: updates.severity,
      department: sanitizeText(updates.department, BLUEPRINT_LIMITS.DEPARTMENT_MAX),
      updatedAtMs: now,
    };
    return updatedIssue;
  });
  saveLocalIssues(nextIssues);

  const timelines = loadLocalTimelines();
  const prevEvents = timelines[issueId] ?? DEMO_TIMELINES[issueId] ?? [];
  const nextEvent: IssueTimelineEvent = {
    id: `evt-${now}`,
    status: updates.status,
    note: sanitizeText(note, BLUEPRINT_LIMITS.NOTE_MAX),
    actorId: staffUser.uid,
    actorName:
      sanitizeText(staffUser.displayName || staffUser.email || 'Municipal Staff', 100) ||
      'Municipal Staff',
    actorRole: 'staff',
    createdAtMs: now,
  };
  const updatedTimeline = [...prevEvents, nextEvent];
  saveLocalTimelines({ ...timelines, [issueId]: updatedTimeline });

  return { updatedIssue, updatedTimeline };
}
