"""Offline integrity and arithmetic checks for the minimized archive."""
import json
import math
import unittest
from pathlib import Path

ARCHIVE = Path(__file__).resolve().parents[1] / "public" / "data" / "listings.json"


class ArchiveTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = json.loads(ARCHIVE.read_text(encoding="utf-8"))
        cls.by_id = {row["id"]: row for row in cls.rows}

    def test_integrity(self):
        self.assertEqual(len(self.rows), 22247)
        self.assertEqual(len(self.by_id), len(self.rows))
        allowed = set("id hood lat lon area rooms floor year deposit rent elevator parking storage convertible offers minDeposit maxDeposit blocked roomConflict tandem evidence".split())
        required = set("id hood lat lon area rooms floor year deposit rent elevator parking storage convertible".split())
        for row in self.rows:
            self.assertTrue(required <= row.keys() <= allowed)
            self.assertTrue(row["hood"])
            self.assertTrue(35 < row["lat"] < 36 and 51 < row["lon"] < 52)
            self.assertTrue(all(math.isfinite(row[k]) and row[k] >= 0 for k in ("deposit", "rent")))
            self.assertTrue(all(isinstance(row[k], bool) for k in ("elevator", "parking", "storage", "convertible")))
            self.assertNotIn("description", row)
            self.assertNotIn("url", row)
            if "evidence" in row:
                self.assertLess(len(row["evidence"]), 100)
                self.assertNotRegex(row["evidence"], r"[0-9۰-۹٠-٩]{5,}")

    def test_research_baseline(self):
        selected = [r for r in self.rows if 60 <= r["area"] <= 90 and r["rooms"] == 2 and r["elevator"] and r["parking"]]
        self.assertEqual(len(selected), 4237)
        def counts(deposit, rent):
            direct = [r for r in selected if r["deposit"] <= deposit and r["rent"] <= rent]
            possible = [r for r in selected if r["convertible"] and not
                        (r["deposit"] <= deposit and r["rent"] <= rent) and
                        r["rent"] + 0.03 * (r["deposit"] - deposit) <= rent + 1e-8]
            return len(direct), len(possible)
        self.assertEqual(counts(800, 20), (77, 125))
        self.assertEqual(counts(600, 20), (39, 64))

    def test_curated_examples(self):
        self.assertEqual(self.by_id["gaqzdKHt"]["offers"], [{"deposit": 400, "rent": 20}])
        self.assertEqual(self.by_id["gaLPri5_"]["offers"], [{"deposit": 700, "rent": 13.5}])
        self.assertEqual(self.by_id["gatvoiS4"]["minDeposit"], 900)
        self.assertEqual(self.by_id["galH5tHX"]["maxDeposit"], 1400)
        self.assertTrue(self.by_id["gapntuho"]["roomConflict"])
        self.assertTrue(self.by_id["gapntuho"]["tandem"])
        self.assertEqual(self.by_id["gatvoiS4"]["offers"], [{"deposit": 900, "rent": 6}])
        self.assertIn("پارکینگ مزاحم", self.by_id["gapntuho"]["evidence"])
        self.assertGreater(sum("evidence" in r for r in self.rows), 9)

    def test_phrase_rules(self):
        from scripts.build_archive import extract_facts
        self.assertTrue(extract_facts("❌ غیرقابل تبدیل")["blocked"])
        self.assertTrue(extract_facts("قابل تبدیل نمی‌باشد")["blocked"])
        self.assertEqual(extract_facts("غیر قابل تبدیل نیست"), {})
        self.assertEqual(extract_facts("آیا غیر قابل تبدیل است؟"), {})
        self.assertEqual(extract_facts("قابل تبدیل تا ۲ میلیارد رهن و ۵۰ میلیون اجاره")["offers"],
                         [{"deposit": 2000, "rent": 50}])
        self.assertEqual(extract_facts("اگر قابل تبدیل تا ۲ میلیارد رهن و ۵۰ میلیون اجاره باشد"), {})
        self.assertEqual(extract_facts("حداقل ودیعه ۲۰۰ میلیون")["minDeposit"], 200)


if __name__ == "__main__":
    unittest.main()
