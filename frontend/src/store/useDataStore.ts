import { create } from 'zustand';

export interface ColumnOverviewItem {
  name: string;
  dtype: string;
  semantic_type: 'numeric' | 'categorical' | 'datetime' | 'boolean' | 'other';
  non_null_count: number;
  missing_count: number;
  missing_pct: number;
  unique_count: number;
  unique_pct: number;
  is_identifier: boolean;
}

export interface DatasetSummaryData {
  sheet_names: string[];
  current_sheet: string | null;
  dimensions: {
    rows: number;
    columns: number;
    total_cells: number;
    file_size_bytes: number;
    memory_size_bytes: number;
  };
  completeness: {
    total_missing: number;
    missing_pct: number;
    columns_with_missing: number;
    complete_rows: number;
    complete_rows_pct: number;
  };
  duplicates: {
    duplicate_rows: number;
    duplicate_pct: number;
  };
  type_composition: {
    numeric: number;
    categorical: number;
    datetime: number;
    boolean: number;
    other: number;
  };
  identifier_columns: string[];
  columns_overview: ColumnOverviewItem[];
}

export interface HistogramBin {
  bin_start: number | null;
  bin_end: number | null;
  label: string;
  count: number;
  pct: number;
}

export interface NumericColumnStats {
  count: number;
  min: number | null;
  q1: number | null;
  median: number | null;
  mean: number | null;
  q3: number | null;
  max: number | null;
  std: number | null;
  iqr: number | null;
  zero_count: number;
  negative_count: number;
  outlier_count: number;
  outlier_pct: number;
  lower_fence: number | null;
  upper_fence: number | null;
  histogram: HistogramBin[];
}

export interface CategoryFrequencyItem {
  value: string;
  is_empty: boolean;
  count: number;
  pct: number;
}

export interface CategoricalColumnStats {
  count: number;
  empty_string_count: number;
  whitespace_only_count: number;
  min_length: number;
  max_length: number;
  avg_length: number;
  numeric_string_ratio: number;
  top_categories: CategoryFrequencyItem[];
}

export interface DatetimeTimelineItem {
  period: string;
  count: number;
  pct: number;
}

export interface DatetimeColumnStats {
  count: number;
  min_date: string | null;
  max_date: string | null;
  span_days: number;
  timeline: DatetimeTimelineItem[];
}

export interface BooleanColumnStats {
  count: number;
  true_count: number;
  true_pct: number;
  false_count: number;
  false_pct: number;
}

export interface ColumnProfileData {
  sheet_names: string[];
  current_sheet: string | null;
  column_name: string;
  dtype: string;
  semantic_type: 'numeric' | 'categorical' | 'datetime' | 'boolean' | 'other';
  is_identifier: boolean;
  total_rows: number;
  non_null_count: number;
  missing_count: number;
  missing_pct: number;
  unique_count: number;
  unique_pct: number;
  sample_values: string[];
  numeric_stats: NumericColumnStats | null;
  categorical_stats: CategoricalColumnStats | null;
  datetime_stats: DatetimeColumnStats | null;
  boolean_stats: BooleanColumnStats | null;
}

export interface QualityIssueItem {
  id: string;
  severity: 'high' | 'medium' | 'low';
  category: 'Completeness' | 'Uniqueness' | 'Validity' | 'Consistency';
  title: string;
  description: string;
  column: string | null;
  affected_rows: number;
  affected_pct: number;
  action_type: string;
  action_label: string;
}

export interface DataQualityReportData {
  sheet_names: string[];
  current_sheet: string | null;
  overall_score: number;
  grade: string;
  dimensions: {
    completeness: number;
    uniqueness: number;
    validity: number;
    consistency: number;
  };
  summary_counts: {
    high: number;
    medium: number;
    low: number;
    total_issues: number;
  };
  issues: QualityIssueItem[];
}

export interface DatasetWorkspaceResult {
  id: number;
  filename: string;
  file_path: string;
  sheet_names?: string[];
  current_sheet?: string;
  rows: number;
  columns: number;
  dtypes: Record<string, string>;
  duplicate_count: number;
  null_counts?: Record<string, number>;
  preview: Record<string, any>[];
}

interface DataState {
  result: DatasetWorkspaceResult | null;
  summary: DatasetSummaryData | null;
  selectedProfileColumn: string;
  columnProfile: ColumnProfileData | null;
  qualityReport: DataQualityReportData | null;
  setResult: (data: DatasetWorkspaceResult | null) => void;
  setSummary: (summary: DatasetSummaryData | null) => void;
  setSelectedProfileColumn: (columnName: string) => void;
  setColumnProfile: (profile: ColumnProfileData | null) => void;
  setQualityReport: (report: DataQualityReportData | null) => void;
}

export const useDataStore = create<DataState>((set) => ({
  result: null,
  summary: null,
  selectedProfileColumn: '',
  columnProfile: null,
  qualityReport: null,
  setResult: (data) => set({ result: data }),
  setSummary: (summary) => set({ summary }),
  setSelectedProfileColumn: (columnName) => set({ selectedProfileColumn: columnName }),
  setColumnProfile: (profile) => set({ columnProfile: profile }),
  setQualityReport: (report) => set({ qualityReport: report }),
}));