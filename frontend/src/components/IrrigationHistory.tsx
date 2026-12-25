import { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { telemetryApi } from '../api/services';
import type { IrrigationSessionResponse } from '../types';
import { formatDateTime } from '../utils/format';
import { StatusBadge } from './StatusBadge';

const OUTCOMES = {
  RUNNING: { label: 'Đang tưới', variant: 'success' },
  STOPPED: { label: 'Đã dừng', variant: 'neutral' },
  LOW_WATER: { label: 'Dừng do mực nước thấp', variant: 'danger' },
  WATER_SENSOR_ERROR: { label: 'Dừng do lỗi cảm biến nước', variant: 'danger' },
  PUMP_TIMEOUT: { label: 'Dừng do quá 60 giây', variant: 'danger' },
  UNCONFIRMED: { label: 'Chưa xác nhận kết thúc', variant: 'warning' },
} as const satisfies Record<IrrigationSessionResponse['outcome'], { label: string; variant: string }>;

export function IrrigationHistory({
  deviceId,
  zoneNames,
}: {
  deviceId: number;
  zoneNames: Record<IrrigationSessionResponse['zone'], string>;
}) {
  const [hours, setHours] = useState(1);
  const [sessions, setSessions] = useState<IrrigationSessionResponse[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const request = new AbortController();
    let timer: ReturnType<typeof setTimeout>;

    async function load() {
      try {
        const rows = await telemetryApi.getIrrigationSessions(deviceId, hours, request.signal);
        if (request.signal.aborted) return;
        setSessions(rows);
        setError(false);
      } catch {
        if (request.signal.aborted) return;
        setError(true);
      }
      timer = setTimeout(load, 10000);
    }

    void load();
    return () => {
      request.abort();
      clearTimeout(timer);
    };
  }, [deviceId, hours]);

  return (
    <section aria-labelledby="irrigation-history" className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h2 id="irrigation-history" className="flex items-center gap-2 text-lg font-semibold">
            <History aria-hidden="true" className="h-5 w-5 text-emerald-600" />
            Nhật ký phiên tưới
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Tối đa 50 phiên gần nhất từ telemetry ESP32.</p>
        </div>
        <select
          aria-label="Khoảng thời gian nhật ký"
          value={hours}
          onChange={(event) => {
            setSessions(null);
            setError(false);
            setHours(Number(event.target.value));
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
        >
          <option value={1}>1 giờ gần nhất</option>
          <option value={6}>6 giờ gần nhất</option>
          <option value={24}>24 giờ gần nhất</option>
        </select>
      </div>
      {error || !sessions?.length ? (
        <p role="status" className="border-t border-slate-100 px-5 py-4 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-300">
          {error ? 'Chưa tải được nhật ký. Hệ thống sẽ tự tải lại.'
            : sessions ? 'Chưa ghi nhận phiên tưới trong khoảng thời gian này.' : 'Đang tải nhật ký…'}
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
          {sessions.map((session) => (
            <li key={`${session.firstSampleId}-${session.zone}`} className="grid gap-3 px-5 py-4 text-sm sm:grid-cols-3">
              <div>
                <p className="font-semibold">Luống {session.zone} · {zoneNames[session.zone]}</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{session.autoModeAtStart ? 'AUTO' : 'MANUAL'} khi ghi nhận</p>
              </div>
              <div className="text-xs leading-5 text-slate-600 dark:text-slate-300">
                <p>Ghi nhận từ <time dateTime={session.firstSeenAt}>{formatDateTime(session.firstSeenAt)}</time></p>
                {session.stoppedAt ? (
                  <p>Ghi nhận dừng <time dateTime={session.stoppedAt}>{formatDateTime(session.stoppedAt)}</time></p>
                ) : (
                  <p>Mẫu tưới cuối <time dateTime={session.lastSeenAt}>{formatDateTime(session.lastSeenAt)}</time></p>
                )}
              </div>
              <div className="sm:text-right"><StatusBadge {...OUTCOMES[session.outcome]} /></div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
