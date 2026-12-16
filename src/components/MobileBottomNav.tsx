import React from 'react';
import { ClipboardList, Compass, Map as MapIcon, PlusCircle, ShieldCheck } from 'lucide-react';
import { ActiveTab } from './TopBar';

interface MobileBottomNavProps {
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  onOpenReportModal: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onChangeTab,
  onOpenReportModal,
}) => {
  const tabClass = (isActive: boolean) =>
    `min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
      isActive ? 'text-blue-700' : 'text-slate-500 hover:text-slate-800'
    }`;

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 items-center px-1"
    >
      <button
        type="button"
        onClick={() => onChangeTab('explore')}
        className={tabClass(activeTab === 'explore')}
      >
        <Compass className="w-5 h-5" aria-hidden="true" />
        <span>Feed</span>
      </button>

      <button
        type="button"
        onClick={() => onChangeTab('map')}
        className={tabClass(activeTab === 'map')}
      >
        <MapIcon className="w-5 h-5" aria-hidden="true" />
        <span>Map</span>
      </button>

      <button
        type="button"
        onClick={onOpenReportModal}
        className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-blue-700 cursor-pointer"
        aria-label="Report new civic issue"
      >
        <PlusCircle className="w-6 h-6" aria-hidden="true" />
        <span>Report</span>
      </button>

      <button
        type="button"
        onClick={() => onChangeTab('mine')}
        className={tabClass(activeTab === 'mine')}
      >
        <ClipboardList className="w-5 h-5" aria-hidden="true" />
        <span>Mine</span>
      </button>

      <button
        type="button"
        onClick={() => onChangeTab('triage')}
        className={tabClass(activeTab === 'triage')}
      >
        <ShieldCheck className="w-5 h-5" aria-hidden="true" />
        <span>Triage</span>
      </button>
    </nav>
  );
};
