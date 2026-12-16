import { useEffect, useState } from 'react';
import { History, RefreshCw } from 'lucide-react';
import { commandApi } from '../api/services';
import { EmptyState } from '../components/EmptyState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { StatusBadge } from '../components/StatusBadge';
import type { CommandResponse } from '../types';
import { COMMAND_METHOD_LABELS, formatDateTime } from '../utils/format';

export function HistoryPage() {
  const [commands, setCommands] = useState<CommandResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const load = async (p = page) => {
    setLoading(true);
    try {
      const res = await commandApi.listAll(p, 20);
      setCommands(res.content);
      setTotalPages(res.totalPages);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(page);
  }, [page]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Nhật ký Điều khiển RPC</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Theo dõi vòng đời lệnh điều khiển: PENDING → SENT → SUCCESS / REJECTED / FAILED / TIMEOUT
          </p>
        </div>
        <button
          type="button"
          onClick={() => load(page)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
        >
          <RefreshCw className="h-4 w-4" /> Làm mới
        </button>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : commands.length === 0 ? (
        <EmptyState icon={<History className="h-6 w-6" />} title="Chưa có lịch sử điều khiển" description="Các lệnh RPC gửi tới ESP32 sẽ được lưu tại đây." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-800/70">
              <tr>
                <th className="px-4 py-3">Request ID</th>
                <th className="px-4 py-3">Thiết bị</th>
                <th className="px-4 py-3">Lệnh & Tham số</th>
                <th className="px-4 py-3">Người gửi</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3">Phản hồi / Lỗi</th>
                <th className="px-4 py-3">Thời gian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {commands.map((c) => (
                <tr key={c.requestId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono text-xs">{c.requestId}</td>
                  <td className="px-4 py-3 text-xs">{c.deviceCode}</td>
                  <td className="px-4 py-3">
                    <span className="font-medium">{COMMAND_METHOD_LABELS[c.method] ?? c.method}</span>{' '}
                    <span className="font-mono text-xs text-slate-500">({c.paramsJson})</span>
                  </td>
                  <td className="px-4 py-3 text-xs">{c.requestedByUsername ?? '—'}</td>
                  <td className="px-4 py-3">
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
                  </td>
                  <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-500" title={c.errorMessage ?? c.responsePayload ?? ''}>
                    {c.errorMessage ?? c.responsePayload ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400">{formatDateTime(c.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border px-3 py-1 text-xs disabled:opacity-40"
          >
            Trang trước
          </button>
          <span className="px-2 py-1 text-xs">
            Trang {page + 1} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page + 1 >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border px-3 py-1 text-xs disabled:opacity-40"
          >
            Trang sau
          </button>
        </div>
      )}
    </div>
  );
}
