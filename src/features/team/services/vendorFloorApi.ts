import { apiClient } from '../../../shared/api/apiClient';
import type { PaginatedResponse } from '../../home/services/vendorHomeApi';

export type LeaveCategory = 'casual' | 'sick' | 'earned' | 'unpaid' | 'other';
export type LeaveStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
export type StaffAlertKind = 'summon' | 'note';
export type StaffAlertResponse = 'on_my_way' | 'silenced' | 'dismissed';
export type StoreNoticeKind = 'notice' | 'sop';
export type AccessRequestStatus = 'pending' | 'approved' | 'rejected';

export interface FloorTeamMember {
  id: string;
  name: string;
  phone: string | null;
  isOwner: boolean;
  staffRole: string | null;
  shiftLabel: string | null;
  onShift: boolean;
}

export interface FloorShiftView {
  id: string;
  punchInAt: string;
  punchOutAt: string | null;
  minutes: number | null;
  report: string | null;
}

export interface MyAttendanceView {
  onShift: FloorShiftView | null;
  month: string;
  stats: {
    daysPresent: number;
    shifts: number;
    totalMinutes: number;
    averageMinutesPerDay: number;
    approvedLeaveDays: number;
  };
  days: { date: string; minutes: number; shifts: FloorShiftView[] }[];
}

export interface TeamAttendanceRow {
  member: FloorTeamMember;
  minutes: number;
  shifts: FloorShiftView[];
  onLeave: boolean;
}

export interface FloorLeaveView {
  id: string;
  staff: { id: string; name: string };
  category: LeaveCategory;
  from: string;
  to: string;
  days: number;
  halfDay: boolean;
  reason: string;
  status: LeaveStatus;
  decidedAt: string | null;
  decisionNote: string | null;
  createdAt: string | null;
}

export interface ActivityCounts {
  orders: number;
  billing: number;
  restock: number;
  total: number;
}

export interface MyActivityView {
  date: string;
  counts: ActivityCounts;
  entries: {
    action: string;
    kind: 'orders' | 'billing' | 'restock' | 'other';
    entityId: string | null;
    at: string;
  }[];
}

export interface TeamAnalyticsRow {
  member: FloorTeamMember;
  minutesWorked: number;
  counts: ActivityCounts;
}

export interface FloorAlertView {
  id: string;
  kind: StaffAlertKind;
  from: { id: string; name: string };
  to: { id: string; name: string };
  message: string;
  location: string | null;
  ringSeconds: number;
  response: StaffAlertResponse | null;
  respondedAt: string | null;
  createdAt: string;
}

