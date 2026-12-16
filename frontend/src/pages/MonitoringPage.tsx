import { Radio, ShieldAlert, Thermometer, Wifi } from 'lucide-react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { EmptyState } from '../components/EmptyState';
import { OfflineBanner } from '../components/OfflineBanner';
import { StatusBadge } from '../components/StatusBadge';
import { useFarmStore } from '../store/farmStore';
import { formatDateTime, formatMetric, formatShortTime } from '../utils/format';

export function MonitoringPage() {
  const { devices, selectedDeviceId, latestByDevice, trendByDevice } = useFarmStore();
  const device = devices.find((d) => d.id === selectedDeviceId);
  const latest = selectedDeviceId ? latestByDevice[selectedDeviceId] : null;
  const trend = (selectedDeviceId ? trendByDevice[selectedDeviceId] : []) ?? [];

  const chartData = trend.map((t) => ({
    time: formatShortTime(t.recordedAt),
    temperature: t.temperature,
    humidity: t.humidity,
    light: t.lightLevel,
    waterLevel: t.waterLevel,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Giám sát Cảm biến Chi tiết</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Theo dõi tính hợp lệ cảm biến (dhtValid, waterValid), RSSI Wi-Fi và xu hướng thời gian thực
        </p>
      </div>

      <OfflineBanner device={device} />

      {!latest ? (
        <EmptyState
          icon={<Radio className="h-6 w-6 text-emerald-600" />}
          title="Chưa nhận được gói Telemetry nào"
          description="Khi ESP32 gửi bản tin JSON lên topic telemetry của HiveMQ, dữ liệu cảm biến chi tiết sẽ hiển thị tại đây."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900 dark:text-white">DHT22 (GPIO 15)</span>
                <StatusBadge variant={latest.dhtValid ? 'success' : 'danger'} label={latest.dhtValid ? 'Hợp lệ' : 'Lỗi NaN'} />
              </div>
              <div className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Nhiệt độ:</span>
                  <span className="font-bold">{formatMetric(latest.temperature, '°C', 1)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Độ ẩm không khí:</span>
                  <span className="font-bold">{formatMetric(latest.humidity, '%', 1)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-400">
                  <span>Ngưỡng quạt (Bật/Tắt):</span>
                  <span>{latest.tempOn ?? 35}°C / {latest.tempOff ?? 32}°C</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900 dark:text-white">Siêu âm HC-SR04 (18/19)</span>
                <StatusBadge variant={latest.waterValid ? 'success' : 'danger'} label={latest.waterValid ? 'Hợp lệ' : 'Mất tín hiệu'} />
              </div>
              <div className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Mực nước bể:</span>
                  <span className="font-bold">{formatMetric(latest.waterLevel, '%', 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Khoảng cách đo:</span>
                  <span className="font-bold">{formatMetric(latest.waterDistance, 'cm', 1)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">Khóa cạn nước (&lt;15%):</span>
                  <span className={latest.waterLocked ? 'font-semibold text-rose-500' : 'text-emerald-600'}>
                    {latest.waterLocked ? 'ĐANG KHÓA' : 'Bình thường'}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900 dark:text-white">ADC1 & Kết nối Mạng</span>
                <Wifi className="h-4 w-4 text-emerald-500" />
              </div>
              <div className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Độ ẩm đất A / B:</span>
                  <span className="font-bold">{formatMetric(latest.soilA, '%', 0)} / {formatMetric(latest.soilB, '%', 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Ánh sáng (LDR):</span>
                  <span className="font-bold">{formatMetric(latest.lightLevel, '%', 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Wi-Fi RSSI:</span>
                  <span className="font-bold">{latest.wifiRSSI != null ? `${latest.wifiRSSI} dBm` : '—'}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Thermometer className="h-5 w-5 text-emerald-600" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Biểu đồ tổng hợp Realtime (30 mẫu gần nhất)
                </h2>
              </div>
              <span className="text-xs text-slate-400">Cập nhật: {formatDateTime(latest.recordedAt)}</span>
            </div>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis dataKey="time" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="temperature" name="Nhiệt độ (°C)" stroke="#f59e0b" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="humidity" name="Độ ẩm KK (%)" stroke="#06b6d4" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="light" name="Ánh sáng (%)" stroke="#eab308" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="waterLevel" name="Mực nước (%)" stroke="#2563eb" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {latest.alarmActive && (
            <div className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
              <ShieldAlert className="h-5 w-5 shrink-0 text-rose-600" />
              <span>
                Cờ <strong>alarmActive = true</strong> trên ESP32! Kiểm tra mực nước, cảm biến DHT22/HC-SR04 hoặc trạng thái quá giờ bơm.
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
