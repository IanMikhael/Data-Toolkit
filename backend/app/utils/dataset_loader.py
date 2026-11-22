import os
from typing import List, Any, Tuple, Optional
import polars as pl
import openpyxl


def get_excel_sheets(file_path: str) -> List[str]:
    lower_path = file_path.lower()
    try:
        import fastexcel
        reader = fastexcel.read_excel(file_path)
        if reader.sheet_names:
            return list(reader.sheet_names)
    except Exception:
        pass

    try:
        if lower_path.endswith('.xlsx'):
            wb = openpyxl.load_workbook(file_path, read_only=True)
            sheets = list(wb.sheetnames)
            wb.close()
            if sheets:
                return sheets
        elif lower_path.endswith('.xls'):
            import xlrd
            wb = xlrd.open_workbook(file_path)
            sheets = list(wb.sheet_names())
            if sheets:
                return sheets
    except Exception:
        pass

    try:
        all_dfs = pl.read_excel(file_path, sheet_id=0)
        if isinstance(all_dfs, dict) and all_dfs:
            return list(all_dfs.keys())
    except Exception:
        pass

    return []


def make_unique_columns(raw_cols: List[Any]) -> List[str]:
    cols = [
        str(c).strip() if c is not None and str(c).strip() != "" and str(c).lower() != "null" else f"col_{i}"
        for i, c in enumerate(raw_cols)
    ]
    seen = {}
    new_cols = []
    for col in cols:
        if col in seen:
            seen[col] += 1
            new_cols.append(f"{col}_{seen[col]}")
        else:
            seen[col] = 0
            new_cols.append(col)
    return new_cols


def fix_duplicate_columns(df: pl.DataFrame) -> pl.DataFrame:
    df.columns = make_unique_columns(list(df.columns))
    return df


def load_dataframe(file_path: str, sheet_name: Optional[str] = None) -> Tuple[pl.DataFrame, List[str], Optional[str]]:
    if not os.path.exists(file_path):
        raise FileNotFoundError("File tidak ditemukan di server.")

    lower_path = file_path.lower()
    sheet_names: List[str] = []
    current_sheet: Optional[str] = None

    if lower_path.endswith(('.xlsx', '.xls')):
        sheet_names = get_excel_sheets(file_path) or ["Sheet1"]
        current_sheet = sheet_name if sheet_name and sheet_name in sheet_names else sheet_names[0]
        df = fix_duplicate_columns(pl.read_excel(file_path, sheet_name=current_sheet))
    elif lower_path.endswith('.csv'):
        df = fix_duplicate_columns(pl.read_csv(file_path))
    elif lower_path.endswith('.json'):
        df = fix_duplicate_columns(pl.read_json(file_path))
    elif lower_path.endswith('.parquet'):
        df = fix_duplicate_columns(pl.read_parquet(file_path))
    else:
        raise ValueError("Format file tidak didukung.")

    return df, sheet_names, current_sheet