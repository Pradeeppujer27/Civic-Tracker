import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  Wrench,
  Archive,
} from 'lucide-react';
import { IssueSeverity, IssueStatus } from '../types/civic';

export function getStatusMeta(status: IssueStatus): {
  label: string;
  textClass: string;
  bgClass: string;
  borderClass: string;
  pinBg: string;
  Icon: typeof Clock;
} {
  switch (status) {
    case 'Reported':
      return {
        label: 'Reported',
        textClass: 'text-slate-800',
        bgClass: 'bg-slate-100',
        borderClass: 'border-slate-200',
        pinBg: '#475569',
        Icon: AlertCircle,
      };
    case 'Triaged':
      return {
        label: 'Triaged',
        textClass: 'text-amber-800',
        bgClass: 'bg-amber-50',
        borderClass: 'border-amber-200',
        pinBg: '#D97706',
        Icon: Clock,
      };
    case 'In Progress':
      return {
        label: 'In Progress',
        textClass: 'text-blue-800',
        bgClass: 'bg-blue-50',
        borderClass: 'border-blue-200',
        pinBg: '#1D4ED8',
        Icon: Wrench,
      };
    case 'Resolved':
      return {
        label: 'Solved',
        textClass: 'text-emerald-800',
        bgClass: 'bg-emerald-50',
        borderClass: 'border-emerald-200',
        pinBg: '#15803D',
        Icon: CheckCircle2,
      };
    case 'Closed':
      return {
        label: 'Closed',
        textClass: 'text-slate-600',
        bgClass: 'bg-slate-100',
        borderClass: 'border-slate-200',
        pinBg: '#64748B',
        Icon: Archive,
      };
  }
}

export function getSeverityMeta(severity: IssueSeverity): {
  label: string;
  textClass: string;
  pinColor: string;
  pinBorder: string;
  Icon: typeof Info;
} {
  switch (severity) {
    case 'Critical':
      return {
        label: 'Critical',
        textClass: 'text-red-700',
        pinColor: '#B91C1C',
        pinBorder: '#7F1D1D',
        Icon: AlertTriangle,
      };
    case 'High':
      return {
        label: 'High',
        textClass: 'text-amber-700',
        pinColor: '#D97706',
        pinBorder: '#92400E',
        Icon: AlertCircle,
      };
    case 'Medium':
      return {
        label: 'Medium',
        textClass: 'text-blue-700',
        pinColor: '#1D4ED8',
        pinBorder: '#1E3A8A',
        Icon: Info,
      };
    case 'Low':
      return {
        label: 'Low',
        textClass: 'text-slate-600',
        pinColor: '#475569',
        pinBorder: '#334155',
        Icon: Info,
      };
  }
}
