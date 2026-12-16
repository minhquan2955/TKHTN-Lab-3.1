import { Client, StompSubscription } from '@stomp/stompjs';
import { useAuthStore } from '../store/authStore';
import { useFarmStore } from '../store/farmStore';
import { useToastStore } from '../store/toastStore';
import type { AlarmResponse, CommandResponse, DeviceResponse, TelemetryResponse } from '../types';

class SmartFarmStompManager {
  private client: Client | null = null;
  private subs: StompSubscription[] = [];
  private subscribedDeviceId: number | null = null;

  connect(deviceId: number | null) {
    const token = useAuthStore.getState().accessToken;
    if (!token) return;

    this.subscribedDeviceId = deviceId;

    if (this.client?.active) {
      if (this.client.connected) {
        this.resubscribe(deviceId);
      }
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const brokerURL = `${protocol}//${window.location.host}/ws`;

    this.client = new Client({
      brokerURL,
      connectHeaders: {
        Authorization: `Bearer ${token}`,
      },
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        useFarmStore.getState().setWsConnected(true);
        this.resubscribe(this.subscribedDeviceId);
      },
      onDisconnect: () => {
        useFarmStore.getState().setWsConnected(false);
      },
      onWebSocketClose: () => {
        useFarmStore.getState().setWsConnected(false);
      },
      onStompError: (frame) => {
        console.warn('STOMP error:', frame.headers['message']);
      },
    });

    this.client.activate();
  }

  resubscribe(deviceId: number | null) {
    this.subscribedDeviceId = deviceId;
    this.subs.forEach((s) => s.unsubscribe());
    this.subs = [];

    if (!this.client?.connected || !deviceId) return;

    this.subs.push(
      this.client.subscribe(`/topic/telemetry/${deviceId}`, (msg) => {
        const data = JSON.parse(msg.body) as TelemetryResponse;
        useFarmStore.getState().setLatestTelemetry(deviceId, data);
      })
    );

    this.subs.push(
      this.client.subscribe(`/topic/devices/${deviceId}/status`, (msg) => {
        const device = JSON.parse(msg.body) as DeviceResponse;
        useFarmStore.getState().upsertDevice(device);
      })
    );

    this.subs.push(
      this.client.subscribe(`/topic/commands/${deviceId}`, (msg) => {
        const cmd = JSON.parse(msg.body) as CommandResponse;
        useFarmStore.getState().upsertCommand(cmd);
        if (cmd.status === 'SUCCESS') {
          useToastStore.getState().push('success', `Lệnh ${cmd.method} thành công`, `ESP32 đã xác nhận (${cmd.requestId})`);
        } else if (cmd.status === 'REJECTED' || cmd.status === 'FAILED' || cmd.status === 'TIMEOUT') {
          useToastStore.getState().push('error', `Lệnh ${cmd.method}: ${cmd.status}`, cmd.errorMessage ?? undefined);
        }
      })
    );

    this.subs.push(
      this.client.subscribe(`/topic/alarms/${deviceId}`, (msg) => {
        const alarm = JSON.parse(msg.body) as AlarmResponse;
        useFarmStore.getState().upsertAlarm(alarm);
        if (alarm.status === 'ACTIVE') {
          useToastStore.getState().push('warning', `Cảnh báo: ${alarm.alarmType}`, alarm.message);
        }
      })
    );
  }

  disconnect() {
    this.subs.forEach((s) => s.unsubscribe());
    this.subs = [];
    this.subscribedDeviceId = null;
    if (this.client) {
      this.client.deactivate();
      this.client = null;
    }
    useFarmStore.getState().setWsConnected(false);
  }
}

export const stompManager = new SmartFarmStompManager();
