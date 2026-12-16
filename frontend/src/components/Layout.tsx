import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  Cpu,
  Droplets,
  History,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sliders,
  Sprout,
  Sun,
  ToggleRight,
  Users,
  X,
} from 'lucide-react';
import { authApi } from '../api/services';
import { useDeviceRealtime } from '../hooks/useDeviceRealtime';
import { stompManager } from '../services/stompClient';
import { useAuthStore } from '../store/authStore';
import { useFarmStore } from '../store/farmStore';
import { useThemeStore } from '../store/themeStore';
import { StatusBadge } from './StatusBadge';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Tổng quan', icon: LayoutDashboard },
  { to: '/monitoring', label: 'Giám sát cảm biến', icon: Activity },
  { to: '/control', label: 'Điều khiển thiết bị', icon: ToggleRight },
  { to: '/irrigation', label: 'Quản lý tưới tiêu', icon: Droplets },
  { to: '/automation', label: 'Điều khiển tự động', icon: Sliders },
  { to: '/analytics', label: 'Phân tích dữ liệu', icon: BarChart3 },
  { to: '/alarms', label: 'Cảnh báo', icon: Bell },
  { to: '/devices', label: 'Quản lý thiết bị', icon: Cpu },
  { to: '/farms', label: 'Quản lý nông trại', icon: Sprout },
  { to: '/history', label: 'Nhật ký điều khiển', icon: History },
  { to: '/users', label: 'Quản lý người dùng', icon: Users, adminOnly: true },
  { to: '/settings', label: 'Cài đặt', icon: Settings },
];

export function Layout() {
  useDeviceRealtime();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  const { user, refreshToken, clearAuth, hasRole } = useAuthStore();
  const { dark, toggle } = useThemeStore();
  const { devices, selectedDeviceId, setSelectedDeviceId, systemHealth, wsConnected, reset } = useFarmStore();

  const selectedDevice = devices.find((d) => d.id === selectedDeviceId);

  const handleLogout = async () => {
    try {
      await authApi.logout(refreshToken);
    } catch {
      // ignore
    }
    stompManager.disconnect();
    reset();
    clearAuth();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 dark:border-slate-800 dark:bg-slate-900 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <Leaf className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">Smart Farm IoT</p>
              <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">Lab 3.1 • HiveMQ</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-500 lg:hidden"
            aria-label="Đóng menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {NAV_ITEMS.filter((item) => !item.adminOnly || hasRole('ROLE_ADMIN')).map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          <div className="mb-2 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">{user?.username}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {user?.roles.map((r) => r.replace('ROLE_', '')).join(', ')}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
          >
            <LogOut className="h-4 w-4" />
            Đăng xuất
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 lg:hidden"
              aria-label="Mở menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {devices.length > 0 && (
              <select
                value={selectedDeviceId ?? ''}
                onChange={(e) => setSelectedDeviceId(Number(e.target.value))}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                aria-label="Chọn thiết bị ESP32"
              >
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.deviceName} ({d.deviceCode})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="hidden items-center gap-2 sm:flex">
              <StatusBadge
                variant={selectedDevice?.status === 'ONLINE' ? 'success' : 'danger'}
                label={`ESP32: ${selectedDevice?.status ?? 'N/A'}`}
                pulse={selectedDevice?.status === 'ONLINE'}
              />
              <StatusBadge
                variant={systemHealth?.mqttStatus === 'UP' ? 'success' : 'danger'}
                label={`MQTT: ${systemHealth?.mqttStatus ?? '...'}`}
              />
              <StatusBadge
                variant={wsConnected ? 'info' : 'neutral'}
                label={wsConnected ? 'WS Realtime' : 'WS Đang kết nối'}
              />
            </div>
            <button
              type="button"
              onClick={toggle}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Chuyển chế độ Sáng/Tối"
            >
              {dark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
