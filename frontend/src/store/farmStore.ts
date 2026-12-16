import { create } from 'zustand';
import type {
  AlarmResponse,
  CommandResponse,
  DeviceResponse,
  SystemHealthResponse,
  TelemetryResponse,
} from '../types';

interface FarmRealtimeState {
  devices: DeviceResponse[];
  selectedDeviceId: number | null;
  latestByDevice: Record<number, TelemetryResponse | null>;
  trendByDevice: Record<number, TelemetryResponse[]>;
  recentCommands: CommandResponse[];
  latestAlarms: AlarmResponse[];
  systemHealth: SystemHealthResponse | null;
  wsConnected: boolean;

  setDevices: (devices: DeviceResponse[]) => void;
  setSelectedDeviceId: (id: number | null) => void;
  setLatestTelemetry: (deviceId: number, item: TelemetryResponse) => void;
  setTrendHistory: (deviceId: number, items: TelemetryResponse[]) => void;
  upsertDevice: (device: DeviceResponse) => void;
  upsertCommand: (cmd: CommandResponse) => void;
  setRecentCommands: (cmds: CommandResponse[]) => void;
  upsertAlarm: (alarm: AlarmResponse) => void;
  setLatestAlarms: (alarms: AlarmResponse[]) => void;
  setSystemHealth: (health: SystemHealthResponse) => void;
  setWsConnected: (connected: boolean) => void;
  reset: () => void;
}

export const useFarmStore = create<FarmRealtimeState>((set) => ({
  devices: [],
  selectedDeviceId: null,
  latestByDevice: {},
  trendByDevice: {},
  recentCommands: [],
  latestAlarms: [],
  systemHealth: null,
  wsConnected: false,

  setDevices: (devices) =>
    set((s) => ({
      devices,
      selectedDeviceId:
        s.selectedDeviceId && devices.some((d) => d.id === s.selectedDeviceId)
          ? s.selectedDeviceId
          : (devices[0]?.id ?? null),
    })),

  setSelectedDeviceId: (id) => set({ selectedDeviceId: id }),

  setLatestTelemetry: (deviceId, item) =>
    set((s) => {
      const prevTrend = s.trendByDevice[deviceId] ?? [];
      const nextTrend = [...prevTrend.filter((x) => x.id !== item.id), item].slice(-30);
      const updatedDevices = s.devices.map((d) =>
        d.id === deviceId
          ? {
              ...d,
              status: 'ONLINE' as const,
              lastSeenAt: item.recordedAt,
              actuatorState: {
                pumpState: item.pump,
                valveAState: item.valveA,
                valveBState: item.valveB,
                fanState: item.fan,
                lampState: item.lamp,
                mistState: item.mist,
                autoMode: item.autoMode,
                alarmActive: item.alarmActive,
                waterLocked: item.waterLocked,
                pumpTimeout: item.pumpTimeout,
                dhtValid: item.dhtValid,
                waterValid: item.waterValid,
                pumpRuntime: item.pumpRuntime,
                temperature: item.temperature,
                humidity: item.humidity,
                soilA: item.soilA,
                soilB: item.soilB,
                lightLevel: item.lightLevel,
                waterLevel: item.waterLevel,
                waterDistance: item.waterDistance,
                wifiRssi: item.wifiRSSI,
                updatedAt: item.recordedAt,
              },
            }
          : d
      );
      return {
        devices: updatedDevices,
        latestByDevice: { ...s.latestByDevice, [deviceId]: item },
        trendByDevice: { ...s.trendByDevice, [deviceId]: nextTrend },
      };
    }),

  setTrendHistory: (deviceId, items) =>
    set((s) => ({
      trendByDevice: { ...s.trendByDevice, [deviceId]: [...items].reverse().slice(-30) },
      latestByDevice:
        items.length > 0 && !s.latestByDevice[deviceId]
          ? { ...s.latestByDevice, [deviceId]: items[0] }
          : s.latestByDevice,
    })),

  upsertDevice: (device) =>
    set((s) => ({
      devices: s.devices.some((d) => d.id === device.id)
        ? s.devices.map((d) => (d.id === device.id ? device : d))
        : [...s.devices, device],
    })),

  upsertCommand: (cmd) =>
    set((s) => ({
      recentCommands: [cmd, ...s.recentCommands.filter((c) => c.requestId !== cmd.requestId)].slice(0, 30),
    })),

  setRecentCommands: (cmds) => set({ recentCommands: cmds }),

  upsertAlarm: (alarm) =>
    set((s) => ({
      latestAlarms: [alarm, ...s.latestAlarms.filter((a) => a.id !== alarm.id)].slice(0, 20),
    })),

  setLatestAlarms: (alarms) => set({ latestAlarms: alarms }),

  setSystemHealth: (health) => set({ systemHealth: health }),

  setWsConnected: (wsConnected) => set({ wsConnected }),

  reset: () =>
    set({
      devices: [],
      selectedDeviceId: null,
      latestByDevice: {},
      trendByDevice: {},
      recentCommands: [],
      latestAlarms: [],
      systemHealth: null,
      wsConnected: false,
    }),
}));
