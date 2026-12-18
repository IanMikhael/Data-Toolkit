from fastapi import Depends
from app.core.security import get_current_user, safe_file_path, assert_readonly_sql
# from fastapi import APIRouter, HTTPException
# from pydantic import BaseModel
# import polars as pl
# from typing import List, Dict, Any, Optional
# import os
# import re
# from app.database import get_db
# import openpyxl
# import xlsxwriter

# router = APIRouter()

# class CleaningOperation(BaseModel):
#     action: str
#     params: Optional[Dict[str, Any]] = {}

# class CleaningRequest(BaseModel):
#     file_path: str
#     operations: List[CleaningOperation]
#     sheet_name: Optional[str] = None

# def get_excel_sheets(file_path: str) -> List[str]:
#     lower_path = file_path.lower()
#     try:
#         import fastexcel
#         reader = fastexcel.read_excel(file_path)
#         if reader.sheet_names:
#             return list(reader.sheet_names)
#     except Exception:
#         pass

#     try:
#         if lower_path.endswith('.xlsx'):
#             wb = openpyxl.load_workbook(file_path, read_only=True)
#             sheets = list(wb.sheetnames)
#             wb.close()
#             if sheets:
#                 return sheets
#         elif lower_path.endswith('.xls'):
#             import xlrd
#             wb = xlrd.open_workbook(file_path)
#             sheets = list(wb.sheet_names())
#             if sheets:
#                 return sheets
#     except Exception:
#         pass

#     try:
#         all_dfs = pl.read_excel(file_path, sheet_id=0)
#         if isinstance(all_dfs, dict) and all_dfs:
#             return list(all_dfs.keys())
#     except Exception:
#         pass

#     return []

# def make_unique_columns(raw_cols: List[Any]) -> List[str]:
#     cols = [
#         str(c).strip() if c is not None and str(c).strip() != "" and str(c).lower() != "null" else f"col_{i}"
#         for i, c in enumerate(raw_cols)
#     ]
#     seen = {}
#     new_cols = []
#     for col in cols:
#         if col in seen:
#             seen[col] += 1
#             new_cols.append(f"{col}_{seen[col]}")
#         else:
#             seen[col] = 0
#             new_cols.append(col)
#     return new_cols

# def fix_duplicate_columns(df: pl.DataFrame) -> pl.DataFrame:
#     df.columns = make_unique_columns(list(df.columns))
#     return df

# @router.get("/preview_issues")
# async def preview_issues(file_path: str, issue_type: str, sheet_name: Optional[str] = None):
#     if not os.path.exists(file_path):
#         raise HTTPException(status_code=404, detail="File tidak ditemukan.")
#     try:
#         lower_path = file_path.lower()
#         if lower_path.endswith(('.xlsx', '.xls')):
#             sheet_names = get_excel_sheets(file_path) or ["Sheet1"]
#             current = sheet_name if sheet_name and sheet_name in sheet_names else sheet_names[0]
#             df = fix_duplicate_columns(pl.read_excel(file_path, sheet_name=current))
#         elif lower_path.endswith('.csv'):
#             df = fix_duplicate_columns(pl.read_csv(file_path))
#         elif lower_path.endswith('.json'):
#             df = fix_duplicate_columns(pl.read_json(file_path))
#         else:
#             df = fix_duplicate_columns(pl.read_parquet(file_path))

#         df_indexed = df.with_row_index("temp_idx")
#         if issue_type == "duplicates":
#             mask = df.is_duplicated()
#             issues = df_indexed.filter(mask)
#         elif issue_type == "nulls":
#             exprs = [pl.col(c).is_null() for c in df.columns]
#             mask = pl.any_horizontal(exprs)
#             issues = df_indexed.filter(mask)
#         else:
#             return {"status": "success", "data": []}
#         return {"status": "success", "data": issues.to_dicts()}
#     except Exception as e:
#         raise HTTPException(status_code=400, detail=str(e))

