# Tehran rental archive

Source: [Tehran rent asks, rent.nlogn.ir, from Divar listings](https://huggingface.co/datasets/Phazel/tehran-rent-asks/tree/3b71e220696ecb67a27f3632c5e9737152b73d33).
The dataset declares [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
This derived archive is provided under the same license.

The archive contains the 22,247 Tehran records last seen on 8 November 2026.
Last seen is an observation date. Availability, consent and final prices are unknown.
Coordinates are neighborhood centers and do not locate individual properties.
Amounts are millions of tomans and construction years use the Solar Hijri calendar.
The source is a selected sample of asking prices, not a census or transaction record.

Changes include selecting the latest Tehran records, renaming and minimizing
fields, rounding neighborhood coordinates, manually annotating nine records
and applying conservative phrase rules to the remaining text. Annotations
include short supporting excerpts. Bounds and offers are readings of historical
text and require confirmation. Automatic rules can miss conditions or misread
context. Records without annotations have no detected textual constraints.
No contact details or full descriptions are included.

Rebuild with Python, pandas and pyarrow using
`python scripts/build_archive.py`. Supply the pinned train and test parquet
paths in that order to rebuild offline. The script checks their SHA-256 hashes
against the research script.
The derived market.json includes historical model predictions and evaluation metrics under the same license. See scripts/train_market.py for the training procedure.
