import { useState } from 'react';
import {
  Database,
  Layers,
  AlertCircle,
  Copy,
  CheckCircle2,
  Hash,
  Type,
  Calendar,
  ToggleLeft,
  HelpCircle,
  KeyRound,
  RefreshCw,
  Search,
  Loader2,
  Microscope,
  Trash2,
} from 'lucide-react';
import type { DatasetSummaryData } from '../../store/useDataStore';

interface DatasetSummaryPanelProps {
  summary: DatasetSummaryData | null;
  loading: boolean;
  error: string | null;
  loadingIssues: boolean;
  onRefresh: () => void;
  onInspectColumn: (columnName: string) => void;
  onReviewIssues: (type: 'duplicates' | 'nulls', columnName?: string) => void;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(idx === 0 ? 0 : 2)} ${units[idx]}`;
}

export default function DatasetSummaryPanel({
  summary,
  loading,
  error,
  loadingIssues,
  onRefresh,
  onInspectColumn,
  onReviewIssues,
}: DatasetSummaryPanelProps) {
  const [colFilter, setColFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  if (loading && !summary) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-16 flex flex-col items-center justify-center text-slate-500 shadow-sm">
        <Loader2 size={36} className="animate-spin text-blue-600 mb-3" />
        <p className="font-semibold text-slate-700">Menghitung ringkasan statistik dataset...</p>
        <p className="text-xs text-slate-400 mt-1">Memproses dimensi, kelengkapan sel, duplikasi, dan komposisi tipe data.</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-2xl border border-red-200 p-8 flex flex-col items-center justify-center text-center shadow-sm space-y-3">
        <div className="bg-red-50 p-3 rounded-full text-red-500">
          <AlertCircle size={32} />
        </div>
        <h4 className="font-bold text-slate-800">Gagal Memuat Dataset Summary</h4>
        <p className="text-sm text-slate-500 max-w-md">{error}</p>
        <button
          onClick={onRefresh}
          className="mt-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2"
        >
          <RefreshCw size={15} /> Coba Lagi
        </button>
      </div>
    );
  }

  if (!summary) {
    return null;
  }

  const { dimensions, completeness, duplicates, type_composition, identifier_columns, columns_overview } = summary;
  const totalCols = dimensions.columns || 1;

  const typeBadgeMap: Record<string, { label: string; color: string; bg: string; icon: any }> = {
    numeric: { label: 'Numerik', color: 'text-blue-700', bg: 'bg-blue-50 border-blue-200', icon: Hash },
    categorical: { label: 'Teks / Kategori', color: 'text-purple-700', bg: 'bg-purple-50 border-purple-200', icon: Type },
    datetime: { label: 'Tanggal / Waktu', color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200', icon: Calendar },
    boolean: { label: 'Boolean', color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200', icon: ToggleLeft },
    other: { label: 'Lainnya', color: 'text-slate-700', bg: 'bg-slate-100 border-slate-200', icon: HelpCircle },
  };

  const filteredColumns = columns_overview.filter((col) => {
    const matchesSearch = col.name.toLowerCase().includes(colFilter.toLowerCase());
    const matchesType =
      typeFilter === 'all'
        ? true
        : typeFilter === 'missing'
        ? col.missing_count > 0
        : typeFilter === 'id'
        ? col.is_identifier
        : col.semantic_type === typeFilter;
    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-6 relative">
      {/* Header Toolbar Section */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-bold text-slate-800">Dataset Summary</h3>
            {summary.current_sheet && (
              <span className="text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <Layers size={12} /> {summary.current_sheet}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Gambaran menyeluruh struktur, kelengkapan sel, dan komposisi tipe data aktual. Klik kolom untuk profil atau review baris bermasalah.
          </p>
        </div>

        <button
          onClick={onRefresh}
          disabled={loading}
          className="bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 disabled:opacity-50"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin text-blue-600' : ''} />
          Perbarui Ringkasan
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider">Dimensi & Memori</span>
            <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
              <Database size={18} />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-800">
              {dimensions.rows.toLocaleString('id-ID')} <span className="text-sm font-medium text-slate-400">baris</span>
            </div>
            <div className="text-xs text-slate-500 mt-1.5 flex flex-wrap gap-x-2 gap-y-1">
              <span><b>{dimensions.columns}</b> kolom</span>
              <span>•</span>
              <span><b>{dimensions.total_cells.toLocaleString('id-ID')}</b> total sel</span>
              <span>•</span>
              <span>RAM ~<b>{formatBytes(dimensions.memory_size_bytes)}</b></span>
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider">Missing Values</span>
            <div className={`p-2 rounded-lg ${completeness.total_missing > 0 ? 'bg-red-50 text-red-500' : 'bg-emerald-50 text-emerald-600'}`}>
              <AlertCircle size={18} />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-800">
              {completeness.total_missing.toLocaleString('id-ID')}{' '}
              <span className={`text-sm font-semibold ${completeness.total_missing > 0 ? 'text-red-500' : 'text-emerald-600'}`}>
                ({completeness.missing_pct}%)
              </span>
            </div>
            <div className="text-xs text-slate-500 mt-1.5 flex items-center justify-between gap-2">
              <span>
                Pada <b>{completeness.columns_with_missing}</b> dari {dimensions.columns} kolom
              </span>
              {completeness.total_missing > 0 && (
                <button
                  type="button"
                  onClick={() => onReviewIssues('nulls')}
                  disabled={loadingIssues}
                  className="shrink-0 inline-flex items-center gap-1 text-[11px] font-bold text-red-600 hover:text-white bg-red-50 hover:bg-red-500 border border-red-200 hover:border-red-500 px-2 py-1 rounded-md transition disabled:opacity-50"
                >
                  <Trash2 size={11} /> Review
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider">Baris Lengkap (Valid)</span>
            <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
              <CheckCircle2 size={18} />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-800">
              {completeness.complete_rows.toLocaleString('id-ID')}{' '}
              <span className="text-sm font-semibold text-emerald-600">({completeness.complete_rows_pct}%)</span>
            </div>
            <div className="text-xs text-slate-500 mt-1.5">
              Baris tanpa satu pun sel kosong (null)
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider">Duplikasi Penuh</span>
            <div className={`p-2 rounded-lg ${duplicates.duplicate_rows > 0 ? 'bg-amber-50 text-amber-500' : 'bg-slate-100 text-slate-500'}`}>
              <Copy size={18} />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-800">
              {duplicates.duplicate_rows.toLocaleString('id-ID')}{' '}
              <span className={`text-sm font-semibold ${duplicates.duplicate_rows > 0 ? 'text-amber-500' : 'text-slate-400'}`}>
                ({duplicates.duplicate_pct}%)
              </span>
            </div>
            <div className="text-xs text-slate-500 mt-1.5 flex items-center justify-between gap-2">
              <span>Identik di {dimensions.columns} kolom</span>
              {duplicates.duplicate_rows > 0 && (
                <button
                  type="button"
                  onClick={() => onReviewIssues('duplicates')}
                  disabled={loadingIssues}
                  className="shrink-0 inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 hover:text-white bg-amber-50 hover:bg-amber-500 border border-amber-200 hover:border-amber-500 px-2 py-1 rounded-md transition disabled:opacity-50"
                >
                  <Trash2 size={11} /> Review
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Komposisi Tipe Data & Deteksi Identifier */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-slate-800 text-base">Komposisi Tipe Data Kolom</h4>
            <span className="text-xs text-slate-400">File fisik: {formatBytes(dimensions.file_size_bytes)}</span>
          </div>

          <div className="w-full h-3.5 bg-slate-100 rounded-full overflow-hidden flex">
            {type_composition.numeric > 0 && (
              <div
                style={{ width: `${(type_composition.numeric / totalCols) * 100}%` }}
                className="bg-blue-500 h-full transition-all"
                title={`Numerik: ${type_composition.numeric}`}
              />
            )}
            {type_composition.categorical > 0 && (
              <div
                style={{ width: `${(type_composition.categorical / totalCols) * 100}%` }}
                className="bg-purple-500 h-full transition-all"
                title={`Teks / Kategori: ${type_composition.categorical}`}
              />
            )}
            {type_composition.datetime > 0 && (
              <div
                style={{ width: `${(type_composition.datetime / totalCols) * 100}%` }}
                className="bg-emerald-500 h-full transition-all"
                title={`Tanggal / Waktu: ${type_composition.datetime}`}
              />
            )}
            {type_composition.boolean > 0 && (
              <div
                style={{ width: `${(type_composition.boolean / totalCols) * 100}%` }}
                className="bg-amber-500 h-full transition-all"
                title={`Boolean: ${type_composition.boolean}`}
              />
            )}
            {type_composition.other > 0 && (
              <div
                style={{ width: `${(type_composition.other / totalCols) * 100}%` }}
                className="bg-slate-400 h-full transition-all"
                title={`Lainnya: ${type_composition.other}`}
              />
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
            {Object.entries(typeBadgeMap).map(([key, meta]) => {
              const count = type_composition[key as keyof typeof type_composition] || 0;
              const Icon = meta.icon;
              return (
                <div key={key} className={`p-3 rounded-xl border ${meta.bg} flex flex-col justify-between`}>
                  <div className={`flex items-center gap-1.5 text-xs font-bold ${meta.color}`}>
                    <Icon size={14} /> {meta.label}
                  </div>
                  <div className="text-xl font-bold text-slate-800 mt-2">{count}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-4">
          <div>
            <h4 className="font-bold text-slate-800 text-base flex items-center gap-2">
              <KeyRound size={18} className="text-amber-500" /> Deteksi Kolom Identifier
            </h4>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Kolom di bawah terdeteksi sebagai kode/ID unik dan sebaiknya dikecualikan dari agregasi matematis (seperti rata-rata atau jumlah).
            </p>
          </div>

          {identifier_columns.length > 0 ? (
            <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto pr-1">
              {identifier_columns.map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => onInspectColumn(col)}
                  title={`Klik untuk melihat profil kolom ${col}`}
                  className="text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-lg flex items-center gap-1 transition cursor-pointer"
                >
                  <KeyRound size={11} className="text-amber-600" /> {col}
                </button>
              ))}
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 text-xs text-slate-500 text-center">
              Tidak ada kolom berpola ID/Kode unik yang terdeteksi secara otomatis.
            </div>
          )}
        </div>
      </div>

      {/* Tabel Tinjauan Ringkas Semua Kolom */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50/40">
          <div>
            <h4 className="font-bold text-slate-800 text-base">Struktur & Kelengkapan Per Kolom</h4>
            <p className="text-xs text-slate-500">
              Klik <b>Profil</b> untuk statistik mendalam, atau klik <b>Review Null</b> pada kolom yang memiliki sel kosong.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg px-3 py-2 outline-none focus:border-blue-500"
            >
              <option value="all">Semua Kolom ({columns_overview.length})</option>
              <option value="missing">Ada Missing ({completeness.columns_with_missing})</option>
              <option value="id">Indikasi ID ({identifier_columns.length})</option>
              <option value="numeric">Numerik ({type_composition.numeric})</option>
              <option value="categorical">Teks / Kategori ({type_composition.categorical})</option>
              <option value="datetime">Tanggal / Waktu ({type_composition.datetime})</option>
            </select>

            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
              <input
                type="text"
                placeholder="Cari nama kolom..."
                value={colFilter}
                onChange={(e) => setColFilter(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 outline-none focus:border-blue-500 bg-white w-48"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[420px]">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider sticky top-0 z-10 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5 font-bold">#</th>
                <th className="px-5 py-3.5 font-bold">Nama Kolom</th>
                <th className="px-5 py-3.5 font-bold">Kategori & Tipe</th>
                <th className="px-5 py-3.5 font-bold text-right">Terisi (Valid)</th>
                <th className="px-5 py-3.5 font-bold">Missing Values</th>
                <th className="px-5 py-3.5 font-bold text-right">Nilai Unik</th>
                <th className="px-5 py-3.5 font-bold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredColumns.length > 0 ? (
                filteredColumns.map((col, idx) => {
                  const badge = typeBadgeMap[col.semantic_type] || typeBadgeMap.other;
                  const BadgeIcon = badge.icon;
                  return (
                    <tr key={col.name} className="hover:bg-blue-50/30 transition group">
                      <td className="px-5 py-3 font-mono text-xs text-slate-400">{idx + 1}</td>
                      <td className="px-5 py-3 font-semibold text-slate-800">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onInspectColumn(col.name)}
                            className="text-left hover:text-blue-600 hover:underline transition font-semibold"
                          >
                            {col.name}
                          </button>
                          {col.is_identifier && (
                            <span
                              title="Kolom ini terindikasi sebagai Identifier (ID/Kode)"
                              className="text-[10px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded border border-amber-200"
                            >
                              ID
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-md border ${badge.bg} ${badge.color}`}>
                            <BadgeIcon size={12} /> {badge.label}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400">{col.dtype}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs text-slate-700">
                        {col.non_null_count.toLocaleString('id-ID')}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2.5 min-w-[140px]">
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              style={{ width: `${Math.min(col.missing_pct, 100)}%` }}
                              className={`h-full rounded-full ${
                                col.missing_pct === 0
                                  ? 'bg-emerald-400'
                                  : col.missing_pct > 30
                                  ? 'bg-red-500'
                                  : 'bg-amber-400'
                              }`}
                            />
                          </div>
                          <span
                            className={`text-xs font-mono whitespace-nowrap ${
                              col.missing_count > 0 ? 'text-red-600 font-semibold' : 'text-slate-400'
                            }`}
                          >
                            {col.missing_count.toLocaleString('id-ID')} ({col.missing_pct}%)
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs text-slate-700">
                        {col.unique_count.toLocaleString('id-ID')}{' '}
                        <span className="text-slate-400">({col.unique_pct}%)</span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {col.missing_count > 0 && (
                            <button
                              type="button"
                              onClick={() => onReviewIssues('nulls', col.name)}
                              disabled={loadingIssues}
                              title={`Tinjau ${col.missing_count} baris yang kosong pada kolom ${col.name}`}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-white bg-red-50 hover:bg-red-500 border border-red-200 hover:border-red-500 px-2.5 py-1.5 rounded-lg transition disabled:opacity-50"
                            >
                              <Trash2 size={12} /> Review Null
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onInspectColumn(col.name)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-white bg-blue-50 hover:bg-blue-600 border border-blue-200 hover:border-blue-600 px-3 py-1.5 rounded-lg transition"
                          >
                            <Microscope size={13} /> Profil
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-400 text-sm">
                    Tidak ada kolom yang cocok dengan filter pencarian.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}