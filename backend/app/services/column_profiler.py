import math
from typing import Dict, Any, List
import polars as pl
from app.api.routes.analysis import classify_dtype, is_likely_identifier


def _safe_float(val: Any) -> float | None:
    if val is None:
        return None
    try:
        f = float(val)
        if math.isnan(f) or math.isinf(f):
            return None
        return round(f, 4)
    except (ValueError, TypeError):
        return None


def _compute_numeric_stats(series: pl.Series, bins_count: int = 12) -> Dict[str, Any]:
    clean = series.drop_nulls().cast(pl.Float64, strict=False).drop_nulls()
    n = clean.len()
    if n == 0:
        return {
            "count": 0,
            "min": None,
            "q1": None,
            "median": None,
            "mean": None,
            "q3": None,
            "max": None,
            "std": None,
            "iqr": None,
            "zero_count": 0,
            "negative_count": 0,
            "outlier_count": 0,
            "outlier_pct": 0.0,
            "lower_fence": None,
            "upper_fence": None,
            "histogram": [],
        }

    min_val = float(clean.min())
    max_val = float(clean.max())
    mean_val = float(clean.mean())
    median_val = float(clean.median())
    std_val = float(clean.std()) if n > 1 else 0.0
    q1_val = float(clean.quantile(0.25, interpolation="linear"))
    q3_val = float(clean.quantile(0.75, interpolation="linear"))
    iqr_val = q3_val - q1_val

    lower_fence = q1_val - 1.5 * iqr_val
    upper_fence = q3_val + 1.5 * iqr_val

    zero_count = int((clean == 0).sum())
    negative_count = int((clean < 0).sum())
    outlier_count = int(((clean < lower_fence) | (clean > upper_fence)).sum())
    outlier_pct = round((outlier_count / n) * 100, 2)

    # Hitung Histogram Bins secara akurat untuk dipakai CSS bar maupun ECharts nanti
    histogram: List[Dict[str, Any]] = []
    if min_val == max_val:
        histogram.append({
            "bin_start": _safe_float(min_val),
            "bin_end": _safe_float(max_val),
            "label": f"{_safe_float(min_val)}",
            "count": n,
            "pct": 100.0,
        })
    else:
        effective_bins = min(bins_count, max(5, int(math.sqrt(n))))
        step = (max_val - min_val) / effective_bins
        # Gunakan ekspresi Polars untuk menghitung frekuensi tiap bin dalam satu pass cepat
        bin_indices = ((clean - min_val) / step).floor().cast(pl.Int64)
        bin_indices = pl.when(bin_indices >= effective_bins).then(effective_bins - 1).otherwise(bin_indices)
        counts_df = (
            pl.DataFrame({"bin": bin_indices})
            .group_by("bin")
            .len()
        )
        count_map = {int(row["bin"]): int(row["len"]) for row in counts_df.to_dicts()}

        for i in range(effective_bins):
            b_start = min_val + i * step
            b_end = max_val if i == effective_bins - 1 else min_val + (i + 1) * step
            c = count_map.get(i, 0)
            histogram.append({
                "bin_start": _safe_float(b_start),
                "bin_end": _safe_float(b_end),
                "label": f"{_safe_float(b_start)} - {_safe_float(b_end)}",
                "count": c,
                "pct": round((c / n) * 100, 2),
            })

    return {
        "count": n,
        "min": _safe_float(min_val),
        "q1": _safe_float(q1_val),
        "median": _safe_float(median_val),
        "mean": _safe_float(mean_val),
        "q3": _safe_float(q3_val),
        "max": _safe_float(max_val),
        "std": _safe_float(std_val),
        "iqr": _safe_float(iqr_val),
        "zero_count": zero_count,
        "negative_count": negative_count,
        "outlier_count": outlier_count,
        "outlier_pct": outlier_pct,
        "lower_fence": _safe_float(lower_fence),
        "upper_fence": _safe_float(upper_fence),
        "histogram": histogram,
    }


def _compute_categorical_stats(series: pl.Series, top_n: int = 15) -> Dict[str, Any]:
    clean = series.drop_nulls().cast(pl.Utf8)
    n = clean.len()
    if n == 0:
        return {
            "count": 0,
            "empty_string_count": 0,
            "whitespace_only_count": 0,
            "min_length": 0,
            "max_length": 0,
            "avg_length": 0.0,
            "numeric_string_ratio": 0.0,
            "top_categories": [],
        }

    empty_string_count = int((clean == "").sum())
    whitespace_only_count = int((clean.str.strip_chars() == "").sum()) - empty_string_count

    lengths = clean.str.len_chars()
    min_len = int(lengths.min())
    max_len = int(lengths.max())
    avg_len = round(float(lengths.mean()), 2)

    # Cek apakah kolom teks ini sebenarnya berisi angka murni (numeric-as-string)
    non_empty = clean.filter(clean.str.strip_chars() != "")
    numeric_ratio = 0.0
    if non_empty.len() > 0:
        parsed_num = non_empty.str.strip_chars().cast(pl.Float64, strict=False)
        valid_num_count = int(parsed_num.is_not_null().sum())
        numeric_ratio = round((valid_num_count / non_empty.len()) * 100, 2)

    # Top N kategori terbanyak
    vc = (
        pl.DataFrame({"val": clean})
        .group_by("val")
        .len()
        .sort(["len", "val"], descending=[True, False])
        .head(top_n)
    )
    top_categories = [
        {
            "value": str(row["val"]) if row["val"] != "" else "(String Kosong)",
            "is_empty": row["val"] == "",
            "count": int(row["len"]),
            "pct": round((int(row["len"]) / n) * 100, 2),
        }
        for row in vc.to_dicts()
    ]

    return {
        "count": n,
        "empty_string_count": empty_string_count,
        "whitespace_only_count": max(0, whitespace_only_count),
        "min_length": min_len,
        "max_length": max_len,
        "avg_length": avg_len,
        "numeric_string_ratio": numeric_ratio,
        "top_categories": top_categories,
    }


