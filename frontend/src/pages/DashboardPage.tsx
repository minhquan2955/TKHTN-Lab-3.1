import {
  Activity,
  CloudRain,
  Droplets,
  Fan,
  Gauge,
  Lightbulb,
  Power,
  Ruler,
  Server,
  Sprout,
  Sun,
  Thermometer,
  Waves,
  Wind,
} from 'lucide-react';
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
import { EmptyState } from '../components/EmptyState';
import { OfflineBanner } from '../components/OfflineBanner';
import { StatCard } from '../components/StatCard';
import { StatusBadge } from '../components/StatusBadge';
import { useFarmStore } from '../store/farmStore';
import { ALARM_TYPE_LABELS, COMMAND_METHOD_LABELS, formatDateTime, formatMetric, formatShortTime } from '../utils/format';

export function DashboardPage() {
  const { devices, selectedDeviceId, latestByDevice, trendByDevice, latestAlarms, recentCommands, systemHealth } =
    useFarmStore();

  const device = devices.find((d) => d.id === selectedDeviceId);
  const latest = selectedDeviceId ? latestByDevice[selectedDeviceId] : null;
  const trend = (selectedDeviceId ? trendByDevice[selectedDeviceId] : []) ?? [];
  const state = device?.actuatorState;

  const isWaitingForDevice = !latest && !state?.updatedAt;
  const chartData = trend.map((t) => ({
    time: formatShortTime(t.recordedAt),
    temperature: t.temperature,
    soilA: t.soilA,
    soilB: t.soilB,
  }));

  const actuators = [
    { key: 'pump', label: 'Máy bơm', on: latest?.pump ?? state?.pumpState ?? false, icon: Power },
    { key: 'valveA', label: 'Van khu A', on: latest?.valveA ?? state?.valveAState ?? false, icon: Droplets },
    { key: 'valveB', label: 'Van khu B', on: latest?.valveB ?? state?.valveBState ?? false, icon: Droplets },
    { key: 'fan', label: 'Quạt gió', on: latest?.fan ?? state?.fanState ?? false, icon: Fan },
    { key: 'lamp', label: 'Đèn quang hợp', on: latest?.lamp ?? state?.lampState ?? false, icon: Lightbulb },
    { key: 'mist', label: 'Phun sương', on: latest?.mist ?? state?.mistState ?? false, icon: CloudRain },
  ];

  const autoMode = latest?.autoMode ?? state?.autoMode;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Tổng quan Nông trại</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Cập nhật gần nhất: {formatDateTime(latest?.recordedAt ?? device?.lastSeenAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            variant={systemHealth?.backendStatus === 'UP' ? 'success' : 'danger'}
            label={`Backend: ${systemHealth?.backendStatus ?? 'Đang kiểm tra'}`}
          />
          <StatusBadge
            variant={systemHealth?.mqttStatus === 'UP' ? 'success' : 'danger'}
            label={`HiveMQ: ${systemHealth?.mqttStatus ?? 'Đang kiểm tra'}`}
          />
          {autoMode !== undefined && (
            <StatusBadge
              variant={autoMode ? 'info' : 'warning'}
              label={autoMode ? 'Chế độ: TỰ ĐỘNG (AUTO)' : 'Chế độ: THỦ CÔNG (MANUAL)'}
            />
          )}
        </div>
      </div>

      <OfflineBanner device={device} />

      {isWaitingForDevice ? (
        <EmptyState
          icon={<Activity className="h-6 w-6 text-emerald-600" />}
          title="Đang chờ dữ liệu thực tế từ thiết bị ESP32"
          description="Hệ thống không tạo số liệu cảm biến giả. Hãy khởi động mô phỏng ESP32 trên Wokwi kết nối tới broker.hivemq.com để xem thông số trực tiếp."
        />
      ) : (
        <>
          {/* 7 Sensor Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Nhiệt độ không khí"
              value={formatMetric(latest?.temperature ?? state?.temperature, '°C', 1)}
              subtitle={latest?.dhtValid === false ? 'Cảm biến DHT22 lỗi' : 'Cảm biến DHT22 (GPIO 15)'}
              accent={latest?.dhtValid === false ? 'red' : 'amber'}
              icon={<Thermometer className="h-5 w-5" />}
            />
            <StatCard
              title="Độ ẩm không khí"
              value={formatMetric(latest?.humidity ?? state?.humidity, '%', 1)}
              subtitle={latest?.dhtValid === false ? 'Cảm biến DHT22 lỗi' : 'Cảm biến DHT22 (GPIO 15)'}
              accent={latest?.dhtValid === false ? 'red' : 'cyan'}
              icon={<Wind className="h-5 w-5" />}
            />
            <StatCard
              title="Độ ẩm đất Khu vực A"
              value={formatMetric(latest?.soilA ?? state?.soilA, '%', 0)}
              subtitle="ADC1 GPIO 34"
              accent="green"
              icon={<Sprout className="h-5 w-5" />}
            />
            <StatCard
              title="Độ ẩm đất Khu vực B"
              value={formatMetric(latest?.soilB ?? state?.soilB, '%', 0)}
              subtitle="ADC1 GPIO 35"
              accent="green"
              icon={<Sprout className="h-5 w-5" />}
            />
            <StatCard
              title="Cường độ ánh sáng"
              value={formatMetric(latest?.lightLevel ?? state?.lightLevel, '%', 0)}
              subtitle="Quang trở LDR (GPIO 32)"
              accent="amber"
              icon={<Sun className="h-5 w-5" />}
            />
            <StatCard
              title="Mực nước bể chứa"
              value={formatMetric(latest?.waterLevel ?? state?.waterLevel, '%', 0)}
              subtitle={latest?.waterLocked ? 'ĐÃ KHÓA BƠM (<15%)' : 'An toàn tưới tiêu'}
              accent={latest?.waterLocked ? 'red' : 'blue'}
              icon={<Waves className="h-5 w-5" />}
            />
            <StatCard
              title="Khoảng cách mặt nước"
              value={formatMetric(latest?.waterDistance ?? state?.waterDistance, 'cm', 1)}
              subtitle={latest?.waterValid === false ? 'Lỗi HC-SR04' : 'Siêu âm HC-SR04 (18/19)'}
              accent={latest?.waterValid === false ? 'red' : 'blue'}
              icon={<Ruler className="h-5 w-5" />}
            />
            <StatCard
              title="Tín hiệu Wi-Fi & Bơm"
              value={latest?.wifiRSSI != null ? `${latest.wifiRSSI} dBm` : '—'}
              subtitle={`Bơm chạy: ${latest?.pumpRuntime ?? state?.pumpRuntime ?? 0}s / 60s`}
              accent="slate"
              icon={<Gauge className="h-5 w-5" />}
            />
          </div>

          {/* 6 Actuators Status */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-white">
              Trạng thái 6 Thiết bị Chấp hành (Relay ESP32)
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {actuators.map((act) => {
                const Icon = act.icon;
                return (
                  <div
                    key={act.key}
                    className={`flex flex-col items-center rounded-xl border p-3.5 text-center ${
                      act.on
                        ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/40'
                        : 'border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-800/40'
                    }`}
                  >
                    <Icon
                      className={`h-6 w-6 ${
                        act.on ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                      }`}
                    />
                    <span className="mt-2 text-xs font-medium text-slate-700 dark:text-slate-200">
                      {act.label}
                    </span>
                    <span
                      className={`mt-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        act.on
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {act.on ? 'ĐANG BẬT' : 'ĐANG TẮT'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Charts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-white">
                Biểu đồ Nhiệt độ theo thời gian (°C)
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                    <XAxis dataKey="time" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} domain={['auto', 'auto']} />
                    <Tooltip />
                    <Line type="monotone" dataKey="temperature" name="Nhiệt độ (°C)" stroke="#f59e0b" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-white">
                Biểu đồ Độ ẩm đất Khu vực A & B (%)
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                    <XAxis dataKey="time" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} domain={[0, 100]} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="soilA" name="Đất A (%)" stroke="#16a34a" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="soilB" name="Đất B (%)" stroke="#0284c7" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Latest Alarms & Recent Commands */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-white">Cảnh báo mới nhất</h2>
          {latestAlarms.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">Chưa có cảnh báo nào được ghi nhận.</p>
          ) : (
            <div className="space-y-2.5">
              {latestAlarms.slice(0, 5).map((a) => (
                <div key={a.id} className="flex items-start justify-between gap-2 rounded-lg border border-slate-100 p-3 dark:border-slate-800">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      {ALARM_TYPE_LABELS[a.alarmType] ?? a.alarmType}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{a.message}</p>
                    <p className="mt-1 text-[11px] text-slate-400">{formatDateTime(a.createdAt)}</p>
                  </div>
                  <StatusBadge
                    variant={a.status === 'ACTIVE' ? 'danger' : a.status === 'ACKNOWLEDGED' ? 'warning' : 'success'}
                    label={a.status}
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-white">Lịch sử điều khiển gần nhất</h2>
          {recentCommands.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">Chưa có lệnh điều khiển RPC nào.</p>
          ) : (
            <div className="space-y-2.5">
              {recentCommands.slice(0, 5).map((c) => (
                <div key={c.requestId} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 p-3 dark:border-slate-800">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                      {COMMAND_METHOD_LABELS[c.method] ?? c.method} <span className="text-xs text-slate-500">({c.paramsJson})</span>
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {c.requestedByUsername ?? 'system'} • {formatDateTime(c.createdAt)}
                    </p>
                  </div>
                  <StatusBadge
                    variant={
                      c.status === 'SUCCESS'
                        ? 'success'
                        : c.status === 'PENDING' || c.status === 'SENT'
                        ? 'info'
                        : 'danger'
                    }
                    label={c.status}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* System Infrastructure Footnote */}
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        <Server className="h-4 w-4 text-emerald-600" />
        <span>
          Broker: <strong>{systemHealth?.mqttBrokerUrl ?? 'tcp://broker.hivemq.com:1883'}</strong> • Namespace:{' '}
          <strong>{systemHealth?.mqttNamespace ?? 'sf-lab31-9f4k2m'}</strong>
        </span>
      </div>
    </div>
  );
}
