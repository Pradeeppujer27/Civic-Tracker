import React from 'react';
import {
  Building2,
  Droplet,
  Flag,
  Lightbulb,
  Phone,
  ShieldAlert,
  TrafficCone,
  Trash2,
  Waves,
} from 'lucide-react';
import { IssueCategory } from '../types/civic';
import { ActiveTab } from './TopBar';

interface ServiceCategoryCard {
  title: string;
  departmentBadge: string;
  description: string;
  ctaLabel: string;
  category: IssueCategory;
  department: string;
  iconBgClass: string;
  buttonClass: string;
  Icon: React.FC<{ className?: string }>;
}

const SERVICE_CARDS: ServiceCategoryCard[] = [
  {
    title: 'Road Damage',
    departmentBadge: 'Public Works Dept',
    description:
      'Report hazardous potholes, damaged pavements, broken kerbstones, asphalt erosion, and dangerous road cracks.',
    ctaLabel: 'Report Road Issue',
    category: 'Roads & Potholes',
    department: 'Public Works & Streets',
    iconBgClass: 'bg-rose-50 text-rose-600',
    buttonClass: 'border-rose-300 text-rose-700 hover:bg-rose-50',
    Icon: TrafficCone,
  },
  {
    title: 'Garbage Collection',
    departmentBadge: 'Solid Waste Dept',
    description:
      'Report overflowing public dumpsters, missed door-to-door trash pickup, illegal street dumping, and organic waste accumulation.',
    ctaLabel: 'Report Waste Issue',
    category: 'Sanitation & Waste',
    department: 'Sanitation & Solid Waste',
    iconBgClass: 'bg-emerald-50 text-emerald-600',
    buttonClass: 'border-emerald-300 text-emerald-700 hover:bg-emerald-50',
    Icon: Trash2,
  },
  {
    title: 'Water Supply',
    departmentBadge: 'Water Board',
    description:
      'Log complaints on pipeline bursts, contaminated drinking water, prolonged supply cuts, or low municipal water pressure.',
    ctaLabel: 'Report Water Issue',
    category: 'Water & Drainage',
    department: 'Water & Stormwater',
    iconBgClass: 'bg-blue-50 text-blue-600',
    buttonClass: 'border-blue-300 text-blue-700 hover:bg-blue-50',
    Icon: Droplet,
  },
  {
    title: 'Streetlight Issues',
    departmentBadge: 'Electricity Board',
    description:
      'Identify non-functional or flickering streetlights, exposed electrical wires, damaged lamp posts, and unlit public dark zones.',
    ctaLabel: 'Report Lighting Issue',
    category: 'Streetlights & Power',
    department: 'Street Lighting & Electrical',
    iconBgClass: 'bg-amber-50 text-amber-600',
    buttonClass: 'border-amber-300 text-amber-800 hover:bg-amber-50',
    Icon: Lightbulb,
  },
  {
    title: 'Drainage Problems',
    departmentBadge: 'Drainage & Sewerage',
    description:
      'Notify municipal teams about choked storm drains, open manholes posing fatal hazards, sewage leaks, and monsoon waterlogging.',
    ctaLabel: 'Report Drainage Issue',
    category: 'Water & Drainage',
    department: 'Water & Stormwater',
    iconBgClass: 'bg-cyan-50 text-cyan-600',
    buttonClass: 'border-cyan-300 text-cyan-800 hover:bg-cyan-50',
    Icon: Waves,
  },
  {
    title: 'Public Infrastructure',
    departmentBadge: 'Urban Development',
    description:
      'Report broken public benches, encroached footpaths, damaged parks and playground facilities, and collapsed bus transit shelters.',
    ctaLabel: 'Report Infra Issue',
    category: 'Other',
    department: 'Neighborhood Services',
    iconBgClass: 'bg-violet-50 text-violet-600',
    buttonClass: 'border-slate-300 text-slate-700 hover:bg-slate-50',
    Icon: Building2,
  },
];

