import { useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  AlertCircle,
  Info,
  RefreshCw,
  Loader2,
  CheckCircle2,
  Trash2,
  Microscope,
  Wand2,
  Layers,
} from 'lucide-react';
import type { DataQualityReportData, QualityIssueItem } from '../../store/useDataStore';

interface DataQualityPanelProps {
  report: DataQualityReportData | null;
  loading: boolean;
  error: string | null;
  isBusy: boolean;
  onRefresh: () => void;
  onExecuteIssueAction: (issue: QualityIssueItem) => void;
}

export default function DataQualityPanel({
  report,
  loading,
  error,
  isBusy,
  onRefresh,
  onExecuteIssueAction,
}: DataQualityPanelProps) {
  const [severityFilter, setSeverityFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  if (loading && !report) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-16 flex flex-col items-center justify-center text-slate-500 shadow-sm">
        <Loader2 size={36} className="animate-spin text-blue-600 mb-3" />
        <p className="font-semibold text-slate-700">Menjalankan audit kualitas data...</p>
        <p className="text-xs text-slate-400 mt-1">
          Memeriksa kelengkapan, duplikasi, validitas tipe data, nilai ekstrem (outlier), dan konsistensi struktur.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-2xl border border-red-200 p-8 flex flex-col items-center justify-center text-center shadow-sm space-y-3">
        <div className="bg-red-50 p-3 rounded-full text-red-500">
          <AlertCircle size={32} />
        </div>
        <h4 className="font-bold text-slate-800">Gagal Memuat Data Quality Report</h4>
        <p className="text-sm text-slate-500 max-w-md">{error}</p>
        <button
          type="button"
          onClick={onRefresh}
          className="mt-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2"
        >
          <RefreshCw size={15} /> Coba Lagi
        </button>
      </div>
    );
  }

  if (!report) {
    return null;
  }

  const { overall_score, grade, dimensions, summary_counts, issues } = report;

  const scoreColor =
    overall_score >= 90
      ? 'text-emerald-600'
      : overall_score >= 75
      ? 'text-blue-600'
      : overall_score >= 55
      ? 'text-amber-500'
      : 'text-red-600';

  const scoreBg =
    overall_score >= 90
      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
      : overall_score >= 75
      ? 'bg-blue-50 border-blue-200 text-blue-700'
      : overall_score >= 55
      ? 'bg-amber-50 border-amber-200 text-amber-700'
      : 'bg-red-50 border-red-200 text-red-700';

  const filteredIssues = issues.filter((item) => {
    const matchesSev = severityFilter === 'all' ? true : item.severity === severityFilter;
    const matchesCat = categoryFilter === 'all' ? true : item.category === categoryFilter;
    return matchesSev && matchesCat;
  });

  const dimensionCards = [
    {
      key: 'completeness',
      label: 'Completeness',
      desc: 'Kelengkapan sel terisi (non-null & non-empty)',
      score: dimensions.completeness,
      barColor: 'bg-blue-500',
    },
    {
      key: 'uniqueness',
      label: 'Uniqueness',
      desc: 'Bebas baris duplikat & keunikan kolom ID',
      score: dimensions.uniqueness,
      barColor: 'bg-purple-500',
    },
    {
      key: 'validity',
      label: 'Validity',
      desc: 'Kesesuaian tipe data & kewajaran sebaran nilai',
      score: dimensions.validity,
      barColor: 'bg-emerald-500',
    },
    {
      key: 'consistency',
      label: 'Consistency',
      desc: 'Kebersihan format teks, header, & variasi kolom',
      score: dimensions.consistency,
      barColor: 'bg-amber-500',
    },
  ];

  const severityMeta: Record<
    string,
    { label: string; badge: string; border: string; icon: any; iconColor: string }
  > = {
    high: {
      label: 'Tinggi (High)',
      badge: 'bg-red-100 text-red-700 border-red-200',
      border: 'border-l-4 border-l-red-500',
      icon: AlertCircle,
      iconColor: 'text-red-500',
    },
    medium: {
      label: 'Sedang (Medium)',
      badge: 'bg-amber-100 text-amber-800 border-amber-200',
      border: 'border-l-4 border-l-amber-400',
      icon: AlertTriangle,
      iconColor: 'text-amber-500',
    },
    low: {
      label: 'Rendah (Info)',
      badge: 'bg-slate-100 text-slate-700 border-slate-200',
      border: 'border-l-4 border-l-slate-300',
      icon: Info,
      iconColor: 'text-slate-500',
    },
  };

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <ShieldCheck className="text-blue-600" size={20} /> Data Quality Report
            </h3>
            {report.current_sheet && (
              <span className="text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <Layers size={12} /> {report.current_sheet}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Evaluasi otomatis kelayakan data sebelum visualisasi beserta rekomendasi perbaikan langsung.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading || isBusy}
          className="bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 disabled:opacity-50"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin text-blue-600' : ''} />
          Audit Ulang
        </button>
      </div>

      {/* Skor Kualitas Utama + 4 Dimensi */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between items-center text-center">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Skor Kesehatan Dataset
          </span>

          <div className="my-4">
            <div className={`text-6xl font-extrabold tracking-tight ${scoreColor}`}>
              {overall_score}
              <span className="text-xl font-semibold text-slate-400">/100</span>
            </div>
            <div className="mt-3">
              <span className={`inline-block text-xs font-bold px-3.5 py-1 rounded-full border ${scoreBg}`}>
                Status: {grade}
              </span>
            </div>
          </div>

          <div className="w-full pt-4 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs">
            <div className="bg-red-50/70 rounded-xl p-2 border border-red-100">
              <div className="font-bold text-red-600 text-base">{summary_counts.high}</div>
              <div className="text-slate-500">High</div>
            </div>
            <div className="bg-amber-50/70 rounded-xl p-2 border border-amber-100">
              <div className="font-bold text-amber-600 text-base">{summary_counts.medium}</div>
              <div className="text-slate-500">Medium</div>
            </div>
            <div className="bg-slate-50 rounded-xl p-2 border border-slate-200/70">
              <div className="font-bold text-slate-700 text-base">{summary_counts.low}</div>
              <div className="text-slate-500">Low</div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-4">
          <div>
            <h4 className="font-bold text-slate-800 text-base">Rincian 4 Dimensi Kualitas Data</h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Penilaian berdasarkan kelengkapan sel, keunikan baris, validitas tipe, dan konsistensi format.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {dimensionCards.map((dim) => (
              <div key={dim.key} className="p-4 rounded-xl bg-slate-50/70 border border-slate-200/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-slate-800">{dim.label}</span>
                  <span className="font-mono font-bold text-sm text-slate-700">{dim.score}%</span>
                </div>
                <div className="w-full h-2.5 bg-slate-200/70 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${Math.min(Math.max(dim.score, 0), 100)}%` }}
                    className={`h-full rounded-full transition-all duration-300 ${dim.barColor}`}
                  />
                </div>
                <p className="text-xs text-slate-500">{dim.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Daftar Temuan & Rekomendasi Perbaikan */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50/40">
          <div>
            <h4 className="font-bold text-slate-800 text-base">
              Daftar Temuan & Rekomendasi ({filteredIssues.length})
            </h4>
            <p className="text-xs text-slate-500">
              Gunakan tombol aksi di sebelah kanan setiap temuan untuk meninjau atau memperbaiki data secara langsung.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg px-3 py-2 outline-none focus:border-blue-500"
            >
              <option value="all">Semua Dimensi</option>
              <option value="Completeness">Completeness</option>
              <option value="Uniqueness">Uniqueness</option>
              <option value="Validity">Validity</option>
              <option value="Consistency">Consistency</option>
            </select>

            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as any)}
              className="bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg px-3 py-2 outline-none focus:border-blue-500"
            >
              <option value="all">Semua Tingkat ({summary_counts.total_issues})</option>
              <option value="high">High ({summary_counts.high})</option>
              <option value="medium">Medium ({summary_counts.medium})</option>
              <option value="low">Low ({summary_counts.low})</option>
            </select>
          </div>
        </div>

        {filteredIssues.length === 0 ? (
          <div className="p-14 flex flex-col items-center justify-center text-center space-y-2">
            <div className="bg-emerald-50 p-3.5 rounded-full text-emerald-500">
              <CheckCircle2 size={36} />
            </div>
            <h5 className="font-bold text-slate-800 text-base">
              {summary_counts.total_issues === 0
                ? 'Dataset Sangat Bersih!'
                : 'Tidak ada temuan pada filter ini'}
            </h5>
            <p className="text-xs text-slate-500 max-w-md">
              {summary_counts.total_issues === 0
                ? 'Tidak ditemukan missing values, duplikasi, tipe data terselubung, maupun anomali struktur.'
                : 'Coba ubah filter dimensi atau tingkat keparahan untuk melihat temuan lainnya.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredIssues.map((issue) => {
              const sev = severityMeta[issue.severity] || severityMeta.low;
              const SevIcon = sev.icon;
              const isDeleteAction =
                issue.action_type === 'review_nulls' || issue.action_type === 'review_duplicates';
              const isCastAction = issue.action_type.startsWith('cast_');

              return (
                <div
                  key={issue.id}
                  className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition ${sev.border}`}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <SevIcon size={16} className={sev.iconColor} />
                      <span className="font-bold text-slate-800 text-sm">{issue.title}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${sev.badge}`}>
                        {sev.label}
                      </span>
                      <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                        {issue.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed pl-6">{issue.description}</p>
                  </div>

                  <div className="shrink-0 pl-6 sm:pl-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onExecuteIssueAction(issue)}
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl border transition disabled:opacity-50 ${
                        isDeleteAction
                          ? 'text-red-600 hover:text-white bg-red-50 hover:bg-red-500 border-red-200 hover:border-red-500'
                          : isCastAction
                          ? 'text-purple-700 hover:text-white bg-purple-50 hover:bg-purple-600 border-purple-200 hover:border-purple-600'
                          : 'text-blue-600 hover:text-white bg-blue-50 hover:bg-blue-600 border-blue-200 hover:border-blue-600'
                      }`}
                    >
                      {isDeleteAction ? (
                        <Trash2 size={13} />
                      ) : isCastAction ? (
                        <Wand2 size={13} />
                      ) : (
                        <Microscope size={13} />
                      )}
                      {issue.action_label}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}