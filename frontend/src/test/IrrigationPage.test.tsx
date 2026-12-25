import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { telemetryApi } from '../api/services';
import { IrrigationPage } from '../pages/IrrigationPage';
import { useFarmStore } from '../store/farmStore';
import type { TelemetryResponse } from '../types';

afterEach(() => {
  cleanup();
  useFarmStore.getState().reset();
  vi.restoreAllMocks();
});

it('shows watering only when both the pump and the zone valve are active', async () => {
  const recordedAt = new Date().toISOString();
  vi.spyOn(telemetryApi, 'getIrrigationSessions').mockResolvedValue([{
    firstSampleId: 3,
    zone: 'B',
    autoModeAtStart: false,
    firstSeenAt: recordedAt,
    lastSeenAt: recordedAt,
    stoppedAt: null,
    outcome: 'UNCONFIRMED',
  }]);
  useFarmStore.getState().setDevices([{
    id: 1, farmId: 1, farmName: 'Vườn rau', deviceCode: 'esp32-farm-01', deviceName: 'ESP32',
    deviceType: 'ESP32', firmwareVersion: null, status: 'ONLINE', lastSeenAt: recordedAt,
    createdAt: recordedAt, actuatorState: null,
  }]);
  const sample: TelemetryResponse = {
    id: 4, deviceId: 1, deviceCode: 'esp32-farm-01', recordedAt,
    soilA: 24, soilB: 62, soilOn: 30, soilOff: 60,
    pump: false, valveA: true, valveB: false, pumpRuntime: 0,
    autoMode: true, waterLevel: 70, waterDistance: 30, waterValid: true, waterLocked: false, pumpTimeout: false,
    fan: false, lamp: false, mist: false, alarmActive: false, dhtValid: true,
    temperature: 26, humidity: 60, lightLevel: null, wifiRSSI: null,
    tempOn: null, tempOff: null, lightOn: null, lightOff: null,
  };
  useFarmStore.getState().setLatestTelemetry(1, sample);
  useFarmStore.getState().setWsConnected(true);
  render(<IrrigationPage />);

  const luongA = within(screen.getByRole('heading', { name: 'Luống A · Xà lách' }).closest('section')!);
  const luongB = within(screen.getByRole('heading', { name: 'Luống B · Cải xanh' }).closest('section')!);
  expect(luongA.getByText('Van mở, bơm dừng')).toBeInTheDocument();
  expect(luongB.getByText('Chưa tưới')).toBeInTheDocument();
  expect(await screen.findByText('Chưa xác nhận kết thúc')).toBeInTheDocument();

  act(() => useFarmStore.getState().setLatestTelemetry(1, { ...sample, id: 5, pump: true }));
  expect(luongA.getByText('Đang tưới')).toBeInTheDocument();
  expect(luongB.getByText('Chưa tưới')).toBeInTheDocument();

  act(() => useFarmStore.getState().setWsConnected(false));
  expect(luongA.queryByText('Đang tưới')).not.toBeInTheDocument();
});