# @router.post("/")
# async def clean_data(request: CleaningRequest):
#     if not os.path.exists(request.file_path):
#         raise HTTPException(status_code=404, detail="File tidak ditemukan.")
#     try:
#         lower_path = request.file_path.lower()
#         sheet_names = [request.sheet_name or "Sheet1"]
#         current_sheet = request.sheet_name

#         if lower_path.endswith(('.xlsx', '.xls')):
#             sheet_names = get_excel_sheets(request.file_path) or ["Sheet1"]
#             current_sheet = request.sheet_name if request.sheet_name and request.sheet_name in sheet_names else sheet_names[0]
#             df = fix_duplicate_columns(pl.read_excel(request.file_path, sheet_name=current_sheet))
#         elif lower_path.endswith('.csv'):
#             df = fix_duplicate_columns(pl.read_csv(request.file_path))
#         elif lower_path.endswith('.json'):
#             df = fix_duplicate_columns(pl.read_json(request.file_path))
#         else:
#             df = fix_duplicate_columns(pl.read_parquet(request.file_path))

#         for op in request.operations:
#             action = op.action
#             params = op.params or {}

#             if action == 'drop_duplicates':
#                 df = df.unique()
#             elif action == 'drop_nulls':
#                 df = df.drop_nulls()
#             elif action == 'set_header':
#                 idx = int(params.get('index', 0))
#                 if idx < 0 or idx >= df.height:
#                     raise HTTPException(status_code=400, detail=f"Nomor baris harus antara 1 sampai {df.height}.")
#                 new_headers = df.row(idx)
#                 df = df.slice(idx + 1)
#                 df.columns = make_unique_columns(list(new_headers))
#             elif action == 'rename_columns':
#                 updated_cols = [params.get(c, c) for c in df.columns]
#                 df.columns = make_unique_columns(updated_cols)
#             elif action == 'change_dtype':
#                 col = params.get('column')
#                 target_type = params.get('type')
#                 if col in df.columns:
#                     if target_type == 'str':
#                         df = df.with_columns(pl.col(col).cast(pl.Utf8, strict=False))
#                     elif target_type == 'int':
#                         df = df.with_columns(pl.col(col).cast(pl.Int64, strict=False))
#                     elif target_type == 'float':
#                         df = df.with_columns(pl.col(col).cast(pl.Float64, strict=False))
#                     elif target_type == 'date':
#                         df = df.with_columns(pl.col(col).cast(pl.Utf8, strict=False).str.to_date(strict=False))
#                     elif target_type == 'bool':
#                         df = df.with_columns(pl.col(col).cast(pl.Boolean, strict=False))
#             elif action == 'filter':
#                 col = params.get('column')
#                 val = str(params.get('value', ''))
#                 if col in df.columns:
#                     df = df.filter(pl.col(col).cast(pl.Utf8).fill_null("").str.contains(f"(?i){re.escape(val)}"))
#             elif action == 'sort':
#                 col = params.get('column')
#                 desc = bool(params.get('descending', False))
#                 if col in df.columns:
#                     df = df.sort(col, descending=desc)
#             elif action == 'find_replace':
#                 col = params.get('column')
#                 find_val = str(params.get('find_val', ''))
#                 replace_val = str(params.get('replace_val', ''))
#                 if col in df.columns:
#                     df = df.with_columns(
#                         pl.when(pl.col(col).cast(pl.Utf8) == find_val)
#                         .then(pl.lit(replace_val))
#                         .otherwise(pl.col(col).cast(pl.Utf8))
#                         .alias(col)
#                     )
#             elif action == 'update_cell':
#                 row_idx = int(params.get('row_index'))
#                 col = params.get('column')
#                 new_val = str(params.get('new_val', ''))
#                 if col in df.columns:
#                     col_dtype = df.schema[col]
#                     try:
#                         if new_val == "":
#                             lit_expr = pl.lit(None).cast(col_dtype)
#                         else:
#                             lit_expr = pl.lit(new_val).cast(col_dtype, strict=True)
#                         df = (
#                             df.with_row_index("temp_row_idx")
#                             .with_columns(
#                                 pl.when(pl.col("temp_row_idx") == row_idx)
#                                 .then(lit_expr)
#                                 .otherwise(pl.col(col))
#                                 .alias(col)
#                             )
#                             .drop("temp_row_idx")
#                         )
#                     except Exception:
#                         df = (
#                             df.with_row_index("temp_row_idx")
#                             .with_columns(
#                                 pl.when(pl.col("temp_row_idx") == row_idx)
#                                 .then(pl.lit(new_val))
#                                 .otherwise(pl.col(col).cast(pl.Utf8))
#                                 .alias(col)
#                             )
#                             .drop("temp_row_idx")
#                         )
#             elif action == 'delete_rows':
#                 indices = params.get('indices', [])
#                 if indices:
#                     df = (
#                         df.with_row_index("temp_row_idx")
#                         .filter(~pl.col("temp_row_idx").is_in(indices))
#                         .drop("temp_row_idx")
#                     )

