import type { ComplaintCategory, ComplaintPriority, ComplaintStatus } from '../types';

export const COMPLAINT_CATEGORIES: Array<{
  id: ComplaintCategory;
  label: string;
  description: string;
  department: string;
}> = [
  {
    id: 'Electrical',
    label: 'Electrical',
    description: 'Lighting, ceiling fans, breakers, power outlets, projectors',
    department: 'Electrical & Power Systems',
  },
  {
    id: 'Plumbing',
    label: 'Plumbing',
    description: 'Leaks, faucets, water fountains, washrooms, drainage',
    department: 'Plumbing & Water Utilities',
  },
  {
    id: 'Furniture',
    label: 'Furniture',
    description: 'Desks, chairs, hinges, lockers, podiums, doors',
    department: 'Carpentry & Fixtures',
  },
  {
    id: 'Cleanliness',
    label: 'Cleanliness',
    description: 'Sanitation, overflowing bins, spills, pest concerns',
    department: 'Campus Sanitation & Custodial',
  },
  {
    id: 'Internet/Wi-Fi',
    label: 'Internet/Wi-Fi',
    description: 'Eduroam dead zones, Ethernet ports, slow access points',
    department: 'IT & Network Operations',
  },
  {
    id: 'Laboratory equipment',
    label: 'Laboratory equipment',
    description: 'Fume hoods, instruments, lab safety sensors, benches',
    department: 'Lab Engineering & Instrumentation',
  },
  {
    id: 'Classroom infrastructure',
    label: 'Classroom infrastructure',
    description: 'HVAC, smartboards, AV audio, blinds, windows, accessibility',
    department: 'Facilities & Civil Maintenance',
  },
  {
    id: 'Other',
    label: 'Other',
    description: 'General campus safety or unlisted facility concerns',
    department: 'General Campus Facilities',
  },
];

export const CAMPUS_BUILDINGS = [
  'Engineering Block A',
  'Central Library',
  'Science & Research Wing',
  'Student Innovation Hub',
  'North Hostel',
  'South Hostel',
  'Main Auditorium',
  'Administrative Block',
  'Sports Complex',
];

export const STATUS_ORDER: ComplaintStatus[] = [
  'submitted',
  'acknowledged',
  'assigned',
  'in_progress',
  'resolved',
];

export const STATUS_LABELS: Record<ComplaintStatus, string> = {
  submitted: 'Submitted',
  acknowledged: 'Acknowledged',
  assigned: 'Assigned',
  in_progress: 'In Progress',
  resolved: 'Resolved',
};

export const PRIORITY_LABELS: Record<ComplaintPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

export function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatRelativeTime(iso: string): string {
  try {
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return formatShortDate(iso);
  } catch {
    return iso;
  }
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning!';
  if (hour < 17) return 'Good afternoon!';
  return 'Good evening!';
}