export interface FloorNoticeView {
  id: string;
  kind: StoreNoticeKind;
  title: string;
  body: string;
  pinned: boolean;
  author: { id: string; name: string } | null;
  likeCount: number;
  likedByMe: boolean;
  builtIn: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface FloorChatMessageView {
  id: string;
  from: { id: string; name: string };
  mine: boolean;
  body: string;
  at: string;
}

export interface FloorChatThreadView {
  thread: string;
  kind: 'channel' | 'direct';
  title: string;
  lastMessage: FloorChatMessageView | null;
  unread: number;
}

export interface AccessRequestView {
  id: string;
  staff: { id: string; name: string };
  permissions: string[];
  reason: string;
  status: AccessRequestStatus;
  decidedAt: string | null;
  decisionNote: string | null;
  createdAt: string | null;
}

async function withApiLog<T>(label: string, request: Promise<T>): Promise<T> {
  try {
    const res = await request;
    console.log(`[vendorFloorApi] ${label} ->`, res);
    return res;
  } catch (err) {
    console.warn(`[vendorFloorApi] ${label} FAILED ->`, err);
    throw err;
  }
}

export const vendorFloorApi = {
  // ── Directory & Attendance ───────────────────────────────────────────────
  getTeamDirectory(): Promise<FloorTeamMember[]> {
    return withApiLog('GET /vendor/team/directory', apiClient.get<FloorTeamMember[]>('/vendor/team/directory'));
  },

  punchIn(): Promise<FloorShiftView> {
    return withApiLog('POST /vendor/attendance/punch-in', apiClient.post<FloorShiftView>('/vendor/attendance/punch-in', {}));
  },

  punchOut(report?: string): Promise<FloorShiftView> {
    const body = report?.trim() ? { report: report.trim() } : {};
    return withApiLog('POST /vendor/attendance/punch-out', apiClient.post<FloorShiftView>('/vendor/attendance/punch-out', body));
  },

  getMyAttendance(month?: string): Promise<MyAttendanceView> {
    const path = month ? `/vendor/attendance/me?month=${encodeURIComponent(month)}` : '/vendor/attendance/me';
    return withApiLog(`GET ${path}`, apiClient.get<MyAttendanceView>(path));
  },

  getTeamAttendance(date?: string): Promise<TeamAttendanceRow[]> {
    const path = date ? `/vendor/attendance?date=${encodeURIComponent(date)}` : '/vendor/attendance';
    return withApiLog(`GET ${path}`, apiClient.get<TeamAttendanceRow[]>(path));
  },

  // ── Leaves ───────────────────────────────────────────────────────────────
  applyLeave(payload: {
    category: LeaveCategory;
    from: string;
    to: string;
    halfDay?: boolean;
    reason: string;
  }): Promise<FloorLeaveView> {
    return withApiLog(
      'POST /vendor/leaves',
      apiClient.post<FloorLeaveView>('/vendor/leaves', {
        category: payload.category,
        from: payload.from,
        to: payload.to,
        ...(payload.halfDay !== undefined ? { halfDay: Boolean(payload.halfDay) } : {}),
        reason: payload.reason.trim(),
      }),
    );
  },

  listLeaves(params?: {
    scope?: 'mine' | 'all';
    status?: LeaveStatus;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<FloorLeaveView>> {
    const query = new URLSearchParams();
    if (params?.scope) query.set('scope', params.scope);
    if (params?.status) query.set('status', params.status);
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    const path = `/vendor/leaves${qs ? `?${qs}` : ''}`;
    return withApiLog(`GET ${path}`, apiClient.get<PaginatedResponse<FloorLeaveView>>(path));
  },

  approveLeave(leaveId: string, note?: string): Promise<FloorLeaveView> {
    const body = note?.trim() ? { note: note.trim() } : {};
    return withApiLog(
      `PATCH /vendor/leaves/${leaveId}/approve`,
      apiClient.patch<FloorLeaveView>(`/vendor/leaves/${encodeURIComponent(leaveId)}/approve`, body),
    );
  },

  rejectLeave(leaveId: string, reason: string): Promise<FloorLeaveView> {
    return withApiLog(
      `PATCH /vendor/leaves/${leaveId}/reject`,
      apiClient.patch<FloorLeaveView>(`/vendor/leaves/${encodeURIComponent(leaveId)}/reject`, {
        reason: reason.trim(),
      }),
    );
  },

  cancelLeave(leaveId: string): Promise<FloorLeaveView> {
    return withApiLog(
      `POST /vendor/leaves/${leaveId}/cancel`,
      apiClient.post<FloorLeaveView>(`/vendor/leaves/${encodeURIComponent(leaveId)}/cancel`, {}),
    );
  },

  // ── Activity & Analytics ─────────────────────────────────────────────────
  getMyActivity(date?: string): Promise<MyActivityView> {
    const path = date ? `/vendor/activity/me?date=${encodeURIComponent(date)}` : '/vendor/activity/me';
    return withApiLog(`GET ${path}`, apiClient.get<MyActivityView>(path));
  },

  getTeamAnalytics(date?: string): Promise<TeamAnalyticsRow[]> {
    const path = date ? `/vendor/team/analytics?date=${encodeURIComponent(date)}` : '/vendor/team/analytics';
    return withApiLog(`GET ${path}`, apiClient.get<TeamAnalyticsRow[]>(path));
  },

  // ── Floor Pager & Alerts ─────────────────────────────────────────────────
  summonStaff(
    staffId: string,
    payload?: { message?: string; location?: string },
  ): Promise<FloorAlertView> {
    const body: { message?: string; location?: string } = {};
    if (payload?.message?.trim()) body.message = payload.message.trim();
    if (payload?.location?.trim()) body.location = payload.location.trim();
    return withApiLog(
      `POST /vendor/staff/${staffId}/summon`,
      apiClient.post<FloorAlertView>(`/vendor/staff/${encodeURIComponent(staffId)}/summon`, body),
    );
  },

  notifyTeam(payload: {
    message: string;
    location?: string;
    staffIds?: string[];
  }): Promise<{ sent: number }> {
    const body: { message: string; location?: string; staffIds?: string[] } = {
      message: payload.message.trim(),
    };
    if (payload.location?.trim()) body.location = payload.location.trim();
    if (payload.staffIds && payload.staffIds.length > 0) body.staffIds = payload.staffIds;
    return withApiLog('POST /vendor/team/notify', apiClient.post<{ sent: number }>('/vendor/team/notify', body));
  },

  getActiveAlerts(): Promise<FloorAlertView[]> {
    return withApiLog('GET /vendor/alerts/active', apiClient.get<FloorAlertView[]>('/vendor/alerts/active'));
  },

  respondAlert(alertId: string, response: StaffAlertResponse): Promise<FloorAlertView> {
    return withApiLog(
      `POST /vendor/alerts/${alertId}/respond`,
      apiClient.post<FloorAlertView>(`/vendor/alerts/${encodeURIComponent(alertId)}/respond`, { response }),
    );
  },

  getAlertLog(page = 1, limit = 20): Promise<PaginatedResponse<FloorAlertView>> {
    return withApiLog(
      `GET /vendor/alerts?page=${page}&limit=${limit}`,
      apiClient.get<PaginatedResponse<FloorAlertView>>(`/vendor/alerts?page=${page}&limit=${limit}`),
    );
  },

  // ── Notices & SOPs ───────────────────────────────────────────────────────
  listNotices(kind: StoreNoticeKind = 'notice'): Promise<FloorNoticeView[]> {
    return withApiLog(
      `GET /vendor/notices?kind=${kind}`,
      apiClient.get<FloorNoticeView[]>(`/vendor/notices?kind=${kind}`),
    );
  },

  createNotice(payload: {
    kind: StoreNoticeKind;
    title: string;
    body: string;
    pinned?: boolean;
  }): Promise<FloorNoticeView> {
    return withApiLog('POST /vendor/notices', apiClient.post<FloorNoticeView>('/vendor/notices', payload));
  },

  updateNotice(
    noticeId: string,
    payload: { title?: string; body?: string; pinned?: boolean },
  ): Promise<FloorNoticeView> {
    return withApiLog(
      `PATCH /vendor/notices/${noticeId}`,
      apiClient.patch<FloorNoticeView>(`/vendor/notices/${encodeURIComponent(noticeId)}`, payload),
    );
  },

  deleteNotice(noticeId: string): Promise<{ deleted: true }> {
    return withApiLog(
      `DELETE /vendor/notices/${noticeId}`,
      apiClient.delete<{ deleted: true }>(`/vendor/notices/${encodeURIComponent(noticeId)}`),
    );
  },

  toggleNoticeLike(noticeId: string): Promise<{ liked: boolean; likeCount: number }> {
    return withApiLog(
      `POST /vendor/notices/${noticeId}/like`,
      apiClient.post<{ liked: boolean; likeCount: number }>(
        `/vendor/notices/${encodeURIComponent(noticeId)}/like`,
        {},
      ),
    );
  },

  // ── Floor Chat ───────────────────────────────────────────────────────────
  listChatThreads(): Promise<FloorChatThreadView[]> {
    return withApiLog('GET /vendor/chat/threads', apiClient.get<FloorChatThreadView[]>('/vendor/chat/threads'));
  },

  getStoreChatMessages(before?: string, limit = 50): Promise<FloorChatMessageView[]> {
    const query = new URLSearchParams();
    if (before) query.set('before', before);
    if (limit) query.set('limit', String(limit));
    const path = `/vendor/chat/store/messages?${query.toString()}`;
    return withApiLog(`GET ${path}`, apiClient.get<FloorChatMessageView[]>(path));
  },

  sendStoreChatMessage(body: string): Promise<FloorChatMessageView> {
    return withApiLog(
      'POST /vendor/chat/store/messages',
      apiClient.post<FloorChatMessageView>('/vendor/chat/store/messages', { body: body.trim() }),
    );
  },

  getDmMessages(userId: string, before?: string, limit = 50): Promise<FloorChatMessageView[]> {
    const query = new URLSearchParams();
    if (before) query.set('before', before);
    if (limit) query.set('limit', String(limit));
    const path = `/vendor/chat/dm/${encodeURIComponent(userId)}/messages?${query.toString()}`;
    return withApiLog(`GET ${path}`, apiClient.get<FloorChatMessageView[]>(path));
  },

  sendDmMessage(userId: string, body: string): Promise<FloorChatMessageView> {
    return withApiLog(
      `POST /vendor/chat/dm/${userId}/messages`,
      apiClient.post<FloorChatMessageView>(`/vendor/chat/dm/${encodeURIComponent(userId)}/messages`, {
        body: body.trim(),
      }),
    );
  },

  // ── Access Elevation Requests ────────────────────────────────────────────
  createAccessRequest(payload: { permissions: string[]; reason: string }): Promise<AccessRequestView> {
    return withApiLog(
      'POST /vendor/access-requests',
      apiClient.post<AccessRequestView>('/vendor/access-requests', {
        permissions: payload.permissions,
        reason: payload.reason.trim(),
      }),
    );
  },

  listAccessRequests(params?: {
    scope?: 'mine' | 'all';
    status?: AccessRequestStatus;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<AccessRequestView>> {
    const query = new URLSearchParams();
    if (params?.scope) query.set('scope', params.scope);
    if (params?.status) query.set('status', params.status);
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    const path = `/vendor/access-requests${qs ? `?${qs}` : ''}`;
    return withApiLog(`GET ${path}`, apiClient.get<PaginatedResponse<AccessRequestView>>(path));
  },

  approveAccessRequest(id: string, note?: string): Promise<AccessRequestView> {
    const body = note?.trim() ? { note: note.trim() } : {};
    return withApiLog(
      `PATCH /vendor/access-requests/${id}/approve`,
      apiClient.patch<AccessRequestView>(`/vendor/access-requests/${encodeURIComponent(id)}/approve`, body),
    );
  },

  rejectAccessRequest(id: string, note?: string): Promise<AccessRequestView> {
    const body = note?.trim() ? { note: note.trim() } : {};
    return withApiLog(
      `PATCH /vendor/access-requests/${id}/reject`,
      apiClient.patch<AccessRequestView>(`/vendor/access-requests/${encodeURIComponent(id)}/reject`, body),
    );
  },
};
