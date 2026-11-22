import {
  ArrowLeft,
  RefreshCw,
  Loader2,
  AlertCircle,
  Hash,
  Type,
  Calendar,
  ToggleLeft,
  HelpCircle,
  KeyRound,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  Info,
  Trash2,
} from 'lucide-react';
import type { ColumnProfileData } from '../../store/useDataStore';

interface ColumnProfilingPanelProps {
  columns: string[];
  selectedColumn: string;
  profile: ColumnProfileData | null;
  loading: boolean;
  error: string | null;
  loadingIssues: boolean;
  onSelectColumn: (col: string) => void;
  onRefresh: () => void;
  onBackToSummary: () => void;
  onReviewColumnNulls: (columnName: string) => void;
}

export default function ColumnProfilingPanel({
  columns,
  selectedColumn,
  profile,
  loading,
  error,
  loadingIssues,
  onSelectColumn,
  onRefresh,
  onBackToSummary,
  onReviewColumnNulls,
}: ColumnProfilingPanelProps) {
  const typeMetaMap: Record<string, { label: string; color: string; bg: string; icon: any }> = {
    numeric: { label: 'Numerik', color: 'text-blue-700', bg: 'bg-blue-50 border-blue-200', icon: Hash },
    categorical: { label: 'Teks / Kategori', color: 'text-purple-700', bg: 'bg-purple-50 border-purple-200', icon: Type },
    datetime: { label: 'Tanggal / Waktu', color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200', icon: Calendar },
    boolean: { label: 'Boolean', color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200', icon: ToggleLeft },
    other: { label: 'Lainnya', color: 'text-slate-700', bg: 'bg-slate-100 border-slate-200', icon: HelpCircle },
  };

  if (columns.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 shadow-sm">
        Dataset tidak memiliki kolom untuk diprofilkan.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Control Bar: Navigasi kembali ke Summary + Dropdown Pemilih Kolom */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBackToSummary}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-blue-600 bg-slate-100 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 px-3.5 py-2 rounded-xl transition"
          >
            <ArrowLeft size={15} /> Dataset Summary
          </button>

          <div className="flex items-center gap-2">
            <label htmlFor="profile-col-select" className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Pilih Kolom:
            </label>
            <select
              id="profile-col-select"
              value={selectedColumn}
              onChange={(e) => onSelectColumn(e.target.value)}
              disabled={loading}
              className="bg-white border border-slate-300 text-slate-800 text-sm font-semibold rounded-xl px-3.5 py-2 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 min-w-[220px]"
            >
              {columns.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading || !selectedColumn}
          className="bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 disabled:opacity-50"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin text-blue-600' : ''} />
          Perbarui Profil
        </button>
      </div>

      {/* Loading State */}
      {loading && !profile && (
        <div className="bg-white rounded-2xl border border-slate-200 p-16 flex flex-col items-center justify-center text-slate-500 shadow-sm">
          <Loader2 size={36} className="animate-spin text-blue-600 mb-3" />
          <p className="font-semibold text-slate-700">Menganalisis distribusi & statistik kolom...</p>
          <p className="text-xs text-slate-400 mt-1">Kolom: {selectedColumn}</p>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="bg-white rounded-2xl border border-red-200 p-8 flex flex-col items-center justify-center text-center shadow-sm space-y-3">
          <div className="bg-red-50 p-3 rounded-full text-red-500">
            <AlertCircle size={32} />
          </div>
          <h4 className="font-bold text-slate-800">Gagal Memuat Profil Kolom</h4>
          <p className="text-sm text-slate-500 max-w-md">{error}</p>
          <button
            type="button"
            onClick={onRefresh}
            className="mt-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2"
          >
            <RefreshCw size={15} /> Coba Lagi
          </button>
        </div>
      )}

      {/* Main Profile Content */}
      {profile && (
        <div className={`space-y-6 transition-opacity ${loading ? 'opacity-60 pointer-events-none' : 'opacity-100'}`}>
          {/* Header Identitas Kolom + 4 Metrik Inti */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="text-xl font-bold text-slate-800">{profile.column_name}</h3>
                {(() => {
                  const meta = typeMetaMap[profile.semantic_type] || typeMetaMap.other;
                  const Icon = meta.icon;
                  return (
                    <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-lg border ${meta.bg} ${meta.color}`}>
                      <Icon size={13} /> {meta.label} ({profile.dtype})
                    </span>
                  );
                })()}
                {profile.is_identifier && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 px-3 py-1 rounded-lg">
                    <KeyRound size={13} className="text-amber-600" /> Identifier / ID Unik
                  </span>
                )}
              </div>

              <span className="text-xs font-medium text-slate-400">
                Total Observasi: <b className="text-slate-700">{profile.total_rows.toLocaleString('id-ID')}</b> baris
              </span>
            </div>

            {profile.is_identifier && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex items-start gap-3 text-xs text-amber-900">
                <KeyRound size={16} className="text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <b>Catatan Analisis Identifier:</b> Kolom ini terdeteksi sebagai kode identitas unik. Statistik rata-rata atau penjumlahan tidak merepresentasikan besaran kuantitatif.
                </div>
              </div>
            )}

            {profile.categorical_stats && profile.categorical_stats.numeric_string_ratio >= 80 && (
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 flex items-start gap-3 text-xs text-blue-900">
                <Info size={16} className="text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <b>Deteksi Tipe Data:</b> Sebesar <b>{profile.categorical_stats.numeric_string_ratio}%</b> nilai non-kosong pada kolom ini berbentuk angka, namun saat ini tersimpan sebagai <b>{profile.dtype}</b>. Anda dapat mengubah tipenya ke <i>Int</i> atau <i>Float</i> di tab <b>Cleaning & Preview</b> untuk memperoleh statistik numerik & histogram.
                </div>
              </div>
            )}

            {/* 4 Kartu Ringkasan Kolom */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200/80">
                <div className="text-xs font-bold uppercase text-slate-400">Terisi (Non-Null)</div>
                <div className="text-xl font-bold text-slate-800 mt-1">
                  {profile.non_null_count.toLocaleString('id-ID')}
                </div>
                <div className="text-xs text-emerald-600 font-medium mt-0.5">
                  {profile.total_rows > 0 ? ((profile.non_null_count / profile.total_rows) * 100).toFixed(2) : '0.00'}% valid
                </div>
              </div>

              <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200/80 flex flex-col justify-between">
                <div>
                  <div className="text-xs font-bold uppercase text-slate-400">Missing Values</div>
                  <div className={`text-xl font-bold mt-1 ${profile.missing_count > 0 ? 'text-red-600' : 'text-slate-800'}`}>
                    {profile.missing_count.toLocaleString('id-ID')}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <span className={`text-xs font-medium ${profile.missing_count > 0 ? 'text-red-500' : 'text-slate-400'}`}>
                    {profile.missing_pct}% baris
                  </span>
                  {profile.missing_count > 0 && (
                    <button
                      type="button"
                      onClick={() => onReviewColumnNulls(profile.column_name)}
                      disabled={loadingIssues}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-red-600 hover:text-white bg-red-50 hover:bg-red-500 border border-red-200 hover:border-red-500 px-2 py-0.5 rounded-md transition disabled:opacity-50"
                    >
                      <Trash2 size={11} /> Review Null
                    </button>
                  )}
                </div>
              </div>

              <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200/80">
                <div className="text-xs font-bold uppercase text-slate-400">Nilai Unik (Distinct)</div>
                <div className="text-xl font-bold text-slate-800 mt-1">
                  {profile.unique_count.toLocaleString('id-ID')}
                </div>
                <div className="text-xs text-blue-600 font-medium mt-0.5">
                  {profile.unique_pct}% kardinalitas
                </div>
              </div>

              <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200/80">
                <div className="text-xs font-bold uppercase text-slate-400">
                  {profile.numeric_stats
                    ? 'Outlier (IQR)'
                    : profile.categorical_stats
                    ? 'Panjang Karakter'
                    : profile.datetime_stats
                    ? 'Rentang Waktu'
                    : 'Status Kelengkapan'}
                </div>
                {profile.numeric_stats ? (
                  <>
                    <div className={`text-xl font-bold mt-1 ${profile.numeric_stats.outlier_count > 0 ? 'text-amber-600' : 'text-slate-800'}`}>
                      {profile.numeric_stats.outlier_count.toLocaleString('id-ID')}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{profile.numeric_stats.outlier_pct}% di luar pagar IQR</div>
                  </>
                ) : profile.categorical_stats ? (
                  <>
                    <div className="text-xl font-bold text-slate-800 mt-1">
                      {profile.categorical_stats.min_length} – {profile.categorical_stats.max_length}{' '}
                      <span className="text-xs font-normal text-slate-400">karakter</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">Rata-rata {profile.categorical_stats.avg_length} karakter</div>
                  </>
                ) : profile.datetime_stats ? (
                  <>
                    <div className="text-xl font-bold text-slate-800 mt-1">
                      {profile.datetime_stats.span_days.toLocaleString('id-ID')}{' '}
                      <span className="text-xs font-normal text-slate-400">hari</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">Selisih tanggal awal & akhir</div>
                  </>
                ) : (
                  <>
                    <div className="text-xl font-bold text-slate-800 mt-1">
                      {profile.missing_count === 0 ? 'Lengkap' : 'Parsial'}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">Pemeriksaan kelengkapan</div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* SECTION KHUSUS NUMERIK */}
          {profile.numeric_stats && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <h4 className="font-bold text-slate-800 text-base">Statistik Deskriptif Numerik</h4>
                <div className="divide-y divide-slate-100 text-sm">
                  {[
                    { label: 'Minimum (Min)', value: profile.numeric_stats.min },
                    { label: 'Kuartil 1 (Q1 / 25%)', value: profile.numeric_stats.q1 },
                    { label: 'Median (Q2 / 50%)', value: profile.numeric_stats.median, highlight: true },
                    { label: 'Rata-rata (Mean)', value: profile.numeric_stats.mean, highlight: true },
                    { label: 'Kuartil 3 (Q3 / 75%)', value: profile.numeric_stats.q3 },
                    { label: 'Maksimum (Max)', value: profile.numeric_stats.max },
                    { label: 'Standar Deviasi (Std)', value: profile.numeric_stats.std },
                    { label: 'Interquartile Range (IQR)', value: profile.numeric_stats.iqr },
                    { label: 'Jumlah Nilai Nol (0)', value: profile.numeric_stats.zero_count },
                    { label: 'Jumlah Nilai Negatif (< 0)', value: profile.numeric_stats.negative_count },
                  ].map((item) => (
                    <div key={item.label} className="py-2.5 flex items-center justify-between">
                      <span className="text-slate-500">{item.label}</span>
                      <span className={`font-mono font-semibold ${item.highlight ? 'text-blue-600' : 'text-slate-800'}`}>
                        {item.value !== null && item.value !== undefined ? item.value.toLocaleString('id-ID') : '-'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-7 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-4">
                <div>
                  <h4 className="font-bold text-slate-800 text-base">Distribusi Frekuensi (Histogram)</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Sebaran jumlah observasi pada setiap rentang interval nilai aktual.
                  </p>
                </div>

                {profile.numeric_stats.histogram.length > 0 ? (
                  <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                    {(() => {
                      const maxBinCount = Math.max(...profile.numeric_stats!.histogram.map((b) => b.count), 1);
                      return profile.numeric_stats!.histogram.map((bin, i) => {
                        const widthPct = (bin.count / maxBinCount) * 100;
                        return (
                          <div key={i} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-mono text-slate-600 truncate max-w-[60%]" title={bin.label}>
                                {bin.label}
                              </span>
                              <span className="font-mono text-slate-700 font-semibold">
                                {bin.count.toLocaleString('id-ID')} <span className="text-slate-400 font-normal">({bin.pct}%)</span>
                              </span>
                            </div>
                            <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                style={{ width: `${Math.max(widthPct, bin.count > 0 ? 2 : 0)}%` }}
                                className="h-full bg-blue-500 rounded-full transition-all duration-300"
                              />
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                ) : (
                  <div className="py-12 text-center text-sm text-slate-400">
                    Tidak ada nilai numerik valid untuk membentuk histogram.
                  </div>
                )}

                {profile.numeric_stats.lower_fence !== null && profile.numeric_stats.upper_fence !== null && (
                  <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-xs text-slate-500 flex flex-wrap justify-between gap-2">
                    <span>
                      Batas Wajar Bawah (IQR): <b className="font-mono text-slate-700">{profile.numeric_stats.lower_fence.toLocaleString('id-ID')}</b>
                    </span>
                    <span>
                      Batas Wajar Atas (IQR): <b className="font-mono text-slate-700">{profile.numeric_stats.upper_fence.toLocaleString('id-ID')}</b>
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION KHUSUS KATEGORIKAL / TEKS */}
          {profile.categorical_stats && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <h4 className="font-bold text-slate-800 text-base">Ringkasan Teks & Karakter</h4>
                <div className="divide-y divide-slate-100 text-sm">
                  <div className="py-2.5 flex justify-between">
                    <span className="text-slate-500">Total Non-Null</span>
                    <span className="font-mono font-semibold text-slate-800">{profile.categorical_stats.count.toLocaleString('id-ID')}</span>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-slate-500">String Kosong ("")</span>
                    <span className={`font-mono font-semibold ${profile.categorical_stats.empty_string_count > 0 ? 'text-amber-600' : 'text-slate-800'}`}>
                      {profile.categorical_stats.empty_string_count.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-slate-500">Hanya Spasi (Whitespace)</span>
                    <span className={`font-mono font-semibold ${profile.categorical_stats.whitespace_only_count > 0 ? 'text-amber-600' : 'text-slate-800'}`}>
                      {profile.categorical_stats.whitespace_only_count.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-slate-500">Panjang Minimum</span>
                    <span className="font-mono font-semibold text-slate-800">{profile.categorical_stats.min_length} karakter</span>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-slate-500">Panjang Maksimum</span>
                    <span className="font-mono font-semibold text-slate-800">{profile.categorical_stats.max_length} karakter</span>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-slate-500">Rata-rata Panjang</span>
                    <span className="font-mono font-semibold text-blue-600">{profile.categorical_stats.avg_length} karakter</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-8 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-slate-800 text-base">Top Kategori Paling Sering Muncul</h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Menampilkan hingga 15 nilai dengan frekuensi kemunculan tertinggi.
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-slate-400">
                    {profile.unique_count.toLocaleString('id-ID')} kategori unik
                  </span>
                </div>

                {profile.categorical_stats.top_categories.length > 0 ? (
                  <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                    {(() => {
                      const maxCatCount = Math.max(...profile.categorical_stats!.top_categories.map((c) => c.count), 1);
                      return profile.categorical_stats!.top_categories.map((cat, idx) => {
                        const widthPct = (cat.count / maxCatCount) * 100;
                        return (
                          <div key={`${cat.value}-${idx}`} className="space-y-1">
                            <div className="flex items-center justify-between text-xs gap-3">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono text-[11px] text-slate-400 w-5 shrink-0">{idx + 1}.</span>
                                <span
                                  className={`truncate font-medium ${cat.is_empty ? 'italic text-amber-600' : 'text-slate-700'}`}
                                  title={cat.value}
                                >
                                  {cat.value}
                                </span>
                              </div>
                              <span className="font-mono text-slate-700 font-semibold shrink-0">
                                {cat.count.toLocaleString('id-ID')} <span className="text-slate-400 font-normal">({cat.pct}%)</span>
                              </span>
                            </div>
                            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                style={{ width: `${Math.max(widthPct, 2)}%` }}
                                className="h-full bg-purple-500 rounded-full transition-all duration-300"
                              />
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                ) : (
                  <div className="py-12 text-center text-sm text-slate-400">
                    Seluruh baris pada kolom ini bernilai null.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION KHUSUS TANGGAL / WAKTU */}
          {profile.datetime_stats && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <h4 className="font-bold text-slate-800 text-base">Rentang Waktu</h4>
                <div className="divide-y divide-slate-100 text-sm">
                  <div className="py-2.5 flex justify-between">
                    <span className="text-slate-500">Tanggal Paling Awal</span>
                    <span className="font-mono font-semibold text-slate-800">{profile.datetime_stats.min_date || '-'}</span>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-slate-500">Tanggal Paling Akhir</span>
                    <span className="font-mono font-semibold text-slate-800">{profile.datetime_stats.max_date || '-'}</span>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-slate-500">Durasi Rentang</span>
                    <span className="font-mono font-semibold text-emerald-600">{profile.datetime_stats.span_days.toLocaleString('id-ID')} hari</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-8 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <h4 className="font-bold text-slate-800 text-base">Distribusi Per Periode (Tahun-Bulan)</h4>
                {profile.datetime_stats.timeline.length > 0 ? (
                  <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                    {(() => {
                      const maxPeriodCount = Math.max(...profile.datetime_stats!.timeline.map((t) => t.count), 1);
                      return profile.datetime_stats!.timeline.map((t) => (
                        <div key={t.period} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-mono font-semibold text-slate-700">{t.period}</span>
                            <span className="font-mono text-slate-600">
                              {t.count.toLocaleString('id-ID')} ({t.pct}%)
                            </span>
                          </div>
                          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              style={{ width: `${Math.max((t.count / maxPeriodCount) * 100, 2)}%` }}
                              className="h-full bg-emerald-500 rounded-full"
                            />
                          </div>
                        </div>
                      ));
                    })()}
                  </div>
                ) : (
                  <div className="py-8 text-center text-sm text-slate-400">Tidak ada data waktu valid.</div>
                )}
              </div>
            </div>
          )}

          {/* SECTION KHUSUS BOOLEAN */}
          {profile.boolean_stats && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <h4 className="font-bold text-slate-800 text-base">Distribusi Nilai Boolean</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-emerald-800">
                    <CheckCircle2 size={18} className="text-emerald-600" /> True (Benar)
                  </div>
                  <div className="font-mono font-bold text-emerald-900">
                    {profile.boolean_stats.true_count.toLocaleString('id-ID')} ({profile.boolean_stats.true_pct}%)
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-amber-800">
                    <AlertTriangle size={18} className="text-amber-600" /> False (Salah)
                  </div>
                  <div className="font-mono font-bold text-amber-900">
                    {profile.boolean_stats.false_count.toLocaleString('id-ID')} ({profile.boolean_stats.false_pct}%)
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Contoh Nilai Aktual (Sample Values) */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2">
              <Sparkles size={16} className="text-blue-500" /> Contoh Nilai Unik Aktual
            </h4>
            {profile.sample_values.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {profile.sample_values.map((val, idx) => (
                  <span
                    key={`${val}-${idx}`}
                    className="text-xs font-mono bg-slate-100 text-slate-700 border border-slate-200 px-3 py-1.5 rounded-lg max-w-xs truncate"
                    title={val}
                  >
                    {val === '' ? '(String Kosong)' : val}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">Tidak ada nilai non-null untuk ditampilkan.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}