interface CivicServicesDirectoryProps {
  onReportCategory: (preset: { category: IssueCategory; department: string }) => void;
}

export const CivicServicesDirectory: React.FC<CivicServicesDirectoryProps> = ({
  onReportCategory,
}) => {
  return (
    <section
      id="services"
      aria-label="Municipal Grievance Reporting Categories"
      className="scroll-mt-20 pt-2"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {SERVICE_CARDS.map((card) => {
          const Icon = card.Icon;
          return (
            <article
              key={card.title}
              className="relative overflow-hidden bg-white border border-slate-200 hover:border-blue-500 rounded-2xl p-6 sm:p-7 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-6 group before:content-[''] before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-blue-600 before:opacity-0 hover:before:opacity-100 before:transition-opacity"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${card.iconBgClass}`}
                  >
                    <Icon className="w-6 h-6" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-medium text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md whitespace-nowrap">
                    {card.departmentBadge}
                  </span>
                </div>

                <div className="space-y-2">
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    {card.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {card.description}
                  </p>
                </div>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() =>
                    onReportCategory({
                      category: card.category,
                      department: card.department,
                    })
                  }
                  className={`inline-flex items-center gap-2 min-h-[40px] px-4 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${card.buttonClass}`}
                >
                  <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{card.ctaLabel}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};

export const CivicHowItWorks: React.FC = () => {
  return (
    <section
      id="how-it-works"
      aria-label="How Civic Tracker Works"
      className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6 scroll-mt-20"
    >
      <div className="max-w-2xl">
        <h2 className="font-display text-2xl font-bold text-slate-900">
          How Transparent Redressal Works
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Every citizen submission receives a unique tracking reference, department assignment, and live timestamped resolution log.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="space-y-2">
          <span className="font-mono text-xs font-bold text-blue-700">01. Pin & Document</span>
          <h3 className="text-base font-semibold text-slate-900">
            Geotag the issue on the map
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Search a street address or drop a GPS pin, attach field photo evidence, and describe the public hazard.
          </p>
        </div>

        <div className="space-y-2">
          <span className="font-mono text-xs font-bold text-blue-700">02. AI Triage & Routing</span>
          <h3 className="text-base font-semibold text-slate-900">
            Instant department dispatch
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            AI-assisted triage recommends the category, severity tier, and municipal division while community upvotes surface urgent corridors.
          </p>
        </div>

        <div className="space-y-2">
          <span className="font-mono text-xs font-bold text-blue-700">03. Live Timeline & Closure</span>
          <h3 className="text-base font-semibold text-slate-900">
            Track crew updates to resolution
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Look up your GRV tracking code anytime to inspect field crew notes, status transitions, and final verification.
          </p>
        </div>
      </div>
    </section>
  );
};

interface CivicFooterProps {
  onOpenReportModal: () => void;
  onChangeTab: (tab: ActiveTab) => void;
}

export const CivicFooter: React.FC<CivicFooterProps> = ({
  onOpenReportModal,
  onChangeTab,
}) => {
  return (
    <footer
      id="contact"
      className="border-t border-slate-200 pt-8 pb-6 mt-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 text-xs text-slate-500"
    >
      <div className="space-y-1.5">
        <p className="font-display text-sm font-bold text-slate-900">
          Civic Tracker — Public Grievance Redressal System
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Phone className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            Civic Helpline: 1902
          </span>
          <span className="inline-flex items-center gap-1">
            <ShieldAlert className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            Emergency: 112
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-5 font-medium text-slate-600">
        <button
          type="button"
          onClick={onOpenReportModal}
          className="hover:text-slate-900 cursor-pointer"
        >
          Report an Issue
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('mine')}
          className="hover:text-slate-900 cursor-pointer"
        >
          Citizen Dashboard
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('triage')}
          className="hover:text-slate-900 cursor-pointer"
        >
          Operations Queue
        </button>
      </div>
    </footer>
  );
};
