import { FormEvent, useEffect, useState } from 'react';
import { Plus, Shield, Users } from 'lucide-react';
import { AxiosError } from 'axios';
import { auditApi, farmApi, userApi } from '../api/services';
import { StatusBadge } from '../components/StatusBadge';
import { useToastStore } from '../store/toastStore';
import type { AuditLogResponse, FarmResponse, UserResponse } from '../types';
import { formatDateTime } from '../utils/format';

export function UsersPage() {
  const pushToast = useToastStore((s) => s.push);
  const [tab, setTab] = useState<'users' | 'audit'>('users');
  const [users, setUsers] = useState<UserResponse[]>([]);
  const [farms, setFarms] = useState<FarmResponse[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogResponse[]>([]);

  const [showCreate, setShowCreate] = useState(false);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('OPERATOR');
  const [selectedFarmIds, setSelectedFarmIds] = useState<number[]>([1]);

  const loadData = async () => {
    try {
      const [u, f, a] = await Promise.all([userApi.list(), farmApi.list(), auditApi.list(0, 30)]);
      setUsers(u);
      setFarms(f);
      setAuditLogs(a.content);
    } catch {
      pushToast('error', 'Không thể tải danh sách người dùng');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await userApi.create({
        username: username.trim(),
        email: email.trim(),
        fullName: fullName.trim() || undefined,
        password,
        roles: [role],
        farmIds: selectedFarmIds,
      });
      setUsername('');
      setEmail('');
      setFullName('');
      setPassword('');
      setShowCreate(false);
      await loadData();
      pushToast('success', 'Đã tạo người dùng mới');
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      pushToast('error', 'Lỗi tạo người dùng', axiosErr.response?.data?.message);
    }
  };

  const toggleEnabled = async (u: UserResponse) => {
    try {
      await userApi.update(u.id, { enabled: !u.enabled });
      await loadData();
      pushToast('success', `Đã ${!u.enabled ? 'kích hoạt' : 'khóa'} tài khoản ${u.username}`);
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      pushToast('error', 'Không thể cập nhật trạng thái', axiosErr.response?.data?.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Quản lý Người dùng & Audit Log</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Phân quyền RBAC (ADMIN / OPERATOR / VIEWER) và nhật ký bảo mật
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold ${
              tab === 'users' ? 'bg-emerald-600 text-white' : 'border border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            <Users className="h-4 w-4" /> Tài khoản
          </button>
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold ${
              tab === 'audit' ? 'bg-emerald-600 text-white' : 'border border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            <Shield className="h-4 w-4" /> Audit Log
          </button>
          {tab === 'users' && (
            <button
              type="button"
              onClick={() => setShowCreate(!showCreate)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" /> Thêm tài khoản
            </button>
          )}
        </div>
      </div>

      {tab === 'users' && showCreate && (
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 md:grid-cols-3">
          <input required placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
          <input required type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
          <input placeholder="Họ và tên" value={fullName} onChange={(e) => setFullName(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
          <input required type="password" minLength={8} placeholder="Mật khẩu (>=8 ký tự)" value={password} onChange={(e) => setPassword(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
          <select value={role} onChange={(e) => setRole(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
            <option value="ADMIN">ROLE_ADMIN</option>
            <option value="OPERATOR">ROLE_OPERATOR</option>
            <option value="VIEWER">ROLE_VIEWER</option>
          </select>
          <select
            multiple
            value={selectedFarmIds.map(String)}
            onChange={(e) => setSelectedFarmIds(Array.from(e.target.selectedOptions).map((o) => Number(o.value)))}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            {farms.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
          <div className="md:col-span-3 flex justify-end">
            <button type="submit" className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white">
              Tạo tài khoản
            </button>
          </div>
        </form>
      )}

      {tab === 'users' ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-800/70">
              <tr>
                <th className="px-4 py-3">Username</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Vai trò</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3">Ngày tạo</th>
                <th className="px-4 py-3">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-medium">{u.username}</td>
                  <td className="px-4 py-3 text-slate-500">{u.email}</td>
                  <td className="px-4 py-3 text-xs">{u.roles.join(', ')}</td>
                  <td className="px-4 py-3">
                    <StatusBadge variant={u.enabled ? 'success' : 'danger'} label={u.enabled ? 'Hoạt động' : 'Đã khóa'} />
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400">{formatDateTime(u.createdAt)}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleEnabled(u)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                    >
                      {u.enabled ? 'Khóa' : 'Mở khóa'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-800/70">
              <tr>
                <th className="px-4 py-3">Thời gian</th>
                <th className="px-4 py-3">Người dùng</th>
                <th className="px-4 py-3">Hành động</th>
                <th className="px-4 py-3">Tài nguyên</th>
                <th className="px-4 py-3">Chi tiết</th>
                <th className="px-4 py-3">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {auditLogs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5 text-xs text-slate-400">{formatDateTime(l.createdAt)}</td>
                  <td className="px-4 py-2.5 font-medium">{l.username ?? '—'}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{l.action}</td>
                  <td className="px-4 py-2.5 text-xs">{l.resourceType} #{l.resourceId}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">{l.details}</td>
                  <td className="px-4 py-2.5 font-mono text-xs text-slate-400">{l.ipAddress}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
