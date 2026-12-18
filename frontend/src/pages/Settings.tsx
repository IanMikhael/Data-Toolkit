import { useEffect, useState } from 'react';
import axios from 'axios';
import { UserPlus, Pencil, Trash2, ShieldCheck, X, CheckSquare } from 'lucide-react';

interface UserItem {
  id: string;
  username: string;
  role: 'admin' | 'editor' | 'viewer';
  permissions: string[];
}

const MENU_OPTIONS = [
  { key: 'home', label: 'Home' },
  { key: 'data-explorer', label: 'Data Explorer' },
  { key: 'databases', label: 'DB Connector' },
  { key: 'analysis', label: 'Analysis (SQL)' },
  { key: 'visualization', label: 'Visualization' },
  { key: 'automation', label: 'Automation' },
  { key: 'projects', label: 'Projects' },
  { key: 'settings', label: 'Settings (CRUD Akun)' },
];

const ROLE_PRESETS: Record<string, string[]> = {
  admin: MENU_OPTIONS.map((m) => m.key),
  editor: ['home', 'data-explorer', 'databases', 'analysis', 'visualization', 'automation', 'projects'],
  viewer: ['home', 'data-explorer', 'visualization'],
};

export default function Settings() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'admin' | 'editor' | 'viewer'>('viewer');
  const [permissions, setPermissions] = useState<string[]>(ROLE_PRESETS.viewer);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axios.get('/api/users/');
      setUsers(res.data.users || []);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Gagal memuat daftar akun. Pastikan Anda login sebagai Admin.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const openCreateModal = () => {
    setEditingUser(null);
    setUsername('');
    setPassword('');
    setRole('viewer');
    setPermissions(ROLE_PRESETS.viewer);
    setFormError('');
    setShowModal(true);
  };

  const openEditModal = (u: UserItem) => {
    setEditingUser(u);
    setUsername(u.username);
    setPassword('');
    setRole(u.role);
    setPermissions(u.permissions || []);
    setFormError('');
    setShowModal(true);
  };

  const togglePermission = (key: string) => {
    setPermissions((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const handleRoleChange = (newRole: 'admin' | 'editor' | 'viewer') => {
    setRole(newRole);
    setPermissions(ROLE_PRESETS[newRole]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      if (editingUser) {
        await axios.put(`/api/users/${editingUser.id}`, {
          username,
          password: password || undefined,
          role,
          permissions,
        });
      } else {
        await axios.post('/api/users/', { username, password, role, permissions });
      }
      setShowModal(false);
      fetchUsers();
    } catch (err: any) {
      setFormError(err?.response?.data?.detail || 'Gagal menyimpan akun.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (u: UserItem) => {
    if (!window.confirm(`Yakin ingin menghapus akun "${u.username}"?`)) return;
    try {
      await axios.delete(`/api/users/${u.id}`);
      fetchUsers();
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Gagal menghapus akun.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <ShieldCheck className="text-blue-600" /> Pengaturan & Manajemen Akun
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Kelola akun pengguna, role, dan hak akses menu yang diperbolehkan.
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-sm font-semibold shadow-sm transition"
        >
          <UserPlus size={18} /> Tambah Akun
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-xl text-sm">
          {error}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 font-semibold">
                <th className="py-3.5 px-5">Username</th>
                <th className="py-3.5 px-5">Role</th>
                <th className="py-3.5 px-5">Akses Menu</th>
                <th className="py-3.5 px-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-400">
                    Memuat data akun...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-400">
                    Belum ada akun terdaftar.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-5 font-semibold text-slate-800">{u.username}</td>
                    <td className="py-3.5 px-5">
                      <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold uppercase ${
                        u.role === 'admin'
                          ? 'bg-purple-100 text-purple-700'
                          : u.role === 'editor'
                          ? 'bg-blue-100 text-blue-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex flex-wrap gap-1.5">
                        {(u.permissions || []).map((p) => (
                          <span key={p} className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md text-xs font-medium">
                            {MENU_OPTIONS.find((m) => m.key === p)?.label || p}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => openEditModal(u)}
                          className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                          title="Edit akun"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          onClick={() => handleDelete(u)}
                          className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                          title="Hapus akun"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-800">
                {editingUser ? `Edit Akun: ${editingUser.username}` : 'Tambah Akun Baru'}
              </h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Username</label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Password {editingUser && <span className="text-slate-400 font-normal">(kosongkan jika tidak diubah)</span>}
                </label>
                <input
                  type="password"
                  required={!editingUser}
                  placeholder="Min. 10 karakter (huruf besar, kecil, angka, simbol)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Role</label>
                <select
                  value={role}
                  onChange={(e) => handleRoleChange(e.target.value as 'admin' | 'editor' | 'viewer')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                >
                  <option value="admin">Admin</option>
                  <option value="editor">Editor</option>
                  <option value="viewer">Viewer</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                    <CheckSquare size={14} className="text-blue-600" /> Akses Menu yang Diizinkan
                  </label>
                  <div className="flex gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setPermissions(MENU_OPTIONS.map((m) => m.key))}
                      className="text-blue-600 hover:underline font-medium"
                    >
                      Pilih Semua
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => setPermissions([])}
                      className="text-slate-500 hover:underline font-medium"
                    >
                      Reset
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  {MENU_OPTIONS.map((m) => (
                    <label key={m.key} className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={permissions.includes(m.key)}
                        onChange={() => togglePermission(m.key)}
                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      {m.label}
                    </label>
                  ))}
                </div>
              </div>

              {formError && (
                <div className="bg-red-50 text-red-600 text-xs font-medium p-3 rounded-xl border border-red-100">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
