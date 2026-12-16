import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRightCircle,
  CheckCircle2,
  MapPin,
  Search,
  Shield,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import { CivicIssue } from '../types/civic';
import { findIssueByTrackingInput, getIssueTrackingCode } from '../utils/civicLogic';
import { getStatusMeta } from './StatusMeta';

interface HeroPortalSectionProps {
  issues: CivicIssue[];
  trackingInputRef: React.RefObject<HTMLInputElement | null>;
  onOpenReportModal: () => void;
  onTrackComplaintFocus: () => void;
  onFoundIssue: (issue: CivicIssue) => void;
  onOpenCitizenDashboard: () => void;
}

export const HeroPortalSection: React.FC<HeroPortalSectionProps> = ({
  issues,
  trackingInputRef,
  onOpenReportModal,
  onTrackComplaintFocus,
  onFoundIssue,
  onOpenCitizenDashboard,
}) => {
  const [trackingQuery, setTrackingQuery] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lastMatchedIssue, setLastMatchedIssue] = useState<CivicIssue | null>(null);

  const sampleRefs = issues.slice(0, 2).map((item) => ({
    id: item.id,
    code: getIssueTrackingCode(item),
  }));

  const runTrackingLookup = (rawValue: string) => {
    const trimmed = rawValue.trim();
    setLookupError(null);

    if (!trimmed) {
      setLastMatchedIssue(null);
      setLookupError('Enter a grievance tracking number (e.g. GRV-2026-8910) to view live updates.');
      return;
    }

    const match = findIssueByTrackingInput(issues, trimmed);
    if (!match) {
      setLastMatchedIssue(null);
      setLookupError(
        `No active grievance found for "${trimmed}". Verify the code or browse the live neighborhood feed below.`
      );
      return;
    }

    setLastMatchedIssue(match);
    onFoundIssue(match);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runTrackingLookup(trackingQuery);
  };

  return (
    <section
      aria-label="Citizen Grievance Redressal Hero"
      className="relative overflow-hidden bg-gradient-to-br from-[#0B1F47] via-[#103270] to-[#174899] text-white border-b border-blue-900/40"
    >
      {/* Subtle architectural radial highlights */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(56,189,248,0.16),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(37,99,235,0.22),transparent_60%)]"
      />

      <div className="relative max-w-[1440px] mx-auto px-4 lg:px-8 py-10 sm:py-14 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column: Mission & Primary CTAs */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-blue-100">
              <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
              <span>Certified Municipal Redressal Platform</span>
            </div>

            <div className="space-y-4">
              <h1 className="font-['Fraunces',Georgia,serif] text-4xl sm:text-5xl lg:text-[56px] font-bold tracking-[-0.02em] leading-[1.06] text-white text-balance">
                Your Voice, <span className="italic font-semibold text-sky-300">Your City.</span>
              </h1>
              <p className="text-base sm:text-lg text-blue-100/90 leading-relaxed max-w-xl">
                Civic Tracker bridges citizens directly with municipal departments. Report public problems—such as broken roads, uncollected waste, leaking pipes, or dark streetlights—with photo evidence and GPS accuracy, ensuring fast and transparent civic resolutions.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <button
                type="button"
                onClick={onOpenReportModal}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm sm:text-base transition-colors shadow-lg shadow-slate-950/20 whitespace-nowrap cursor-pointer"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Report an Issue</span>
              </button>

              <button
                type="button"
                onClick={onTrackComplaintFocus}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl border border-white/30 bg-white/10 hover:bg-white/20 text-white font-semibold text-sm sm:text-base transition-colors whitespace-nowrap cursor-pointer"
              >
                <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Track Complaint</span>
              </button>
            </div>

            <div className="pt-5 border-t border-white/10 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs sm:text-sm text-blue-100/90">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                <span>Geotagged Issues</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
                <span>Direct Department Routing</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                <span>SLA-Backed Resolution</span>
              </span>
            </div>
          </div>

          {/* Right Column: Elevated White Track Status Card */}
          <div className="lg:col-span-5">
            <div className="bg-white text-slate-900 rounded-2xl shadow-2xl border border-white/30 p-6 sm:p-7 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Search className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Track Status
                  </h2>
                </div>
                <span className="px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 text-xs font-semibold whitespace-nowrap">
                  Live Updates
                </span>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">
                Check real-time department assignment, field inspection notes, and SLA progress on your filed grievance.
              </p>

              <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                <div>
                  <label
                    htmlFor="hero-tracking-input"
                    className="block text-sm font-medium text-slate-800 mb-1.5"
                  >
                    Grievance Tracking Number
                  </label>
                  <div className="relative">
                    <Ticket
                      className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      ref={trackingInputRef}
                      id="hero-tracking-input"
                      type="text"
                      value={trackingQuery}
                      onChange={(e) => {
                        setTrackingQuery(e.target.value);
                        if (lookupError) setLookupError(null);
                      }}
                      placeholder="e.g. GRV-2026-8910"
                      aria-invalid={Boolean(lookupError)}
                      className={`w-full min-h-[48px] pl-10 pr-4 py-2.5 text-sm font-mono bg-white border rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        lookupError ? 'border-red-500' : 'border-slate-300'
                      }`}
                    />
                  </div>

                  {sampleRefs.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>Sample IDs:</span>
                      {sampleRefs.map((sample) => (
                        <button
                          key={sample.id}
                          type="button"
                          onClick={() => {
                            setTrackingQuery(sample.code);
                            runTrackingLookup(sample.code);
                          }}
                          className="font-mono text-blue-700 hover:text-blue-900 underline cursor-pointer"
                        >
                          {sample.code}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {lookupError && (
                  <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {lookupError}
                  </p>
                )}

                {lastMatchedIssue && !lookupError && (
                  <div className="text-xs bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 flex items-center justify-between gap-2 text-emerald-950">
                    <span className="truncate">
                      Matched <strong className="font-mono">{getIssueTrackingCode(lastMatchedIssue)}</strong> · {getStatusMeta(lastMatchedIssue.status).label}
                    </span>
                    <button
                      type="button"
                      onClick={() => onFoundIssue(lastMatchedIssue)}
                      className="font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Open Timeline
                    </button>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ArrowRightCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Search Grievance</span>
                </button>
              </form>

              <div className="pt-4 border-t border-slate-100 text-center text-xs text-slate-500">
                Lost your tracking reference?{' '}
                <button
                  type="button"
                  onClick={onOpenCitizenDashboard}
                  className="font-semibold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                >
                  Sign in to Citizen Dashboard
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
