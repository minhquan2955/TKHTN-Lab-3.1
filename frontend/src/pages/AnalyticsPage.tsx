import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { telemetryApi } from '../api/services';
import { EmptyState } from '../components/EmptyState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { useFarmStore } from '../store/farmStore';
import { useToastStore } from '../store/toastStore';
import type { TelemetryResponse, TelemetryStatisticsResponse } from '../types';
import { formatDateTime, formatShortTime } from '../utils/format';

type PresetRange = '1h' | '24h' | '7d' | '30d' | 'custom';

export function AnalyticsPage() {
  const selectedDeviceId = useFarmStore((s) => s.selectedDeviceId);
  const pushToast = useToastStore((s) => s.push);

  const [preset, setPreset] = useState<PresetRange>('24h');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<TelemetryResponse[]>([]);
  const [stats, setStats] = useState<TelemetryStatisticsResponse | null>(null);

  const resolveRange = (): { from: string; to: string } => {
    if (preset === 'custom' && customFrom && customTo) {
      return { from: new Date(customFrom).toISOString(), to: new Date(customTo).toISOString() };
    }
    const now = new Date();
    const hours = preset === '1h' ? 1 : preset === '24h' ? 24 : preset === '7d' ? 24 * 7 : 24 * 30;
    const from = new Date(now.getTime() - hours * 3600 * 1000);
    return { from: from.toISOString(), to: now.toISOString() };
  };

  const loadData = async () => {
    if (!selectedDeviceId) return;
    setLoading(true);
    try {
      const { from, to } = resolveRange();
      const [histPage, statsResp] = await Promise.all([
        telemetryApi.getHistory(selectedDeviceId, from, to, 0, 200),
        telemetryApi.getStatistics(selectedDeviceId, from, to),
      ]);
      setHistory([...histPage.content].reverse());
      setStats(statsResp);
    } catch {
      pushToast('error', 'Không thể tải dữ liệu phân tích');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedDeviceId, preset]);

  const handleExportCsv = async () => {
    if (!selectedDeviceId) return;
    try {
      const { from, to } = resolveRange();
      const blob = await telemetryApi.exportCsvBlob(selectedDeviceId, from, to);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `smartfarm-telemetry-${selectedDeviceId}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      pushToast('error', 'Xuất file CSV thất bại');
    }
  };

  const chartData = history.map((h) => ({
    time: formatShortTime(h.recordedAt),
    temperature: h.temperature,
    humidity: h.humidity,
    soilA: h.soilA,
    soilB: h.soilB,
    light: h.lightLevel,
    waterLevel: h.waterLevel,
    pumpRuntime: h.pumpRuntime,
  }));

  const metricCards = stats
    ? [
        { label: 'Nhiệt độ (°C)', m: stats.temperature },
        { label: 'Độ ẩm KK (%)', m: stats.humidity },
        { label: 'Độ ẩm đất A (%)', m: stats.soilA },
        { label: 'Độ ẩm đất B (%)', m: stats.soilB },
        { label: 'Ánh sáng (%)', m: stats.light },
        { label: 'Mực nước (%)', m: stats.waterLevel },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Phân tích Dữ liệu Lịch sử</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Thống kê Min / Max / Trung bình từ dữ liệu thật trong MySQL (không nội suy lưu lượng nước khi không có cảm biến lưu lượng)
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={!selectedDeviceId}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          Xuất CSV
        </button>
      </div>

      {/* Range Filters */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        {(['1h', '24h', '7d', '30d', 'custom'] as PresetRange[]).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setPreset(r)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              preset === r
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {r === '1h' ? '1 giờ' : r === '24h' ? '24 giờ' : r === '7d' ? '7 ngày' : r === '30d' ? '30 ngày' : 'Tùy chọn'}
          </button>
        ))}

        {preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 pl-2">
            <input
              type="datetime-local"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="rounded-lg border border-slate-300 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <span className="text-xs">đến</span>
            <input
              type="datetime-local"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="rounded-lg border border-slate-300 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="button"
              onClick={loadData}
              className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white"
            >
              Lọc
            </button>
          </div>
        )}

        {stats && (
          <span className="ml-auto text-xs text-slate-500">
            Tổng bản ghi: <strong>{stats.recordCount}</strong> • Thời gian bơm tối đa ghi nhận:{' '}
            <strong>{stats.maxPumpRuntime ?? 0}s</strong> • Cập nhật: {formatDateTime(stats.to)}
          </span>
        )}
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : history.length === 0 ? (
        <EmptyState
          title="Chưa có dữ liệu lịch sử trong khoảng thời gian này"
          description="Hãy đảm bảo thiết bị ESP32 đã gửi Telemetry lên HiveMQ và Backend đang lưu trữ vào MySQL."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {metricCards.map((c) => (
              <div key={c.label} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-semibold uppercase text-slate-500">{c.label}</p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800">
                    <p className="text-[11px] text-slate-400">Min</p>
                    <p className="text-sm font-bold">{c.m.min ?? '—'}</p>
                  </div>
                  <div className="rounded-lg bg-emerald-50 p-2 dark:bg-emerald-950/40">
                    <p className="text-[11px] text-emerald-600">TB</p>
                    <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300">{c.m.avg ?? '—'}</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800">
                    <p className="text-[11px] text-slate-400">Max</p>
                    <p className="text-sm font-bold">{c.m.max ?? '—'}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-sm font-semibold">Nhiệt độ & Độ ẩm không khí</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="time" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="temperature" name="Nhiệt độ (°C)" stroke="#f59e0b" dot={false} />
                    <Line type="monotone" dataKey="humidity" name="Độ ẩm KK (%)" stroke="#06b6d4" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-sm font-semibold">Độ ẩm đất A/B, Ánh sáng & Mực nước</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="time" tick={{ fontSize: 10 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="soilA" name="Đất A (%)" stroke="#16a34a" dot={false} />
                    <Line type="monotone" dataKey="soilB" name="Đất B (%)" stroke="#0284c7" dot={false} />
                    <Line type="monotone" dataKey="light" name="Ánh sáng (%)" stroke="#eab308" dot={false} />
                    <Line type="monotone" dataKey="waterLevel" name="Mực nước (%)" stroke="#4f46e5" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
              <h2 className="mb-3 text-sm font-semibold">Thời gian chạy máy bơm theo phiên (giây)</h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="time" tick={{ fontSize: 10 }} />
                    <YAxis domain={[0, 65]} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="pumpRuntime" name="Pump Runtime (s)" stroke="#ef4444" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
