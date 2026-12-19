#!/usr/bin/env python3
"""Remove trailing UI text from OCR .txt/.json files, starting at a given line.

Default: cut everything from the first exact "Listen" line to the end.

Usage:
  python trim_footer.py <output-folder> [--marker Listen]
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

PARALLEL_KEYS = [
    "rec_texts",
    "rec_scores",
    "rec_polys",
    "rec_boxes",
    "dt_polys",
    "textline_orientation_angles",
]


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="Folder with .txt and .json files.")
    parser.add_argument("--marker", default="Listen", help="Line where the cut starts.")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    marker = args.marker.strip()
    changed_txt = 0
    changed_json = 0

    for txt_path in sorted(args.folder.glob("*.txt")):
        lines = txt_path.read_text(encoding="utf-8").splitlines()
        index = next((i for i, line in enumerate(lines) if line.strip() == marker), None)
        if index is None:
            continue
        txt_path.write_text("\n".join(lines[:index]).strip() + "\n", encoding="utf-8")
        changed_txt += 1

        json_path = txt_path.with_suffix(".json")
        if not json_path.exists():
            continue
        data = json.loads(json_path.read_text(encoding="utf-8"))
        items = data if isinstance(data, list) else [data]
        did_cut = False
        for item in items:
            if not isinstance(item, dict):
                continue
            res = item.get("res", item)
            texts = res.get("rec_texts") if isinstance(res, dict) else None
            if not isinstance(texts, list):
                continue
            cut = next((i for i, t in enumerate(texts) if str(t).strip() == marker), None)
            if cut is None:
                continue
            length = len(texts)
            for key in PARALLEL_KEYS:
                value = res.get(key)
                if isinstance(value, list) and len(value) == length:
                    res[key] = value[:cut]
            did_cut = True
        if did_cut:
            json_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
            changed_json += 1

    print(f"Trimmed {changed_txt} txt files and {changed_json} json files at '{marker}'")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
