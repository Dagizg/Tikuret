#!/usr/bin/env python3
"""Translate the curated Tikuret OCR quiz questions to Amharic and emit inflowQuizzes.ts."""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

from translate_output import Translator

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "services" / "ocr" / ".cache" / "Tikuret-quiz-en.json"
CACHE = ROOT / "services" / "ocr" / ".cache" / "Tikuret-quiz-am.json"
TARGET = ROOT / "apps" / "api" / "prisma" / "inflowQuizzes.ts"


def collect_strings(items: list[dict]) -> list[str]:
    values: list[str] = []
    for item in items:
        values.append(item["question"])
        values.extend(item["options"])
        values.append(item["explanation"])
    return values


def main() -> int:
    items = json.loads(SOURCE.read_text(encoding="utf-8"))
    cache: dict[str, str] = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {}
    translator = Translator("en", "am")
    translator.use_fallback = True

    unique = sorted({value for value in collect_strings(items) if value and value not in cache})
    print(f"Translating {len(unique)} quiz strings")
    index = 0
    while index < len(unique):
        chunk: list[str] = []
        size = 0
        while index < len(unique) and len(chunk) < 25 and (not chunk or size + len(unique[index]) + 1 <= 2500):
            chunk.append(unique[index])
            size += len(unique[index]) + 1
            index += 1
        try:
            translated = translator._fallback("\n".join(chunk))
            parts = translated.split("\n")
            if len(parts) == len(chunk):
                for source, result in zip(chunk, parts):
                    if result.strip():
                        cache[source] = result.strip()
                continue
            print(f"line mismatch {len(parts)} vs {len(chunk)}; translating one by one", file=sys.stderr)
        except Exception as error:  # noqa: BLE001
            print(f"batch failed ({type(error).__name__})", file=sys.stderr)
        for source in chunk:
            for _ in range(3):
                try:
                    cache[source] = translator._fallback(source).strip()
                    break
                except Exception:  # noqa: BLE001
                    time.sleep(2)
            time.sleep(0.1)
        CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"Progress {index}/{len(unique)}")

    CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")

    def tr(value: str) -> str:
        return cache.get(value, value)

    by_lesson: dict[str, list[dict]] = {}
    for item in items:
        by_lesson.setdefault(item["lessonFile"], []).append({
            "en": {
                "questionText": item["question"],
                "options": item["options"],
                "correctIndex": item["correctIndex"],
                "explanation": item["explanation"],
            },
            "am": {
                "questionText": tr(item["question"]),
                "options": [tr(option) for option in item["options"]],
                "correctIndex": item["correctIndex"],
                "explanation": tr(item["explanation"]),
            },
        })

    lines = [
        "/** Bilingual quiz questions from the Tikuret OCR quiz files in services/ocr/output. */",
        "export type InflowQuizQuestionSeed = {",
        "  en: { questionText: string; options: string[]; correctIndex: number; explanation: string };",
        "  am: { questionText: string; options: string[]; correctIndex: number; explanation: string };",
        "};",
        "",
        "export const inflowQuizSeeds: Record<string, InflowQuizQuestionSeed[]> = ",
        json.dumps(by_lesson, ensure_ascii=False, indent=2),
        ";",
    ]
    TARGET.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {TARGET} with {len(by_lesson)} lessons / {len(items)} questions")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
