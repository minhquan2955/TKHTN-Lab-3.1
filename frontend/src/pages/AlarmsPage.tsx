import { useEffect, useState } from 'react';
import { Bell, CheckCheck, RotateCcw } from 'lucide-react';
import { AxiosError } from 'axios';
import { alarmApi, commandApi } from '../api/services';
import { EmptyState } from '../components/EmptyState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { StatusBadge } from '../components/StatusBadge';
import { useAuthStore } from '../store/authStore';
import { useFarmStore } from '../store/farmStore';
import { useToastStore } from '../store/toastStore';
import type { AlarmResponse, AlarmSeverity, AlarmStatus } from '../types';
import { ALARM_TYPE_LABELS, formatDateTime } from '../utils/format';

export function AlarmsPage() {
  const canControl = useAuthStore((s) => s.canControl());
  const pushToast = useToastStore((s) => s.push);
  const { selectedDeviceId, devices, upsertAlarm } = useFarmStore();
  const device = devices.find((d) => d.id === selectedDeviceId);

  const [statusFilter, setStatusFilter] = useState<AlarmStatus | ''>('');
  const [severityFilter, setSeverityFilter] = useState<AlarmSeverity | ''>('');
  const [alarms, setAlarms] = useState<AlarmResponse[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const page = await alarmApi.list({ status: statusFilter, severity: severityFilter, size: 50 });
      setAlarms(page.content);
    } catch {
      pushToast('error', 'Không thể tải danh sách cảnh báo');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter, severityFilter]);

  const handleAcknowledge = async (id: number) => {
    try {
      const updated = await alarmApi.acknowledge(id);
      setAlarms((prev) => prev.map((a) => (a.id === id ? updated : a)));
      upsertAlarm(updated);
      pushToast('success', 'Đã xác nhận đọc cảnh báo trên Web');
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      pushToast('error', 'Không thể xác nhận', axiosErr.response?.data?.message);
    }
  };

  const handleHardwareReset = async () => {
    if (!selectedDeviceId) return;
    try {
      await commandApi.send(selectedDeviceId, 'resetAlarm', true);
      pushToast('info', 'Đã gửi lệnh resetAlarm tới ESP32', 'Chỉ xóa được lỗi quá giờ bơm khi mực nước an toàn.');
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      pushToast('error', 'Không thể gửi resetAlarm', axiosErr.response?.data?.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Quản lý Cảnh báo Hệ thống</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Phân biệt giữa "Xác nhận đã đọc trên Web" và "Reset lỗi phần cứng trên ESP32".
          </p>
        </div>
        {canControl && (
          <button
            type="button"
            disabled={!selectedDeviceId || device?.status !== 'ONLINE'}
            onClick={handleHardwareReset}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <RotateCcw className="h-4 w-4" />
            Reset cảnh báo phần cứng (ESP32)
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as AlarmStatus | '')}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="ACTIVE">ACTIVE (Đang cảnh báo)</option>
          <option value="ACKNOWLEDGED">ACKNOWLEDGED (Đã đọc)</option>
          <option value="RESOLVED">RESOLVED (Đã khắc phục)</option>
        </select>

        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value as AlarmSeverity | '')}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="">Tất cả mức độ</option>
          <option value="CRITICAL">CRITICAL</option>
          <option value="HIGH">HIGH</option>
          <option value="MEDIUM">MEDIUM</option>
          <option value="LOW">LOW</option>
        </select>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : alarms.length === 0 ? (
        <EmptyState icon={<Bell className="h-6 w-6" />} title="Không có cảnh báo phù hợp" description="Hệ thống hiện không ghi nhận cảnh báo nào theo bộ lọc." />
      ) : (
        <div className="space-y-3">
          {alarms.map((a) => (
            <div
              key={a.id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-mono text-slate-400">#{a.id}</span>
                  <StatusBadge
                    variant={a.severity === 'CRITICAL' || a.severity === 'HIGH' ? 'danger' : 'warning'}
                    label={a.severity}
                  />
                  <StatusBadge
                    variant={a.status === 'ACTIVE' ? 'danger' : a.status === 'ACKNOWLEDGED' ? 'warning' : 'success'}
                    label={a.status}
                  />
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    {ALARM_TYPE_LABELS[a.alarmType] ?? a.alarmType}
                  </span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300">{a.message}</p>
                <p className="text-xs text-slate-400">
                  Thiết bị: {a.deviceName} ({a.deviceCode}) • Tạo lúc: {formatDateTime(a.createdAt)}
                  {a.resolvedAt && ` • Khắc phục: ${formatDateTime(a.resolvedAt)}`}
                </p>
              </div>

              {canControl && a.status === 'ACTIVE' && (
                <button
                  type="button"
                  onClick={() => handleAcknowledge(a.id)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600"
                >
                  <CheckCheck className="h-4 w-4" />
                  Xác nhận đã đọc
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
