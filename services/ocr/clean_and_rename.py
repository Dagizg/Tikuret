#!/usr/bin/env python3
"""Clean leading status-bar noise from OCR txt/json files and rename by heading.

Usage:
  python clean_and_rename.py <images-folder> <output-folder> [--apply]
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import sys
from pathlib import Path

from PIL import Image

IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff"}
MAX_NAME_LEN = 70
CUT_NAME_LEN = 60
STOPWORDS = {
    "a", "an", "and", "as", "at", "by", "do", "for", "from", "in", "is",
    "it", "of", "on", "or", "our", "so", "that", "the", "their", "them",
    "then", "there", "these", "they", "this", "to", "was", "we", "with",
    "you", "your",
}
OVERRIDES = {
    "Screenshot_20261217_135157_Inflow.jpg": "Search adhd",
}

# Text that is UI chrome, not a heading.
NOISE_PATTERNS = [
    re.compile(r"^\d{1,2}:\d{2}"),
    re.compile(r"^\d{1,3}$"),
    re.compile(r"^[\W_]+$"),
    re.compile(r"complete$", re.I),
    re.compile(r"^(listen|read|skip|continue|back|done|next|close|share)$", re.I),
    re.compile(r"^back to module$", re.I),
    re.compile(r"^take a quiz$", re.I),
    re.compile(r"^question \d+ of \d+$", re.I),
    re.compile(r"^(5g|4g\+?|lte)$", re.I),
    re.compile(r"^[A-Z]{1,3}$"),
    re.compile(r"%$"),
]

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
    parser.add_argument("images", type=Path, help="Folder with the images.")
    parser.add_argument("output", type=Path, help="Folder with .txt/.json files.")
    parser.add_argument("--apply", action="store_true", help="Write changes (default: dry run).")
    return parser.parse_args()


# ---------------------------------------------------------------------------
# Cleaning


def is_status_noise(text: str) -> bool:
    """True for clock, battery, signal, arrows and other status-bar garbage."""
    t = text.strip()
    if not t:
        return True
    # Very short junk tokens: battery icons, quote icons, signal bars.
    if len(t) <= 2:
        return True
    # No ASCII letters: pure numbers, punctuation, icons, CJK garbles.
    if not re.search(r"[A-Za-z]", t):
        return True
    if re.match(r"^\d{1,2}:\d{2}", t):
        return True
    if re.match(r"^(5g|4g\+?|lte|volte|wi-?fi)$", t, re.I):
        return True
    # Mostly symbols/digits before the first word (broken icon reads).
    if re.match(r"^[^A-Za-z]*[0-9][^A-Za-z]*$", t):
        return True
    return False


def leading_noise_count(texts: list[str]) -> int:
    count = 0
    for text in texts:
        if is_status_noise(text):
            count += 1
        else:
            break
    return count


def clean_result(res: dict) -> tuple[dict, int]:
    texts = [str(t) for t in (res.get("rec_texts") or [])]
    drop = leading_noise_count(texts)
    if drop == 0:
        return res, 0

    lengths = {len(res.get(k)) for k in PARALLEL_KEYS if isinstance(res.get(k), list)}
    if lengths and drop >= max(lengths):
        # Keep at least nothing? Drop only when all arrays have the same length.
        pass
    cleaned = dict(res)
    for key in PARALLEL_KEYS:
        value = cleaned.get(key)
        if isinstance(value, list) and len(value) >= drop and len(value) == len(texts):
            cleaned[key] = value[drop:]
    return cleaned, drop


# ---------------------------------------------------------------------------
# Heading pick (same logic as before)


def clean_text(text: str) -> str:
    text = re.sub(r"\s+", " ", text).strip()
    text = text.replace("/", "-")
    text = re.sub(r"\s*:\s*", " - ", text)
    text = re.sub(r'[\\*?"\u201c\u201d<>|]', "", text)
    text = re.sub(r"\s+", " ", text).strip(" .,-:;!?")
    return text


def is_noise(text: str) -> bool:
    stripped = text.strip()
    if len(stripped) < 2:
        return True
    if not re.search(r"[A-Za-z]{2}", stripped):
        return True
    return any(p.search(stripped) for p in NOISE_PATTERNS)


def aligned(a: dict, b: dict) -> bool:
    if abs(a["x1"] - b["x1"]) <= 80:
        return True
    ca = (a["x1"] + a.get("x2", a["x1"])) / 2
    cb = (b["x1"] + b.get("x2", b["x1"])) / 2
    return abs(ca - cb) <= 120


def slugify(text: str) -> str:
    name = clean_text(text)
    if len(name) <= MAX_NAME_LEN:
        return name

    sentence_end = max(
        (m.end() for m in re.finditer(r"[.!?](?=\s)", name) if m.end() <= MAX_NAME_LEN),
        default=-1,
    )
    if sentence_end >= CUT_NAME_LEN // 2:
        return name[:sentence_end].strip(" .,-:;!?")

    comma = max(
        (m.start() for m in re.finditer(r"[,;]", name) if 25 <= m.start() <= CUT_NAME_LEN),
        default=-1,
    )
    if comma > 0:
        return name[:comma].strip(" .,-:;!?")

    cut = name[:CUT_NAME_LEN]
    if " " in cut:
        cut = cut.rsplit(" ", 1)[0]
    words = cut.split()
    while len(words) > 3 and words[-1].lower() in STOPWORDS:
        words.pop()
    return " ".join(words).rstrip(" .,-:;!?")


def pick_heading(result: dict, image_height: int) -> str:
    res = result.get("res", result)
    texts = res.get("rec_texts") or []
    boxes = res.get("rec_boxes") or []
    scores = res.get("rec_scores") or [1.0] * len(texts)
    height = image_height

    rows = []
    for text, box, score in zip(texts, boxes, scores):
        t = str(text).strip()
        x1, y1, x2, y2 = [float(v) for v in box]
        h = y2 - y1
        if score < 0.5:
            continue
        if is_noise(t) or is_status_noise(t):
            continue
        if y1 < 100:
            continue
        if (y1 + y2) / 2 > min(1600, height * 0.65):
            continue
        rows.append({"x1": x1, "x2": x2, "y1": y1, "y2": y2, "h": h, "text": t})

    if not rows:
        return ""
    rows.sort(key=lambda r: r["y1"])

    max_h = max(r["h"] for r in rows)
    best = next(r for r in rows if r["h"] >= max_h * 0.9)

    block = [best]
    idx = rows.index(best)
    i = idx - 1
    while i >= 0:
        prev = rows[i]
        ref = block[0]
        gap = ref["y1"] - prev["y2"]
        same_size = 0.68 <= prev["h"] / ref["h"] <= 1.33
        if same_size and -ref["h"] * 0.3 <= gap <= 28 and aligned(prev, ref):
            block.insert(0, prev)
            i -= 1
        else:
            break
    i = idx + 1
    while i < len(rows):
        nxt = rows[i]
        ref = block[-1]
        gap = nxt["y1"] - ref["y2"]
        same_size = 0.68 <= nxt["h"] / ref["h"] <= 1.33
        if same_size and -ref["h"] * 0.3 <= gap <= 28 and aligned(nxt, ref):
            block.append(nxt)
            i += 1
        else:
            break

    return slugify(" ".join(r["text"] for r in block))


def to_underscore(name: str) -> str:
    name = re.sub(r"['\u2019]s\b", "", name)  # Miles's -> Miles
    name = re.sub(r"['\u2019]", "", name)  # Don't -> Dont
    name = re.sub(r"[^A-Za-z0-9]+", "_", name)
    name = re.sub(r"_+", "_", name).strip("_")
    return name[:MAX_NAME_LEN].strip("_")


def main() -> int:
    args = parse_args()
    images = sorted(
        p for p in args.images.iterdir()
        if p.is_file() and p.suffix.lower() in IMAGE_EXTENSIONS
    )
    if not images:
        print(f"No images in {args.images}", file=sys.stderr)
        return 2

    planned = []
    used: set[str] = set()
    fallback: list[str] = []
    missing_json: list[str] = []
    cleaned_total = 0

    for img in images:
        json_path = args.output / (img.name + ".json")
        txt_path = args.output / (img.name + ".txt")
        if not json_path.exists():
            missing_json.append(img.name)
            continue

        try:
            with Image.open(img) as im:
                h = im.height
        except Exception:
            h = 10**9

        data = json.loads(json_path.read_text(encoding="utf-8"))
        if isinstance(data, dict):
            data = [data]

        new_data = []
        dropped = 0
        for item in data:
            if isinstance(item, dict) and "res" in item:
                item["res"], n = clean_result(item["res"])
                dropped += n
                if dropped and isinstance(item["res"].get("input_path"), str):
                    item["res"]["input_path"] = str(img)
            new_data.append(item)
        cleaned_total += dropped

        heading = ""
        for item in new_data:
            if isinstance(item, dict) and "res" in item:
                heading = pick_heading(item, h)
                if heading:
                    break
        if img.name in OVERRIDES:
            heading = OVERRIDES[img.name]
        if not heading:
            heading = img.stem
            fallback.append(img.name)

        base = to_underscore(heading)
        if not base:
            base = to_underscore(img.stem)
        candidate = base
        n = 2
        while candidate.lower() in used:
            candidate = f"{base}_{n}"
            n += 1
        used.add(candidate.lower())

        texts = []
        for item in new_data:
            if isinstance(item, dict) and "res" in item:
                texts.extend(str(t) for t in (item["res"].get("rec_texts") or []))

        planned.append(
            {
                "img": img,
                "json": json_path,
                "txt": txt_path if txt_path.exists() else None,
                "base": candidate,
                "dropped": dropped,
                "json_data": new_data,
                "text": "\n".join(texts).strip() + "\n",
                "old_input_path": json.loads(json_path.read_text(encoding="utf-8")),
            }
        )

    for plan in planned:
        img: Path = plan["img"]
        base = plan["base"]
        print(
            f"{img.name} -> {base}{img.suffix.lower()}.txt/.json "
            f"(drop {plan['dropped']} noise lines)"
        )

    print(
        f"\n{len(planned)} images, {len(missing_json)} missing JSON, "
        f"{len(fallback)} fallback names, {cleaned_total} noise lines removed"
    )
    if missing_json:
        for name in missing_json[:10]:
            print(f"  missing JSON: {name}", file=sys.stderr)
    if fallback:
        for name in fallback[:10]:
            print(f"  fallback: {name}", file=sys.stderr)

    # Report stray files in output that have no image.
    known = set()
    for img in images:
        known.add(img.name + ".txt")
        known.add(img.name + ".json")
    known.update({"rename-map.csv"})
    strays = sorted(
        p.name for p in args.output.iterdir()
        if p.is_file() and p.name not in known
        and not (p.name.endswith(".txt") or p.name.endswith(".json"))
    )
    other = sorted(
        p.name for p in args.output.iterdir()
        if p.is_file() and p.name not in known
        and (p.name.endswith(".txt") or p.name.endswith(".json"))
    )
    if other:
        print("Files with no matching image:", file=sys.stderr)
        for name in other:
            print(f"  {name}", file=sys.stderr)
    if strays:
        print("Other files in output:", strays)

    if not args.apply:
        print("Dry run. Add --apply to clean and rename.")
        return 0

    map_path = args.output / "rename-map.csv"
    with map_path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh)
        writer.writerow(["old_image", "new_image", "old_txt", "new_txt", "old_json", "new_json"])
        renamed = 0
        for plan in planned:
            img: Path = plan["img"]
            base = plan["base"]
            new_img = img.with_name(base + img.suffix.lower())
            new_txt = args.output / (base + ".txt")
            new_json = args.output / (base + ".json")

            data = plan["json_data"]
            for item in data:
                if isinstance(item, dict) and "res" in item:
                    item["res"]["input_path"] = str(new_img)
            new_json.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
            new_txt.write_text(plan["text"], encoding="utf-8")

            old_txt = plan["txt"]
            old_json = plan["json"]
            if img != new_img:
                img.rename(new_img)
            if old_txt and old_txt != new_txt:
                old_txt.unlink()
            if old_json != new_json:
                old_json.unlink()
            writer.writerow([
                img.name,
                new_img.name,
                old_txt.name if old_txt else "",
                new_txt.name,
                old_json.name,
                new_json.name,
            ])
            renamed += 1

    # Remove the stray temp-file OCR output if present.
    for name in other:
        if name.startswith("~$"):
            (args.output / name).unlink(missing_ok=True)
            print(f"Removed stray file: {name}")

    print(f"Cleaned and renamed {renamed} sets. Map: {map_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
