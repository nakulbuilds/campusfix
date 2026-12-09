import type {
  AuthResponse,
  CampusInsightsResponse,
  CampusPulseData,
  CategorizeResult,
  Complaint,
  ComplaintDetail,
  ComplaintPriority,
  ComplaintStatus,
  DemoAccount,
  DuplicateCheckResult,
  NotificationItem,
  StaffMember,
  User,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const TOKEN_KEY = 'campusfix_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function resolveMediaUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${API_BASE}${url}`;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const payload = await response.json();
      if (typeof payload?.detail === 'string') {
        detail = payload.detail;
      } else if (Array.isArray(payload?.detail) && payload.detail[0]?.msg) {
        detail = payload.detail[0].msg;
      }
    } catch {
      // keep default message
    }
    if (response.status === 401) {
      setStoredToken(null);
    }
    throw new ApiError(detail, response.status);
  }

  return (await response.json()) as T;
}

export const api = {
  health: () => request<{ status: string; demo_mode: boolean }>('/api/health'),

  auth: {
    login: (email: string, password: string) =>
      request<AuthResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    register: (name: string, email: string, password: string) =>
      request<AuthResponse>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password, role: 'student' }),
      }),
    me: () => request<User>('/api/auth/me'),
    logout: () => request<{ status: string }>('/api/auth/logout', { method: 'POST' }),
    demoAccounts: () =>
      request<{ demo_mode: boolean; notice?: string; accounts: DemoAccount[] }>(
        '/api/auth/demo-accounts'
      ),
    resetDemo: () => request<{ status: string; message: string }>('/api/auth/demo-reset', { method: 'POST' }),
  },

  complaints: {
    pulse: () => request<CampusPulseData>('/api/complaints/pulse'),
    list: (params?: {
      search?: string;
      category?: string;
      building?: string;
      status?: string;
      priority?: string;
    }) => {
      const sp = new URLSearchParams();
      if (params?.search) sp.set('search', params.search);
      if (params?.category) sp.set('category', params.category);
      if (params?.building) sp.set('building', params.building);
      if (params?.status) sp.set('status', params.status);
      if (params?.priority) sp.set('priority', params.priority);
      const qs = sp.toString();
      return request<Complaint[]>(`/api/complaints${qs ? `?${qs}` : ''}`);
    },
    get: (id: string) => request<ComplaintDetail>(`/api/complaints/${encodeURIComponent(id)}`),
    create: (payload: {
      title: string;
      description: string;
      category: string;
      building: string;
      room: string;
      priority: ComplaintPriority;
      image_url?: string | null;
    }) =>
      request<ComplaintDetail>('/api/complaints', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    uploadImage: (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return request<{ image_url: string; filename: string; size_bytes: number }>(
        '/api/complaints/upload',
        {
          method: 'POST',
          body: formData,
        }
      );
    },
    updateStatus: (
      id: string,
      payload: {
        status: ComplaintStatus;
        notes?: string;
        is_internal?: boolean;
        resolution_image_url?: string | null;
      }
    ) =>
      request<ComplaintDetail>(`/api/complaints/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    assign: (
      id: string,
      payload: { staff_id: string; priority?: ComplaintPriority; notes?: string }
    ) =>
      request<ComplaintDetail>(`/api/complaints/${encodeURIComponent(id)}/assign`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    addNote: (id: string, payload: { notes: string; is_internal: boolean }) =>
      request<ComplaintDetail>(`/api/complaints/${encodeURIComponent(id)}/notes`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  },

  staff: {
    list: () => request<StaffMember[]>('/api/staff'),
    create: (payload: {
      name: string;
      department: string;
      email: string;
      password: string;
      availability: string;
    }) =>
      request<StaffMember>('/api/staff', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    update: (staffId: string, payload: { department?: string; availability?: string }) =>
      request<StaffMember>(`/api/staff/${encodeURIComponent(staffId)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
  },

  notifications: {
    list: () => request<NotificationItem[]>('/api/notifications'),
    markRead: (id: string) =>
      request<NotificationItem>(`/api/notifications/${encodeURIComponent(id)}/read`, {
        method: 'PATCH',
      }),
    markAllRead: () =>
      request<{ status: string }>('/api/notifications/read-all', { method: 'PATCH' }),
  },

  intelligence: {
    categorize: (title: string, description: string) =>
      request<CategorizeResult>('/api/intelligence/categorize', {
        method: 'POST',
        body: JSON.stringify({ title, description }),
      }),
    checkDuplicates: (payload: {
      title: string;
      description: string;
      category: string;
      building: string;
      room: string;
    }) =>
      request<DuplicateCheckResult>('/api/intelligence/duplicates', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    insights: () => request<CampusInsightsResponse>('/api/intelligence/insights'),
  },
};
