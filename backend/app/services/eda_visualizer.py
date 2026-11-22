import math
from typing import Dict, Any, Optional, List
import polars as pl


def build_eda_chart(
    df: pl.DataFrame,
    chart_type: str,
    x_column: Optional[str] = None,
    y_column: Optional[str] = None,
    agg_func: str = "sum",
    top_n: int = 15,
    bins: int = 12,
    sort_by: str = "value_desc",
) -> Dict[str, Any]:
    if df.height == 0 or df.width == 0:
        raise ValueError("Dataset kosong, tidak ada data untuk divisualisasikan.")

    ct = chart_type.lower().strip()

    # 1. HISTOGRAM (1 kolom numerik)
    if ct == "histogram":
        target_col = x_column or y_column
        if not target_col or target_col not in df.columns:
            raise ValueError("Pilih kolom numerik yang valid untuk Histogram.")

        num_s = df[target_col].drop_nulls().cast(pl.Float64, strict=False).drop_nulls()
        if num_s.len() == 0:
            raise ValueError(f"Kolom '{target_col}' tidak memiliki nilai numerik yang valid.")

        min_val = float(num_s.min())
        max_val = float(num_s.max())
        mean_val = round(float(num_s.mean()), 4)
        median_val = round(float(num_s.median()), 4)
        total_valid = num_s.len()

        labels: List[str] = []
        counts: List[int] = []

        if min_val == max_val:
            labels = [f"{round(min_val, 2)}"]
            counts = [total_valid]
        else:
            num_bins = max(4, min(int(bins), 30))
            step = (max_val - min_val) / num_bins
            vals = num_s.to_list()
            bin_counts = [0] * num_bins
            for v in vals:
                idx = int((v - min_val) / step)
                if idx >= num_bins:
                    idx = num_bins - 1
                bin_counts[idx] += 1

            for i in range(num_bins):
                b_start = min_val + i * step
                b_end = min_val + (i + 1) * step
                labels.append(f"{round(b_start, 2)} – {round(b_end, 2)}")
                counts.append(bin_counts[i])

        return {
            "chart_type": "histogram",
            "title": f"Distribusi Frekuensi: {target_col}",
            "x_label": target_col,
            "y_label": "Frekuensi (Jumlah Baris)",
            "labels": labels,
            "values": counts,
            "insights": {
                "total_valid": total_valid,
                "min": round(min_val, 4),
                "max": round(max_val, 4),
                "mean": mean_val,
                "median": median_val,
            },
        }

    # 2. SCATTER PLOT (2 kolom numerik: X vs Y)
    if ct == "scatter":
        if not x_column or x_column not in df.columns:
            raise ValueError("Pilih kolom numerik untuk Sumbu X.")
        if not y_column or y_column not in df.columns:
            raise ValueError("Pilih kolom numerik untuk Sumbu Y.")

        paired = df.select([
            pl.col(x_column).cast(pl.Float64, strict=False).alias("x"),
            pl.col(y_column).cast(pl.Float64, strict=False).alias("y"),
        ]).drop_nulls()

        if paired.height == 0:
            raise ValueError("Tidak ditemukan pasangan nilai numerik yang valid pada kedua kolom.")

        total_points = paired.height

        # Hitung korelasi Pearson
        corr_val: Optional[float] = None
        if total_points >= 2:
            xs = paired["x"].to_list()
            ys = paired["y"].to_list()
            mean_x = sum(xs) / total_points
            mean_y = sum(ys) / total_points
            num = sum((a - mean_x) * (b - mean_y) for a, b in zip(xs, ys))
            den_x = sum((a - mean_x) ** 2 for a in xs)
            den_y = sum((b - mean_y) ** 2 for b in ys)
            denom = math.sqrt(den_x * den_y)
            if denom > 0:
                corr_val = round(num / denom, 4)

        # Sampling maksimal 2.000 titik agar browser tetap ringan dan responsif
        sampled = paired.sample(n=2000, seed=42) if total_points > 2000 else paired
        points = [[round(r["x"], 4), round(r["y"], 4)] for r in sampled.to_dicts()]

        return {
            "chart_type": "scatter",
            "title": f"Korelasi: {x_column} vs {y_column}",
            "x_label": x_column,
            "y_label": y_column,
            "points": points,
            "insights": {
                "total_points": total_points,
                "displayed_points": len(points),
                "correlation": corr_val,
            },
        }

    # 3. BOX PLOT (1 kolom numerik Y, opsional dikelompokkan oleh kolom kategori X)
    if ct == "boxplot":
        target_y = y_column or x_column
        if not target_y or target_y not in df.columns:
            raise ValueError("Pilih kolom numerik untuk Box Plot.")

        def compute_box_stats(series: pl.Series):
            clean = series.drop_nulls().cast(pl.Float64, strict=False).drop_nulls().sort()
            if clean.len() == 0:
                return None
            q1 = float(clean.quantile(0.25, interpolation="linear"))
            med = float(clean.quantile(0.50, interpolation="linear"))
            q3 = float(clean.quantile(0.75, interpolation="linear"))
            iqr = q3 - q1
            lower_fence = q1 - 1.5 * iqr
            upper_fence = q3 + 1.5 * iqr

            inliers = clean.filter((clean >= lower_fence) & (clean <= upper_fence))
            whisker_low = float(inliers.min()) if inliers.len() > 0 else float(clean.min())
            whisker_high = float(inliers.max()) if inliers.len() > 0 else float(clean.max())

            outlier_vals = clean.filter((clean < lower_fence) | (clean > upper_fence)).to_list()
            return {
                "box": [
                    round(whisker_low, 4),
                    round(q1, 4),
                    round(med, 4),
                    round(q3, 4),
                    round(whisker_high, 4),
                ],
                "outliers": [round(float(v), 4) for v in outlier_vals[:150]],
                "total_outliers": len(outlier_vals),
                "count": clean.len(),
            }

        categories: List[str] = []
        box_data: List[List[float]] = []
        outliers_data: List[List[float]] = []
        total_outliers = 0

        if x_column and x_column in df.columns and x_column != target_y:
            grouped_df = (
                df.select([
                    pl.col(x_column).cast(pl.Utf8).fill_null("(Kosong)").alias("cat"),
                    pl.col(target_y).cast(pl.Float64, strict=False).alias("val"),
                ])
                .drop_nulls("val")
            )
            top_cats = (
                grouped_df.group_by("cat")
                .len()
                .sort("len", descending=True)
                .head(max(3, min(int(top_n), 20)))["cat"]
                .to_list()
            )
            for idx, cat_name in enumerate(top_cats):
                sub_s = grouped_df.filter(pl.col("cat") == cat_name)["val"]
                stats = compute_box_stats(sub_s)
                if stats:
                    categories.append(str(cat_name))
                    box_data.append(stats["box"])
                    total_outliers += stats["total_outliers"]
                    for ov in stats["outliers"]:
                        outliers_data.append([idx, ov])
        else:
            stats = compute_box_stats(df[target_y])
            if not stats:
                raise ValueError(f"Kolom '{target_y}' tidak memiliki nilai numerik yang valid.")
            categories = [target_y]
            box_data = [stats["box"]]
            total_outliers = stats["total_outliers"]
            outliers_data = [[0, ov] for ov in stats["outliers"]]

        if not box_data:
            raise ValueError("Tidak ada data numerik valid untuk membentuk Box Plot.")

        return {
            "chart_type": "boxplot",
            "title": f"Sebaran Kuartil & Outlier: {target_y}" + (f" per {x_column}" if x_column and x_column != target_y else ""),
            "x_label": x_column if (x_column and x_column != target_y) else "Variabel",
            "y_label": target_y,
            "categories": categories,
            "box_data": box_data,
            "outliers": outliers_data,
            "insights": {
                "groups_count": len(categories),
                "total_outliers": total_outliers,
            },
        }

    # 4. BAR / LINE / PIE AGGREGATION
    if not x_column or x_column not in df.columns:
        raise ValueError("Pilih kolom kategori/dimensi untuk Sumbu X.")

    func_key = agg_func.lower().strip()
    if func_key != "count" and (not y_column or y_column not in df.columns):
        raise ValueError("Pilih kolom numerik untuk Sumbu Y (atau gunakan fungsi agregasi COUNT).")

    x_expr = pl.col(x_column).cast(pl.Utf8).fill_null("(Kosong)").alias("category")

    if func_key == "count":
        agg_df = df.select([x_expr]).group_by("category").agg(pl.len().cast(pl.Float64).alias("value"))
        y_title = "Jumlah Baris (COUNT)"
    else:
        y_num = pl.col(y_column).cast(pl.Float64, strict=False)
        agg_map = {
            "sum": y_num.sum(),
            "avg": y_num.mean(),
            "min": y_num.min(),
            "max": y_num.max(),
        }
        expr = agg_map.get(func_key, y_num.sum())
        agg_df = (
            df.select([x_expr, y_num.alias("y_val")])
            .drop_nulls("y_val")
            .group_by("category")
            .agg(
                (
                    pl.col("y_val").sum()
                    if func_key == "sum"
                    else pl.col("y_val").mean()
                    if func_key == "avg"
                    else pl.col("y_val").min()
                    if func_key == "min"
                    else pl.col("y_val").max()
                ).alias("value")
            )
        )
        label_map = {"sum": "Total", "avg": "Rata-rata", "min": "Minimum", "max": "Maksimum"}
        y_title = f"{label_map.get(func_key, 'Total')} {y_column}"

    if agg_df.height == 0:
        raise ValueError("Tidak ada data valid setelah agregasi. Periksa tipe data kolom Y.")

    # Pengurutan
    if sort_by == "value_asc":
        agg_df = agg_df.sort("value", descending=False)
    elif sort_by == "label_asc":
        agg_df = agg_df.sort("category", descending=False)
    elif sort_by == "label_desc":
        agg_df = agg_df.sort("category", descending=True)
    else:
        agg_df = agg_df.sort("value", descending=True)

    total_categories = agg_df.height
    limit_n = max(3, min(int(top_n), 50))

    # Untuk Pie chart, kelompokkan sisa kategori di luar Top-N menjadi "Lainnya"
    if ct == "pie" and total_categories > limit_n:
        top_part = agg_df.head(limit_n)
        rest_sum = float(agg_df.slice(limit_n)["value"].sum())
        other_row = pl.DataFrame({"category": ["Lainnya"], "value": [rest_sum]})
        agg_df = pl.concat([top_part, other_row])
    else:
        agg_df = agg_df.head(limit_n)

    categories = [str(c) for c in agg_df["category"].to_list()]
    values = [round(float(v), 4) if v is not None else 0.0 for v in agg_df["value"].to_list()]

    max_idx = values.index(max(values)) if values else 0
    min_idx = values.index(min(values)) if values else 0
    total_val = round(sum(values), 4)
    avg_val = round(total_val / len(values), 4) if values else 0.0

    return {
        "chart_type": ct,
        "title": f"{y_title} berdasarkan {x_column}",
        "x_label": x_column,
        "y_label": y_title,
        "categories": categories,
        "values": values,
        "insights": {
            "total_categories": total_categories,
            "displayed_categories": len(categories),
            "top_category": categories[max_idx] if categories else "-",
            "top_value": values[max_idx] if values else 0,
            "bottom_category": categories[min_idx] if categories else "-",
            "bottom_value": values[min_idx] if values else 0,
            "sum_displayed": total_val,
            "avg_displayed": avg_val,
        },
    }