#         if lower_path.endswith('.csv'):
#             df.write_csv(request.file_path)
#         elif lower_path.endswith('.json'):
#             df.write_json(request.file_path)
#         elif lower_path.endswith('.parquet'):
#             df.write_parquet(request.file_path)
#         else:
#             all_sheets = pl.read_excel(request.file_path, sheet_id=0)
#             if not isinstance(all_sheets, dict):
#                 all_sheets = {name: pl.read_excel(request.file_path, sheet_name=name) for name in sheet_names}
#             all_sheets[current_sheet] = df
#             sheet_names = list(all_sheets.keys())

#             workbook = xlsxwriter.Workbook(request.file_path)
#             for name, frame in all_sheets.items():
#                 null_cols = [c for c, dt in frame.schema.items() if dt == pl.Null]
#                 if null_cols:
#                     frame = frame.with_columns([pl.col(c).cast(pl.Utf8) for c in null_cols])
#                 frame.write_excel(workbook=workbook, worksheet=name)
#             workbook.close()

#         conn = get_db()
#         conn.execute("UPDATE datasets SET updated_at = datetime('now', 'localtime') WHERE file_path = ?", (request.file_path,))
#         conn.commit()
#         conn.close()

#         null_counts = {col: int(df[col].is_null().sum()) for col in df.columns}
#         return {
#             "status": "success",
#             "data": {
#                 "sheet_names": sheet_names,
#                 "current_sheet": current_sheet,
#                 "rows": df.height,
#                 "columns": df.width,
#                 "dtypes": {col: str(dtype) for col, dtype in zip(df.columns, df.dtypes)},
#                 "duplicate_count": int(df.is_duplicated().sum()),
#                 "null_counts": null_counts,
#                 "preview": df.head(100).to_dicts()
#             }
#         }
#     except HTTPException:
#         raise
#     except Exception as e:
#         raise HTTPException(status_code=400, detail=str(e))



from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import polars as pl
from typing import List, Dict, Any, Optional
import os
import shutil
import hashlib
import re
from app.database import get_db
from app.utils.dataset_loader import load_dataframe, make_unique_columns, get_excel_sheets
import xlsxwriter

router = APIRouter(dependencies=[Depends(get_current_user)])

HISTORY_ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", ".history")
_HISTORY_STACKS: Dict[str, Dict[str, List[str]]] = {}

def _file_key(file_path: str) -> str:
    return hashlib.md5(os.path.abspath(file_path).encode("utf-8")).hexdigest()

def _save_snapshot(file_path: str, max_steps: int = 10):
    if not os.path.exists(file_path):
        return
    key = _file_key(file_path)
    folder = os.path.join(HISTORY_ROOT, key)
    os.makedirs(folder, exist_ok=True)
    ext = os.path.splitext(file_path)[1]
    snap_path = os.path.join(folder, f"snap_{len(os.listdir(folder))}_{int(os.path.getmtime(file_path)*1000)}{ext}")
    shutil.copy2(file_path, snap_path)
    stack = _HISTORY_STACKS.setdefault(key, {"undo": [], "redo": []})
    stack["undo"].append(snap_path)
    stack["redo"].clear()
    while len(stack["undo"]) > max_steps:
        old = stack["undo"].pop(0)
        if os.path.exists(old):
            try: os.remove(old)
            except Exception: pass

