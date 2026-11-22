import re
from typing import Dict, Any, List
import polars as pl
from app.api.routes.analysis import classify_dtype, is_likely_identifier


def build_quality_report(df: pl.DataFrame) -> Dict[str, Any]:
    rows = df.height
    cols = df.width

    if rows == 0 or cols == 0:
        return {
            "overall_score": 0,
            "grade": "Kosong",
            "dimensions": {
                "completeness": 0.0,
                "uniqueness": 0.0,
                "validity": 0.0,
                "consistency": 0.0,
            },
            "summary_counts": {
                "high": 0,
                "medium": 0,
                "low": 0,
                "total_issues": 0,
            },
            "issues": [],
        }

    total_cells = rows * cols
    issues: List[Dict[str, Any]] = []

    # 1. COMPLETENESS (Kelengkapan sel & string kosong)
    null_counts = {col: int(df[col].is_null().sum()) for col in df.columns}
    total_nulls = sum(null_counts.values())

    empty_str_counts: Dict[str, int] = {}
    whitespace_val_counts: Dict[str, int] = {}

    for col, dtype in zip(df.columns, df.dtypes):
        if dtype in (pl.Utf8, pl.Categorical):
            s = df[col].drop_nulls().cast(pl.Utf8)
            empty_c = int((s == "").sum())
            ws_only_c = max(0, int((s.str.strip_chars() == "").sum()) - empty_c)
            pad_ws_c = int((s != s.str.strip_chars()).sum()) - ws_only_c
            empty_str_counts[col] = empty_c + ws_only_c
            whitespace_val_counts[col] = max(0, pad_ws_c)
        else:
            empty_str_counts[col] = 0
            whitespace_val_counts[col] = 0

    total_empty_strings = sum(empty_str_counts.values())
    effective_missing_cells = total_nulls + total_empty_strings
    completeness_score = max(0.0, round((1.0 - (effective_missing_cells / total_cells)) * 100, 1))

    # Temuan: Kolom 100% kosong
    all_null_cols = [c for c in df.columns if null_counts[c] == rows]
    for col in all_null_cols:
        issues.append({
            "id": f"all_null_{col}",
            "severity": "high",
            "category": "Completeness",
            "title": f"Kolom '{col}' sepenuhnya kosong (100% null)",
            "description": f"Seluruh {rows:,} baris pada kolom ini tidak memiliki nilai.",
            "column": col,
            "affected_rows": rows,
            "affected_pct": 100.0,
            "action_type": "inspect_column",
            "action_label": "Lihat Profil",
        })

    # Temuan: Kolom dengan missing values signifikan (> 0% dan < 100%)
    for col in df.columns:
        mc = null_counts[col]
        if 0 < mc < rows:
            pct = round((mc / rows) * 100, 2)
            sev = "high" if pct >= 30 else ("medium" if pct >= 5 else "low")
            issues.append({
                "id": f"missing_{col}",
                "severity": sev,
                "category": "Completeness",
                "title": f"Missing values pada kolom '{col}'",
                "description": f"Ditemukan {mc:,} sel kosong ({pct}%) yang dapat memengaruhi agregasi atau filter.",
                "column": col,
                "affected_rows": mc,
                "affected_pct": pct,
                "action_type": "review_nulls",
                "action_label": "Review Null",
            })

    # Temuan: String kosong ("") atau hanya spasi
    for col, ec in empty_str_counts.items():
        if ec > 0:
            pct = round((ec / rows) * 100, 2)
            issues.append({
                "id": f"empty_str_{col}",
                "severity": "medium" if pct >= 10 else "low",
                "category": "Completeness",
                "title": f"String kosong / spasi saja pada '{col}'",
                "description": f"Terdapat {ec:,} sel ({pct}%) berisi teks kosong (\"\") yang tidak terhitung sebagai null.",
                "column": col,
                "affected_rows": ec,
                "affected_pct": pct,
                "action_type": "inspect_column",
                "action_label": "Lihat Profil",
            })

    # 2. UNIQUENESS (Duplikasi baris penuh & duplikasi ID)
    dup_rows = int(df.is_duplicated().sum())
    dup_pct = round((dup_rows / rows) * 100, 2)
    uniqueness_score = max(0.0, round((1.0 - (dup_rows / rows)) * 100, 1))

    if dup_rows > 0:
        issues.append({
            "id": "full_duplicates",
            "severity": "high" if dup_pct >= 5 else "medium",
            "category": "Uniqueness",
            "title": "Ditemukan baris duplikat penuh",
            "description": f"Sebanyak {dup_rows:,} baris ({dup_pct}%) memiliki isi yang identik di seluruh {cols} kolom.",
            "column": None,
            "affected_rows": dup_rows,
            "affected_pct": dup_pct,
            "action_type": "review_duplicates",
            "action_label": "Review Duplikat",
        })

    # 3. VALIDITY & CONSISTENCY (Tipe data terselubung, outlier, konstanta, header)
    validity_penalties = 0.0
    consistency_penalties = 0.0

    for col, dtype in zip(df.columns, df.dtypes):
        non_null_c = rows - null_counts[col]
        if non_null_c == 0:
            continue

        semantic = classify_dtype(dtype)
        unique_c = int(df[col].drop_nulls().n_unique())
        likely_id = is_likely_identifier(col, dtype, unique_c, non_null_c)

        # Cek duplikasi pada kolom berpola ID
        if likely_id and unique_c < non_null_c:
            dup_id_count = non_null_c - unique_c
            dup_id_pct = round((dup_id_count / non_null_c) * 100, 2)
            uniqueness_score = max(0.0, round(uniqueness_score - min(15.0, dup_id_pct), 1))
            issues.append({
                "id": f"dup_id_{col}",
                "severity": "high",
                "category": "Uniqueness",
                "title": f"Nilai ganda pada kolom Identifier '{col}'",
                "description": f"Kolom berpola ID ini memiliki {dup_id_count:,} nilai duplikat ({dup_id_pct}%).",
                "column": col,
                "affected_rows": dup_id_count,
                "affected_pct": dup_id_pct,
                "action_type": "inspect_column",
                "action_label": "Lihat Profil",
            })

        # Cek kolom dengan nilai konstan (zero-variance)
        if unique_c == 1 and non_null_c >= 5:
            consistency_penalties += 3.0
            sample_val = str(df[col].drop_nulls()[0])
            issues.append({
                "id": f"constant_{col}",
                "severity": "low",
                "category": "Consistency",
                "title": f"Kolom '{col}' hanya memiliki 1 nilai konstan",
                "description": f"Seluruh {non_null_c:,} baris valid bernilai sama ('{sample_val[:40]}'), kurang informatif untuk variasi grafik.",
                "column": col,
                "affected_rows": non_null_c,
                "affected_pct": round((non_null_c / rows) * 100, 2),
                "action_type": "inspect_column",
                "action_label": "Lihat Profil",
            })

        # Cek kolom String yang berisi angka murni (numeric-as-string)
        if semantic == "categorical":
            s = df[col].drop_nulls().cast(pl.Utf8).str.strip_chars()
            non_empty = s.filter(s != "")
            if non_empty.len() > 0:
                parsed_num = non_empty.cast(pl.Float64, strict=False)
                num_valid = int(parsed_num.is_not_null().sum())
                num_ratio = round((num_valid / non_empty.len()) * 100, 2)
                if num_ratio >= 80.0 and not likely_id:
                    validity_penalties += 6.0
                    # Tentukan apakah lebih cocok Int atau Float
                    has_decimal = bool(non_empty.str.contains(r"\.").any())
                    target_type = "float" if has_decimal else "int"
                    issues.append({
                        "id": f"num_as_str_{col}",
                        "severity": "medium",
                        "category": "Validity",
                        "title": f"Kolom numerik '{col}' masih bertipe teks ({dtype})",
                        "description": f"Sebesar {num_ratio}% isinya berupa angka, namun tersimpan sebagai teks sehingga tidak bisa diagregasi langsung.",
                        "column": col,
                        "affected_rows": num_valid,
                        "affected_pct": num_ratio,
                        "action_type": f"cast_{target_type}",
                        "action_label": f"Ubah ke {target_type.upper()}",
                    })
                else:
                    # Cek apakah kolom teks berisi format tanggal YYYY-MM-DD atau DD/MM/YYYY
                    date_pattern = r"^(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4})$"
                    date_matches = int(non_empty.str.contains(date_pattern).sum())
                    date_ratio = round((date_matches / non_empty.len()) * 100, 2)
                    if date_ratio >= 80.0:
                        validity_penalties += 5.0
                        issues.append({
                            "id": f"date_as_str_{col}",
                            "severity": "medium",
                            "category": "Validity",
                            "title": f"Kolom tanggal '{col}' masih bertipe teks ({dtype})",
                            "description": f"Sebesar {date_ratio}% nilainya berpola tanggal, namun masih bertipe teks.",
                            "column": col,
                            "affected_rows": date_matches,
                            "affected_pct": date_ratio,
                            "action_type": "cast_date",
                            "action_label": "Ubah ke Date",
                        })

            # Cek spasi berlebih di awal/akhir teks (leading/trailing whitespace)
            pad_ws = whitespace_val_counts.get(col, 0)
            if pad_ws > 0:
                consistency_penalties += 3.0
                pad_pct = round((pad_ws / rows) * 100, 2)
                issues.append({
                    "id": f"padding_ws_{col}",
                    "severity": "low",
                    "category": "Consistency",
                    "title": f"Spasi berlebih di awal/akhir teks pada '{col}'",
                    "description": f"Terdapat {pad_ws:,} nilai ({pad_pct}%) dengan spasi ekstra yang dapat memecah pengelompokan kategori.",
                    "column": col,
                    "affected_rows": pad_ws,
                    "affected_pct": pad_pct,
                    "action_type": "inspect_column",
                    "action_label": "Lihat Profil",
                })

        # Cek outlier IQR & nilai negatif pada kolom numerik non-ID
        if semantic == "numeric" and not likely_id and non_null_c >= 5:
            clean_num = df[col].drop_nulls().cast(pl.Float64, strict=False).drop_nulls()
            if clean_num.len() >= 5:
                q1 = float(clean_num.quantile(0.25, interpolation="linear"))
                q3 = float(clean_num.quantile(0.75, interpolation="linear"))
                iqr = q3 - q1
                if iqr > 0:
                    lower_f = q1 - 1.5 * iqr
                    upper_f = q3 + 1.5 * iqr
                    outliers = int(((clean_num < lower_f) | (clean_num > upper_f)).sum())
                    if outliers > 0:
                        out_pct = round((outliers / clean_num.len()) * 100, 2)
                        validity_penalties += min(8.0, out_pct * 0.5)
                        issues.append({
                            "id": f"outlier_{col}",
                            "severity": "medium" if out_pct >= 5 else "low",
                            "category": "Validity",
                            "title": f"Terdeteksi {outliers:,} nilai ekstrem (outlier) pada '{col}'",
                            "description": f"Sebesar {out_pct}% nilai berada di luar rentang wajar IQR ({round(lower_f, 2)} s/d {round(upper_f, 2)}).",
                            "column": col,
                            "affected_rows": outliers,
                            "affected_pct": out_pct,
                            "action_type": "inspect_column",
                            "action_label": "Lihat Profil",
                        })

    # Cek nama kolom bermasalah (default col_0 atau spasi di pinggir)
    unnamed_cols = [c for c in df.columns if re.match(r"^col_\d+$", c) or c != c.strip()]
    if unnamed_cols:
        consistency_penalties += min(15.0, len(unnamed_cols) * 3.0)
        issues.append({
            "id": "header_naming",
            "severity": "medium",
            "category": "Consistency",
            "title": f"{len(unnamed_cols)} nama kolom tidak standar / kosong",
            "description": f"Kolom ({', '.join(unnamed_cols[:5])}{'...' if len(unnamed_cols) > 5 else ''}) menggunakan nama default atau memiliki spasi ekstra. Periksa apakah baris pertama adalah header.",
            "column": unnamed_cols[0],
            "affected_rows": rows,
            "affected_pct": 100.0,
            "action_type": "go_cleaning",
            "action_label": "Perbaiki di Cleaning",
        })

    validity_score = max(0.0, round(100.0 - min(60.0, validity_penalties), 1))
    consistency_score = max(0.0, round(100.0 - min(60.0, consistency_penalties), 1))

    # Bobot Skor Keseluruhan: Completeness 35%, Uniqueness 25%, Validity 25%, Consistency 15%
    overall_score = round(
        completeness_score * 0.35
        + uniqueness_score * 0.25
        + validity_score * 0.25
        + consistency_score * 0.15
    )

    if overall_score >= 90:
        grade = "Sangat Baik"
    elif overall_score >= 75:
        grade = "Baik"
    elif overall_score >= 55:
        grade = "Perlu Perhatian"
    else:
        grade = "Kritis"

    # Urutkan temuan berdasarkan keparahan (high -> medium -> low)
    severity_order = {"high": 0, "medium": 1, "low": 2}
    issues.sort(key=lambda x: (severity_order.get(x["severity"], 3), -x["affected_rows"]))

    high_count = sum(1 for i in issues if i["severity"] == "high")
    medium_count = sum(1 for i in issues if i["severity"] == "medium")
    low_count = sum(1 for i in issues if i["severity"] == "low")

    return {
        "overall_score": int(overall_score),
        "grade": grade,
        "dimensions": {
            "completeness": completeness_score,
            "uniqueness": uniqueness_score,
            "validity": validity_score,
            "consistency": consistency_score,
        },
        "summary_counts": {
            "high": high_count,
            "medium": medium_count,
            "low": low_count,
            "total_issues": len(issues),
        },
        "issues": issues,
    }