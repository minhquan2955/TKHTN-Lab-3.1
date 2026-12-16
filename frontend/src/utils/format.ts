export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatShortTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function formatMetric(val: number | null | undefined, unit: string, digits = 1): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  return `${Number.isInteger(val) && digits === 0 ? val : val.toFixed(digits)} ${unit}`;
}

export const COMMAND_METHOD_LABELS: Record<string, string> = {
  setAutoMode: 'Chuyển chế độ Auto/Manual',
  setPump: 'Máy bơm chính',
  setValveA: 'Van khu vực A',
  setValveB: 'Van khu vực B',
  setFan: 'Quạt thông gió',
  setLamp: 'Đèn chiếu sáng',
  setMist: 'Phun sương',
  irrigateA: 'Tưới khu vực A',
  irrigateB: 'Tưới khu vực B',
  irrigateBoth: 'Tưới đồng thời A & B',
  allOff: 'Tắt toàn bộ thiết bị',
  stopWater: 'Dừng tưới khẩn cấp',
  resetAlarm: 'Reset cảnh báo phần cứng',
  muteAlarm: 'Tắt còi Buzzer',
  setSoilOn: 'Ngưỡng bật tưới (soilOn)',
  setSoilOff: 'Ngưỡng tắt tưới (soilOff)',
  setTempOn: 'Ngưỡng bật quạt (tempOn)',
  setTempOff: 'Ngưỡng tắt quạt (tempOff)',
  setLightOn: 'Ngưỡng bật đèn (lightOn)',
  setLightOff: 'Ngưỡng tắt đèn (lightOff)',
};

export const ALARM_TYPE_LABELS: Record<string, string> = {
  LOW_WATER: 'Mực nước bể chứa thấp (<15%)',
  PUMP_TIMEOUT: 'Máy bơm chạy quá giới hạn 60s',
  WATER_SENSOR_ERROR: 'Lỗi cảm biến mực nước HC-SR04',
  DHT_SENSOR_ERROR: 'Lỗi cảm biến nhiệt độ/ẩm DHT22',
  DEVICE_OFFLINE: 'ESP32 mất kết nối MQTT',
};
