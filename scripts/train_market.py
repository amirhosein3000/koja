"""Learn historical monthly equivalents from older observations only."""
import os
os.environ["OMP_NUM_THREADS"] = "2"
import sys
import json
from datetime import date
from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "research"))
from rent_study import FILES, read_split


def run(paths):
    data = pd.concat([read_split(k, paths[i] if paths else None)
                      for i, k in enumerate(FILES)], ignore_index=True)
    data = data[data.city.eq("tehran")].copy()
    latest = data.last_seen.eq(date(2026, 11, 8))
    train = ~latest
    # Compare on newly published inventory only. Reposts may still exist.
    test = latest & (data.published_date > date(2026, 11, 1))
    features = ["hood_lat","hood_lon","area_m2","year_built","rooms","floor",
                "parking","storage","elevator"]
    X = data[features].astype(float)
    y = data.deposit_m * 0.03 + data.rent_m
    assert data.token.is_unique and not (train & test).any()
    assert data.loc[train,"last_seen"].max() < data.loc[test,"published_date"].min()
    model = HistGradientBoostingRegressor(max_iter=180, max_leaf_nodes=24,
        l2_regularization=1.5, random_state=17, early_stopping=False)
    model.fit(X.loc[train], np.log(y[train]))
    prices = pd.Series(np.exp(model.predict(X.loc[latest])), index=X.loc[latest].index)
    ppm = y[train] / X.area_m2[train]
    baseline = data.hood[latest].map(ppm.groupby(data.hood[train]).median()).fillna(ppm.median()) * X.area_m2[latest]
    def error(pred):
        return round(float(((pred[test] / y[test])-1).abs().median()*100), 2)
    report = dict(train=int(train.sum()), test=int(test.sum()), medianError=error(prices),
                  neighborhoodError=error(baseline), features=features)
    out = ROOT / "public" / "data"
    values = {k:round(float(v),1) for k,v in zip(data.token[latest],prices)}
    assert len(values)==22247 and min(values.values())>0
    (out / "market.json").write_text(json.dumps(dict(report=report,values=values),
        separators=(",", ":"),sort_keys=True,allow_nan=False),encoding="utf-8")
    print(report)
    print(values["gaqzdKHt"],values["galH5tHX"])


if __name__=="__main__":
    run(sys.argv[1:])

