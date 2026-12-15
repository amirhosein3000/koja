"""Build the minimized Tehran rental archive from the pinned research snapshot.

Usage: python scripts/build_archive.py [train.parquet test.parquet]
Requires pandas and pyarrow. With no paths the pinned files are fetched.
"""
import json
import math
import re
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "research"))
from rent_study import FILES, read_split  # noqa: E402
import pandas as pd  # noqa: E402

# These are manual readings of individual archived descriptions. Evidence is
# deliberately limited to short, verbatim, non-contact excerpts.
CURATED = {
    "gaqzdKHt": {
        "offers": [{"deposit": 400, "rent": 20}],
        "evidence": "قابل تبدیل تا ۴۰۰پیش و ۲۰ اجاره",
    },
    "gaLPri5_": {
        "offers": [{"deposit": 700, "rent": 13.5}],
        "evidence": "قابل تبدیل تا ۷۰۰ میلیون تومان رهن + ۱۳ میلیون و ۵۰۰ هزار تومان اجاره",
    },
    "galH5tHX": {
        "minDeposit": 700, "maxDeposit": 1400,
        "evidence": "از رهن ۷۰۰ تا ۱۴۰۰ قابل تبدیله",
    },
    "gatvoiS4": {
        "minDeposit": 900, "offers": [{"deposit": 900, "rent": 6}],
        "evidence": "قابل تبدیل تا ۹۰۰میلیون با ۶م اجاره",
    },
    "gapntuho": {
        "roomConflict": True, "tandem": True,
        "evidence": "۷۵ متر یک خواب با قابلیت دو خواب\n\nتبدیل از ۵۰۰ ب بالا\n\nطبقه سوم / تک واحدی\nپارکینگ مزاحم",
    },
    "gaPzNTx2": {"minDeposit": 1000, "evidence": "قابل تبدیل تا 1ملیارد پیش"},
    "gaYj9W5L": {"minDeposit": 1200, "evidence": "قابل تبدیل تا 1200پیش"},
    "gagT9_jh": {"minDeposit": 1000, "evidence": "قابل تبدیل تا یک میلیارد"},
    "gawfpV51": {"minDeposit": 1000, "evidence": "تبدیل تا 1 میلیارد"},
}


TRANSLATION = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩يك\u200c\u00a0", "01234567890123456789یک  ")
NEGATIVE = re.compile(
    r"غیر\s*قابل\s*تبدیل|قابل\s*تبدیل\s*(?:نمی\s*(?:باشد|شود|شه)|نیست|نیس)"
)
NUMBER = r"[0-9]+(?:[.٫][0-9]+)?"
UNIT = r"(?:میلیون|میلیارد)"
PAIR = re.compile(
    rf"قابل\s*تبدیل\s*تا\s*({NUMBER})\s*({UNIT})\s*(?:پیش|رهن)"
    rf"\s*(?:و|با|\+)\s*({NUMBER})\s*({UNIT})\s*اجاره"
)
BOUND = re.compile(rf"(?:حداقل|کمترین)\s*(?:ودیعه|رهن|پیش)\s*[:：]?\s*({NUMBER})\s*({UNIT})")


def money(number, unit):
    value = float(number.replace("٫", ".")) * (1000 if unit == "میلیارد" else 1)
    return value if 0 < value <= 100000 else None


def extract_facts(original):
    """Conservative, auditable phrase rules. Unknown text remains unannotated."""
    normalized = original.translate(TRANSLATION)
    negative_matches = list(NEGATIVE.finditer(normalized))
    # A standalone negative line avoids common phrases embedded in questions,
    # examples and descriptions of other offers.
    for line in re.finditer(r"[^\n\r]+", normalized):
        m = NEGATIVE.search(line.group())
        if not m or re.search(r"[؟?]", line.group()):
            continue
        prefix, suffix = line.group()[:m.start()], line.group()[m.end():]
        if (re.search(r"\w", prefix) or
                not re.fullmatch(r"[\W_]*(?:(?:است|می\s*باشد)[\W_]*)?", suffix)):
            continue
        # Reject double negatives and any separate positive conversion statement.
        remainder = NEGATIVE.sub("", normalized)
        if re.search(r"قابل\s*تبدیل", remainder):
            continue
        start, end = line.start() + m.start(), line.start() + m.end()
        return {"blocked": True, "evidence": original[start:end]}
    if negative_matches:
        return {}

    for m in PAIR.finditer(normalized):
        before = normalized[normalized.rfind("\n", 0, m.start()) + 1:m.start()]
        after = normalized[m.end():].split("\n", 1)[0]
        if re.search(r"اگر|مثال|مثلا|مثلاً|فرض|نیست|نمی|[؟?]", before + after):
            continue
        deposit, rent = money(m[1], m[2]), money(m[3], m[4])
        if deposit is not None and rent is not None:
            return {"offers": [{"deposit": deposit, "rent": rent}],
                    "evidence": original[m.start():m.end()]}
    for line in re.finditer(r"[^\n\r]+", normalized):
        m = BOUND.search(line.group())
        if not m or re.search(r"\w", line.group()[:m.start()]):
            continue
        if not re.fullmatch(
            rf"\s*(?:تومان)?\s*(?:/\s*{NUMBER}\s*(?:{UNIT})?\s*اجاره)?[\W_]*",
            line.group()[m.end():]
        ) or re.search(r"[؟?]", line.group()):
            continue
        value = money(m[1], m[2])
        if value is not None:
            return {"minDeposit": value,
                    "evidence": original[line.start() + m.start():line.start() + m.end()]}
    return {}


def nullable_integer(value):
    return None if pd.isna(value) or not math.isfinite(value) else int(value)


def build(paths):
    rows = pd.concat([read_split(name, paths[i] if paths else None)
                      for i, name in enumerate(FILES)], ignore_index=True)
    if not rows.token.is_unique:
        raise ValueError("Duplicate archive token")
    rows = rows[rows.city.eq("tehran") & rows.last_seen.eq(date(2026, 11, 8))]
    if len(rows) != 22247:
        raise ValueError("Unexpected archive size")
    result = []
    seen = set()
    for row in rows.sort_values("token").itertuples():
        item = {
            "id": row.token, "hood": row.hood_name,
            "lat": round(float(row.hood_lat), 5), "lon": round(float(row.hood_lon), 5),
            "area": int(row.area_m2), "rooms": nullable_integer(row.rooms),
            "floor": nullable_integer(row.floor), "year": int(row.year_built),
            "deposit": float(row.deposit_m), "rent": float(row.rent_m),
            "elevator": bool(row.elevator), "parking": bool(row.parking),
            "storage": bool(row.storage), "convertible": bool(row.convertible),
        }
        if row.token in CURATED:
            facts = CURATED[row.token]
            if facts["evidence"] not in (str(row.title) + "\n" + str(row.description)):
                raise ValueError(f"Evidence not found for {row.token}")
            item.update(facts)
            seen.add(row.token)
        else:
            item.update(extract_facts(str(row.title) + "\n" + str(row.description)))
        result.append(item)
    if seen != set(CURATED):
        raise ValueError("Missing curated records")
    return result


def main(args):
    if len(args) not in (0, 2):
        sys.exit(__doc__)
    data = build(args)
    dest = ROOT / "public" / "data" / "listings.json"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False),
                    encoding="utf-8")
    print(f"Wrote {len(data)} records to {dest}")


if __name__ == "__main__":
    main(sys.argv[1:])
