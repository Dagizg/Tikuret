#!/usr/bin/env python3
"""Align Amharic output titles with reconstructed English lesson titles.

When an OCR title wrapped onto the next line, seed.ts moves the missing title
words out of the first sentence. This script applies the same split to the
Amharic files and re-translates only the changed title and first sentence.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

from translate_output import Translator, load_cache

ROOT = Path(__file__).resolve().parents[2]
EN_DIR = ROOT / "services" / "ocr" / "output"
AM_DIR = ROOT / "services" / "ocr" / "output_am"
CACHE = ROOT / "services" / "ocr" / ".cache" / "translation-am.json"
MANIFEST = ROOT / "apps" / "api" / "prisma" / "inflowLessons.ts"

WORD_RE = re.compile(r"[^A-Za-z0-9]+")
POSSESSIVE_RE = re.compile(r"['’]s\b", re.IGNORECASE)


def token_count(text: str) -> int:
    return len([part for part in WORD_RE.split(POSSESSIVE_RE.sub("", text)) if part])


def reconstructed_lines(lines: list[str], base: str) -> list[str]:
    title = lines[0]
    sentences = lines[1:]
    missing = token_count(base) - token_count(title)
    if missing > 0 and sentences:
        words = sentences[0].split()
        take = min(missing, len(words))
        title = " ".join([title, *words[:take]]).strip()
        rest = " ".join(words[take:]).strip()
        sentences = [rest, *sentences[1:]] if rest else sentences[1:]
    return [title, *sentences]


def main() -> int:
    manifest = MANIFEST.read_text(encoding="utf-8")
    files = re.findall(r'file: "([^"]+)"', manifest)
    translator = Translator("en", "am")
    translator.cache = load_cache(CACHE)
    translator.use_fallback = True

    changed = 0
    for file in files:
        en_lines = [line.strip() for line in (EN_DIR / f"{file}.txt").read_text(encoding="utf-8").splitlines() if line.strip()]
        base = re.sub(r"_\d+$", "", file).replace("_", " ")
        fixed_en = reconstructed_lines(en_lines, base)
        if fixed_en == en_lines:
            continue

        am_path = AM_DIR / f"{file}.txt"
        old_am = [line.strip() for line in am_path.read_text(encoding="utf-8").splitlines() if line.strip()]
        if len(old_am) != len(en_lines):
            raise RuntimeError(f"Line count mismatch for {file}: {len(old_am)} vs {len(en_lines)}")

        new_head = translator.translate_lines([fixed_en[0], fixed_en[1]])
        new_am = [new_head[0], new_head[1], *old_am[2:]]
        am_path.write_text("\n".join(new_am) + "\n", encoding="utf-8")

        am_json_path = AM_DIR / f"{file}.json"
        data = json.loads(am_json_path.read_text(encoding="utf-8"))
        items = data if isinstance(data, list) else [data]
        for item in items:
            if not isinstance(item, dict):
                continue
            res = item.get("res", item)
            if isinstance(res, dict) and isinstance(res.get("rec_texts"), list):
                res["rec_texts"] = new_am
        am_json_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        changed += 1
        print(f"Fixed {file}")

    CACHE.write_text(json.dumps(translator.cache, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Updated {changed} Amharic files")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