def _compute_datetime_stats(series: pl.Series) -> Dict[str, Any]:
    clean = series.drop_nulls()
    n = clean.len()
    if n == 0:
        return {
            "count": 0,
            "min_date": None,
            "max_date": None,
            "span_days": 0,
            "timeline": [],
        }

    min_dt = clean.min()
    max_dt = clean.max()
    span_days = 0
    try:
        delta = max_dt - min_dt
        span_days = int(delta.days) if hasattr(delta, "days") else 0
    except Exception:
        span_days = 0

    timeline: List[Dict[str, Any]] = []
    try:
        dt_series = clean.cast(pl.Datetime, strict=False).drop_nulls()
        if dt_series.len() > 0:
            ym = dt_series.dt.strftime("%Y-%m")
            grouped = (
                pl.DataFrame({"period": ym})
                .group_by("period")
                .len()
                .sort("period", descending=False)
                .head(24)
            )
            timeline = [
                {
                    "period": str(row["period"]),
                    "count": int(row["len"]),
                    "pct": round((int(row["len"]) / n) * 100, 2),
                }
                for row in grouped.to_dicts()
            ]
    except Exception:
        timeline = []

    return {
        "count": n,
        "min_date": str(min_dt),
        "max_date": str(max_dt),
        "span_days": span_days,
        "timeline": timeline,
    }


def _compute_boolean_stats(series: pl.Series) -> Dict[str, Any]:
    clean = series.drop_nulls().cast(pl.Boolean, strict=False).drop_nulls()
    n = clean.len()
    true_count = int((clean == True).sum()) if n > 0 else 0  # noqa: E712
    false_count = int((clean == False).sum()) if n > 0 else 0  # noqa: E712
    return {
        "count": n,
        "true_count": true_count,
        "true_pct": round((true_count / n) * 100, 2) if n > 0 else 0.0,
        "false_count": false_count,
        "false_pct": round((false_count / n) * 100, 2) if n > 0 else 0.0,
    }


def build_column_profile(df: pl.DataFrame, column_name: str) -> Dict[str, Any]:
    if column_name not in df.columns:
        raise KeyError(f"Kolom '{column_name}' tidak ditemukan dalam dataset.")

    series = df[column_name]
    dtype = series.dtype
    total_rows = df.height
    missing_count = int(series.is_null().sum())
    non_null_count = total_rows - missing_count
    missing_pct = round((missing_count / total_rows) * 100, 2) if total_rows > 0 else 0.0

    non_null_series = series.drop_nulls()
    unique_count = int(non_null_series.n_unique()) if non_null_count > 0 else 0
    unique_pct = round((unique_count / non_null_count) * 100, 2) if non_null_count > 0 else 0.0

    semantic_type = classify_dtype(dtype)
    likely_id = is_likely_identifier(column_name, dtype, unique_count, non_null_count)

    # Contoh nilai unik aktual (maksimal 8 sampel)
    sample_values: List[str] = []
    if non_null_count > 0:
        samples = non_null_series.unique(maintain_order=True).head(8).to_list()
        sample_values = [str(v) for v in samples]

    profile: Dict[str, Any] = {
        "column_name": column_name,
        "dtype": str(dtype),
        "semantic_type": semantic_type,
        "is_identifier": likely_id,
        "total_rows": total_rows,
        "non_null_count": non_null_count,
        "missing_count": missing_count,
        "missing_pct": missing_pct,
        "unique_count": unique_count,
        "unique_pct": unique_pct,
        "sample_values": sample_values,
        "numeric_stats": None,
        "categorical_stats": None,
        "datetime_stats": None,
        "boolean_stats": None,
    }

    if semantic_type == "numeric":
        profile["numeric_stats"] = _compute_numeric_stats(series)
    elif semantic_type == "datetime":
        profile["datetime_stats"] = _compute_datetime_stats(series)
    elif semantic_type == "boolean":
        profile["boolean_stats"] = _compute_boolean_stats(series)
    else:
        profile["categorical_stats"] = _compute_categorical_stats(series)

    return profile