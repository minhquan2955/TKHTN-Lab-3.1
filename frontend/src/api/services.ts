import { axiosClient } from './axiosClient';
import type {
  AlarmResponse,
  AlarmSeverity,
  AlarmStatus,
  AuditLogResponse,
  AuthResponse,
  CommandResponse,
  DashboardSummaryResponse,
  DeviceEventResponse,
  DeviceResponse,
  FarmConfigResponse,
  FarmResponse,
  IrrigationSessionResponse,
  PageResponse,
  SystemHealthResponse,
  TelemetryResponse,
  TelemetryStatisticsResponse,
  UserResponse,
} from '../types';

export const authApi = {
  login: (username: string, password: string) =>
    axiosClient.post<AuthResponse>('/auth/login', { username, password }).then((r) => r.data),
  logout: (refreshToken: string | null) =>
    axiosClient.post('/auth/logout', refreshToken ? { refreshToken } : {}).then((r) => r.data),
  changePassword: (currentPassword: string, newPassword: string) =>
    axiosClient.post('/auth/change-password', { currentPassword, newPassword }).then((r) => r.data),
};

export const dashboardApi = {
  getSummary: () => axiosClient.get<DashboardSummaryResponse>('/dashboard/summary').then((r) => r.data),
  getHealth: () => axiosClient.get<SystemHealthResponse>('/health/system').then((r) => r.data),
};

export const farmApi = {
  list: () => axiosClient.get<FarmResponse[]>('/farms').then((r) => r.data),
  getConfig: (farmId: number) => axiosClient.get<FarmConfigResponse>(`/farms/${farmId}/config`).then((r) => r.data),
  create: (data: { name: string; description?: string; location?: string }) =>
    axiosClient.post<FarmResponse>('/farms', data).then((r) => r.data),
  update: (id: number, data: { name: string; description?: string; location?: string }) =>
    axiosClient.put<FarmResponse>(`/farms/${id}`, data).then((r) => r.data),
  remove: (id: number) => axiosClient.delete(`/farms/${id}`),
};

export const deviceApi = {
  list: () => axiosClient.get<DeviceResponse[]>('/devices').then((r) => r.data),
  get: (id: number) => axiosClient.get<DeviceResponse>(`/devices/${id}`).then((r) => r.data),
  create: (data: { farmId: number; deviceCode: string; deviceName: string; deviceType?: string; firmwareVersion?: string }) =>
    axiosClient.post<DeviceResponse>('/devices', data).then((r) => r.data),
  update: (id: number, data: { farmId: number; deviceCode: string; deviceName: string; deviceType?: string; firmwareVersion?: string }) =>
    axiosClient.put<DeviceResponse>(`/devices/${id}`, data).then((r) => r.data),
  remove: (id: number) => axiosClient.delete(`/devices/${id}`),
  getEvents: (id: number, page = 0, size = 20) =>
    axiosClient.get<PageResponse<DeviceEventResponse>>(`/devices/${id}/events`, { params: { page, size } }).then((r) => r.data),
};

export const telemetryApi = {
  getIrrigationSessions: (deviceId: number, hours: number, signal?: AbortSignal) =>
    axiosClient
      .get<IrrigationSessionResponse[]>(`/devices/${deviceId}/telemetry/irrigation-sessions`, {
        params: { hours },
        signal,
      })
      .then((r) => r.data),
  getLatest: (deviceId: number) =>
    axiosClient.get<TelemetryResponse>(`/devices/${deviceId}/telemetry/latest`).then((r) => r.data || null),
  getHistory: (deviceId: number, from?: string, to?: string, page = 0, size = 100) =>
    axiosClient
      .get<PageResponse<TelemetryResponse>>(`/devices/${deviceId}/telemetry/history`, {
        params: { from, to, page, size },
      })
      .then((r) => r.data),
  getStatistics: (deviceId: number, from?: string, to?: string) =>
    axiosClient
      .get<TelemetryStatisticsResponse>(`/devices/${deviceId}/telemetry/statistics`, { params: { from, to } })
      .then((r) => r.data),
  exportCsvBlob: (deviceId: number, from?: string, to?: string) =>
    axiosClient
      .get(`/devices/${deviceId}/telemetry/export`, {
        params: { from, to },
        responseType: 'blob',
      })
      .then((r) => r.data as Blob),
};

export const commandApi = {
  send: (deviceId: number, method: string, params: boolean | number) =>
    axiosClient.post<CommandResponse>(`/devices/${deviceId}/commands`, { method, params }).then((r) => r.data),
  listByDevice: (deviceId: number, page = 0, size = 20) =>
    axiosClient.get<PageResponse<CommandResponse>>(`/devices/${deviceId}/commands`, { params: { page, size } }).then((r) => r.data),
  listAll: (page = 0, size = 25) =>
    axiosClient.get<PageResponse<CommandResponse>>('/commands', { params: { page, size } }).then((r) => r.data),
  getByRequestId: (requestId: string) =>
    axiosClient.get<CommandResponse>(`/commands/${requestId}`).then((r) => r.data),
};

export const alarmApi = {
  list: (params: { status?: AlarmStatus | ''; severity?: AlarmSeverity | ''; page?: number; size?: number }) =>
    axiosClient
      .get<PageResponse<AlarmResponse>>('/alarms', {
        params: {
          status: params.status || undefined,
          severity: params.severity || undefined,
          page: params.page ?? 0,
          size: params.size ?? 20,
        },
      })
      .then((r) => r.data),
  acknowledge: (id: number) => axiosClient.post<AlarmResponse>(`/alarms/${id}/acknowledge`).then((r) => r.data),
};

export const userApi = {
  list: () => axiosClient.get<UserResponse[]>('/users').then((r) => r.data),
  create: (data: { username: string; email: string; fullName?: string; password: string; roles: string[]; farmIds?: number[] }) =>
    axiosClient.post<UserResponse>('/users', data).then((r) => r.data),
  update: (id: number, data: { email?: string; fullName?: string; enabled?: boolean; roles?: string[]; farmIds?: number[] }) =>
    axiosClient.put<UserResponse>(`/users/${id}`, data).then((r) => r.data),
};

export const auditApi = {
  list: (page = 0, size = 30) =>
    axiosClient.get<PageResponse<AuditLogResponse>>('/audit-logs', { params: { page, size } }).then((r) => r.data),
};
