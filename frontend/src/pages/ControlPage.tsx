import { useState } from 'react';
import {
  AlertOctagon,
  CloudRain,
  Droplets,
  Fan,
  Lightbulb,
  Power,
  RotateCcw,
  ShieldAlert,
  StopCircle,
  VolumeX,
} from 'lucide-react';
import { AxiosError } from 'axios';
import { commandApi } from '../api/services';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { OfflineBanner } from '../components/OfflineBanner';
import { StatusBadge } from '../components/StatusBadge';
import { useAuthStore } from '../store/authStore';
import { useFarmStore } from '../store/farmStore';
import { useToastStore } from '../store/toastStore';
import type { CommandResponse } from '../types';
import { formatDateTime } from '../utils/format';

export function ControlPage() {
  const canControl = useAuthStore((s) => s.canControl());
  const pushToast = useToastStore((s) => s.push);
  const { devices, selectedDeviceId, latestByDevice, recentCommands, upsertCommand } = useFarmStore();

  const device = devices.find((d) => d.id === selectedDeviceId);
  const latest = selectedDeviceId ? latestByDevice[selectedDeviceId] : null;
  const state = device?.actuatorState;

  const isOnline = device?.status === 'ONLINE';
  const autoMode = latest?.autoMode ?? state?.autoMode ?? true;
  const waterLocked = latest?.waterLocked ?? state?.waterLocked ?? false;
  const pumpTimeout = latest?.pumpTimeout ?? state?.pumpTimeout ?? false;

  const [pendingMethod, setPendingMethod] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    description: string;
    method: string;
    params: boolean;
    danger?: boolean;
  } | null>(null);

  const lastCommandFor = (method: string): CommandResponse | undefined =>
    recentCommands.find((c) => c.deviceId === selectedDeviceId && c.method === method);

  const dispatchCommand = async (method: string, params: boolean) => {
    if (!selectedDeviceId || !canControl) return;
    setPendingMethod(method);
    try {
      const cmd = await commandApi.send(selectedDeviceId, method, params);
      upsertCommand(cmd);
      pushToast('info', `Đã gửi lệnh ${method}`, `Trạng thái: ${cmd.status} — đang chờ ESP32 xác nhận...`);
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      pushToast('error', `Không thể gửi lệnh ${method}`, axiosErr.response?.data?.message ?? 'Lỗi kết nối');
    } finally {
      setPendingMethod(null);
    }
  };

  const actuators = [
    {
      name: 'Máy bơm chính',
      method: 'setPump',
      on: latest?.pump ?? state?.pumpState ?? false,
      icon: Power,
      note: 'Yêu cầu mở ít nhất Van A hoặc Van B và mực nước an toàn',
    },
    {
      name: 'Van điện từ Khu vực A',
      method: 'setValveA',
      on: latest?.valveA ?? state?.valveAState ?? false,
      icon: Droplets,
      note: 'Điều khiển cấp nước cho luống A',
    },
    {
      name: 'Van điện từ Khu vực B',
      method: 'setValveB',
      on: latest?.valveB ?? state?.valveBState ?? false,
      icon: Droplets,
      note: 'Điều khiển cấp nước cho luống B',
    },
    {
      name: 'Quạt thông gió',
      method: 'setFan',
      on: latest?.fan ?? state?.fanState ?? false,
      icon: Fan,
      note: 'Làm mát nhà kính khi nhiệt độ cao',
    },
    {
      name: 'Đèn chiếu sáng',
      method: 'setLamp',
      on: latest?.lamp ?? state?.lampState ?? false,
      icon: Lightbulb,
      note: 'Bổ sung ánh sáng quang hợp',
    },
    {
      name: 'Phun sương tạo ẩm',
      method: 'setMist',
      on: latest?.mist ?? state?.mistState ?? false,
      icon: CloudRain,
      note: 'Tăng độ ẩm không khí',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Điều khiển Thiết bị Từ xa</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Mọi thao tác gửi qua HiveMQ RPC và chỉ xác nhận thành công sau khi ESP32 phản hồi
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge variant={autoMode ? 'info' : 'warning'} label={autoMode ? 'Đang ở AUTO' : 'Đang ở MANUAL'} />
          <button
            type="button"
            disabled={!canControl || !isOnline || pendingMethod !== null}
            onClick={() => dispatchCommand('setAutoMode', !autoMode)}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {autoMode ? 'Chuyển sang MANUAL' : 'Chuyển sang AUTO'}
          </button>
        </div>
      </div>

      <OfflineBanner device={device} />

      {!canControl && (
        <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-800 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
          Bạn đang đăng nhập với quyền <strong>VIEWER</strong> (chỉ xem). Không thể gửi lệnh điều khiển thiết bị.
        </div>
      )}

      {autoMode && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          ESP32 đang ở chế độ <strong>TỰ ĐỘNG (AUTO)</strong>. Firmware sẽ từ chối lệnh bật/tắt tay từng thiết bị cho đến khi bạn chuyển sang <strong>MANUAL</strong>.
        </div>
      )}

      {/* Emergency & System Controls */}
      <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          disabled={!canControl || !isOnline || pendingMethod !== null}
          onClick={() =>
            setConfirmAction({
              title: 'Xác nhận tắt toàn bộ thiết bị?',
              description: 'ESP32 sẽ chuyển về MANUAL, tắt bơm, 2 van, quạt, đèn và phun sương ngay lập tức.',
              method: 'allOff',
              params: true,
              danger: true,
            })
          }
          className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
        >
          <AlertOctagon className="h-4 w-4" />
          Tắt toàn bộ (ALL OFF)
        </button>

        <button
          type="button"
          disabled={!canControl || !isOnline || pendingMethod !== null}
          onClick={() =>
            setConfirmAction({
              title: 'Dừng hệ thống tưới?',
              description: 'Tắt máy bơm và đóng cả Van A, Van B (chuyển về MANUAL).',
              method: 'stopWater',
              params: true,
              danger: true,
            })
          }
          className="inline-flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <StopCircle className="h-4 w-4" />
          Dừng tưới
        </button>

        <button
          type="button"
          disabled={!canControl || !isOnline || pendingMethod !== null}
          onClick={() => dispatchCommand('resetAlarm', true)}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RotateCcw className="h-4 w-4" />
          Reset cảnh báo phần cứng
        </button>

        <button
          type="button"
          disabled={!canControl || !isOnline || pendingMethod !== null}
          onClick={() => dispatchCommand('muteAlarm', true)}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <VolumeX className="h-4 w-4" />
          Tắt còi Buzzer
        </button>
      </div>

      {(waterLocked || pumpTimeout) && (
        <div className="flex items-center gap-3 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
          <ShieldAlert className="h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <p className="font-semibold">Khóa an toàn tưới tiêu đang kích hoạt trên ESP32</p>
            <p className="text-xs">
              {waterLocked && '• Mực nước bể thấp (<15%) hoặc cảm biến HC-SR04 lỗi. '}
              {pumpTimeout && '• Máy bơm chạy quá 60s (cần phục hồi mực nước và bấm Reset cảnh báo phần cứng).'}
            </p>
          </div>
        </div>
      )}

      {/* 6 Actuator Control Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {actuators.map((act) => {
          const Icon = act.icon;
          const lastCmd = lastCommandFor(act.method);
          const isCmdPending =
            pendingMethod === act.method || lastCmd?.status === 'PENDING' || lastCmd?.status === 'SENT';
          const disabled = !canControl || !isOnline || autoMode || isCmdPending;

          return (
            <div
              key={act.method}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                        act.on
                          ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white">{act.name}</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{act.note}</p>
                    </div>
                  </div>
                  <StatusBadge variant={act.on ? 'success' : 'neutral'} label={act.on ? 'BẬT' : 'TẮT'} />
                </div>

                {lastCmd && (
                  <div className="mt-4 rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-slate-800/70">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-600 dark:text-slate-300">RPC gần nhất:</span>
                      <StatusBadge
                        variant={
                          lastCmd.status === 'SUCCESS'
                            ? 'success'
                            : lastCmd.status === 'PENDING' || lastCmd.status === 'SENT'
                            ? 'info'
                            : 'danger'
                        }
                        label={lastCmd.status}
                        pulse={lastCmd.status === 'PENDING' || lastCmd.status === 'SENT'}
                      />
                    </div>
                    {lastCmd.errorMessage && (
                      <p className="mt-1 text-rose-600 dark:text-rose-400">{lastCmd.errorMessage}</p>
                    )}
                    <p className="mt-1 text-[11px] text-slate-400">
                      Cập nhật: {formatDateTime(lastCmd.completedAt ?? lastCmd.createdAt)}
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => dispatchCommand(act.method, !act.on)}
                  className={`flex-1 rounded-xl py-2.5 text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                    act.on ? 'bg-slate-700 hover:bg-slate-800' : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  {isCmdPending ? 'Đang chờ ESP32...' : act.on ? 'Tắt thiết bị' : 'Bật thiết bị'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={confirmAction !== null}
        title={confirmAction?.title ?? ''}
        description={confirmAction?.description ?? ''}
        danger={confirmAction?.danger}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction) {
            dispatchCommand(confirmAction.method, confirmAction.params);
          }
          setConfirmAction(null);
        }}
      />
    </div>
  );
}
