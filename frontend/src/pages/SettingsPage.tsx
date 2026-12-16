import { FormEvent, useState } from 'react';
import { KeyRound, Moon, Server, ShieldAlert, Sun } from 'lucide-react';
import { AxiosError } from 'axios';
import { authApi } from '../api/services';
import { StatusBadge } from '../components/StatusBadge';
import { useFarmStore } from '../store/farmStore';
import { useThemeStore } from '../store/themeStore';
import { useToastStore } from '../store/toastStore';
import { formatDateTime } from '../utils/format';

export function SettingsPage() {
  const { dark, toggle } = useThemeStore();
  const systemHealth = useFarmStore((s) => s.systemHealth);
  const pushToast = useToastStore((s) => s.push);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await authApi.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      pushToast('success', 'Đã đổi mật khẩu thành công');
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      pushToast('error', 'Đổi mật khẩu thất bại', axiosErr.response?.data?.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Cài đặt & Chẩn đoán Hệ thống</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Trạng thái kết nối HiveMQ, MySQL, giao diện và bảo mật tài khoản
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* System Health */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center gap-2">
            <Server className="h-5 w-5 text-emerald-600" />
            <h2 className="text-base font-semibold">Sức khỏe Hạ tầng</h2>
          </div>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Backend Spring Boot:</span>
              <StatusBadge variant={systemHealth?.backendStatus === 'UP' ? 'success' : 'danger'} label={systemHealth?.backendStatus ?? '—'} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">MySQL Database:</span>
              <StatusBadge variant={systemHealth?.databaseStatus === 'UP' ? 'success' : 'danger'} label={systemHealth?.databaseStatus ?? '—'} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">HiveMQ Broker:</span>
              <StatusBadge variant={systemHealth?.mqttStatus === 'UP' ? 'success' : 'danger'} label={systemHealth?.mqttStatus ?? '—'} />
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Broker URL:</span>
              <code className="font-mono">{systemHealth?.mqttBrokerUrl ?? '—'}</code>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">MQTT Namespace:</span>
              <code className="font-mono">{systemHealth?.mqttNamespace ?? '—'}</code>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Backend Client ID:</span>
              <code className="font-mono">{systemHealth?.mqttClientId ?? '—'}</code>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Offline Timeout:</span>
              <span>{systemHealth?.offlineTimeoutSeconds ?? 15} giây</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Kết nối MQTT gần nhất:</span>
              <span>{formatDateTime(systemHealth?.mqttLastConnectedAt)}</span>
            </div>
            {systemHealth?.mqttLastError && (
              <p className="rounded-lg bg-rose-50 p-2 text-xs text-rose-600 dark:bg-rose-950/40 dark:text-rose-300">
                Lỗi MQTT gần nhất: {systemHealth.mqttLastError}
              </p>
            )}
          </div>
        </div>

        {/* Appearance & Password */}
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-base font-semibold">Giao diện hiển thị</h2>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600 dark:text-slate-300">
                Chế độ hiện tại: <strong>{dark ? 'Tối (Dark Mode)' : 'Sáng (Light Mode)'}</strong>
              </span>
              <button
                type="button"
                onClick={toggle}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                {dark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
                Chuyển chế độ
              </button>
            </div>
          </div>

          <form onSubmit={handlePasswordChange} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-emerald-600" />
              <h2 className="text-base font-semibold">Đổi mật khẩu</h2>
            </div>
            <div className="space-y-3">
              <input
                type="password"
                required
                placeholder="Mật khẩu hiện tại"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="password"
                required
                minLength={8}
                placeholder="Mật khẩu mới (>= 8 ký tự)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {saving ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Security Caveat */}
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div>
          <p className="font-semibold">Lưu ý bảo mật môi trường mô phỏng HiveMQ Public</p>
          <p className="mt-1">
            <code>broker.hivemq.com:1883</code> là broker công cộng phục vụ mô phỏng Wokwi Lab 3.1, không mã hóa TLS và không có xác thực thiết bị. Namespace ngẫu nhiên chỉ giảm trùng lặp topic, không phải cơ chế bảo mật. Tuyệt đối không dùng HiveMQ Public cho phần cứng vận hành thực tế — hãy chuyển sang HiveMQ Cloud TLS (port 8883) khi triển khai thực tế.
          </p>
        </div>
      </div>
    </div>
  );
}
