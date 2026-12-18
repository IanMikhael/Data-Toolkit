from fastapi import Depends
from app.core.security import get_current_user, safe_file_path, assert_readonly_sql
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import polars as pl
import duckdb
import os
import re
from typing import Optional
from app.utils.dataset_loader import load_dataframe

router = APIRouter(dependencies=[Depends(get_current_user)])


class AggregationRequest(BaseModel):
    file_path: str
    x_column: str
    y_column: str
    agg_func: str  # sum, avg, count, min, max
    sort_by_value: bool = True


class SummaryRequest(BaseModel):
    file_path: str
    sheet_name: Optional[str] = None


class ColumnProfileRequest(BaseModel):
    file_path: str
    column_name: str
    sheet_name: Optional[str] = None


class EdaChartRequest(BaseModel):
    file_path: str
    sheet_name: Optional[str] = None
    chart_type: str = "bar"  # bar, line, pie, histogram, scatter, boxplot
    x_column: Optional[str] = None
    y_column: Optional[str] = None
    agg_func: str = "sum"
    top_n: int = 15
    bins: int = 12
    sort_by: str = "value_desc"


def classify_dtype(dtype: pl.DataType) -> str:
    if dtype.is_numeric():
        return "numeric"
    if dtype == pl.Boolean:
        return "boolean"
    if dtype in (pl.Date, pl.Datetime, pl.Time, pl.Duration):
        return "datetime"
    if dtype in (pl.Utf8, pl.Categorical, pl.Enum):
        return "categorical"
    return "other"


def is_likely_identifier(col_name: str, dtype: pl.DataType, unique_count: int, non_null_count: int) -> bool:
    if non_null_count == 0:
        return False
    if not (dtype.is_integer() or dtype in (pl.Utf8, pl.Categorical)):
        return False

    clean_name = col_name.strip().lower()
    id_patterns = [
        r"^id$",
        r"^id_",
        r"_id$",
        r"^kode",
        r"_kode$",
        r"^no_",
        r"^nomor",
        r"^nik$",
        r"^mrn$",
        r"^uuid$",
        r"^guid$",
    ]
    name_matches = any(re.search(pat, clean_name) for pat in id_patterns)
    uniqueness_ratio = unique_count / non_null_count if non_null_count > 0 else 0.0

    if name_matches and uniqueness_ratio >= 0.8:
        return True
    if uniqueness_ratio == 1.0 and non_null_count >= 10 and (dtype.is_integer() or dtype == pl.Utf8):
        return name_matches
    return False


@router.post("/summary")
async def get_dataset_summary(request: SummaryRequest):
    if not os.path.exists(request.file_path):
        raise HTTPException(status_code=404, detail="File tidak ditemukan.")

    try:
        df, sheet_names, current_sheet = load_dataframe(safe_file_path(request.file_path), request.sheet_name)

        rows = df.height
        cols = df.width
        total_cells = rows * cols

        file_size_bytes = os.path.getsize(request.file_path)
        memory_size_bytes = int(df.estimated_size("b"))

        null_counts = {col: int(df[col].is_null().sum()) for col in df.columns}
        total_missing = sum(null_counts.values())
        missing_pct = round((total_missing / total_cells) * 100, 2) if total_cells > 0 else 0.0
        columns_with_missing = sum(1 for v in null_counts.values() if v > 0)

        if rows > 0 and cols > 0:
            complete_rows = df.drop_nulls().height
            complete_rows_pct = round((complete_rows / rows) * 100, 2)
        else:
            complete_rows = 0
            complete_rows_pct = 0.0

        duplicate_rows = int(df.is_duplicated().sum()) if rows > 0 else 0
        duplicate_pct = round((duplicate_rows / rows) * 100, 2) if rows > 0 else 0.0

        type_counts = {
            "numeric": 0,
            "categorical": 0,
            "datetime": 0,
            "boolean": 0,
            "other": 0,
        }

        column_overviews = []
        identifier_columns = []

        for col, dtype in zip(df.columns, df.dtypes):
            semantic_type = classify_dtype(dtype)
            type_counts[semantic_type] += 1

            missing_c = null_counts[col]
            non_null_c = rows - missing_c
            missing_col_pct = round((missing_c / rows) * 100, 2) if rows > 0 else 0.0
            unique_c = int(df[col].drop_nulls().n_unique()) if non_null_c > 0 else 0
            unique_pct = round((unique_c / non_null_c) * 100, 2) if non_null_c > 0 else 0.0

            likely_id = is_likely_identifier(col, dtype, unique_c, non_null_c)
            if likely_id:
                identifier_columns.append(col)

            column_overviews.append({
                "name": col,
                "dtype": str(dtype),
                "semantic_type": semantic_type,
                "non_null_count": non_null_c,
                "missing_count": missing_c,
                "missing_pct": missing_col_pct,
                "unique_count": unique_c,
                "unique_pct": unique_pct,
                "is_identifier": likely_id,
            })

        return {
            "status": "success",
            "data": {
                "sheet_names": sheet_names,
                "current_sheet": current_sheet,
                "dimensions": {
                    "rows": rows,
                    "columns": cols,
                    "total_cells": total_cells,
                    "file_size_bytes": file_size_bytes,
                    "memory_size_bytes": memory_size_bytes,
                },
                "completeness": {
                    "total_missing": total_missing,
                    "missing_pct": missing_pct,
                    "columns_with_missing": columns_with_missing,
                    "complete_rows": complete_rows,
                    "complete_rows_pct": complete_rows_pct,
                },
                "duplicates": {
                    "duplicate_rows": duplicate_rows,
                    "duplicate_pct": duplicate_pct,
                },
                "type_composition": type_counts,
                "identifier_columns": identifier_columns,
                "columns_overview": column_overviews,
            },
        }
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Gagal menghitung ringkasan dataset: {str(e)}")


