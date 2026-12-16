import { useState } from 'react';
import { AlertTriangle, Droplets, Power, ShieldCheck, Sprout, StopCircle, Waves } from 'lucide-react';
import { AxiosError } from 'axios';
import { commandApi } from '../api/services';
import { OfflineBanner } from '../components/OfflineBanner';
import { StatusBadge } from '../components/StatusBadge';
import { useAuthStore } from '../store/authStore';
import { useFarmStore } from '../store/farmStore';
import { useToastStore } from '../store/toastStore';
import { formatMetric } from '../utils/format';

export function IrrigationPage() {
  const canControl = useAuthStore((s) => s.canControl());
  const pushToast = useToastStore((s) => s.push);
  const { devices, selectedDeviceId, latestByDevice, upsertCommand } = useFarmStore();

  const device = devices.find((d) => d.id === selectedDeviceId);
  const latest = selectedDeviceId ? latestByDevice[selectedDeviceId] : null;
  const state = device?.actuatorState;

  const isOnline = device?.status === 'ONLINE';
  const autoMode = latest?.autoMode ?? state?.autoMode ?? true;
  const waterValid = latest?.waterValid ?? state?.waterValid ?? false;
  const waterLocked = latest?.waterLocked ?? state?.waterLocked ?? true;
  const pumpTimeout = latest?.pumpTimeout ?? state?.pumpTimeout ?? false;
  const waterLevel = latest?.waterLevel ?? state?.waterLevel ?? null;
  const pumpOn = latest?.pump ?? state?.pumpState ?? false;
  const valveAOn = latest?.valveA ?? state?.valveAState ?? false;
  const valveBOn = latest?.valveB ?? state?.valveBState ?? false;
  const pumpRuntime = latest?.pumpRuntime ?? state?.pumpRuntime ?? 0;

  const [busy, setBusy] = useState(false);

  const blockReasons: string[] = [];
  if (!isOnline) blockReasons.push('ESP32 đang OFFLINE');
  if (autoMode) blockReasons.push('Đang ở chế độ AUTO (cần chuyển sang MANUAL để tưới tay)');
  if (!waterValid) blockReasons.push('Cảm biến mực nước HC-SR04 đang lỗi');
  if (waterLocked) blockReasons.push('Mực nước bể chứa thấp (<15% hoặc chưa phục hồi >=20%)');
  if (pumpTimeout) blockReasons.push('Máy bơm bị khóa do chạy quá giới hạn 60 giây');

  const canIrrigateManually = canControl && blockReasons.length === 0;

  const sendIrrigationCmd = async (method: string, params: boolean) => {
    if (!selectedDeviceId) return;
    setBusy(true);
    try {
      const cmd = await commandApi.send(selectedDeviceId, method, params);
      upsertCommand(cmd);
      pushToast('info', `Đã gửi lệnh ${method}`, 'Đang chờ phản hồi xác nhận từ ESP32...');
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      pushToast('error', `Lỗi gửi lệnh ${method}`, axiosErr.response?.data?.message ?? 'Thất bại');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Quản lý Tưới tiêu Thông minh</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Sơ đồ thủy lực thực tế: Bể chứa → Máy bơm (GPIO 26) → Van A (GPIO 27) & Van B (GPIO 25)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge variant={autoMode ? 'info' : 'warning'} label={autoMode ? 'Chế độ AUTO' : 'Chế độ MANUAL'} />
          {canControl && isOnline && (
            <button
              type="button"
              disabled={busy}
              onClick={() => sendIrrigationCmd('setAutoMode', !autoMode)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {autoMode ? 'Chuyển MANUAL' : 'Chuyển AUTO'}
            </button>
          )}
        </div>
      </div>

      <OfflineBanner device={device} />

      {blockReasons.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/40">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                Lý do chưa thể kích hoạt tưới thủ công:
              </h3>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-amber-800 dark:text-amber-300">
                {blockReasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Farm Hydraulic Topology */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
        {/* Water Tank */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">Bể chứa nước</span>
            <Waves className="h-5 w-5 text-sky-500" />
          </div>
          <div className="mt-4">
            <div className="h-28 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
              <div
                className={`flex h-full items-end transition-all duration-500`}
              >
                <div
                  style={{ height: `${Math.max(0, Math.min(100, waterLevel ?? 0))}%` }}
                  className={`w-full transition-all duration-500 ${
                    waterLocked ? 'bg-rose-500/80' : 'bg-sky-500/80'
                  }`}
                />
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between text-sm">
              <span className="text-slate-500">Mực nước:</span>
              <span className="font-bold text-slate-900 dark:text-white">{formatMetric(waterLevel, '%', 0)}</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Ngưỡng khóa: &lt;15% • Mở lại: &ge;20%
            </p>
          </div>
        </div>

        {/* Pump & Protection */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">Máy bơm & Bảo vệ</span>
            <Power className={`h-5 w-5 ${pumpOn ? 'text-emerald-600' : 'text-slate-400'}`} />
          </div>
          <div className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Trạng thái bơm:</span>
              <StatusBadge variant={pumpOn ? 'success' : 'neutral'} label={pumpOn ? 'ĐANG BƠM' : 'ĐANG DỪNG'} pulse={pumpOn} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Thời gian chạy:</span>
              <span className="font-bold">{pumpRuntime}s / 60s</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Khóa cạn nước:</span>
              <StatusBadge variant={waterLocked ? 'danger' : 'success'} label={waterLocked ? 'ĐÃ KHÓA' : 'AN TOÀN'} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Quá giờ bơm (60s):</span>
              <StatusBadge variant={pumpTimeout ? 'danger' : 'success'} label={pumpTimeout ? 'TIMEOUT' : 'BÌNH THƯỜNG'} />
            </div>
            <div className="flex items-center gap-1.5 pt-1 text-xs text-slate-400">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              <span>Trễ mở van 500ms trước khi chạy bơm</span>
            </div>
          </div>
        </div>

        {/* Zone A */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">Khu vực A</span>
            <Sprout className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="mt-4 text-3xl font-bold text-slate-900 dark:text-white">
            {formatMetric(latest?.soilA ?? state?.soilA, '%', 0)}
          </p>
          <p className="text-xs text-slate-500">Độ ẩm đất hiện tại (Ngưỡng: {latest?.soilOn ?? 30}% – {latest?.soilOff ?? 60}%)</p>
          <div className="mt-4 flex items-center justify-between">
            <span className="text-sm text-slate-500">Van điện từ A:</span>
            <StatusBadge variant={valveAOn ? 'success' : 'neutral'} label={valveAOn ? 'ĐANG MỞ' : 'ĐANG ĐÓNG'} />
          </div>
          <button
            type="button"
            disabled={!canIrrigateManually || busy}
            onClick={() => sendIrrigationCmd('irrigateA', true)}
            className="mt-4 w-full rounded-xl bg-emerald-600 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Tưới Khu vực A
          </button>
        </div>

        {/* Zone B */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">Khu vực B</span>
            <Sprout className="h-5 w-5 text-sky-600" />
          </div>
          <p className="mt-4 text-3xl font-bold text-slate-900 dark:text-white">
            {formatMetric(latest?.soilB ?? state?.soilB, '%', 0)}
          </p>
          <p className="text-xs text-slate-500">Độ ẩm đất hiện tại (Ngưỡng: {latest?.soilOn ?? 30}% – {latest?.soilOff ?? 60}%)</p>
          <div className="mt-4 flex items-center justify-between">
            <span className="text-sm text-slate-500">Van điện từ B:</span>
            <StatusBadge variant={valveBOn ? 'success' : 'neutral'} label={valveBOn ? 'ĐANG MỞ' : 'ĐANG ĐÓNG'} />
          </div>
          <button
            type="button"
            disabled={!canIrrigateManually || busy}
            onClick={() => sendIrrigationCmd('irrigateB', true)}
            className="mt-4 w-full rounded-xl bg-sky-600 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Tưới Khu vực B
          </button>
        </div>
      </div>

      {/* Combined Actions */}
      <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          disabled={!canIrrigateManually || busy}
          onClick={() => sendIrrigationCmd('irrigateBoth', true)}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Droplets className="h-4 w-4" />
          Tưới đồng thời Khu A & B
        </button>

        <button
          type="button"
          disabled={!canControl || !isOnline || busy}
          onClick={() => sendIrrigationCmd('stopWater', true)}
          className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <StopCircle className="h-4 w-4" />
          Dừng tưới ngay lập tức
        </button>
      </div>
    </div>
  );
}
