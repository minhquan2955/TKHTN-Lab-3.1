import { FormEvent, useEffect, useState } from 'react';
import { Cpu, Plus, Trash2 } from 'lucide-react';
import { AxiosError } from 'axios';
import { deviceApi, farmApi } from '../api/services';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { StatusBadge } from '../components/StatusBadge';
import { useAuthStore } from '../store/authStore';
import { useFarmStore } from '../store/farmStore';
import { useToastStore } from '../store/toastStore';
import type { DeviceEventResponse, FarmResponse } from '../types';
import { formatDateTime } from '../utils/format';

export function DevicesPage() {
  const isAdmin = useAuthStore((s) => s.hasRole('ROLE_ADMIN'));
  const pushToast = useToastStore((s) => s.push);
  const { devices, setDevices, systemHealth } = useFarmStore();

  const [farms, setFarms] = useState<FarmResponse[]>([]);
  const [events, setEvents] = useState<DeviceEventResponse[]>([]);
  const [activeEventDeviceId, setActiveEventDeviceId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<number | null>(null);

  const [farmId, setFarmId] = useState<number>(1);
  const [deviceCode, setDeviceCode] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const refreshDevices = async () => {
    const [dList, fList] = await Promise.all([deviceApi.list(), farmApi.list()]);
    setDevices(dList);
    setFarms(fList);
    if (fList.length > 0) setFarmId(fList[0].id);
  };

  useEffect(() => {
    refreshDevices().catch(() => {});
  }, []);

  const loadEvents = async (devId: number) => {
    setActiveEventDeviceId(devId);
    try {
      const page = await deviceApi.getEvents(devId, 0, 15);
      setEvents(page.content);
    } catch {
      pushToast('error', 'Không thể tải lịch sử kết nối thiết bị');
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await deviceApi.create({ farmId, deviceCode: deviceCode.trim(), deviceName: deviceName.trim() });
      setDeviceCode('');
      setDeviceName('');
      setShowCreate(false);
      await refreshDevices();
      pushToast('success', 'Đã thêm thiết bị mới');
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      pushToast('error', 'Không thể thêm thiết bị', axiosErr.response?.data?.message);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deviceApi.remove(deleteTarget);
      setDeleteTarget(null);
      await refreshDevices();
      pushToast('success', 'Đã xóa thiết bị');
    } catch {
      pushToast('error', 'Không thể xóa thiết bị');
    }
  };

  const ns = systemHealth?.mqttNamespace ?? 'sf-lab31-9f4k2m';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Quản lý Thiết bị IoT</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Danh sách node ESP32, topic MQTT HiveMQ và nhật ký Online/Offline
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowCreate(!showCreate)}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Thêm thiết bị
          </button>
        )}
      </div>

      {showCreate && isAdmin && (
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-4">
          <select
            value={farmId}
            onChange={(e) => setFarmId(Number(e.target.value))}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            {farms.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
          <input
            required
            placeholder="Mã thiết bị (vd: esp32-farm-02)"
            value={deviceCode}
            onChange={(e) => setDeviceCode(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            required
            placeholder="Tên thiết bị"
            value={deviceName}
            onChange={(e) => setDeviceName(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <button type="submit" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">
            Lưu thiết bị
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {devices.map((d) => (
          <div key={d.id} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
                  <Cpu className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900 dark:text-white">{d.deviceName}</h3>
                  <p className="text-xs text-slate-500">
                    Code: <code>{d.deviceCode}</code> • Nông trại: {d.farmName}
                  </p>
                </div>
              </div>
              <StatusBadge variant={d.status === 'ONLINE' ? 'success' : 'danger'} label={d.status} pulse={d.status === 'ONLINE'} />
            </div>

            <div className="mt-4 space-y-1 rounded-lg bg-slate-50 p-3 text-xs font-mono text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
              <p>Telemetry: smartfarm/{ns}/{d.deviceCode}/telemetry</p>
              <p>RPC Req: smartfarm/{ns}/{d.deviceCode}/rpc/request/&#123;id&#125;</p>
              <p>Status: smartfarm/{ns}/{d.deviceCode}/status</p>
            </div>

            <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
              <span>Last seen: {formatDateTime(d.lastSeenAt)}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => loadEvents(d.id)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  Sự kiện
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(d.id)}
                    className="rounded-lg border border-rose-200 px-2.5 py-1 text-rose-600 hover:bg-rose-50 dark:border-rose-900"
                    aria-label="Xóa thiết bị"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {activeEventDeviceId && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-base font-semibold">Sự kiện kết nối thiết bị #{activeEventDeviceId}</h2>
          {events.length === 0 ? (
            <p className="text-sm text-slate-500">Chưa có sự kiện nào được ghi nhận.</p>
          ) : (
            <div className="space-y-2">
              {events.map((ev) => (
                <div key={ev.id} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-xs dark:border-slate-800">
                  <div>
                    <span className="font-semibold">{ev.eventType}</span> — {ev.details}
                  </div>
                  <span className="text-slate-400">{formatDateTime(ev.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Xóa thiết bị?"
        description="Toàn bộ dữ liệu Telemetry, cảnh báo và lịch sử lệnh của thiết bị này sẽ bị xóa."
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
