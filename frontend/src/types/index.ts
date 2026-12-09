export type UserRole = 'student' | 'admin' | 'staff';

export type ComplaintStatus =
  | 'submitted'
  | 'acknowledged'
  | 'assigned'
  | 'in_progress'
  | 'resolved';

export type ComplaintPriority = 'low' | 'medium' | 'high' | 'critical';

export type ComplaintCategory =
  | 'Electrical'
  | 'Plumbing'
  | 'Furniture'
  | 'Cleanliness'
  | 'Internet/Wi-Fi'
  | 'Laboratory equipment'
  | 'Classroom infrastructure'
  | 'Other';

export interface User {
  user_id: string;
  name: string;
  email: string;
  role: UserRole;
  created_at: string;
  staff_id?: string | null;
  department?: string | null;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  demo_mode: boolean;
  user: User;
}

export interface DemoAccount {
  role: UserRole;
  label: string;
  email: string;
  password: string;
  summary: string;
}

export interface Complaint {
  complaint_id: string;
  user_id: string;
  reporter_name: string;
  title: string;
  description: string;
  category: ComplaintCategory | string;
  location: string;
  building: string;
  room: string;
  image_url?: string | null;
  resolution_image_url?: string | null;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  assigned_staff_id?: string | null;
  assigned_staff_name?: string | null;
  assigned_department?: string | null;
  created_at: string;
  updated_at: string;
  is_demo: boolean;
}

export interface ComplaintHistoryItem {
  history_id: string;
  complaint_id: string;
  previous_status?: string | null;
  new_status: string;
  updated_by: string;
  updated_by_name: string;
  updated_by_role: string;
  notes: string;
  is_internal: boolean;
  timestamp: string;
}

export interface ComplaintDetail extends Complaint {
  history: ComplaintHistoryItem[];
}

export interface StaffMember {
  staff_id: string;
  user_id?: string | null;
  name: string;
  department: string;
  email: string;
  availability: 'available' | 'busy' | 'off_duty';
  active_tasks_count: number;
  resolved_tasks_count: number;
}

export interface NotificationItem {
  notification_id: string;
  user_id: string;
  complaint_id?: string | null;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface CategorizeResult {
  suggested_category: ComplaintCategory | string;
  suggested_priority: ComplaintPriority;
  confidence: number;
  matched_signals: string[];
  engine_label: string;
}

export interface DuplicateMatch {
  complaint_id: string;
  title: string;
  category: string;
  location: string;
  status: string;
  similarity_score: number;
  match_reasons: string[];
  created_at: string;
}

export interface DuplicateCheckResult {
  has_potential_duplicates: boolean;
  matches: DuplicateMatch[];
  engine_label: string;
}

export interface CampusPulseLocation {
  location: string;
  total_issues: number;
  open_issues: number;
  high_priority_issues: number;
}

export interface CampusPulseData {
  total_reported: number;
  pending_triage: number;
  being_resolved: number;
  resolved_issues: number;
  high_priority_issues: number;
  avg_resolution_hours: number;
  frequently_reported_locations: CampusPulseLocation[];
  is_demo_data: boolean;
}

export interface CampusInsightsResponse {
  verified_metrics: {
    total_complaints: number;
    avg_resolution_hours: number;
    unresolved_high_priority: number;
    unresolved_high_priority_items: Array<{
      complaint_id: string;
      title: string;
      location: string;
      priority: ComplaintPriority;
      status: ComplaintStatus;
    }>;
    top_categories: Array<{ category: string; count: number; share_pct: number }>;
    recurring_locations: Array<{ building: string; total: number; open: number }>;
    trend_series: Array<{ date: string; reported: number; resolved: number }>;
    department_performance: Array<{
      department: string;
      total: number;
      resolved: number;
      active: number;
      resolution_rate_pct: number;
    }>;
  };
  ai_insights: Array<{
    id: string;
    severity: 'info' | 'warning' | 'critical' | 'success';
    title: string;
    summary: string;
    source: string;
  }>;
  insights_disclaimer: string;
  engine_label: string;
}
