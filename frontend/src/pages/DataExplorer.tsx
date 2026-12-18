import { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import {
  UploadCloud,
  FileSpreadsheet,
  Loader2,
  Wand2,
  Download,
  Search,
  Clock,
  Trash2,
  Edit2,
  FolderOpen,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Undo2,
  Redo2,
  X,
  FileText,
  CheckCircle2,
  Replace,
  AlertTriangle,
  Layers,
  ArrowUpToLine,
  BarChart3,
  Table2,
  Microscope,
  ShieldCheck,
  PieChart,
} from 'lucide-react';
import { useDataStore, type QualityIssueItem } from '../store/useDataStore';
import DatasetSummaryPanel from '../features/explorer/DatasetSummaryPanel';
import ColumnProfilingPanel from '../features/explorer/ColumnProfilingPanel';
import DataQualityPanel from '../features/explorer/DataQualityPanel';
import EdaVisualizationPanel from '../features/explorer/EdaVisualizationPanel';

type WorkspaceTab = 'cleaning' | 'summary' | 'profiling' | 'quality' | 'visualization';

export default function DataExplorer() {
  const {
    result,
    setResult,
    summary,
    setSummary,
    selectedProfileColumn,
    setSelectedProfileColumn,
    columnProfile,
    setColumnProfile,
    qualityReport,
    setQualityReport,
  } = useDataStore();

  const [datasets, setDatasets] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingList, setLoadingList] = useState(false);
  const [activeLogs, setActiveLogs] = useState<any[] | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Tab, Summary, Profiling & Quality state
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('cleaning');
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [loadingQuality, setLoadingQuality] = useState(false);
  const [qualityError, setQualityError] = useState<string | null>(null);

  // Cleaning state
  const [isCleaning, setIsCleaning] = useState(false);
  const [showCleaningTools, setShowCleaningTools] = useState(true);
  const [analysisDirty, setAnalysisDirty] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [undoCount, setUndoCount] = useState(0);
  const [redoCount, setRedoCount] = useState(0);
  const [dtypeCol, setDtypeCol] = useState('');
  const [dtypeTarget, setDtypeTarget] = useState('str');
  const [filterCol, setFilterCol] = useState('');
  const [filterVal, setFilterVal] = useState('');
  const [sortCol, setSortCol] = useState('');
  const [sortDesc, setSortDesc] = useState(false);
  const [headerRow, setHeaderRow] = useState('');
  const [dropRowsAbove, setDropRowsAbove] = useState(true);
  const [findCol, setFindCol] = useState('');
  const [findVal, setFindVal] = useState('');
  const [replaceVal, setReplaceVal] = useState('');
  const [textCol, setTextCol] = useState('');
  const [textMode, setTextMode] = useState('trim');
  const [fillCol, setFillCol] = useState('');
  const [fillStrategy, setFillStrategy] = useState('custom');
  const [fillVal, setFillVal] = useState('');
  const [currencyCol, setCurrencyCol] = useState('');
  const [dropCol, setDropCol] = useState('');
  const [dupSubsetCol, setDupSubsetCol] = useState('');

  // Inline editing & table search
  const [editingCell, setEditingCell] = useState<{ row: number; col: string; initialVal: string } | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [editingHeader, setEditingHeader] = useState<string | null>(null);
  const [headerEditValue, setHeaderEditValue] = useState('');
  const [tableSearch, setTableSearch] = useState('');

  // Modals
  const [issueModal, setIssueModal] = useState<{
    type: 'duplicates' | 'nulls';
    data: any[];
    totalMatched?: number;
    columnName?: string;
  } | null>(null);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [loadingIssues, setLoadingIssues] = useState(false);
  const [successModal, setSuccessModal] = useState<{ title: string; message: string } | null>(null);
  const [uploadSuccessModal, setUploadSuccessModal] = useState<any | null>(null);

  const fetchDatasets = async () => {
    setLoadingList(true);
    try {
      const res = await axios.get('/api/datasets/');
      setDatasets(res.data.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    if (!result) fetchDatasets();
  }, [result]);

  const fetchSummary = useCallback(
    async (filePath: string, sheetName?: string) => {
      if (!filePath) return;
      setLoadingSummary(true);
      setSummaryError(null);
      try {
        const res = await axios.post('/api/analysis/summary', {
          file_path: filePath,
          sheet_name: sheetName || null,
        });
        setSummary(res.data.data);
      } catch (err: any) {
        const msg =
          typeof err.response?.data?.detail === 'string'
            ? err.response.data.detail
            : 'Gagal memuat ringkasan dataset.';
        setSummaryError(msg);
      } finally {
        setLoadingSummary(false);
      }
    },
    [setSummary]
  );

  const fetchColumnProfile = useCallback(
    async (filePath: string, columnName: string, sheetName?: string) => {
      if (!filePath || !columnName) return;
      setLoadingProfile(true);
      setProfileError(null);
      try {
        const res = await axios.post('/api/analysis/column-profile', {
          file_path: filePath,
          column_name: columnName,
          sheet_name: sheetName || null,
        });
        setColumnProfile(res.data.data);
      } catch (err: any) {
        const msg =
          typeof err.response?.data?.detail === 'string'
            ? err.response.data.detail
            : 'Gagal memuat profil kolom.';
        setProfileError(msg);
      } finally {
        setLoadingProfile(false);
      }
    },
    [setColumnProfile]
  );

  const fetchQualityReport = useCallback(
    async (filePath: string, sheetName?: string) => {
      if (!filePath) return;
      setLoadingQuality(true);
      setQualityError(null);
      try {
        const res = await axios.post('/api/analysis/quality-report', {
          file_path: filePath,
          sheet_name: sheetName || null,
        });
        setQualityReport(res.data.data);
      } catch (err: any) {
        const msg =
          typeof err.response?.data?.detail === 'string'
            ? err.response.data.detail
            : 'Gagal memuat laporan kualitas data.';
        setQualityError(msg);
      } finally {
        setLoadingQuality(false);
      }
    },
    [setQualityReport]
  );

  const handleInspectColumnFromSummary = (columnName: string) => {
    if (!result?.file_path) return;
    const activeSheet = result.current_sheet || result.sheet_names?.[0] || '';
    setSelectedProfileColumn(columnName);
    setColumnProfile(null);
    setActiveTab('profiling');
    fetchColumnProfile(result.file_path, columnName, activeSheet);
  };

  const handleUpload = async (file: File) => {
    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const response = await axios.post('/api/datasets/import', formData);
      setUploadSuccessModal(response.data.data);
      fetchDatasets();
    } catch (err) {
      alert('Gagal mengunggah file');
    } finally {
      setUploading(false);
    }
  };

  const handleOpen = async (id: number) => {
    setLoadingList(true);
    setResult(null);
    setSummary(null);
    setColumnProfile(null);
    setQualityReport(null);
    setActiveTab('cleaning');
    try {
      const res = await axios.get(`/api/datasets/${id}/load`);
      const loadedData = res.data.data;
      const activeSheet = loadedData.current_sheet || loadedData.sheet_names?.[0] || '';
      const cols = Object.keys(loadedData.dtypes || {});
      const defaultCol = cols[0] || '';

      setResult({
        ...loadedData,
        current_sheet: activeSheet,
      });
      setSelectedProfileColumn(defaultCol);
      fetchSummary(loadedData.file_path, activeSheet);
      fetchQualityReport(loadedData.file_path, activeSheet);
    } catch (err) {
      alert('Gagal membuka dataset');
    } finally {
      setLoadingList(false);
    }
  };

  const handleLoadSheet = async (id: number, sheetName: string) => {
    if (!sheetName || !result) return;
    setIsCleaning(true);
    setHeaderRow('');
    setFindCol('');
    setFindVal('');
    setReplaceVal('');
    setFilterCol('');
    setFilterVal('');
    setDtypeCol('');
    setSortCol('');
    setTableSearch('');
    setEditingCell(null);
    setEditingHeader(null);

    try {
      const res = await axios.get(`/api/datasets/${id}/load?sheet=${encodeURIComponent(sheetName)}`);
      const incoming = res.data.data;
      const resolvedSheet = incoming.current_sheet || sheetName;
      const newCols = Object.keys(incoming.dtypes || {});
      const nextCol = newCols.includes(selectedProfileColumn) ? selectedProfileColumn : newCols[0] || '';

      setResult({
        ...result,
        ...incoming,
        current_sheet: resolvedSheet,
        sheet_names:
          incoming.sheet_names && incoming.sheet_names.length > 0 ? incoming.sheet_names : result.sheet_names,
      });
      setSelectedProfileColumn(nextCol);
      setColumnProfile(null);
      fetchSummary(result.file_path, resolvedSheet);
      fetchQualityReport(result.file_path, resolvedSheet);
      if (activeTab === 'profiling' && nextCol) {
        fetchColumnProfile(result.file_path, nextCol, resolvedSheet);
      }
    } catch (err) {
      alert('Gagal memuat sheet');
    } finally {
      setIsCleaning(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Yakin ingin menghapus dataset ini?')) return;
    try {
      await axios.delete(`/api/datasets/${id}`);
      fetchDatasets();
    } catch (err) {
      alert('Gagal menghapus dataset');
    }
  };

  const handleRenameDataset = async (id: number, oldName: string) => {
    const newName = prompt('Masukkan nama baru:', oldName);
    if (!newName || newName === oldName) return;
    try {
      await axios.put(`/api/datasets/${id}?new_name=${encodeURIComponent(newName)}`);
      fetchDatasets();
    } catch (err) {
      alert('Gagal mengubah nama');
    }
  };

  const applyCleaning = async (action: string, params: any = null) => {
    if (!result?.file_path) return;
    setIsCleaning(true);
    try {
      const activeSheet = result.current_sheet || result.sheet_names?.[0];
      const payload = { file_path: result.file_path, operations: [{ action, params }], sheet_name: activeSheet };
      const response = await axios.post('/api/cleaning/', payload);
      const cleaned = response.data.data;

      const incomingSheets = cleaned.sheet_names;
      const preservedSheets =
        incomingSheets && incomingSheets.length >= (result.sheet_names?.length || 0)
          ? incomingSheets
          : result.sheet_names || incomingSheets;

      const resolvedSheet = cleaned.current_sheet || activeSheet;
      const updatedCols = Object.keys(cleaned.dtypes || {});
      const nextProfileCol = updatedCols.includes(selectedProfileColumn)
        ? selectedProfileColumn
        : updatedCols[0] || '';

      setResult({
        ...result,
        ...cleaned,
        sheet_names: preservedSheets,
        current_sheet: resolvedSheet,
      });
      setCanUndo(Boolean(cleaned.can_undo));
      setCanRedo(Boolean(cleaned.can_redo));
      setUndoCount(cleaned.undo_count || 0);
      setRedoCount(cleaned.redo_count || 0);

      setSelectedProfileColumn(nextProfileCol);
      setColumnProfile(null);
      fetchSummary(result.file_path, resolvedSheet);
      fetchQualityReport(result.file_path, resolvedSheet);
      if (activeTab === 'profiling' && nextProfileCol) {
        fetchColumnProfile(result.file_path, nextProfileCol, resolvedSheet);
      }

      await axios.post(
        `/api/datasets/${result.id}/log?action=CLEANING&details=${encodeURIComponent(
          `Melakukan ${action} di sheet ${activeSheet || 'utama'}`
        )}`
      );

      if (action === 'filter') {
        setFilterCol('');
        setFilterVal('');
      }
      if (action === 'set_header') {
        setHeaderRow('');
      }
      if (action === 'find_replace') {
        setFindCol('');
        setFindVal('');
        setReplaceVal('');
      }
    } catch (err: any) {
      const msg =
        typeof err.response?.data?.detail === 'string'
          ? err.response.data.detail
          : JSON.stringify(err.response?.data?.detail);
      alert(msg || 'Gagal melakukan cleaning');
    } finally {
      setIsCleaning(false);
    }
  };

  const handlePreviewIssues = async (type: 'duplicates' | 'nulls', columnName?: string, subsetCols?: string) => {
    if (!result?.file_path) return;
    setLoadingIssues(true);
    try {
      const activeSheet = result.current_sheet || result.sheet_names?.[0];
      const sheetQuery = activeSheet ? `&sheet_name=${encodeURIComponent(activeSheet)}` : '';
      const colQuery = columnName ? `&column_name=${encodeURIComponent(columnName)}` : '';
      const subQuery = subsetCols ? `&subset_cols=${encodeURIComponent(subsetCols)}` : '';
      const res = await axios.get(
        `/api/cleaning/preview_issues?file_path=${encodeURIComponent(result.file_path)}&issue_type=${type}${sheetQuery}${colQuery}${subQuery}`
      );
      if (!res.data.data || res.data.data.length === 0) {
        setSuccessModal({
          title: 'Data Sudah Bersih!',
          message:
            type === 'duplicates'
              ? 'Hebat! Tidak ada baris duplikat yang ditemukan.'
              : columnName
              ? `Sempurna! Kolom "${columnName}" tidak memiliki sel yang kosong (null).`
              : 'Sempurna! Tidak ada sel yang kosong (null).',
        });
        return;
      }
      setIssueModal({
        type,
        data: res.data.data,
        totalMatched: res.data.total_matched ?? res.data.data.length,
        columnName,
      });
      setSelectedIndices(res.data.data.map((r: any) => r.temp_idx));
    } catch (err: any) {
      const msg = typeof err.response?.data?.detail === 'string' ? err.response.data.detail : 'Gagal memuat pratinjau.';
      alert(msg);
    } finally {
      setLoadingIssues(false);
    }
  };

  const handleQualityIssueAction = (issue: QualityIssueItem) => {
    if (issue.action_type === 'review_nulls') {
      handlePreviewIssues('nulls', issue.column || undefined);
    } else if (issue.action_type === 'review_duplicates') {
      handlePreviewIssues('duplicates');
    } else if (issue.action_type.startsWith('cast_') && issue.column) {
      const targetType = issue.action_type.replace('cast_', '');
      applyCleaning('change_dtype', { column: issue.column, type: targetType });
    } else if (issue.action_type === 'inspect_column' && issue.column) {
      handleInspectColumnFromSummary(issue.column);
    } else if (issue.action_type === 'go_cleaning') {
      setActiveTab('cleaning');
    }
  };

  const executeIssueDeletion = async () => {
    if (selectedIndices.length === 0) {
      setIssueModal(null);
      return;
    }
    await applyCleaning('delete_rows', { indices: selectedIndices });
    setIssueModal(null);
  };

  const toggleSelection = (idx: number) => {
    setSelectedIndices((prev) => (prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]));
  };

  useEffect(() => {
    if (!analysisDirty || !result?.file_path) return;
    const activeSheet = result.current_sheet || result.sheet_names?.[0];
    if (activeTab === 'summary' || activeTab === 'profiling') {
      fetchSummary(result.file_path, activeSheet);
      setAnalysisDirty(false);
    } else if (activeTab === 'quality') {
      fetchQualityReport(result.file_path, activeSheet);
      setAnalysisDirty(false);
    }
  }, [activeTab, analysisDirty]);

  const handleUndoRedo = async (direction: 'undo' | 'redo') => {
    if (!result?.file_path) return;
    setIsCleaning(true);
    try {
      const activeSheet = result.current_sheet || result.sheet_names?.[0];
      const res = await axios.post(`/api/cleaning/${direction}`, {
        file_path: result.file_path,
        sheet_name: activeSheet,
      });
      const updated = res.data.data;
      setResult({
        ...result,
        ...updated,
        current_sheet: updated.current_sheet || activeSheet,
      });
      setCanUndo(Boolean(updated.can_undo));
      setCanRedo(Boolean(updated.can_redo));
      setUndoCount(updated.undo_count || 0);
      setRedoCount(updated.redo_count || 0);
      if (activeTab === 'summary' || activeTab === 'profiling') {
        fetchSummary(result.file_path, activeSheet);
      } else if (activeTab === 'quality') {
        fetchQualityReport(result.file_path, activeSheet);
      } else {
        setAnalysisDirty(true);
      }
    } catch (err: any) {
      alert(err.response?.data?.detail || `Gagal melakukan ${direction}.`);
    } finally {
      setIsCleaning(false);
    }
  };

  const handleMoveColumn = (colName: string, direction: 'left' | 'right') => {
    const idx = availableColumns.indexOf(colName);
    if (idx === -1) return;
    const targetIdx = direction === 'left' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= availableColumns.length) return;
    const newOrder = [...availableColumns];
    const [moved] = newOrder.splice(idx, 1);
    newOrder.splice(targetIdx, 0, moved);
    applyCleaning('reorder_columns', { columns: newOrder });
  };

  const handleExport = () => {
    if (!result?.file_path) return;
    const url = `http://localhost:8000/api/datasets/download?file_path=${encodeURIComponent(
      result.file_path
    )}&filename=${encodeURIComponent(result.filename)}`;
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', '');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const startEditing = (row: number, col: string, val: any) => {
    const strVal = val !== null && val !== undefined ? String(val) : '';
    setEditingCell({ row, col, initialVal: strVal });
    setEditingValue(strVal);
  };

  const handleUpdateCell = (row: number, col: string) => {
    if (editingCell?.row !== row || editingCell?.col !== col) return;
    const initialVal = editingCell.initialVal;
    setEditingCell(null);
    if (editingValue === initialVal) return;
    applyCleaning('update_cell', { row_index: row, column: col, new_val: editingValue });
  };

  const startEditingHeader = (col: string) => {
    setEditingHeader(col);
    setHeaderEditValue(col);
  };

  const handleUpdateHeader = (oldCol: string) => {
    if (editingHeader !== oldCol) return;
    setEditingHeader(null);
    if (headerEditValue.trim() && headerEditValue !== oldCol) {
      applyCleaning('rename_columns', { [oldCol]: headerEditValue.trim() });
    }
  };

  const inputUI =
    'flex-1 min-w-0 bg-white border border-slate-300 text-slate-700 text-sm rounded-lg px-3 py-2.5 outline-none transition-all shadow-sm focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 hover:border-slate-400';
  const btnUI =
    'shrink-0 bg-blue-600 text-white px-5 rounded-lg text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition shadow-sm hover:shadow active:scale-95';

  const safePreview = Array.isArray(result?.preview) ? result.preview : [];
  const safeDtypes = result?.dtypes && typeof result.dtypes === 'object' ? result.dtypes : {};
  const availableColumns = Object.keys(safeDtypes);

  const filteredTableData = safePreview
    .map((row: any, idx: number) => ({ row, origIdx: idx }))
    .filter(({ row }) => {
      if (!tableSearch) return true;
      const searchLower = tableSearch.toLowerCase();
      return Object.values(row).some((val) => String(val).toLowerCase().includes(searchLower));
    });

  if (result && typeof result === 'object') {
    const activeSheet = result.current_sheet || result.sheet_names?.[0] || '';
    const effectiveProfileCol = availableColumns.includes(selectedProfileColumn)
      ? selectedProfileColumn
      : availableColumns[0] || '';

    return (
      <div className="space-y-6 pb-12 relative">
        <div className="sticky top-0 z-30 bg-slate-50/95 backdrop-blur-sm pt-2 pb-3 -mx-2 px-2 border-b border-slate-200/70 mb-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            onClick={() => {
              setResult(null);
              setSummary(null);
              setColumnProfile(null);
              setQualityReport(null);
              setEditingCell(null);
              setEditingHeader(null);
            }}
            className="flex items-center gap-2 text-slate-500 hover:text-blue-600 font-medium transition"
          >
            <ChevronLeft size={20} /> Kembali ke File Manager
          </button>

          {/* Tab Navigasi Workspace */}
          <div className="bg-slate-100 p-1 rounded-xl border border-slate-200 flex flex-wrap items-center gap-1 shadow-inner">
            <button
              onClick={() => setActiveTab('cleaning')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'cleaning'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table2 size={16} /> Cleaning & Preview
            </button>
            <button
              onClick={() => {
                setActiveTab('summary');
                if (!summary) fetchSummary(result.file_path, activeSheet);
              }}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'summary'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart3 size={16} /> Dataset Summary
            </button>
            <button
              onClick={() => {
                setActiveTab('profiling');
                if (effectiveProfileCol) {
                  setSelectedProfileColumn(effectiveProfileCol);
                  if (!columnProfile || columnProfile.column_name !== effectiveProfileCol) {
                    fetchColumnProfile(result.file_path, effectiveProfileCol, activeSheet);
                  }
                }
              }}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'profiling'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Microscope size={16} /> Column Profiling
            </button>
            <button
              onClick={() => {
                setActiveTab('quality');
                if (!qualityReport) fetchQualityReport(result.file_path, activeSheet);
              }}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'quality'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck size={16} /> Data Quality
              {qualityReport && (
                <span
                  className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md ${
                    qualityReport.overall_score >= 90
                      ? 'bg-emerald-100 text-emerald-700'
                      : qualityReport.overall_score >= 75
                      ? 'bg-blue-100 text-blue-700'
                      : qualityReport.overall_score >= 55
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-red-100 text-red-700'
                  }`}
                >
                  {qualityReport.overall_score}
                </span>
              )}
            </button>
            <button
              onClick={() => {
                setActiveTab('visualization');
                if (!summary) fetchSummary(result.file_path, activeSheet);
              }}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'visualization'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <PieChart size={16} /> EDA Visualization
            </button>
          </div>
        </div>

        {/* Header Informasi Dataset */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <FileSpreadsheet className="text-blue-600" />
              {result.filename}
            </h3>
            <p className="text-sm text-slate-500 mt-1">Workspace Exploratory Data Analysis & Data Preparation</p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {result.sheet_names && result.sheet_names.length > 0 && (
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl pl-3 pr-2 py-2 shadow-sm">
                <Layers size={15} className="text-blue-600" />
                <select
                  value={activeSheet}
                  onChange={(e) => handleLoadSheet(result.id, e.target.value)}
                  disabled={isCleaning}
                  className="bg-transparent text-sm font-semibold outline-none text-slate-700 cursor-pointer disabled:opacity-50"
                >
                  {result.sheet_names.map((s: string) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="text-right">
              <div className="text-xs text-slate-500 uppercase font-semibold">Total Dimensi</div>
              <div className="font-bold text-lg text-slate-700">
                {result.rows.toLocaleString('id-ID')} Baris × {result.columns} Kolom
              </div>
            </div>
            <div className="text-right border-l pl-4 border-slate-200">
              <div className="text-xs text-slate-500 uppercase font-semibold">Duplikat</div>
              <div className="font-bold text-lg text-amber-500">{result.duplicate_count.toLocaleString('id-ID')}</div>
            </div>
          </div>
        </div>

        {/* Konten Berdasarkan Tab Aktif */}
              </div>

      {activeTab === 'summary' ? (
          <DatasetSummaryPanel
            summary={summary}
            loading={loadingSummary}
            error={summaryError}
            loadingIssues={loadingIssues}
            onRefresh={() => fetchSummary(result.file_path, activeSheet)}
            onInspectColumn={handleInspectColumnFromSummary}
            onReviewIssues={(type, columnName) => handlePreviewIssues(type, columnName)}
          />
        ) : activeTab === 'profiling' ? (
          <ColumnProfilingPanel
            columns={availableColumns}
            selectedColumn={effectiveProfileCol}
            profile={columnProfile}
            loading={loadingProfile}
            error={profileError}
            loadingIssues={loadingIssues}
            onSelectColumn={(col) => {
              setSelectedProfileColumn(col);
              setColumnProfile(null);
              fetchColumnProfile(result.file_path, col, activeSheet);
            }}
            onRefresh={() => {
              if (effectiveProfileCol) {
                fetchColumnProfile(result.file_path, effectiveProfileCol, activeSheet);
              }
            }}
            onBackToSummary={() => {
              setActiveTab('summary');
              if (!summary) fetchSummary(result.file_path, activeSheet);
            }}
            onReviewColumnNulls={(colName) => handlePreviewIssues('nulls', colName)}
          />
        ) : activeTab === 'quality' ? (
          <DataQualityPanel
            report={qualityReport}
            loading={loadingQuality}
            error={qualityError}
            isBusy={isCleaning || loadingIssues}
            onRefresh={() => fetchQualityReport(result.file_path, activeSheet)}
            onExecuteIssueAction={handleQualityIssueAction}
          />
        ) : activeTab === 'visualization' ? (
          <EdaVisualizationPanel
            filePath={result.file_path}
            sheetName={activeSheet}
            dtypes={safeDtypes}
            columnsOverview={summary?.columns_overview}
          />
        ) : (
          <>
            


      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-5">
              <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                <h3 className="text-lg font-bold flex items-center gap-2">
                  <Wand2 className="text-purple-600" /> Cleaning Tools
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCleaningTools((prev) => !prev)}
                    className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-3 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-1.5"
                  >
                    {showCleaningTools ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    {showCleaningTools ? 'Sembunyikan' : 'Tampilkan'}
                  </button>
                  <button
                    onClick={() => handleUndoRedo('undo')}
                    disabled={isCleaning || !canUndo}
                    title="Batalkan perubahan terakhir (Undo)"
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 px-3 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-1.5 disabled:opacity-40"
                  >
                    <Undo2 size={15} /> Undo{undoCount > 0 ? ` (${undoCount})` : ''}
                  </button>
                  <button
                    onClick={() => handleUndoRedo('redo')}
                    disabled={isCleaning || !canRedo}
                    title="Ulangi perubahan yang dibatalkan (Redo)"
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 px-3 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-1.5 disabled:opacity-40"
                  >
                    <Redo2 size={15} /> Redo{redoCount > 0 ? ` (${redoCount})` : ''}
                  </button>
                  <button
                    onClick={handleExport}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2 shadow-sm"
                  >
                    <Download size={16} /> Export Hasil Cleaning
                  </button>
                </div>
              </div>

              {showCleaningTools && (
              <>
              <div className="flex gap-3 mb-2">
                <button
                  onClick={() => handlePreviewIssues('duplicates')}
                  disabled={loadingIssues}
                  className="bg-slate-100 border border-slate-200 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2"
                >
                  {loadingIssues ? (
                    <Loader2 size={16} className="animate-spin text-amber-500" />
                  ) : (
                    <Trash2 size={16} className="text-amber-500" />
                  )}{' '}
                  Review Duplikat
                </button>
                <button
                  onClick={() => handlePreviewIssues('nulls')}
                  disabled={loadingIssues}
                  className="bg-slate-100 border border-slate-200 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2"
                >
                  {loadingIssues ? (
                    <Loader2 size={16} className="animate-spin text-red-400" />
                  ) : (
                    <Trash2 size={16} className="text-red-400" />
                  )}{' '}
                  Review Baris Kosong
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                <div className="bg-amber-50/50 p-5 rounded-xl border border-amber-100 flex flex-col justify-between shadow-inner col-span-1 md:col-span-2 xl:col-span-1 hover:border-amber-200">
                  <span className="text-xs font-bold text-amber-600 uppercase tracking-wide block mb-3 flex items-center gap-1">
                    <Replace size={14} /> Cari & Ganti (Bulk)
                  </span>
                  <div className="flex flex-col gap-2">
                    <select value={findCol} onChange={(e) => setFindCol(e.target.value)} className={inputUI}>
                      <option value="">-- Pilih Kolom --</option>
                      {availableColumns.map((col) => (
                        <option key={col} value={col}>
                          {col}
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Cari teks..."
                        value={findVal}
                        onChange={(e) => setFindVal(e.target.value)}
                        className={`${inputUI} w-1/3`}
                      />
                      <input
                        type="text"
                        placeholder="Ganti jadi..."
                        value={replaceVal}
                        onChange={(e) => setReplaceVal(e.target.value)}
                        className={`${inputUI} w-1/3`}
                      />
                      <button
                        onClick={() =>
                          applyCleaning('find_replace', { column: findCol, find_val: findVal, replace_val: replaceVal })
                        }
                        disabled={isCleaning || !findCol || !findVal}
                        className="shrink-0 bg-amber-500 text-white px-4 rounded-lg text-sm font-semibold hover:bg-amber-600 disabled:opacity-50"
                      >
                        Ganti
                      </button>
                    </div>
                  </div>
                </div>
                <div className="bg-blue-50/50 p-5 rounded-xl border border-blue-100 flex flex-col justify-between hover:border-blue-200">
                  <span className="text-xs font-bold text-blue-700 uppercase tracking-wide block mb-3">
                    Jadikan Baris sbg Header
                  </span>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="1"
                      placeholder="Nomor baris..."
                      value={headerRow}
                      onChange={(e) => setHeaderRow(e.target.value)}
                      className={inputUI}
                    />
                    <button
                      onClick={() => applyCleaning('set_header', { index: parseInt(headerRow, 10) - 1, drop_rows_above: dropRowsAbove })}
                      disabled={isCleaning || !headerRow || parseInt(headerRow, 10) < 1}
                      className={btnUI}
                    >
                      Terapkan
                    </button>
                  </div>
                  <label className="flex items-center gap-2 mt-2.5 text-xs text-slate-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={dropRowsAbove}
                      onChange={(e) => setDropRowsAbove(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Hapus baris di atas header</span>
                  </label>
                </div>
                <div className="bg-slate-50/50 p-5 rounded-xl border border-slate-100 flex flex-col justify-between hover:border-slate-200">
                  <span className="text-xs font-bold text-slate-600 uppercase tracking-wide block mb-3">
                    Ubah Tipe Data
                  </span>
                  <div className="flex flex-col gap-2">
                    <select value={dtypeCol} onChange={(e) => setDtypeCol(e.target.value)} className={inputUI}>
                      <option value="">-- Pilih Kolom --</option>
                      {availableColumns.map((col) => (
                        <option key={col} value={col}>
                          {col} ({safeDtypes[col]})
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-2">
                      <select value={dtypeTarget} onChange={(e) => setDtypeTarget(e.target.value)} className={inputUI}>
                        <option value="str">Teks (String)</option>
                        <option value="int">Bilangan Bulat (Int)</option>
                        <option value="float">Desimal (Float)</option>
                        <option value="date">Tanggal (Date)</option>
                        <option value="bool">Benar/Salah (Bool)</option>
                      </select>
                      <button
                        onClick={() => applyCleaning('change_dtype', { column: dtypeCol, type: dtypeTarget })}
                        disabled={isCleaning || !dtypeCol}
                        className={btnUI}
                      >
                        Ubah
                      </button>
                    </div>
                  </div>
                </div>
                <div className="bg-slate-50/50 p-5 rounded-xl border border-slate-100 flex flex-col justify-between hover:border-slate-200">
                  <span className="text-xs font-bold text-slate-600 uppercase tracking-wide block mb-3">
                    Filter Data
                  </span>
                  <div className="flex flex-col gap-2">
                    <select value={filterCol} onChange={(e) => setFilterCol(e.target.value)} className={inputUI}>
                      <option value="">-- Pilih Kolom --</option>
                      {availableColumns.map((col) => (
                        <option key={col} value={col}>
                          {col}
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Cari isi data..."
                        value={filterVal}
                        onChange={(e) => setFilterVal(e.target.value)}
                        className={inputUI}
                      />
                      <button
                        onClick={() => applyCleaning('filter', { column: filterCol, value: filterVal })}
                        disabled={isCleaning || !filterCol || !filterVal}
                        className={btnUI}
                      >
                        Filter
                      </button>
                    </div>
                  </div>
                </div>
                <div className="bg-slate-50/50 p-5 rounded-xl border border-slate-100 flex flex-col justify-between hover:border-slate-200">
                  <span className="text-xs font-bold text-slate-600 uppercase tracking-wide block mb-3">
                    Urutkan Data
                  </span>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select value={sortCol} onChange={(e) => setSortCol(e.target.value)} className={inputUI}>
                      <option value="">-- Pilih Kolom --</option>
                      {availableColumns.map((col) => (
                        <option key={col} value={col}>
                          {col}
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-2 sm:w-1/2">
                      <select
                        value={sortDesc ? 'true' : 'false'}
                        onChange={(e) => setSortDesc(e.target.value === 'true')}
                        className={inputUI}
                      >
                        <option value="false">A-Z (Menaik)</option>
                        <option value="true">Z-A (Menurun)</option>
                      </select>
                      <button
                        onClick={() => applyCleaning('sort', { column: sortCol, descending: sortDesc })}
                        disabled={isCleaning || !sortCol}
                        className={btnUI}
                      >
                        Sort
                      </button>
                    </div>
                  </div>
                </div>

                {/* FITUR 1A: Trim & Standardisasi Teks */}
                <div className="bg-purple-50/50 p-5 rounded-xl border border-purple-100 flex flex-col justify-between hover:border-purple-200">
                  <span className="text-xs font-bold text-purple-700 uppercase tracking-wide block mb-3">
                    Rapikan & Standardisasi Teks
                  </span>
                  <div className="flex flex-col gap-2">
                    <select value={textCol} onChange={(e) => setTextCol(e.target.value)} className={inputUI}>
                      <option value="">-- Pilih Kolom --</option>
                      {availableColumns.map((col) => (
                        <option key={col} value={col}>{col}</option>
                      ))}
                    </select>
                    <div className="flex gap-2">
                      <select value={textMode} onChange={(e) => setTextMode(e.target.value)} className={inputUI}>
                        <option value="trim">Hapus Spasi Berlebih</option>
                        <option value="upper">UPPERCASE</option>
                        <option value="lower">lowercase</option>
                        <option value="title">Title Case</option>
                      </select>
                      <button
                        onClick={() => applyCleaning('standardize_text', { column: textCol, mode: textMode })}
                        disabled={isCleaning || !textCol}
                        className="shrink-0 bg-purple-600 text-white px-4 rounded-lg text-sm font-semibold hover:bg-purple-700 disabled:opacity-50"
                      >
                        Terapkan
                      </button>
                    </div>
                  </div>
                </div>

                {/* FITUR 1B: Fill Missing Values (Imputasi) */}
                <div className="bg-emerald-50/50 p-5 rounded-xl border border-emerald-100 flex flex-col justify-between hover:border-emerald-200">
                  <span className="text-xs font-bold text-emerald-700 uppercase tracking-wide block mb-3">
                    Isi Nilai Kosong (Fill Null)
                  </span>
                  <div className="flex flex-col gap-2">
                    <select value={fillCol} onChange={(e) => setFillCol(e.target.value)} className={inputUI}>
                      <option value="">-- Pilih Kolom --</option>
                      {availableColumns.map((col) => (
                        <option key={col} value={col}>{col}</option>
                      ))}
                    </select>
                    <div className="flex gap-2">
                      <select value={fillStrategy} onChange={(e) => setFillStrategy(e.target.value)} className={inputUI}>
                        <option value="custom">Nilai Kustom</option>
                        <option value="zero">Isi Angka 0</option>
                        <option value="mean">Rata-rata (Mean)</option>
                        <option value="median">Nilai Tengah (Median)</option>
                        <option value="forward_fill">Forward Fill (Ikut Atas)</option>
                      </select>
                      {fillStrategy === 'custom' && (
                        <input
                          type="text"
                          placeholder="Isi..."
                          value={fillVal}
                          onChange={(e) => setFillVal(e.target.value)}
                          className={`${inputUI} w-24`}
                        />
                      )}
                      <button
                        onClick={() => applyCleaning('fill_nulls', { column: fillCol, strategy: fillStrategy, value: fillVal })}
                        disabled={isCleaning || !fillCol}
                        className="shrink-0 bg-emerald-600 text-white px-4 rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50"
                      >
                        Isi
                      </button>
                    </div>
                  </div>
                </div>

                {/* FITUR 2: Duplikat per Kolom (Subset) */}
                <div className="bg-amber-50/40 p-5 rounded-xl border border-amber-100 flex flex-col justify-between hover:border-amber-200">
                  <span className="text-xs font-bold text-amber-700 uppercase tracking-wide block mb-3">
                    Duplikat per Kolom (Subset)
                  </span>
                  <div className="flex flex-col gap-2">
                    <select value={dupSubsetCol} onChange={(e) => setDupSubsetCol(e.target.value)} className={inputUI}>
                      <option value="">-- Pilih Kolom Kunci --</option>
                      {availableColumns.map((col) => (
                        <option key={col} value={col}>{col}</option>
                      ))}
                    </select>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handlePreviewIssues('duplicates', undefined, dupSubsetCol)}
                        disabled={loadingIssues || !dupSubsetCol}
                        className="flex-1 bg-white border border-amber-300 text-amber-700 py-2 rounded-lg text-xs font-semibold hover:bg-amber-50 disabled:opacity-50"
                      >
                        Review
                      </button>
                      <button
                        onClick={() => applyCleaning('drop_duplicates_subset', { columns: [dupSubsetCol], keep: 'first' })}
                        disabled={isCleaning || !dupSubsetCol}
                        className="flex-1 bg-amber-500 text-white py-2 rounded-lg text-xs font-semibold hover:bg-amber-600 disabled:opacity-50"
                      >
                        Hapus Ganda
                      </button>
                    </div>
                  </div>
                </div>

                {/* FITUR 3: Bersihkan Mata Uang & Drop Kolom */}
                <div className="bg-red-50/40 p-5 rounded-xl border border-red-100 flex flex-col justify-between hover:border-red-200">
                  <span className="text-xs font-bold text-red-700 uppercase tracking-wide block mb-3">
                    Mata Uang & Hapus Kolom
                  </span>
                  <div className="flex flex-col gap-2">
                    <div className="flex gap-2">
                      <select value={currencyCol} onChange={(e) => setCurrencyCol(e.target.value)} className={inputUI}>
                        <option value="">-- Kolom Rp / Angka --</option>
                        {availableColumns.map((col) => (
                          <option key={col} value={col}>{col}</option>
                        ))}
                      </select>
                      <button
                        onClick={() => applyCleaning('clean_currency', { column: currencyCol })}
                        disabled={isCleaning || !currencyCol}
                        className="shrink-0 bg-blue-600 text-white px-3 rounded-lg text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
                      >
                        Bersihkan Rp
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <select value={dropCol} onChange={(e) => setDropCol(e.target.value)} className={inputUI}>
                        <option value="">-- Hapus Kolom --</option>
                        {availableColumns.map((col) => (
                          <option key={col} value={col}>{col}</option>
                        ))}
                      </select>
                      <button
                        onClick={() => {
                          if (!dropCol || !confirm(`Yakin ingin menghapus kolom "${dropCol}"?`)) return;
                          applyCleaning('drop_columns', { columns: [dropCol] });
                          setDropCol('');
                        }}
                        disabled={isCleaning || !dropCol}
                        className="shrink-0 bg-red-500 text-white px-3 rounded-lg text-xs font-semibold hover:bg-red-600 disabled:opacity-50"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              </>
              )}
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="bg-blue-50 px-6 py-3 border-b border-blue-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <span className="text-xs font-bold text-blue-600">
                  💡 TIPS: Klik ganda (Double-Click) pada nama kolom (header) atau sel tabel di bawah untuk mengedit.
                </span>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-blue-400" size={14} />
                    <input
                      type="text"
                      placeholder="Cari cepat di tabel preview..."
                      value={tableSearch}
                      onChange={(e) => setTableSearch(e.target.value)}
                      className="w-full sm:w-64 pl-8 pr-3 py-1.5 text-sm rounded-lg border border-blue-200 outline-none focus:border-blue-500 shadow-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="relative">
                {isCleaning && (
                  <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] z-20 flex items-center justify-center">
                    <Loader2 className="animate-spin text-blue-500" size={32} />
                  </div>
                )}
                <div className="overflow-auto max-h-[400px] p-2 custom-scrollbar">
                  <table className="w-full text-sm text-left relative">
                    <thead className="bg-slate-50 text-slate-600 font-medium sticky top-0 z-10 shadow-sm">
                      <tr>
                        <th className="px-3 py-4 border-b border-r border-slate-200 w-16 text-center text-xs font-bold text-slate-400 uppercase bg-slate-100/80">
                          Baris
                        </th>
                        {Object.entries(safeDtypes).map(([col, type]: any) => (
                          <th
                            key={col}
                            className={`px-5 py-4 border-b border-slate-200 min-w-[140px] whitespace-nowrap cursor-text hover:bg-slate-100 transition-colors bg-slate-50 ${
                              editingHeader === col ? 'p-2' : ''
                            }`}
                            onDoubleClick={() => startEditingHeader(col)}
                            title="Klik ganda untuk ubah nama kolom"
                          >
                            {editingHeader === col ? (
                              <input
                                autoFocus
                                type="text"
                                value={headerEditValue}
                                onChange={(e) => setHeaderEditValue(e.target.value)}
                                onBlur={() => handleUpdateHeader(col)}
                                onKeyDown={(e) => e.key === 'Enter' && handleUpdateHeader(col)}
                                className="w-full border-2 border-blue-500 rounded px-2 py-1 outline-none shadow-sm text-sm font-bold text-slate-800"
                                disabled={isCleaning}
                              />
                            ) : (
                              <div className="flex items-center justify-between gap-2 group/col">
                                <div>
                                  <span>{col}</span>{' '}
                                  <span className="text-[10px] font-mono text-blue-500 bg-blue-100 px-2 py-0.5 rounded mt-1 inline-block">
                                    {type}
                                  </span>
                                </div>
                                <div className="flex items-center gap-0.5 opacity-0 group-hover/col:opacity-100 transition">
                                  <button
                                    type="button"
                                    disabled={isCleaning || availableColumns.indexOf(col) === 0}
                                    onClick={(e) => { e.stopPropagation(); handleMoveColumn(col, 'left'); }}
                                    title="Geser kolom ke kiri"
                                    className="p-0.5 rounded hover:bg-slate-200 text-slate-500 disabled:opacity-30"
                                  >
                                    <ChevronLeft size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isCleaning || availableColumns.indexOf(col) === availableColumns.length - 1}
                                    onClick={(e) => { e.stopPropagation(); handleMoveColumn(col, 'right'); }}
                                    title="Geser kolom ke kanan"
                                    className="p-0.5 rounded hover:bg-slate-200 text-slate-500 disabled:opacity-30"
                                  >
                                    <ChevronRight size={13} />
                                  </button>
                                </div>
                              </div>
                            )}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTableData.length > 0 ? (
                        filteredTableData.map(({ row, origIdx }) => (
                          <tr key={origIdx} className="border-b border-slate-100 hover:bg-blue-50/20 transition group">
                            <td className="px-2 py-2 border-r border-slate-100 bg-slate-50/60 text-center font-mono text-xs text-slate-500 select-none">
                              <div className="flex items-center justify-center gap-1">
                                <span>{origIdx + 1}</span>
                                <button
                                  type="button"
                                  onClick={() => applyCleaning('set_header', { index: origIdx, drop_rows_above: dropRowsAbove })}
                                  disabled={isCleaning}
                                  title={`Jadikan Baris ${origIdx + 1} sebagai Header`}
                                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-blue-100 text-blue-600 transition"
                                >
                                  <ArrowUpToLine size={13} />
                                </button>
                              </div>
                            </td>
                            {availableColumns.map((col) => (
                              <td
                                key={col}
                                className={`px-5 py-2 text-slate-700 border-x border-transparent group-hover:border-slate-100 ${
                                  editingCell?.row === origIdx && editingCell?.col === col ? 'p-1' : 'cursor-text'
                                }`}
                                onDoubleClick={() => startEditing(origIdx, col, row[col])}
                              >
                                {editingCell?.row === origIdx && editingCell?.col === col ? (
                                  <input
                                    autoFocus
                                    type="text"
                                    value={editingValue}
                                    onChange={(e) => setEditingValue(e.target.value)}
                                    onBlur={() => handleUpdateCell(origIdx, col)}
                                    onKeyDown={(e) => e.key === 'Enter' && handleUpdateCell(origIdx, col)}
                                    className="w-full border-2 border-blue-500 rounded px-2 py-1.5 outline-none shadow-sm text-sm"
                                    disabled={isCleaning}
                                  />
                                ) : row[col] !== null ? (
                                  String(row[col])
                                ) : (
                                  <span className="text-slate-300 italic">null</span>
                                )}
                              </td>
                            ))}
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={availableColumns.length + 1} className="px-5 py-8 text-center text-slate-400">
                            Data tidak ditemukan.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </>
        )}

        {successModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm flex flex-col animate-in fade-in zoom-in-95 duration-200 overflow-hidden">
              <div className="p-8 flex flex-col items-center text-center space-y-5">
                <div className="bg-emerald-100 p-5 rounded-full text-emerald-500">
                  <CheckCircle2 size={56} strokeWidth={2.5} />
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-slate-800">{successModal.title}</h3>
                  <p className="text-sm text-slate-500 mt-2 leading-relaxed">{successModal.message}</p>
                </div>
                <button
                  onClick={() => setSuccessModal(null)}
                  className="w-full bg-emerald-500 hover:bg-emerald-600 text-white px-6 py-3.5 rounded-xl font-bold transition shadow-sm mt-4 active:scale-95"
                >
                  Oke, Mengerti
                </button>
              </div>
            </div>
          </div>
        )}

        {issueModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl flex flex-col max-h-[85vh] animate-in fade-in zoom-in-95 duration-200">
              <div className="px-6 py-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 rounded-t-3xl">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2 text-lg">
                      <AlertTriangle
                        size={20}
                        className={issueModal.type === 'duplicates' ? 'text-amber-500' : 'text-red-500'}
                      />{' '}
                      Review {issueModal.type === 'duplicates' ? 'Data Duplikat' : 'Baris Kosong'}
                    </h3>
                    {issueModal.columnName && (
                      <span className="text-xs font-bold bg-red-100 text-red-700 border border-red-200 px-2.5 py-0.5 rounded-full">
                        Kolom: {issueModal.columnName}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-500 mt-1">
                    Ditemukan <b>{(issueModal.totalMatched ?? issueModal.data.length).toLocaleString('id-ID')} baris</b>{' '}
                    bermasalah
                    {issueModal.columnName ? (
                      <>
                        {' '}
                        yang bernilai <code>null</code> pada kolom <b>{issueModal.columnName}</b>
                      </>
                    ) : null}
                    . Centang baris yang ingin dieksekusi (dihapus).
                  </p>
                </div>
                <button
                  onClick={() => setIssueModal(null)}
                  className="text-slate-400 hover:text-slate-700 bg-white hover:bg-slate-100 p-1.5 rounded-lg border border-slate-200"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="overflow-auto flex-1 bg-slate-50/30">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-100 text-slate-600 font-medium sticky top-0 shadow-sm z-10">
                    <tr>
                      <th className="px-5 py-3 w-10 border-b border-slate-200">
                        <input
                          type="checkbox"
                          checked={selectedIndices.length === issueModal.data.length}
                          onChange={(e) =>
                            setSelectedIndices(e.target.checked ? issueModal.data.map((r) => r.temp_idx) : [])
                          }
                          className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 cursor-pointer"
                        />
                      </th>
                      <th className="px-5 py-3 border-b border-slate-200 whitespace-nowrap">Baris ke-</th>
                      {availableColumns.map((col) => (
                        <th
                          key={col}
                          className={`px-5 py-3 border-b border-slate-200 whitespace-nowrap ${
                            issueModal.columnName === col ? 'bg-red-100/70 text-red-800 font-bold' : ''
                          }`}
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {issueModal.data.map((row: any) => (
                      <tr key={row.temp_idx} className="border-b border-slate-200/50 hover:bg-blue-50/50 transition bg-white">
                        <td className="px-5 py-3">
                          <input
                            type="checkbox"
                            checked={selectedIndices.includes(row.temp_idx)}
                            onChange={() => toggleSelection(row.temp_idx)}
                            className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 cursor-pointer"
                          />
                        </td>
                        <td className="px-5 py-3 font-mono text-slate-500">{row.temp_idx + 1}</td>
                        {availableColumns.map((col) => (
                          <td
                            key={col}
                            className={`px-5 py-3 ${
                              row[col] === null
                                ? issueModal.columnName === col
                                  ? 'bg-red-100 text-red-700 font-bold italic'
                                  : 'bg-red-50 text-red-500 italic'
                                : 'text-slate-700'
                            }`}
                          >
                            {row[col] !== null ? String(row[col]) : 'null'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-6 py-4 border-t border-slate-100 bg-white rounded-b-3xl flex justify-between items-center">
                <span className="text-sm font-semibold text-slate-600">
                  {selectedIndices.length} baris dipilih untuk dihapus
                </span>
                <div className="flex gap-3">
                  <button
                    onClick={() => setIssueModal(null)}
                    className="px-5 py-2.5 rounded-xl font-semibold text-slate-600 hover:bg-slate-100 transition"
                  >
                    Batal
                  </button>
                  <button
                    onClick={executeIssueDeletion}
                    disabled={selectedIndices.length === 0 || isCleaning}
                    className="bg-red-500 hover:bg-red-600 disabled:bg-slate-300 text-white px-6 py-2.5 rounded-xl font-bold transition shadow flex items-center gap-2"
                  >
                    <Trash2 size={16} /> Eksekusi Hapus ({selectedIndices.length})
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const filteredDatasets = datasets.filter((d) => (d.filename || '').toLowerCase().includes(searchQuery.toLowerCase()));
  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Dataset Manager</h2>
          <p className="text-slate-500">Kelola dan telusuri riwayat dataset Anda.</p>
        </div>
      </div>

      <div
        className="border-2 border-dashed border-blue-200 bg-blue-50/50 hover:bg-blue-50 p-10 rounded-2xl flex flex-col items-center justify-center text-center cursor-pointer group"
        onClick={() => fileInputRef.current?.click()}
      >
        <input
          type="file"
          accept=".csv, .xlsx, .xls, .json, .parquet"
          className="hidden"
          ref={fileInputRef}
          onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])}
        />
        {uploading ? (
          <Loader2 size={52} className="text-blue-500 animate-spin mb-4" />
        ) : (
          <UploadCloud size={52} className="text-blue-400 group-hover:text-blue-600 transition-colors mb-4" />
        )}
        <h3 className="text-lg font-bold text-slate-700">Klik atau Drag & Drop file ke sini</h3>
      </div>

      {uploadSuccessModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm flex flex-col animate-in fade-in zoom-in-95 duration-200 overflow-hidden">
            <div className="p-8 flex flex-col items-center text-center space-y-4">
              <div className="bg-emerald-100 p-5 rounded-full text-emerald-500">
                <CheckCircle2 size={56} strokeWidth={2.5} />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-slate-800">Upload Berhasil!</h3>
                <p className="text-sm text-slate-500 mt-2 leading-relaxed">
                  File <b className="text-slate-700">{uploadSuccessModal.filename}</b> telah berhasil tersimpan di sistem.
                </p>
              </div>
              <div className="flex gap-3 w-full mt-4">
                <button
                  onClick={() => setUploadSuccessModal(null)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 px-4 py-3 rounded-xl font-bold transition shadow-sm active:scale-95"
                >
                  Tutup
                </button>
                <button
                  onClick={() => {
                    const activeSheet =
                      uploadSuccessModal.current_sheet || uploadSuccessModal.sheet_names?.[0] || '';
                    const cols = Object.keys(uploadSuccessModal.dtypes || {});
                    setResult({
                      ...uploadSuccessModal,
                      current_sheet: activeSheet,
                    });
                    setSummary(null);
                    setColumnProfile(null);
                    setQualityReport(null);
                    setSelectedProfileColumn(cols[0] || '');
                    setActiveTab('cleaning');
                    fetchSummary(uploadSuccessModal.file_path, activeSheet);
                    fetchQualityReport(uploadSuccessModal.file_path, activeSheet);
                    setUploadSuccessModal(null);
                  }}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-4 py-3 rounded-xl font-bold transition shadow-sm active:scale-95"
                >
                  Buka Workspace
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex gap-4 items-center bg-slate-50/30">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="Cari nama dataset..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:ring-4 outline-none transition"
            />
          </div>
        </div>
        {loadingList ? (
          <div className="p-16 text-center text-slate-400 flex flex-col items-center">
            <Loader2 className="animate-spin mb-3 text-blue-500" size={36} /> Memuat...
          </div>
        ) : filteredDatasets.length === 0 ? (
          <div className="p-16 text-center text-slate-400 flex flex-col items-center">
            <FileText size={56} className="mb-4 text-slate-300" /> Belum ada dataset.
          </div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 uppercase text-xs tracking-wider">
              <tr>
                <th className="px-6 py-4 font-bold">Nama File</th>
                <th className="px-6 py-4 font-bold">Terakhir Diubah</th>
                <th className="px-6 py-4 font-bold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredDatasets.map((ds) => (
                <tr key={ds.id} className="border-b border-slate-100 hover:bg-blue-50/30 transition group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3 font-medium text-slate-700">
                      <div className="bg-blue-100 p-2.5 rounded-lg text-blue-600">
                        <FileSpreadsheet size={18} />
                      </div>
                      {ds.filename}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-500">
                    {ds.logs && ds.logs.length > 1 ? (
                      new Date(ds.logs[0].created_at).toLocaleString('id-ID')
                    ) : (
                      <span className="italic text-slate-500 bg-slate-100 px-2.5 py-1 rounded-md text-xs font-medium border border-slate-200">
                        Belum ada
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition">
                      <button
                        onClick={() => setActiveLogs(ds.logs)}
                        className="p-2.5 text-slate-400 hover:text-blue-600 hover:bg-blue-100 rounded-lg"
                      >
                        <Clock size={18} />
                      </button>
                      <button
                        onClick={() => handleRenameDataset(ds.id, ds.filename)}
                        className="p-2.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-100 rounded-lg"
                      >
                        <Edit2 size={18} />
                      </button>
                      <button
                        onClick={() => handleDelete(ds.id)}
                        className="p-2.5 text-slate-400 hover:text-red-600 hover:bg-red-100 rounded-lg"
                      >
                        <Trash2 size={18} />
                      </button>
                      <button
                        onClick={() => handleOpen(ds.id)}
                        className="px-5 py-2.5 bg-slate-800 text-white hover:bg-blue-600 rounded-lg font-semibold flex items-center gap-2 ml-2"
                      >
                        <FolderOpen size={16} /> Buka
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {activeLogs && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[85vh]">
            <div className="px-6 py-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <Clock size={20} className="text-blue-600" /> Audit Trail
              </h3>
              <button
                onClick={() => setActiveLogs(null)}
                className="text-slate-400 hover:bg-slate-100 p-1.5 rounded-lg border border-slate-200"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-5">
              {activeLogs.length === 0 ? (
                <p className="text-slate-500 text-center py-8">Belum ada riwayat.</p>
              ) : (
                activeLogs.map((log, i) => (
                  <div key={i} className="flex gap-4 border-l-2 border-blue-200 pl-5 relative">
                    <div className="absolute w-3 h-3 bg-blue-600 rounded-full -left-[7px] top-1 border-2 border-white shadow-sm"></div>
                    <div>
                      <span className="text-[10px] font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded uppercase tracking-wider">
                        {log.action}
                      </span>
                      <p className="text-sm text-slate-700 mt-1.5">{log.details}</p>
                      <p className="text-xs text-slate-400 mt-1.5 font-medium">
                        {new Date(log.created_at).toLocaleString('id-ID')}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}