def _build_df_response(file_path: str, sheet_name: Optional[str] = None):
    df, sheet_names, current_sheet = load_dataframe(file_path, sheet_name)
    null_counts = {col: int(df[col].is_null().sum()) for col in df.columns}
    key = _file_key(file_path)
    stack = _HISTORY_STACKS.get(key, {"undo": [], "redo": []})
    return {
        "status": "success",
        "data": {
            "sheet_names": sheet_names,
            "current_sheet": current_sheet,
            "rows": df.height,
            "columns": df.width,
            "dtypes": {col: str(dtype) for col, dtype in zip(df.columns, df.dtypes)},
            "duplicate_count": int(df.is_duplicated().sum()),
            "null_counts": null_counts,
            "preview": df.head(100).to_dicts(),
            "can_undo": len(stack["undo"]) > 0,
            "can_redo": len(stack["redo"]) > 0,
            "undo_count": len(stack["undo"]),
            "redo_count": len(stack["redo"]),
        }
    }

class HistoryRequest(BaseModel):
    file_path: str
    sheet_name: Optional[str] = None

@router.get("/history")
async def get_history_status(file_path: str):
    key = _file_key(file_path)
    stack = _HISTORY_STACKS.get(key, {"undo": [], "redo": []})
    return {
        "status": "success",
        "data": {
            "can_undo": len(stack["undo"]) > 0,
            "can_redo": len(stack["redo"]) > 0,
            "undo_count": len(stack["undo"]),
            "redo_count": len(stack["redo"]),
        }
    }

@router.post("/undo")
async def undo_cleaning(request: HistoryRequest):
    key = _file_key(request.file_path)
    stack = _HISTORY_STACKS.get(key, {"undo": [], "redo": []})
    if not stack["undo"]:
        raise HTTPException(status_code=400, detail="Tidak ada langkah sebelumnya untuk di-Undo.")
    folder = os.path.join(HISTORY_ROOT, key)
    os.makedirs(folder, exist_ok=True)
    ext = os.path.splitext(request.file_path)[1]
    redo_snap = os.path.join(folder, f"redo_{len(os.listdir(folder))}{ext}")
    shutil.copy2(request.file_path, redo_snap)
    stack["redo"].append(redo_snap)

    prev_snap = stack["undo"].pop()
    shutil.copy2(prev_snap, request.file_path)
    try: os.remove(prev_snap)
    except Exception: pass
    return _build_df_response(request.file_path, request.sheet_name)

@router.post("/redo")
async def redo_cleaning(request: HistoryRequest):
    key = _file_key(request.file_path)
    stack = _HISTORY_STACKS.get(key, {"undo": [], "redo": []})
    if not stack["redo"]:
        raise HTTPException(status_code=400, detail="Tidak ada langkah untuk di-Redo.")
    folder = os.path.join(HISTORY_ROOT, key)
    os.makedirs(folder, exist_ok=True)
    ext = os.path.splitext(request.file_path)[1]
    undo_snap = os.path.join(folder, f"undo_{len(os.listdir(folder))}{ext}")
    shutil.copy2(request.file_path, undo_snap)
    stack["undo"].append(undo_snap)

    next_snap = stack["redo"].pop()
    shutil.copy2(next_snap, request.file_path)
    try: os.remove(next_snap)
    except Exception: pass
    return _build_df_response(request.file_path, request.sheet_name)



class CleaningOperation(BaseModel):
    action: str
    params: Optional[Dict[str, Any]] = {}


class CleaningRequest(BaseModel):
    file_path: str
    operations: List[CleaningOperation]
    sheet_name: Optional[str] = None


