import { useEffect, useState } from 'react';
import { Lock, Save, Sliders } from 'lucide-react';
import { AxiosError } from 'axios';
import { commandApi, farmApi } from '../api/services';
import { OfflineBanner } from '../components/OfflineBanner';
import { StatusBadge } from '../components/StatusBadge';
import { useAuthStore } from '../store/authStore';
import { useFarmStore } from '../store/farmStore';
import { useToastStore } from '../store/toastStore';
import { validateHysteresisThresholds } from '../utils/validation';

export function AutomationPage() {
  const canControl = useAuthStore((s) => s.canControl());
  const pushToast = useToastStore((s) => s.push);
  const { devices, selectedDeviceId, latestByDevice, upsertCommand } = useFarmStore();

  const device = devices.find((d) => d.id === selectedDeviceId);
  const latest = selectedDeviceId ? latestByDevice[selectedDeviceId] : null;
  const isOnline = device?.status === 'ONLINE';
  const autoMode = latest?.autoMode ?? device?.actuatorState?.autoMode ?? true;

  const [soilOn, setSoilOn] = useState(30);
  const [soilOff, setSoilOff] = useState(60);
  const [tempOn, setTempOn] = useState(35);
  const [tempOff, setTempOff] = useState(32);
  const [lightOn, setLightOn] = useState(30);
  const [lightOff, setLightOff] = useState(40);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!device) return;
    farmApi
      .getConfig(device.farmId)
      .then((cfg) => {
        setSoilOn(latest?.soilOn ?? cfg.soilOn);
        setSoilOff(latest?.soilOff ?? cfg.soilOff);
        setTempOn(latest?.tempOn ?? cfg.tempOn);
        setTempOff(latest?.tempOff ?? cfg.tempOff);
        setLightOn(latest?.lightOn ?? cfg.lightOn);
        setLightOff(latest?.lightOff ?? cfg.lightOff);
      })
      .catch(() => {});
  }, [device?.farmId, latest?.soilOn, latest?.soilOff, latest?.tempOn, latest?.tempOff, latest?.lightOn, latest?.lightOff]);

  const sendThresholdSequence = async () => {
    if (!selectedDeviceId || !canControl || !isOnline) return;
    const validation = validateHysteresisThresholds({
      soilOn: Number(soilOn),
      soilOff: Number(soilOff),
      tempOn: Number(tempOn),
      tempOff: Number(tempOff),
      lightOn: Number(lightOn),
      lightOff: Number(lightOff),
    });
    setErrors(validation.errors);
    if (!validation.valid) {
      pushToast('error', 'Ngưỡng Hysteresis không hợp lệ', 'Vui lòng kiểm tra các trường được đánh dấu đỏ.');
      return;
    }

    setSaving(true);
    try {
      // Order matters if narrowing/widening bounds on ESP32: send Off bound up or On bound down safely
      const currentSoilOff = latest?.soilOff ?? 60;
      const soilPair: [string, number][] =
        soilOn >= currentSoilOff
          ? [['setSoilOff', soilOff], ['setSoilOn', soilOn]]
          : [['setSoilOn', soilOn], ['setSoilOff', soilOff]];

      const currentTempOn = latest?.tempOn ?? 35;
      const tempPair: [string, number][] =
        tempOff >= currentTempOn
          ? [['setTempOn', tempOn], ['setTempOff', tempOff]]
          : [['setTempOff', tempOff], ['setTempOn', tempOn]];

      const currentLightOff = latest?.lightOff ?? 40;
      const lightPair: [string, number][] =
        lightOn >= currentLightOff
          ? [['setLightOff', lightOff], ['setLightOn', lightOn]]
          : [['setLightOn', lightOn], ['setLightOff', lightOff]];

      for (const [method, val] of [...soilPair, ...tempPair, ...lightPair]) {
        const cmd = await commandApi.send(selectedDeviceId, method, val);
        upsertCommand(cmd);
      }

      pushToast(
        'info',
        'Đã gửi cấu hình ngưỡng qua HiveMQ',
        'Cấu hình chỉ có hiệu lực sau khi ESP32 phản hồi SUCCESS và cập nhật Telemetry.'
      );
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      pushToast('error', 'Gửi cấu hình thất bại', axiosErr.response?.data?.message ?? 'Lỗi hệ thống');
    } finally {
      setSaving(false);
    }
  };

  const toggleAutoMode = async () => {
    if (!selectedDeviceId || !canControl || !isOnline) return;
    setSaving(true);
    try {
      const cmd = await commandApi.send(selectedDeviceId, 'setAutoMode', !autoMode);
      upsertCommand(cmd);
      pushToast('info', 'Đã gửi yêu cầu đổi chế độ', 'Đang chờ ESP32 xác nhận...');
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      pushToast('error', 'Lỗi đổi chế độ', axiosErr.response?.data?.message ?? 'Thất bại');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Điều khiển Tự động (Hysteresis)</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Cấu hình vùng trễ chống đóng/ngắt Relay liên tục. ESP32 tự thực thi ngay cả khi mất Internet.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge variant={autoMode ? 'success' : 'warning'} label={autoMode ? 'AUTO ĐANG BẬT' : 'ĐANG MANUAL'} />
          <button
            type="button"
            disabled={!canControl || !isOnline || saving}
            onClick={toggleAutoMode}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {autoMode ? 'Chuyển sang MANUAL' : 'Bật chế độ AUTO'}
          </button>
        </div>
      </div>

      <OfflineBanner device={device} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Soil Hysteresis */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center gap-2">
            <Sliders className="h-5 w-5 text-emerald-600" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Tưới tự động (Độ ẩm đất %)</h2>
          </div>
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Ngưỡng bật tưới (soilOn &lt; soilOff)
              </label>
              <input
                type="number"
                value={soilOn}
                onChange={(e) => setSoilOn(Number(e.target.value))}
                disabled={!canControl}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              {errors.soilOn && <p className="mt-1 text-xs text-rose-500">{errors.soilOn}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Ngưỡng dừng tưới (soilOff &le; 100%)
              </label>
              <input
                type="number"
                value={soilOff}
                onChange={(e) => setSoilOff(Number(e.target.value))}
                disabled={!canControl}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              {errors.soilOff && <p className="mt-1 text-xs text-rose-500">{errors.soilOff}</p>}
            </div>
            <p className="text-xs text-slate-400">Giá trị thực tế trên ESP32: {latest?.soilOn ?? '—'}% – {latest?.soilOff ?? '—'}%</p>
          </div>
        </div>

        {/* Temperature Hysteresis */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center gap-2">
            <Sliders className="h-5 w-5 text-amber-500" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Quạt thông gió (Nhiệt độ °C)</h2>
          </div>
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Ngưỡng bật quạt (tempOn &le; 60°C)
              </label>
              <input
                type="number"
                step="0.5"
                value={tempOn}
                onChange={(e) => setTempOn(Number(e.target.value))}
                disabled={!canControl}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              {errors.tempOn && <p className="mt-1 text-xs text-rose-500">{errors.tempOn}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Ngưỡng tắt quạt (tempOff &lt; tempOn)
              </label>
              <input
                type="number"
                step="0.5"
                value={tempOff}
                onChange={(e) => setTempOff(Number(e.target.value))}
                disabled={!canControl}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              {errors.tempOff && <p className="mt-1 text-xs text-rose-500">{errors.tempOff}</p>}
            </div>
            <p className="text-xs text-slate-400">Giá trị thực tế trên ESP32: {latest?.tempOff ?? '—'}°C – {latest?.tempOn ?? '—'}°C</p>
          </div>
        </div>

        {/* Light Hysteresis */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center gap-2">
            <Sliders className="h-5 w-5 text-yellow-500" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Đèn quang hợp (Ánh sáng %)</h2>
          </div>
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Ngưỡng bật đèn (lightOn &lt; lightOff)
              </label>
              <input
                type="number"
                value={lightOn}
                onChange={(e) => setLightOn(Number(e.target.value))}
                disabled={!canControl}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              {errors.lightOn && <p className="mt-1 text-xs text-rose-500">{errors.lightOn}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Ngưỡng tắt đèn (lightOff &le; 100%)
              </label>
              <input
                type="number"
                value={lightOff}
                onChange={(e) => setLightOff(Number(e.target.value))}
                disabled={!canControl}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              {errors.lightOff && <p className="mt-1 text-xs text-rose-500">{errors.lightOff}</p>}
            </div>
            <p className="text-xs text-slate-400">Giá trị thực tế trên ESP32: {latest?.lightOn ?? '—'}% – {latest?.lightOff ?? '—'}%</p>
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={!canControl || !isOnline || saving}
          onClick={sendThresholdSequence}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Đang gửi tới ESP32...' : 'Áp dụng ngưỡng qua HiveMQ'}
        </button>
      </div>

      {/* Immutable Safety Constants */}
      <div className="rounded-xl border border-slate-200 bg-slate-100/70 p-5 dark:border-slate-800 dark:bg-slate-900/70">
        <div className="mb-3 flex items-center gap-2">
          <Lock className="h-4 w-4 text-slate-600 dark:text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Giới hạn An toàn Phần cứng (Cố định trong Firmware, không thể ghi đè từ xa)
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-3 text-xs text-slate-600 dark:text-slate-300 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg bg-white p-3 dark:bg-slate-800">Khóa cạn nước: <strong>&lt; 15% (WATER_MIN)</strong></div>
          <div className="rounded-lg bg-white p-3 dark:bg-slate-800">Mở khóa mực nước: <strong>&ge; 20% (WATER_RECOVER)</strong></div>
          <div className="rounded-lg bg-white p-3 dark:bg-slate-800">Chạy bơm tối đa: <strong>60 giây (MAX_PUMP_RUNTIME)</strong></div>
          <div className="rounded-lg bg-white p-3 dark:bg-slate-800">Trễ mở van: <strong>500 ms (VALVE_OPEN_DELAY)</strong></div>
        </div>
      </div>
    </div>
  );
}
