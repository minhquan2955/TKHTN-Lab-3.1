import { useEffect } from 'react';
import { dashboardApi, telemetryApi } from '../api/services';
import { stompManager } from '../services/stompClient';
import { useAuthStore } from '../store/authStore';
import { useFarmStore } from '../store/farmStore';

export function useDeviceRealtime() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const selectedDeviceId = useFarmStore((s) => s.selectedDeviceId);

  useEffect(() => {
    if (!accessToken) {
      stompManager.disconnect();
      return;
    }

    let cancelled = false;
    async function bootstrap() {
      try {
        const [summary, health] = await Promise.all([
          dashboardApi.getSummary(),
          dashboardApi.getHealth(),
        ]);
        if (cancelled) return;
        const store = useFarmStore.getState();
        store.setDevices(summary.devices);
        store.setLatestAlarms(summary.latestAlarms);
        store.setRecentCommands(summary.recentCommands);
        store.setSystemHealth(health);
      } catch {
        // handled by page-level error state if needed
      }
    }

    bootstrap();
    const healthTimer = setInterval(async () => {
      try {
        const health = await dashboardApi.getHealth();
        if (!cancelled) useFarmStore.getState().setSystemHealth(health);
      } catch {
        // ignore transient polling failure
      }
    }, 10000);

    return () => {
      cancelled = true;
      clearInterval(healthTimer);
    };
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken || !selectedDeviceId) return;
    let cancelled = false;

    async function loadDeviceInitialData(deviceId: number) {
      try {
        const [latest, hist] = await Promise.all([
          telemetryApi.getLatest(deviceId).catch(() => null),
          telemetryApi.getHistory(deviceId, undefined, undefined, 0, 30),
        ]);
        if (cancelled) return;
        const store = useFarmStore.getState();
        if (hist.content.length > 0) {
          store.setTrendHistory(deviceId, hist.content);
        }
        if (latest) {
          store.setLatestTelemetry(deviceId, latest);
        }
      } catch {
        // ignore
      }
    }

    loadDeviceInitialData(selectedDeviceId);
    stompManager.connect(selectedDeviceId);

    return () => {
      cancelled = true;
    };
  }, [accessToken, selectedDeviceId]);
}
