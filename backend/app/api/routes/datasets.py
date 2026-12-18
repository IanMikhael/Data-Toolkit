from fastapi import Depends
from app.core.security import get_current_user, safe_file_path, assert_readonly_sql
from fastapi import APIRouter, UploadFile, File, HTTPException
import shutil
import os
import time
from typing import List, Any
from app.database import get_db, log_action
import polars as pl
from fastapi.responses import FileResponse
import openpyxl

router = APIRouter(dependencies=[Depends(get_current_user)])
STORAGE_DIR = os.path.abspath(os.path.join(os.getcwd(), "../storage/datasets"))
os.makedirs(STORAGE_DIR, exist_ok=True)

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

@router.post("/import")
async def import_dataset(file: UploadFile = File(...)):
    lower_name = file.filename.lower()
    if not lower_name.endswith(('.csv', '.xlsx', '.xls', '.json', '.parquet')):
        raise HTTPException(status_code=400, detail="Format file tidak didukung")
    timestamp = int(time.time())
    safe_filename = f"{timestamp}_{file.filename}"
    file_path = os.path.join(STORAGE_DIR, safe_filename)
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    try:
        sheet_names = []
        current_sheet = None
        if lower_name.endswith(('.xlsx', '.xls')):
            sheet_names = get_excel_sheets(file_path) or ["Sheet1"]
            current_sheet = sheet_names[0]
            df = fix_duplicate_columns(pl.read_excel(file_path, sheet_name=current_sheet))
        elif lower_name.endswith('.csv'):
            df = fix_duplicate_columns(pl.read_csv(file_path))
        elif lower_name.endswith('.json'):
            df = fix_duplicate_columns(pl.read_json(file_path))
        else:
            df = fix_duplicate_columns(pl.read_parquet(file_path))
    except Exception as e:
        os.remove(file_path)
        raise HTTPException(status_code=400, detail=f"Gagal membaca file: {str(e)}")

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("INSERT INTO datasets (filename, file_path) VALUES (?, ?)", (file.filename, file_path))
    dataset_id = cursor.lastrowid
    conn.commit()
    conn.close()
    log_action(dataset_id, "IMPORT", f"File '{file.filename}' berhasil diunggah.")
    null_counts = {col: int(df[col].is_null().sum()) for col in df.columns}
    return {
        "status": "success",
        "data": {
            "id": dataset_id,
            "filename": file.filename,
            "file_path": file_path,
            "sheet_names": sheet_names,
            "current_sheet": current_sheet,
            "rows": df.height,
            "columns": df.width,
            "dtypes": {col: str(dtype) for col, dtype in zip(df.columns, df.dtypes)},
            "duplicate_count": int(df.is_duplicated().sum()),
            "null_counts": null_counts,
            "preview": df.head(500).to_dicts()
        }
    }

@router.get("/")
def get_datasets():
    conn = get_db()
    datasets = conn.execute("SELECT * FROM datasets ORDER BY updated_at DESC").fetchall()
    result = []
    for d in datasets:
        dataset_dict = dict(d)
        logs = conn.execute("SELECT * FROM logs WHERE dataset_id = ? ORDER BY created_at DESC", (dataset_dict['id'],)).fetchall()
        dataset_dict['logs'] = [dict(l) for l in logs]
        result.append(dataset_dict)
    conn.close()
    return {"status": "success", "data": result}

@router.get("/{dataset_id}/load")
def load_dataset(dataset_id: int, sheet: str = None):
    conn = get_db()
    dataset = conn.execute("SELECT * FROM datasets WHERE id = ?", (dataset_id,)).fetchone()
    conn.close()
    if not dataset or not os.path.exists(dataset['file_path']):
        raise HTTPException(status_code=404, detail="File fisik tidak ditemukan di server")
    file_path = dataset['file_path']
    lower_path = file_path.lower()
    try:
        sheet_names = []
        current_sheet = None
        if lower_path.endswith(('.xlsx', '.xls')):
            sheet_names = get_excel_sheets(file_path) or ["Sheet1"]
            current_sheet = sheet if sheet and sheet in sheet_names else sheet_names[0]
            df = fix_duplicate_columns(pl.read_excel(file_path, sheet_name=current_sheet))
        elif lower_path.endswith('.csv'):
            df = fix_duplicate_columns(pl.read_csv(file_path))
        elif lower_path.endswith('.json'):
            df = fix_duplicate_columns(pl.read_json(file_path))
        else:
            df = fix_duplicate_columns(pl.read_parquet(file_path))
        null_counts = {col: int(df[col].is_null().sum()) for col in df.columns}
        return {
            "status": "success",
            "data": {
                "id": dataset['id'],
                "filename": dataset['filename'],
                "file_path": file_path,
                "sheet_names": sheet_names,
                "current_sheet": current_sheet,
                "rows": df.height,
                "columns": df.width,
                "dtypes": {col: str(dtype) for col, dtype in zip(df.columns, df.dtypes)},
                "duplicate_count": int(df.is_duplicated().sum()),
                "null_counts": null_counts,
                "preview": df.head(500).to_dicts()
            }
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.delete("/{dataset_id}")
def delete_dataset(dataset_id: int):
    conn = get_db()
    dataset = conn.execute("SELECT * FROM datasets WHERE id = ?", (dataset_id,)).fetchone()
    if dataset and os.path.exists(dataset['file_path']):
        os.remove(dataset['file_path'])
    conn.execute("DELETE FROM datasets WHERE id = ?", (dataset_id,))
    conn.commit()
    conn.close()
    return {"status": "success"}

@router.put("/{dataset_id}")
def rename_dataset(dataset_id: int, new_name: str):
    conn = get_db()
    conn.execute("UPDATE datasets SET filename = ?, updated_at = datetime('now', 'localtime') WHERE id = ?", (new_name, dataset_id))
    conn.commit()
    conn.close()
    log_action(dataset_id, "RENAME", f"Dataset diubah nama menjadi '{new_name}'")
    return {"status": "success"}

@router.post("/{dataset_id}/log")
def add_log(dataset_id: int, action: str, details: str = ""):
    log_action(dataset_id, action, details)
    return {"status": "success"}

@router.get("/download")
def download_file(file_path: str, filename: str):
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="File tidak ditemukan")
    return FileResponse(path=file_path, filename=filename)