import { useEffect, useState } from 'react';
import { AlertTriangle, Droplets, Power, Sprout, StopCircle, Waves } from 'lucide-react';
import { AxiosError } from 'axios';
import { commandApi } from '../api/services';
import { IrrigationHistory } from '../components/IrrigationHistory';
import { OfflineBanner } from '../components/OfflineBanner';
import { StatusBadge } from '../components/StatusBadge';
import { useAuthStore } from '../store/authStore';
import { useFarmStore } from '../store/farmStore';
import { useToastStore } from '../store/toastStore';
import { COMMAND_METHOD_LABELS, formatDateTime, formatMetric } from '../utils/format';

const ZONE_NAMES = { A: 'Xà lách', B: 'Cải xanh' };
const card = 'rounded-2xl border p-5';
const whiteCard = `${card} border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900`;
const button = 'min-h-11 rounded-lg px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50';
const outline = `${button} border border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800`;
const primary = `${button} bg-emerald-700 text-white hover:bg-emerald-800`;

export function IrrigationPage() {
  const canControl = useAuthStore((s) => s.canControl());
  const pushToast = useToastStore((s) => s.push);
  const { devices, selectedDeviceId, latestByDevice, wsConnected, upsertCommand } = useFarmStore();
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const device = devices.find((item) => item.id === selectedDeviceId);
  const latest = selectedDeviceId ? latestByDevice[selectedDeviceId] : null;
  const isOnline = device?.status === 'ONLINE';
  const current = isOnline && wsConnected && latest && now - Date.parse(latest.recordedAt) <= 10000 ? latest : null;

  const blockReasons: string[] = [];
  if (!current) {
    blockReasons.push('Đang chờ dữ liệu mới từ ESP32.');
  } else {
    if (current.autoMode) blockReasons.push('Chuyển sang MANUAL để tưới thủ công.');
    if (!current.waterValid) blockReasons.push('Cảm biến mực nước HC-SR04 đang lỗi.');
    else if (current.waterLocked) blockReasons.push('Bơm bị khóa do cạn nước. Mực nước cần phục hồi đến 20%.');
    if (current.pumpTimeout) blockReasons.push('Bơm đang bị khóa do chạm giới hạn 60 giây.');
  }
  const canStart = canControl && blockReasons.length === 0 && !busy;

  async function sendCommand(method: string, params = true) {
    if (!device) return;
    const label = COMMAND_METHOD_LABELS[method] ?? method;
    setBusy(true);
    try {
      const command = await commandApi.send(device.id, method, params);
      upsertCommand(command);
      pushToast('info', label, 'Đã gửi lệnh, đang chờ ESP32 xác nhận.');
    } catch (error) {
      const request = error as AxiosError<{ message?: string }>;
      pushToast('error', label, request.response?.data?.message ?? 'Gửi lệnh thất bại.');
    } finally {
      setBusy(false);
    }
  }

  if (!device) {
    return (
      <div className="space-y-3">
        <h1 className="text-2xl font-bold">Vườn rau hai luống</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Chọn một thiết bị để xem trạng thái tưới.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Vườn rau hai luống</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{device.farmName} · {device.deviceName}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            variant={current ? (current.autoMode ? 'info' : 'warning') : 'neutral'}
            label={current ? (current.autoMode ? 'AUTO' : 'MANUAL') : 'Chờ dữ liệu'}
          />
          {canControl && current && (
            <button type="button" className={outline} disabled={busy} onClick={() => void sendCommand('setAutoMode', !current.autoMode)}>
              Chuyển sang {current.autoMode ? 'MANUAL' : 'AUTO'}
            </button>
          )}
        </div>
      </header>

      <OfflineBanner device={device} />
      {!current && latest && isOnline && (
        <p className="text-sm text-slate-500 dark:text-slate-400">Mẫu telemetry gần nhất lúc {formatDateTime(latest.recordedAt)}.</p>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <section className={`${card} border-sky-200 bg-sky-50 dark:border-sky-950 dark:bg-sky-950/30 md:col-span-2 xl:col-span-1 xl:col-start-2 xl:row-start-1`}>
          <h2 className="text-base font-semibold">Bể nước và bơm dùng chung</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2"><Waves aria-hidden="true" className="h-4 w-4 text-sky-600 dark:text-sky-400" /> Mực nước</dt>
              <dd className="font-semibold tabular-nums">{formatMetric(current?.waterValid ? current.waterLevel : null, '%', 0)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2"><Power aria-hidden="true" className="h-4 w-4 text-sky-600 dark:text-sky-400" /> Máy bơm</dt>
              <dd>
                <StatusBadge variant={current?.pump ? 'success' : 'neutral'}
                  label={current ? (current.pump ? 'Đang chạy' : 'Đã dừng') : 'Chưa rõ'} />
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Thời gian chạy</dt>
              <dd className="font-semibold tabular-nums">{current ? `${current.pumpRuntime} / 60 giây` : '—'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Bảo vệ bơm</dt>
              <dd>
                <StatusBadge
                  variant={current ? (current.waterLocked || !current.waterValid || current.pumpTimeout ? 'danger' : 'success') : 'neutral'}
                  label={current ? (current.waterLocked || !current.waterValid || current.pumpTimeout ? 'Đang khóa' : 'Sẵn sàng') : 'Chưa rõ'}
                />
              </dd>
            </div>
          </dl>
          <p className="mt-4 border-t border-sky-200 pt-3 text-xs text-slate-600 dark:border-sky-900 dark:text-slate-300">
            Khóa khi mực nước dưới 15%, mở lại từ 20%. ESP32 đợi van mở 500 ms trước khi bật bơm.
          </p>
        </section>

        {(['A', 'B'] as const).map((zone) => {
          const moisture = zone === 'A' ? current?.soilA : current?.soilB;
          const valveOpen = zone === 'A' ? current?.valveA : current?.valveB;
          const watering = current?.pump && valveOpen;
          return (
            <section
              key={zone}
              className={`${whiteCard} flex flex-col ${zone === 'A' ? 'xl:col-start-1' : 'xl:col-start-3'} xl:row-start-1`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <Sprout aria-hidden="true" className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  Luống {zone} · {ZONE_NAMES[zone]}
                </h2>
                <StatusBadge variant={watering ? 'success' : valveOpen ? 'info' : 'neutral'}
                  label={watering ? 'Đang tưới' : valveOpen ? 'Van mở, bơm dừng' : current ? 'Chưa tưới' : 'Chưa rõ'} />
              </div>
              <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">Độ ẩm đất</p>
              <p className="mt-1 text-3xl font-bold tabular-nums">{formatMetric(moisture, '%', 0)}</p>
              <div aria-hidden="true" className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                {moisture != null && <div className="h-full rounded-full bg-emerald-600" style={{ width: `${moisture}%` }} />}
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Bật tưới {formatMetric(current?.soilOn, '%', 0)} · Dừng tưới {formatMetric(current?.soilOff, '%', 0)}
              </p>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 py-3 text-sm dark:border-slate-800">
                <span>Van {zone}</span>
                <StatusBadge variant={valveOpen ? 'info' : 'neutral'} label={current ? (valveOpen ? 'Mở' : 'Đóng') : 'Chưa rõ'} />
              </div>
              {canControl && (
                <button type="button" className={`${primary} mt-auto w-full`} disabled={!canStart} onClick={() => void sendCommand(`irrigate${zone}`)}>
                  Tưới luống {zone}
                </button>
              )}
            </section>
          );
        })}
      </div>

      {canControl && (
        <section aria-label="Điều khiển tưới" className={`${whiteCard} flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between`}>
          {blockReasons.length > 0 && (
            <div className="flex items-start gap-2 text-sm text-amber-800 dark:text-amber-300">
              <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              <ul>{blockReasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
            </div>
          )}
          <div className="flex w-full flex-col gap-2 sm:ml-auto sm:w-auto sm:flex-row">
            <button type="button" className={`${outline} inline-flex items-center justify-center gap-2`} disabled={!canStart} onClick={() => void sendCommand('irrigateBoth')}>
              <Droplets aria-hidden="true" className="h-4 w-4" /> Tưới cả hai luống
            </button>
            <button type="button" className={`${button} inline-flex items-center justify-center gap-2 bg-rose-700 text-white hover:bg-rose-800`}
              disabled={!isOnline || busy} onClick={() => void sendCommand('stopWater')}>
              <StopCircle aria-hidden="true" className="h-4 w-4" /> Dừng tưới ngay
            </button>
          </div>
        </section>
      )}

      <IrrigationHistory key={device.id} deviceId={device.id} zoneNames={ZONE_NAMES} />
    </div>
  );
}
