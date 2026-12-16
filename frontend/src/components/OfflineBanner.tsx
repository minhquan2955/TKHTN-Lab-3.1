import { WifiOff } from 'lucide-react';
import type { DeviceResponse } from '../types';
import { formatDateTime } from '../utils/format';

export function OfflineBanner({ device }: { device: DeviceResponse | undefined }) {
  if (!device || device.status === 'ONLINE') return null;

  return (
    <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
      <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
      <div className="text-sm">
        <p className="font-semibold">
          Thiết bị {device.deviceName} ({device.deviceCode}) đang OFFLINE
        </p>
        <p className="mt-0.5 text-xs opacity-90">
          Lần cập nhật cuối: {formatDateTime(device.lastSeenAt)}. Số liệu cũ không được coi là dữ liệu realtime; thao tác điều khiển từ xa tạm thời bị khóa cho tới khi ESP32 kết nối lại HiveMQ.
        </p>
      </div>
    </div>
  );
}
