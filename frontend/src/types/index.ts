export type UserRole = 'ROLE_ADMIN' | 'ROLE_OPERATOR' | 'ROLE_VIEWER';

export interface UserDto {
  id: number;
  username: string;
  email: string;
  fullName: string | null;
  enabled: boolean;
  roles: UserRole[];
}

export interface UserResponse extends UserDto {
  farmIds: number[];
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInMs: number;
  user: UserDto;
}

export type DeviceStatus = 'ONLINE' | 'OFFLINE';

export interface ActuatorStateDto {
  pumpState: boolean;
  valveAState: boolean;
  valveBState: boolean;
  fanState: boolean;
  lampState: boolean;
  mistState: boolean;
  autoMode: boolean;
  alarmActive: boolean;
  waterLocked: boolean;
  pumpTimeout: boolean;
  dhtValid: boolean;
  waterValid: boolean;
  pumpRuntime: number;
  temperature: number | null;
  humidity: number | null;
  soilA: number | null;
  soilB: number | null;
  lightLevel: number | null;
  waterLevel: number | null;
  waterDistance: number | null;
  wifiRssi: number | null;
  updatedAt: string;
}

export interface DeviceResponse {
  id: number;
  farmId: number;
  farmName: string;
  deviceCode: string;
  deviceName: string;
  deviceType: string;
  firmwareVersion: string | null;
  status: DeviceStatus;
  lastSeenAt: string | null;
  createdAt: string;
  actuatorState: ActuatorStateDto | null;
}

export interface FarmResponse {
  id: number;
  name: string;
  description: string | null;
  location: string | null;
  ownerId: number | null;
  ownerUsername: string | null;
  deviceCount: number;
  memberIds: number[];
  createdAt: string;
}

export interface FarmConfigResponse {
  id: number;
  farmId: number;
  soilOn: number;
  soilOff: number;
  tempOn: number;
  tempOff: number;
  lightOn: number;
  lightOff: number;
  humidityOn: number;
  humidityOff: number;
  waterMin: number;
  waterRecover: number;
  maxPumpRuntimeSec: number;
  autoMode: boolean;
  updatedAt: string;
}

export interface TelemetryResponse {
  id: number;
  deviceId: number;
  deviceCode: string;
  temperature: number | null;
  humidity: number | null;
  soilA: number | null;
  soilB: number | null;
  lightLevel: number | null;
  waterLevel: number | null;
  waterDistance: number | null;
  pump: boolean;
  valveA: boolean;
  valveB: boolean;
  fan: boolean;
  lamp: boolean;
  mist: boolean;
  autoMode: boolean;
  alarmActive: boolean;
  waterLocked: boolean;
  pumpTimeout: boolean;
  dhtValid: boolean;
  waterValid: boolean;
  pumpRuntime: number;
  wifiRSSI: number | null;
  soilOn: number | null;
  soilOff: number | null;
  tempOn: number | null;
  tempOff: number | null;
  lightOn: number | null;
  lightOff: number | null;
  recordedAt: string;
}

export interface MetricStats {
  min: number | null;
  max: number | null;
  avg: number | null;
}

export interface TelemetryStatisticsResponse {
  deviceId: number;
  from: string;
  to: string;
  recordCount: number;
  temperature: MetricStats;
  humidity: MetricStats;
  soilA: MetricStats;
  soilB: MetricStats;
  light: MetricStats;
  waterLevel: MetricStats;
  maxPumpRuntime: number | null;
}

export interface IrrigationSessionResponse {
  firstSampleId: number;
  zone: 'A' | 'B';
  autoModeAtStart: boolean;
  firstSeenAt: string;
  lastSeenAt: string;
  stoppedAt: string | null;
  outcome: 'RUNNING' | 'STOPPED' | 'LOW_WATER' | 'WATER_SENSOR_ERROR' | 'PUMP_TIMEOUT' | 'UNCONFIRMED';
}

export type CommandStatus = 'PENDING' | 'SENT' | 'SUCCESS' | 'REJECTED' | 'FAILED' | 'TIMEOUT';

export interface CommandResponse {
  id: number;
  requestId: string;
  deviceId: number;
  deviceCode: string;
  method: string;
  paramsJson: string;
  requestedByUsername: string | null;
  status: CommandStatus;
  responsePayload: string | null;
  errorMessage: string | null;
  createdAt: string;
  sentAt: string | null;
  completedAt: string | null;
  expiresAt: string | null;
}

export type AlarmSeverity = 'INFO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type AlarmStatus = 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED';

export interface AlarmResponse {
  id: number;
  deviceId: number;
  deviceCode: string;
  deviceName: string;
  alarmType: string;
  severity: AlarmSeverity;
  message: string;
  status: AlarmStatus;
  acknowledgedBy: number | null;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DeviceEventResponse {
  id: number;
  deviceId: number;
  deviceCode: string;
  eventType: string;
  details: string | null;
  createdAt: string;
}

export interface AuditLogResponse {
  id: number;
  userId: number | null;
  username: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  details: string | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface SystemHealthResponse {
  backendStatus: string;
  databaseStatus: string;
  mqttStatus: string;
  mqttBrokerUrl: string;
  mqttNamespace: string;
  mqttClientId: string;
  mqttLastError: string | null;
  mqttLastConnectedAt: string | null;
  onlineDevices: number;
  totalDevices: number;
  offlineTimeoutSeconds: number;
  serverTime: string;
}

export interface DashboardSummaryResponse {
  totalFarms: number;
  totalDevices: number;
  onlineDevices: number;
  offlineDevices: number;
  activeAlarms: number;
  mqttConnected: boolean;
  mqttBrokerUrl: string;
  mqttNamespace: string;
  offlineTimeoutSeconds: number;
  serverTime: string;
  devices: DeviceResponse[];
  latestAlarms: AlarmResponse[];
  recentCommands: CommandResponse[];
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}
