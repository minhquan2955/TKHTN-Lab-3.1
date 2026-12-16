import { FormEvent, useEffect, useState } from 'react';
import { MapPin, Plus, Sprout, Trash2 } from 'lucide-react';
import { farmApi } from '../api/services';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { useAuthStore } from '../store/authStore';
import { useToastStore } from '../store/toastStore';
import type { FarmResponse } from '../types';
import { formatDateTime } from '../utils/format';

export function FarmsPage() {
  const isAdmin = useAuthStore((s) => s.hasRole('ROLE_ADMIN'));
  const pushToast = useToastStore((s) => s.push);

  const [farms, setFarms] = useState<FarmResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      setFarms(await farmApi.list());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await farmApi.create({ name: name.trim(), location: location.trim(), description: description.trim() });
      setName('');
      setLocation('');
      setDescription('');
      setShowForm(false);
      await load();
      pushToast('success', 'Đã tạo nông trại mới');
    } catch {
      pushToast('error', 'Không thể tạo nông trại');
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await farmApi.remove(deleteId);
      setDeleteId(null);
      await load();
      pushToast('success', 'Đã xóa nông trại');
    } catch {
      pushToast('error', 'Không thể xóa nông trại');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Quản lý Nông trại</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Danh sách nông trại và phạm vi phân quyền truy cập</p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowForm(!showForm)}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Tạo nông trại
          </button>
        )}
      </div>

      {showForm && isAdmin && (
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-4">
          <input
            required
            placeholder="Tên nông trại"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            placeholder="Vị trí"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            placeholder="Mô tả"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <button type="submit" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">
            Lưu
          </button>
        </form>
      )}

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {farms.map((f) => (
            <div key={f.id} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
                    <Sprout className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">{f.name}</h3>
                    {f.location && (
                      <p className="flex items-center gap-1 text-xs text-slate-500">
                        <MapPin className="h-3 w-3" /> {f.location}
                      </p>
                    )}
                  </div>
                </div>
                {isAdmin && farms.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setDeleteId(f.id)}
                    className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              {f.description && <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{f.description}</p>}
              <div className="mt-4 flex flex-wrap gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800">
                <span>Thiết bị: <strong>{f.deviceCount}</strong></span>
                <span>Chủ sở hữu: <strong>{f.ownerUsername ?? 'admin'}</strong></span>
                <span>Ngày tạo: {formatDateTime(f.createdAt)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={deleteId !== null}
        title="Xóa nông trại?"
        description="Các thiết bị và dữ liệu thuộc nông trại này sẽ bị xóa vĩnh viễn."
        danger
        onCancel={() => setDeleteId(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
