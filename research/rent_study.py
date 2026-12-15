"""Reproduce the Torob rental search study. Python 3.10+, pandas, pyarrow.

Run python rent_study.py to fetch a pinned public snapshot in memory, or supply
two local paths (train.parquet test.parquet). No ad text is printed.
Attribution: Tehran rent asks, rent.nlogn.ir, from Divar listings. CC BY-SA 4.0.
"""
import hashlib
import io
import sys
from datetime import date
from pathlib import Path
from urllib.request import urlopen

import numpy as np
import pandas as pd

REV = "3b71e220696ecb67a27f3632c5e9737152b73d33"
ROOT = f"https://huggingface.co/datasets/Phazel/tehran-rent-asks/resolve/{REV}/data"
FILES = {
    "train": "881D423BFF54B93346D477AE6803CE7CA4253EFF7E6794350E87E3CAD8CE21E1",
    "test": "BF8630FA2B53DFD6AA30DF888312266ADA205B92BDFA6BC97716D60362796F0D",
}


def read_split(name, path=None):
    if path:
        content = Path(path).read_bytes()
    else:
        with urlopen(f"{ROOT}/{name}.parquet", timeout=90) as response:
            content = response.read()
    if hashlib.sha256(content).hexdigest().upper() != FILES[name]:
        raise ValueError(f"Unexpected data version for {name}")
    return pd.read_parquet(io.BytesIO(content))


def classify(rows, deposit=800, rent=20, rate=0.03):
    """All money in millions of tomans. No model of landlord consent."""
    d, r = rows.deposit_m, rows.rent_m
    direct = (d <= deposit) & (r <= rent)
    possible = ~direct & rows.convertible & (r + rate * (d - deposit) <= rent + 1e-8)
    shift = np.maximum(d - deposit, (r - rent) / rate).clip(lower=0)
    return direct, possible, shift


def summary(rows, *args):
    direct, possible, shift = classify(rows, *args)
    return tuple(map(int, (len(rows), direct.sum(), possible.sum(),
                          (possible & (shift <= 100 + 1e-8)).sum(),
                          (possible & (shift <= 200 + 1e-8)).sum())))


def main(paths):
    if len(paths) not in (0, 2):
        sys.exit("Usage: python rent_study.py [train.parquet test.parquet]")
    all_rows = pd.concat([read_split(k, paths[i] if paths else None)
                          for i, k in enumerate(FILES)], ignore_index=True)
    assert all_rows.token.is_unique
    city = all_rows[all_rows.city.eq("tehran")]
    latest = city[city.last_seen.eq(date(2026, 11, 8))]
    selected = latest[latest.area_m2.between(60, 90) & latest.rooms.eq(2)
                      & latest.elevator & latest.parking]
    print("All, Tehran, latest Tehran, latest convertible:",
          len(all_rows), len(city), len(latest), latest.convertible.sum())
    print("Sample, direct, potential, potential within 100, potential within 200")
    print("Tehran", summary(latest))
    for d, r in [(500,15), (800,20), (1000,10), (1200,0), (1000,20), (1500,15)]:
        print(d, r, summary(selected, d, r))
    for rate in (0.025, 0.03, 0.035):
        print("Rate", rate, summary(selected, 800, 20, rate))
    for zone, group in selected.groupby("zone"):
        print(zone, summary(group))
    print("Last week", summary(selected[selected.published_date > date(2026, 11, 1)]))
    direct, possible, _ = classify(selected)
    print("Extra neighborhoods", len(set(selected[possible].hood) - set(selected[direct].hood)))
    print("Deposit over / rent over", (possible & (selected.deposit_m > 800)).sum(),
          (possible & (selected.rent_m > 20)).sum())
    text = (selected.title + " " + selected.description).str.replace(r"\s+|‌", " ", regex=True)
    phrase = text.str.contains("قابل تبدیل", regex=False, na=False)
    affordable = selected.rent_m + 0.03 * (selected.deposit_m - 800) <= 20 + 1e-8
    other = ~direct & ~selected.convertible & affordable & phrase
    negated = text.str.contains(r"غیر *قابل تبدیل|قابل تبدیل *نمی", regex=True, na=False)
    print("Unflagged phrase hits / explicit negations", other.sum(), (other & negated).sum())
    print("Evidence IDs (summary fields only)")
    for token in ("gaLPri5_", "gaqzdKHt", "galH5tHX", "gatvoiS4", "gapntuho",
                  "gaPzNTx2", "gaYj9W5L", "gagT9_jh", "gawfpV51"):
        row = latest[latest.token.eq(token)].iloc[0]
        print(token, row.hood, row.area_m2, row.deposit_m, row.rent_m)
    assert summary(selected) == (4237, 77, 125, 17, 51)
    assert summary(latest) == (22247, 4217, 1535, 364, 827)


if __name__ == "__main__":
    main(sys.argv[1:])