@router.get("/preview_issues")
async def preview_issues(
    file_path: str,
    issue_type: str,
    sheet_name: Optional[str] = None,
    column_name: Optional[str] = None,
    subset_cols: Optional[str] = None,
    limit: int = 500,
):
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="File tidak ditemukan.")
    try:
        df, _, _ = load_dataframe(file_path, sheet_name)
        df_indexed = df.with_row_index("temp_idx")

        if issue_type == "duplicates":
            if subset_cols:
                cols = [c.strip() for c in subset_cols.split(",") if c.strip() in df.columns]
                mask = df.select(cols).is_duplicated() if cols else df.is_duplicated()
            else:
                mask = df.is_duplicated()
            issues = df_indexed.filter(mask)
        elif issue_type == "nulls":
            if column_name:
                if column_name not in df.columns:
                    raise HTTPException(status_code=404, detail=f"Kolom '{column_name}' tidak ditemukan.")
                mask = pl.col(column_name).is_null()
                issues = df_indexed.filter(mask)
            else:
                exprs = [pl.col(c).is_null() for c in df.columns]
                mask = pl.any_horizontal(exprs)
                issues = df_indexed.filter(mask)
        else:
            return {"status": "success", "data": [], "total_matched": 0}

        total_matched = issues.height
        return {
            "status": "success",
            "total_matched": total_matched,
            "data": issues.head(limit).to_dicts(),
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/")
async def clean_data(request: CleaningRequest):
    if not os.path.exists(request.file_path):
        raise HTTPException(status_code=404, detail="File tidak ditemukan.")
    try:
        lower_path = request.file_path.lower()
        _save_snapshot(request.file_path)
        df, sheet_names, current_sheet = load_dataframe(safe_file_path(request.file_path), request.sheet_name)

        for op in request.operations:
            action = op.action
            params = op.params or {}

            if action == 'drop_duplicates':
                df = df.unique()
            elif action == 'drop_nulls':
                df = df.drop_nulls()
            elif action == 'set_header':
                idx = int(params.get('index', 0))
                drop_above = bool(params.get('drop_rows_above', True))
                if idx < 0 or idx >= df.height:
                    raise HTTPException(status_code=400, detail=f"Nomor baris harus antara 1 sampai {df.height}.")
                new_headers = df.row(idx)
                if drop_above or idx == 0:
                    df = df.slice(idx + 1)
                else:
                    df = pl.concat([df.slice(0, idx), df.slice(idx + 1)], how="vertical_relaxed")
                df.columns = make_unique_columns(list(new_headers))
            elif action == 'rename_columns':
                updated_cols = [params.get(c, c) for c in df.columns]
                df.columns = make_unique_columns(updated_cols)
            elif action == 'change_dtype':
                col = params.get('column')
                target_type = params.get('type')
                if col in df.columns:
                    if target_type == 'str':
                        df = df.with_columns(pl.col(col).cast(pl.Utf8, strict=False))
                    elif target_type == 'int':
                        df = df.with_columns(pl.col(col).cast(pl.Int64, strict=False))
                    elif target_type == 'float':
                        df = df.with_columns(pl.col(col).cast(pl.Float64, strict=False))
                    elif target_type == 'date':
                        df = df.with_columns(pl.col(col).cast(pl.Utf8, strict=False).str.to_date(strict=False))
                    elif target_type == 'bool':
                        df = df.with_columns(pl.col(col).cast(pl.Boolean, strict=False))
            elif action == 'filter':
                col = params.get('column')
                val = str(params.get('value', ''))
                if col in df.columns:
                    df = df.filter(pl.col(col).cast(pl.Utf8).fill_null("").str.contains(f"(?i){re.escape(val)}"))
            elif action == 'sort':
                col = params.get('column')
                desc = bool(params.get('descending', False))
                if col in df.columns:
                    df = df.sort(col, descending=desc)
            elif action == 'find_replace':
                col = params.get('column')
                find_val = str(params.get('find_val', ''))
                replace_val = str(params.get('replace_val', ''))
                if col in df.columns:
                    df = df.with_columns(
                        pl.when(pl.col(col).cast(pl.Utf8) == find_val)
                        .then(pl.lit(replace_val))
                        .otherwise(pl.col(col).cast(pl.Utf8))
                        .alias(col)
                    )
            elif action == 'update_cell':
                row_idx = int(params.get('row_index'))
                col = params.get('column')
                new_val = str(params.get('new_val', ''))
                if col in df.columns:
                    col_dtype = df.schema[col]
                    try:
                        if new_val == "":
                            lit_expr = pl.lit(None).cast(col_dtype)
                        else:
                            lit_expr = pl.lit(new_val).cast(col_dtype, strict=True)
                        df = (
                            df.with_row_index("temp_row_idx")
                            .with_columns(
                                pl.when(pl.col("temp_row_idx") == row_idx)
                                .then(lit_expr)
                                .otherwise(pl.col(col))
                                .alias(col)
                            )
                            .drop("temp_row_idx")
                        )
                    except Exception:
                        df = (
                            df.with_row_index("temp_row_idx")
                            .with_columns(
                                pl.when(pl.col("temp_row_idx") == row_idx)
                                .then(pl.lit(new_val))
                                .otherwise(pl.col(col).cast(pl.Utf8))
                                .alias(col)
                            )
                            .drop("temp_row_idx")
                        )
            elif action == 'standardize_text':
                col = params.get('column')
                mode = params.get('mode', 'trim')
                if col in df.columns:
                    expr = pl.col(col).cast(pl.Utf8).str.replace_all(r"\s+", " ").str.strip_chars()
                    if mode == 'upper':
                        expr = expr.str.to_uppercase()
                    elif mode == 'lower':
                        expr = expr.str.to_lowercase()
                    elif mode == 'title':
                        expr = expr.str.to_titlecase()
                    df = df.with_columns(expr.alias(col))
            elif action == 'fill_nulls':
                col = params.get('column')
                strategy = params.get('strategy', 'custom')
                custom_val = str(params.get('value', ''))
                if col in df.columns:
                    if strategy == 'forward_fill':
                        df = df.with_columns(pl.col(col).forward_fill().alias(col))
                    elif strategy == 'zero':
                        df = df.with_columns(pl.col(col).cast(pl.Float64, strict=False).fill_null(0.0).alias(col))
                    elif strategy == 'mean':
                        num_s = df[col].cast(pl.Float64, strict=False)
                        m_val = num_s.mean()
                        if m_val is not None:
                            df = df.with_columns(num_s.fill_null(round(float(m_val), 4)).alias(col))
                    elif strategy == 'median':
                        num_s = df[col].cast(pl.Float64, strict=False)
                        med_val = num_s.median()
                        if med_val is not None:
                            df = df.with_columns(num_s.fill_null(round(float(med_val), 4)).alias(col))
                    else:
                        col_dt = df.schema[col]
                        try:
                            lit_v = pl.lit(custom_val).cast(col_dt, strict=True)
                            df = df.with_columns(pl.col(col).fill_null(lit_v).alias(col))
                        except Exception:
                            df = df.with_columns(pl.col(col).cast(pl.Utf8).fill_null(custom_val).alias(col))
            elif action == 'drop_columns':
                cols = [c for c in params.get('columns', []) if c in df.columns]
                if cols and len(cols) < df.width:
                    df = df.drop(cols)
                elif cols and len(cols) >= df.width:
                    raise HTTPException(status_code=400, detail="Tidak bisa menghapus seluruh kolom dataset.")
            elif action == 'clean_currency':
                col = params.get('column')
                if col in df.columns:
                    def parse_curr(val):
                        if val is None:
                            return None
                        s = str(val).strip()
                        if not s:
                            return None
                        is_neg = s.startswith("(") and s.endswith(")")
                        s = re.sub(r"[^0-9,.\-]", "", s)
                        if not s or s == "-":
                            return None
                        if "," in s and "." in s:
                            if s.rfind(",") > s.rfind("."):
                                s = s.replace(".", "").replace(",", ".")
                            else:
                                s = s.replace(",", "")
                        elif "," in s:
                            parts = s.split(",")
                            if len(parts) == 2 and len(parts[1]) <= 2:
                                s = s.replace(",", ".")
                            else:
                                s = s.replace(",", "")
                        elif s.count(".") > 1:
                            s = s.replace(".", "")
                        try:
                            num = float(s)
                            return -abs(num) if is_neg else num
                        except Exception:
                            return None
                    cleaned_vals = [parse_curr(v) for v in df[col].to_list()]
                    df = df.with_columns(pl.Series(name=col, values=cleaned_vals, dtype=pl.Float64))
            elif action == 'drop_duplicates_subset':
                cols = [c for c in params.get('columns', []) if c in df.columns]
                keep = params.get('keep', 'first')
                if cols:
                    df = df.unique(subset=cols, keep=keep, maintain_order=True)
            elif action == 'reorder_columns':
                order = params.get('columns', [])
                valid_order = [c for c in order if c in df.columns]
                remaining = [c for c in df.columns if c not in valid_order]
                df = df.select(valid_order + remaining)
            elif action == 'delete_rows':
                indices = params.get('indices', [])
                if indices:
                    df = (
                        df.with_row_index("temp_row_idx")
                        .filter(~pl.col("temp_row_idx").is_in(indices))
                        .drop("temp_row_idx")
                    )

        if lower_path.endswith('.csv'):
            df.write_csv(request.file_path)
        elif lower_path.endswith('.json'):
            df.write_json(request.file_path)
        elif lower_path.endswith('.parquet'):
            df.write_parquet(request.file_path)
        else:
            if not sheet_names:
                sheet_names = get_excel_sheets(request.file_path) or ["Sheet1"]
            if not current_sheet:
                current_sheet = sheet_names[0]

            all_sheets = pl.read_excel(request.file_path, sheet_id=0)
            if not isinstance(all_sheets, dict):
                all_sheets = {name: pl.read_excel(request.file_path, sheet_name=name) for name in sheet_names}
            all_sheets[current_sheet] = df
            sheet_names = list(all_sheets.keys())

            workbook = xlsxwriter.Workbook(request.file_path)
            for name, frame in all_sheets.items():
                null_cols = [c for c, dt in frame.schema.items() if dt == pl.Null]
                if null_cols:
                    frame = frame.with_columns([pl.col(c).cast(pl.Utf8) for c in null_cols])
                frame.write_excel(workbook=workbook, worksheet=name)
            workbook.close()

        conn = get_db()
        conn.execute("UPDATE datasets SET updated_at = datetime('now', 'localtime') WHERE file_path = ?", (request.file_path,))
        conn.commit()
        conn.close()

        null_counts = {col: int(df[col].is_null().sum()) for col in df.columns}
        return {
            "status": "success",
            "data": {
                "sheet_names": sheet_names,
                "current_sheet": current_sheet,
                "rows": df.height,
                "columns": df.width,
                "dtypes": {col: str(dtype) for col, dtype in zip(df.columns, df.dtypes)},
                "duplicate_count": int(df.is_duplicated().sum()),
                "null_counts": null_counts,
                "preview": df.head(100).to_dicts(),
                "can_undo": len(_HISTORY_STACKS.get(_file_key(request.file_path), {"undo": []})["undo"]) > 0,
                "can_redo": len(_HISTORY_STACKS.get(_file_key(request.file_path), {"redo": []})["redo"]) > 0,
                "undo_count": len(_HISTORY_STACKS.get(_file_key(request.file_path), {"undo": []})["undo"]),
                "redo_count": len(_HISTORY_STACKS.get(_file_key(request.file_path), {"redo": []})["redo"]),
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))