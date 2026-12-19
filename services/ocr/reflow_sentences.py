#!/usr/bin/env python3
"""Join OCR-wrapped lines into one line per sentence in .txt and .json files.

Each output line is one sentence and ends at a full stop (. ! ?). The first
line is kept as a title line when it has no sentence terminator.

Usage:
  python reflow_sentences.py <folder> [--dry-run]
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

TERMINAL_RE = re.compile(r"[.!?…][\"'”’)\]]*$")
ABBREVIATIONS = {
    "mr", "mrs", "ms", "dr", "prof", "st", "vs", "etc", "e.g", "i.e",
    "p.m", "a.m", "u.s", "u.k", "no", "fig", "approx",
}
BOUNDARY_RE = re.compile(r"([.!?]+[\"'”’)\]]*)\s+(?=[“\"'(\[]?[A-Z0-9])")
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
    parser.add_argument("--dry-run", action="store_true", help="Show sample output only.")
    return parser.parse_args()


def split_sentences(text: str) -> list[str]:
    parts: list[str] = []
    start = 0
    for match in BOUNDARY_RE.finditer(text):
        before = text[start:match.start() + len(match.group(1))].strip()
        token = before.split()[-1] if before.split() else ""
        bare = token.rstrip(".!?…\"'”’)]").lower()
        # Do not split after abbreviations, initials, or list numbers.
        if bare in ABBREVIATIONS or len(bare) <= 1 or bare.isdigit():
            continue
        parts.append(before)
        start = match.end()
    tail = text[start:].strip()
    if tail:
        parts.append(tail)
    return parts or [text.strip()]


def join_lines(a: str, b: str) -> str:
    if b.startswith(("—", "–")):
        return a + b
    return a + " " + b


def build_units(lines: list[str]) -> list[tuple[str, list[int]]]:
    """Return (sentence_text, source line indices) units."""
    clean = [line.strip() for line in lines]
    units: list[tuple[str, list[int]]] = []
    start = 0
    if clean and not TERMINAL_RE.search(clean[0]):
        units.append((clean[0], [0]))
        start = 1

    buffer = ""
    indices: list[int] = []
    for i in range(start, len(clean)):
        text = clean[i]
        if not text:
            continue
        if buffer:
            buffer = join_lines(buffer, text)
        else:
            buffer = text
        indices.append(i)
        if TERMINAL_RE.search(text):
            for sentence in split_sentences(buffer):
                units.append((sentence, list(indices)))
            buffer = ""
            indices = []
    if buffer:
        for sentence in split_sentences(buffer):
            units.append((sentence, list(indices)))
    return units


def merge_boxes(boxes: list) -> list:
    xs = [b[0] for b in boxes] + [b[2] for b in boxes]
    ys = [b[1] for b in boxes] + [b[3] for b in boxes]
    return [min(xs), min(ys), max(xs), max(ys)]


def merge_polys(polys: list) -> list:
    pts = [p for poly in polys for p in poly]
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    x0, y0, x1, y1 = min(xs), min(ys), max(xs), max(ys)
    return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]


def reflow_json(data, units: list[tuple[str, list[int]]]):
    items = data if isinstance(data, list) else [data]
    for item in items:
        if not isinstance(item, dict):
            continue
        res = item.get("res", item)
        if not isinstance(res, dict):
            continue
        texts = res.get("rec_texts")
        if not isinstance(texts, list) or not texts:
            continue
        length = len(texts)
        arrays = {
            key: res.get(key)
            for key in PARALLEL_KEYS
            if key != "rec_texts"
            and isinstance(res.get(key), list)
            and len(res.get(key)) == length
        }
        new_arrays = {key: [] for key in arrays}
        new_texts = []
        for sentence, index_group in units:
            new_texts.append(sentence)
            for key, value in arrays.items():
                if key == "rec_texts":
                    continue
                vals = [value[i] for i in index_group]
                if key == "rec_scores":
                    new_arrays[key].append(sum(vals) / len(vals))
                elif key == "rec_boxes":
                    new_arrays[key].append(merge_boxes(vals))
                elif key in ("rec_polys", "dt_polys"):
                    new_arrays[key].append(merge_polys(vals))
                else:
                    new_arrays[key].append(vals[0])
        res["rec_texts"] = new_texts
        for key, arr in new_arrays.items():
            res[key] = arr
    return data


def main() -> int:
    args = parse_args()
    changed = 0
    sample = None
    for txt_path in sorted(args.folder.glob("*.txt")):
        lines = txt_path.read_text(encoding="utf-8").splitlines()
        units = build_units(lines)
        merged = [text for text, _ in units]
        if txt_path.name == "Atomic_Habits_by_James_Clear.txt":
            sample = merged
        if args.dry_run:
            continue
        if merged == [l.strip() for l in lines if l.strip()]:
            continue
        txt_path.write_text("\n".join(merged) + "\n", encoding="utf-8")
        json_path = txt_path.with_suffix(".json")
        if json_path.exists():
            data = json.loads(json_path.read_text(encoding="utf-8"))
            reflow_json(data, units)
            json_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        changed += 1
    if sample:
        for line in sample[:10]:
            print(line)
    print(f"Reflowed {changed} files")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