@router.post("/column-profile")
async def get_column_profile(request: ColumnProfileRequest):
    if not os.path.exists(request.file_path):
        raise HTTPException(status_code=404, detail="File tidak ditemukan.")

    try:
        from app.services.column_profiler import build_column_profile

        df, sheet_names, current_sheet = load_dataframe(safe_file_path(request.file_path), request.sheet_name)
        profile_data = build_column_profile(df, request.column_name)
        profile_data["sheet_names"] = sheet_names
        profile_data["current_sheet"] = current_sheet

        return {
            "status": "success",
            "data": profile_data,
        }
    except KeyError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Gagal menghitung profil kolom: {str(e)}")


@router.post("/quality-report")
async def get_quality_report(request: SummaryRequest):
    if not os.path.exists(request.file_path):
        raise HTTPException(status_code=404, detail="File tidak ditemukan.")

    try:
        from app.services.quality_auditor import build_quality_report

        df, sheet_names, current_sheet = load_dataframe(safe_file_path(request.file_path), request.sheet_name)
        report_data = build_quality_report(df)
        report_data["sheet_names"] = sheet_names
        report_data["current_sheet"] = current_sheet

        return {
            "status": "success",
            "data": report_data,
        }
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Gagal membuat laporan kualitas data: {str(e)}")


@router.post("/eda-chart")
async def get_eda_chart(request: EdaChartRequest):
    if not os.path.exists(request.file_path):
        raise HTTPException(status_code=404, detail="File tidak ditemukan.")

    try:
        from app.services.eda_visualizer import build_eda_chart

        df, sheet_names, current_sheet = load_dataframe(safe_file_path(request.file_path), request.sheet_name)
        chart_data = build_eda_chart(
            df=df,
            chart_type=request.chart_type,
            x_column=request.x_column,
            y_column=request.y_column,
            agg_func=request.agg_func,
            top_n=request.top_n,
            bins=request.bins,
            sort_by=request.sort_by,
        )
        chart_data["sheet_names"] = sheet_names
        chart_data["current_sheet"] = current_sheet

        return {
            "status": "success",
            "data": chart_data,
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Gagal menyusun grafik EDA: {str(e)}")


@router.post("/aggregate")
async def aggregate_data(request: AggregationRequest):
    if not os.path.exists(request.file_path):
        raise HTTPException(status_code=404, detail="File tidak ditemukan.")

    try:
        file_ext = os.path.splitext(request.file_path)[1].lower()
        data = pl.read_csv(request.file_path) if file_ext == '.csv' else pl.read_excel(request.file_path)

        con = duckdb.connect()
        con.register('data', data)

        valid_funcs = {"sum": "SUM", "avg": "AVG", "count": "COUNT", "min": "MIN", "max": "MAX"}
        func = valid_funcs.get(request.agg_func.lower(), "SUM")

        query = f"""
            SELECT 
                "{request.x_column}" AS category, 
                {func}(TRY_CAST("{request.y_column}" AS DOUBLE)) AS value 
            FROM data 
            WHERE "{request.x_column}" IS NOT NULL
            GROUP BY "{request.x_column}"
        """

        if request.sort_by_value:
            query += " ORDER BY value DESC"
        else:
            query += " ORDER BY category ASC"

        result_df = con.sql(query).pl()
        con.close()

        categories = result_df["category"].to_list()
        values = [v if v is not None else 0 for v in result_df["value"].to_list()]

        return {
            "status": "success",
            "data": {
                "categories": categories,
                "values": values,
                "x_column": request.x_column,
                "y_column": f"{func} of {request.y_column}"
            }
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Gagal melakukan agregasi: {str(e)}")