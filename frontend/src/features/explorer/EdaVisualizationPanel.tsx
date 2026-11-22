import { useState, useEffect, useMemo, useCallback } from 'react';
import axios from 'axios';
import ReactECharts from 'echarts-for-react';
import {
  BarChart3,
  LineChart,
  PieChart,
  Activity,
  ScatterChart,
  BoxSelect,
  RefreshCw,
  Loader2,
  AlertCircle,
  Sparkles,
  Layers,
} from 'lucide-react';
import type { ColumnOverviewItem } from '../../store/useDataStore';

type EdaChartType = 'bar' | 'line' | 'pie' | 'histogram' | 'scatter' | 'boxplot';

interface EdaVisualizationPanelProps {
  filePath: string;
  sheetName?: string;
  dtypes: Record<string, string>;
  columnsOverview?: ColumnOverviewItem[];
}

export default function EdaVisualizationPanel({
  filePath,
  sheetName,
  dtypes,
  columnsOverview,
}: EdaVisualizationPanelProps) {
  const allColumns = useMemo(() => Object.keys(dtypes || {}), [dtypes]);

  const { numericColumns, categoricalColumns } = useMemo(() => {
    if (columnsOverview && columnsOverview.length > 0) {
      const nums = columnsOverview
        .filter((c) => c.semantic_type === 'numeric' && !c.is_identifier)
        .map((c) => c.name);
      const fallbackNums = columnsOverview.filter((c) => c.semantic_type === 'numeric').map((c) => c.name);
      const cats = columnsOverview
        .filter((c) => c.semantic_type === 'categorical' || c.semantic_type === 'datetime' || c.semantic_type === 'boolean')
        .map((c) => c.name);
      return {
        numericColumns: nums.length > 0 ? nums : fallbackNums,
        categoricalColumns: cats.length > 0 ? cats : allColumns,
      };
    }

    const nums = allColumns.filter((col) => {
      const dt = (dtypes[col] || '').toLowerCase();
      return dt.includes('int') || dt.includes('float') || dt.includes('decimal');
    });
    const cats = allColumns.filter((col) => !nums.includes(col));
    return {
      numericColumns: nums,
      categoricalColumns: cats.length > 0 ? cats : allColumns,
    };
  }, [allColumns, dtypes, columnsOverview]);

  const [chartType, setChartType] = useState<EdaChartType>('bar');
  const [xColumn, setXColumn] = useState<string>('');
  const [yColumn, setYColumn] = useState<string>('');
  const [aggFunc, setAggFunc] = useState<string>('sum');
  const [topN, setTopN] = useState<number>(15);
  const [bins, setBins] = useState<number>(12);
  const [sortBy, setSortBy] = useState<string>('value_desc');

  const [chartData, setChartData] = useState<any | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Inisialisasi pilihan kolom default yang cerdas saat dataset atau tipe grafik berubah
  useEffect(() => {
    if (allColumns.length === 0) return;

    const defaultCat = categoricalColumns[0] || allColumns[0] || '';
    const defaultNum1 = numericColumns[0] || allColumns[0] || '';
    const defaultNum2 = numericColumns[1] || numericColumns[0] || allColumns[1] || allColumns[0] || '';

    if (chartType === 'histogram') {
      if (!xColumn || !numericColumns.includes(xColumn)) {
        setXColumn(defaultNum1);
      }
    } else if (chartType === 'scatter') {
      if (!xColumn || !numericColumns.includes(xColumn)) {
        setXColumn(defaultNum1);
      }
      if (!yColumn || !numericColumns.includes(yColumn) || yColumn === xColumn) {
        setYColumn(defaultNum2);
      }
    } else if (chartType === 'boxplot') {
      if (!yColumn || !numericColumns.includes(yColumn)) {
        setYColumn(defaultNum1);
      }
      if (xColumn && !allColumns.includes(xColumn)) {
        setXColumn('');
      }
    } else {
      // bar, line, pie
      if (!xColumn || !allColumns.includes(xColumn)) {
        setXColumn(defaultCat);
      }
      if (!yColumn || !allColumns.includes(yColumn)) {
        setYColumn(defaultNum1);
      }
      if (numericColumns.length === 0 && aggFunc !== 'count') {
        setAggFunc('count');
      }
    }
  }, [chartType, allColumns, categoricalColumns, numericColumns]);

  const fetchChartData = useCallback(async () => {
    if (!filePath || allColumns.length === 0) return;

    // Validasi minimum parameter sebelum memanggil API
    if (chartType === 'histogram' && !xColumn) return;
    if (chartType === 'scatter' && (!xColumn || !yColumn)) return;
    if (chartType === 'boxplot' && !yColumn) return;
    if (['bar', 'line', 'pie'].includes(chartType) && (!xColumn || (aggFunc !== 'count' && !yColumn))) return;

    setLoading(true);
    setError(null);
    try {
      const res = await axios.post('/api/analysis/eda-chart', {
        file_path: filePath,
        sheet_name: sheetName || null,
        chart_type: chartType,
        x_column: xColumn || null,
        y_column: yColumn || null,
        agg_func: aggFunc,
        top_n: topN,
        bins,
        sort_by: sortBy,
      });
      setChartData(res.data.data);
    } catch (err: any) {
      const msg =
        typeof err.response?.data?.detail === 'string'
          ? err.response.data.detail
          : 'Gagal memuat visualisasi grafik.';
      setError(msg);
      setChartData(null);
    } finally {
      setLoading(false);
    }
  }, [filePath, sheetName, chartType, xColumn, yColumn, aggFunc, topN, bins, sortBy, allColumns.length]);

  useEffect(() => {
    fetchChartData();
  }, [fetchChartData]);

  // Konfigurasi Apache ECharts Option
  const echartsOption = useMemo(() => {
    if (!chartData) return {};

    const commonToolbox = {
      right: 16,
      top: 8,
      feature: {
        saveAsImage: {
          title: 'Unduh PNG',
          name: `eda_${chartData.chart_type}_${Date.now()}`,
          pixelRatio: 2,
        },
        restore: { title: 'Reset Zoom' },
      },
    };

    const ct = chartData.chart_type;

    if (ct === 'histogram') {
      return {
        color: ['#2563eb'],
        title: {
          text: chartData.title,
          left: 'center',
          top: 10,
          textStyle: { fontSize: 15, fontWeight: 'bold', color: '#1e293b' },
        },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
        },
        toolbox: commonToolbox,
        grid: { left: '6%', right: '5%', bottom: '18%', top: '16%', containLabel: true },
        xAxis: {
          type: 'category',
          name: chartData.x_label,
          nameLocation: 'middle',
          nameGap: 45,
          data: chartData.labels || [],
          axisLabel: { rotate: 28, fontSize: 11, color: '#475569' },
        },
        yAxis: {
          type: 'value',
          name: chartData.y_label,
          nameTextStyle: { color: '#64748b', fontSize: 11 },
          splitLine: { lineStyle: { color: '#f1f5f9' } },
        },
        series: [
          {
            name: 'Frekuensi',
            type: 'bar',
            barWidth: '88%',
            data: chartData.values || [],
            itemStyle: { borderRadius: [4, 4, 0, 0] },
          },
        ],
      };
    }

    if (ct === 'scatter') {
      return {
        color: ['#7c3aed'],
        title: {
          text: chartData.title,
          left: 'center',
          top: 10,
          textStyle: { fontSize: 15, fontWeight: 'bold', color: '#1e293b' },
        },
        tooltip: {
          trigger: 'item',
          formatter: (params: any) => {
            const [xv, yv] = params.value || [0, 0];
            return `<b>${chartData.x_label}:</b> ${Number(xv).toLocaleString('id-ID')}<br/><b>${chartData.y_label}:</b> ${Number(yv).toLocaleString('id-ID')}`;
          },
        },
        toolbox: commonToolbox,
        dataZoom: [
          { type: 'inside', xAxisIndex: 0 },
          { type: 'inside', yAxisIndex: 0 },
        ],
        grid: { left: '7%', right: '6%', bottom: '14%', top: '16%', containLabel: true },
        xAxis: {
          type: 'value',
          name: chartData.x_label,
          nameLocation: 'middle',
          nameGap: 30,
          scale: true,
          splitLine: { lineStyle: { color: '#f1f5f9' } },
        },
        yAxis: {
          type: 'value',
          name: chartData.y_label,
          scale: true,
          splitLine: { lineStyle: { color: '#f1f5f9' } },
        },
        series: [
          {
            type: 'scatter',
            symbolSize: 8,
            itemStyle: { opacity: 0.75 },
            data: chartData.points || [],
          },
        ],
      };
    }

    if (ct === 'boxplot') {
      return {
        title: {
          text: chartData.title,
          left: 'center',
          top: 10,
          textStyle: { fontSize: 15, fontWeight: 'bold', color: '#1e293b' },
        },
        tooltip: {
          trigger: 'item',
          axisPointer: { type: 'shadow' },
        },
        toolbox: commonToolbox,
        grid: { left: '7%', right: '5%', bottom: '16%', top: '16%', containLabel: true },
        xAxis: {
          type: 'category',
          data: chartData.categories || [],
          axisLabel: { rotate: (chartData.categories?.length || 0) > 6 ? 25 : 0, color: '#475569' },
        },
        yAxis: {
          type: 'value',
          name: chartData.y_label,
          splitLine: { lineStyle: { color: '#f1f5f9' } },
        },
        series: [
          {
            name: 'Distribusi Kuartil',
            type: 'boxplot',
            data: chartData.box_data || [],
            itemStyle: {
              color: '#dbeafe',
              borderColor: '#2563eb',
              borderWidth: 1.5,
            },
          },
          {
            name: 'Outlier',
            type: 'scatter',
            data: chartData.outliers || [],
            symbolSize: 7,
            itemStyle: { color: '#ef4444', opacity: 0.8 },
          },
        ],
      };
    }

    if (ct === 'pie') {
      const pieSeriesData = (chartData.categories || []).map((name: string, idx: number) => ({
        name,
        value: chartData.values?.[idx] ?? 0,
      }));
      return {
        title: {
          text: chartData.title,
          left: 'center',
          top: 10,
          textStyle: { fontSize: 15, fontWeight: 'bold', color: '#1e293b' },
        },
        tooltip: {
          trigger: 'item',
          formatter: '{b}: <b>{c}</b> ({d}%)',
        },
        legend: {
          type: 'scroll',
          orient: 'vertical',
          right: 16,
          top: 56,
          bottom: 20,
          textStyle: { fontSize: 11, color: '#475569' },
        },
        toolbox: commonToolbox,
        series: [
          {
            name: chartData.y_label,
            type: 'pie',
            radius: ['42%', '72%'],
            center: ['40%', '55%'],
            avoidLabelOverlap: true,
            itemStyle: {
              borderRadius: 6,
              borderColor: '#fff',
              borderWidth: 2,
            },
            label: {
              show: true,
              formatter: '{b}: {d}%',
              fontSize: 11,
            },
            data: pieSeriesData,
          },
        ],
      };
    }

    // Default: BAR atau LINE
    const isLine = ct === 'line';
    return {
      color: [isLine ? '#059669' : '#2563eb'],
      title: {
        text: chartData.title,
        left: 'center',
        top: 10,
        textStyle: { fontSize: 15, fontWeight: 'bold', color: '#1e293b' },
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: isLine ? 'line' : 'shadow' },
      },
      toolbox: commonToolbox,
      dataZoom: [
        { type: 'inside', xAxisIndex: 0 },
      ],
      grid: { left: '6%', right: '5%', bottom: '18%', top: '16%', containLabel: true },
      xAxis: {
        type: 'category',
        name: chartData.x_label,
        nameLocation: 'middle',
        nameGap: 48,
        data: chartData.categories || [],
        axisLabel: {
          rotate: (chartData.categories?.length || 0) > 7 ? 28 : 0,
          fontSize: 11,
          color: '#475569',
          formatter: (val: string) => (val.length > 20 ? `${val.slice(0, 18)}…` : val),
        },
      },
      yAxis: {
        type: 'value',
        name: chartData.y_label,
        nameTextStyle: { color: '#64748b', fontSize: 11 },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      series: [
        {
          name: chartData.y_label,
          type: isLine ? 'line' : 'bar',
          smooth: isLine,
          symbolSize: 7,
          areaStyle: isLine ? { opacity: 0.15 } : undefined,
          barMaxWidth: 46,
          itemStyle: isLine ? undefined : { borderRadius: [5, 5, 0, 0] },
          data: chartData.values || [],
        },
      ],
    };
  }, [chartData]);

  const chartTypeButtons: { id: EdaChartType; label: string; icon: any }[] = [
    { id: 'bar', label: 'Bar Chart', icon: BarChart3 },
    { id: 'line', label: 'Line / Tren', icon: LineChart },
    { id: 'pie', label: 'Pie / Proporsi', icon: PieChart },
    { id: 'histogram', label: 'Histogram', icon: Activity },
    { id: 'scatter', label: 'Scatter Korelasi', icon: ScatterChart },
    { id: 'boxplot', label: 'Box Plot Outlier', icon: BoxSelect },
  ];

  const selectClass =
    'w-full bg-white border border-slate-300 text-slate-700 text-sm rounded-xl px-3 py-2.5 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10';

  return (
    <div className="space-y-6">
      {/* Header & Pemilih Tipe Grafik */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold text-slate-800">EDA Visualization (Apache ECharts)</h3>
              {sheetName && (
                <span className="text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  <Layers size={12} /> {sheetName}
                </span>
              )}
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              Eksplorasi pola distribusi, perbandingan kategori, korelasi antar variabel, dan deteksi outlier secara visual.
            </p>
          </div>

          <button
            type="button"
            onClick={fetchChartData}
            disabled={loading}
            className="bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin text-blue-600' : ''} />
            Perbarui Grafik
          </button>
        </div>

        {/* Tombol Pilihan 6 Jenis Chart */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {chartTypeButtons.map((btn) => {
            const Icon = btn.icon;
            const active = chartType === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => setChartType(btn.id)}
                className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition ${
                  active
                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                    : 'bg-slate-50/70 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Icon size={15} /> {btn.label}
              </button>
            );
          })}
        </div>

        {/* Panel Konfigurasi Parameter Dinamis sesuai Tipe Grafik */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
          {chartType === 'histogram' && (
            <>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                  Kolom Numerik
                </label>
                <select value={xColumn} onChange={(e) => setXColumn(e.target.value)} className={selectClass}>
                  {(numericColumns.length > 0 ? numericColumns : allColumns).map((col) => (
                    <option key={col} value={col}>
                      {col}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                  Jumlah Interval (Bins)
                </label>
                <select value={bins} onChange={(e) => setBins(Number(e.target.value))} className={selectClass}>
                  <option value={8}>8 Interval</option>
                  <option value={10}>10 Interval</option>
                  <option value={12}>12 Interval</option>
                  <option value={15}>15 Interval</option>
                  <option value={20}>20 Interval</option>
                </select>
              </div>
            </>
          )}

          {chartType === 'scatter' && (
            <>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                  Sumbu X (Numerik)
                </label>
                <select value={xColumn} onChange={(e) => setXColumn(e.target.value)} className={selectClass}>
                  {(numericColumns.length > 0 ? numericColumns : allColumns).map((col) => (
                    <option key={col} value={col}>
                      {col}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                  Sumbu Y (Numerik)
                </label>
                <select value={yColumn} onChange={(e) => setYColumn(e.target.value)} className={selectClass}>
                  {(numericColumns.length > 0 ? numericColumns : allColumns).map((col) => (
                    <option key={col} value={col}>
                      {col}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {chartType === 'boxplot' && (
            <>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                  Nilai Numerik (Y)
                </label>
                <select value={yColumn} onChange={(e) => setYColumn(e.target.value)} className={selectClass}>
                  {(numericColumns.length > 0 ? numericColumns : allColumns).map((col) => (
                    <option key={col} value={col}>
                      {col}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                  Kelompokkan Berdasarkan (Opsional)
                </label>
                <select value={xColumn} onChange={(e) => setXColumn(e.target.value)} className={selectClass}>
                  <option value="">-- Keseluruhan (Tanpa Kelompok) --</option>
                  {categoricalColumns.map((col) => (
                    <option key={col} value={col}>
                      {col}
                    </option>
                  ))}
                </select>
              </div>
              {xColumn && (
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                    Maksimal Kelompok
                  </label>
                  <select value={topN} onChange={(e) => setTopN(Number(e.target.value))} className={selectClass}>
                    <option value={5}>Top 5 Kelompok</option>
                    <option value={10}>Top 10 Kelompok</option>
                    <option value={15}>Top 15 Kelompok</option>
                  </select>
                </div>
              )}
            </>
          )}

          {['bar', 'line', 'pie'].includes(chartType) && (
            <>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                  Sumbu X (Kategori / Dimensi)
                </label>
                <select value={xColumn} onChange={(e) => setXColumn(e.target.value)} className={selectClass}>
                  {allColumns.map((col) => (
                    <option key={col} value={col}>
                      {col}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                  Fungsi Agregasi
                </label>
                <select value={aggFunc} onChange={(e) => setAggFunc(e.target.value)} className={selectClass}>
                  <option value="sum">Total (SUM)</option>
                  <option value="avg">Rata-rata (AVG)</option>
                  <option value="count">Jumlah Baris (COUNT)</option>
                  <option value="max">Nilai Maksimum (MAX)</option>
                  <option value="min">Nilai Minimum (MIN)</option>
                </select>
              </div>

              {aggFunc !== 'count' && (
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                    Sumbu Y (Nilai Numerik)
                  </label>
                  <select value={yColumn} onChange={(e) => setYColumn(e.target.value)} className={selectClass}>
                    {(numericColumns.length > 0 ? numericColumns : allColumns).map((col) => (
                      <option key={col} value={col}>
                        {col}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                  Batas & Urutan Tampilan
                </label>
                <div className="flex gap-2">
                  <select value={topN} onChange={(e) => setTopN(Number(e.target.value))} className={selectClass}>
                    <option value={10}>Top 10</option>
                    <option value={15}>Top 15</option>
                    <option value={25}>Top 25</option>
                    <option value={50}>Top 50</option>
                  </select>
                  <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className={selectClass}>
                    <option value="value_desc">Tertinggi</option>
                    <option value="value_asc">Terendah</option>
                    <option value="label_asc">Label A-Z</option>
                    <option value="label_desc">Label Z-A</option>
                  </select>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Kanvas Grafik Apache ECharts + Panel Insight */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        {loading ? (
          <div className="h-[420px] flex flex-col items-center justify-center text-slate-500">
            <Loader2 size={36} className="animate-spin text-blue-600 mb-3" />
            <p className="font-semibold text-slate-700">Menyusun visualisasi grafik...</p>
          </div>
        ) : error ? (
          <div className="h-[360px] flex flex-col items-center justify-center text-center space-y-3">
            <div className="bg-red-50 p-3 rounded-full text-red-500">
              <AlertCircle size={32} />
            </div>
            <h4 className="font-bold text-slate-800">Tidak Dapat Menampilkan Grafik</h4>
            <p className="text-sm text-slate-500 max-w-md">{error}</p>
          </div>
        ) : chartData ? (
          <div className="space-y-5">
            <div className="w-full h-[430px]">
              <ReactECharts
                option={echartsOption}
                style={{ height: '100%', width: '100%' }}
                notMerge={true}
                lazyUpdate={true}
              />
            </div>

            {/* Ringkasan Insight Otomatis di Bawah Grafik */}
            {chartData.insights && (
              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-2 font-bold text-slate-700">
                  <Sparkles size={16} className="text-blue-600" /> Ringkasan Insight Grafik:
                </div>

                {['bar', 'line', 'pie'].includes(chartData.chart_type) && (
                  <div className="flex flex-wrap gap-x-6 gap-y-2 text-slate-600">
                    <span>
                      Tertinggi: <b className="text-slate-800">{chartData.insights.top_category}</b> (
                      {Number(chartData.insights.top_value).toLocaleString('id-ID')})
                    </span>
                    <span>
                      Terendah: <b className="text-slate-800">{chartData.insights.bottom_category}</b> (
                      {Number(chartData.insights.bottom_value).toLocaleString('id-ID')})
                    </span>
                    <span>
                      Rata-rata Ditampilkan:{' '}
                      <b className="text-blue-600">{Number(chartData.insights.avg_displayed).toLocaleString('id-ID')}</b>
                    </span>
                    <span>
                      Cakupan: <b>{chartData.insights.displayed_categories}</b> dari{' '}
                      <b>{chartData.insights.total_categories}</b> kategori
                    </span>
                  </div>
                )}

                {chartData.chart_type === 'histogram' && (
                  <div className="flex flex-wrap gap-x-6 gap-y-2 text-slate-600">
                    <span>
                      Observasi Valid: <b>{Number(chartData.insights.total_valid).toLocaleString('id-ID')}</b>
                    </span>
                    <span>
                      Mean: <b className="text-blue-600">{Number(chartData.insights.mean).toLocaleString('id-ID')}</b>
                    </span>
                    <span>
                      Median: <b className="text-blue-600">{Number(chartData.insights.median).toLocaleString('id-ID')}</b>
                    </span>
                    <span>
                      Rentang: <b>{Number(chartData.insights.min).toLocaleString('id-ID')}</b> s/d{' '}
                      <b>{Number(chartData.insights.max).toLocaleString('id-ID')}</b>
                    </span>
                  </div>
                )}

                {chartData.chart_type === 'scatter' && (
                  <div className="flex flex-wrap gap-x-6 gap-y-2 text-slate-600">
                    <span>
                      Titik Valid: <b>{Number(chartData.insights.displayed_points).toLocaleString('id-ID')}</b> dari{' '}
                      <b>{Number(chartData.insights.total_points).toLocaleString('id-ID')}</b>
                    </span>
                    <span>
                      Korelasi Pearson (r):{' '}
                      <b className="text-purple-700 font-mono">
                        {chartData.insights.correlation !== null ? chartData.insights.correlation : 'Tidak terdefinisi'}
                      </b>
                    </span>
                  </div>
                )}

                {chartData.chart_type === 'boxplot' && (
                  <div className="flex flex-wrap gap-x-6 gap-y-2 text-slate-600">
                    <span>
                      Jumlah Kelompok: <b>{chartData.insights.groups_count}</b>
                    </span>
                    <span>
                      Total Titik Outlier:{' '}
                      <b className={chartData.insights.total_outliers > 0 ? 'text-red-600' : 'text-emerald-600'}>
                        {Number(chartData.insights.total_outliers).toLocaleString('id-ID')}
                      </b>
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}