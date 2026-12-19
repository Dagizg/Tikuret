#!/usr/bin/env python3
"""Translate the Amharic curriculum JSON to English and emit curriculumEnglish.ts."""

from __future__ import annotations

import json
import re
import sys
import time
from pathlib import Path

from translate_output import Translator

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "services" / "ocr" / ".cache" / "curriculum-am.json"
CACHE = ROOT / "services" / "ocr" / ".cache" / "curriculum-en.json"
TARGET = ROOT / "apps" / "api" / "prisma" / "curriculumEnglish.ts"
LETTER_RE = re.compile(r"[\u1200-\u137F]")


def collect_strings(curriculum: list[dict]) -> list[str]:
    values: list[str] = []
    for module in curriculum:
        values.extend([module["title"], module["objective"]])
        for lesson in module["lessons"]:
            values.append(lesson["title"])
            for block in lesson["blocks"]:
                if block["type"] == "objectives":
                    values.extend(block["items"])
                elif block["type"] == "knowledge_check":
                    for question in block["questions"]:
                        values.extend([question["prompt"], question["answer"]])
                else:
                    values.append(block["text"])
    return values


def main() -> int:
    curriculum = json.loads(SOURCE.read_text(encoding="utf-8"))
    cache: dict[str, str] = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {}
    translator = Translator("am", "en")
    translator.use_fallback = True

    unique = sorted({value for value in collect_strings(curriculum) if value and value not in cache})
    print(f"Translating {len(unique)} strings")

    index = 0
    while index < len(unique):
        chunk: list[str] = []
        size = 0
        while index < len(unique) and len(chunk) < 30 and (not chunk or size + len(unique[index]) + 1 <= 2500):
            item = unique[index]
            chunk.append(item)
            size += len(item) + 1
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
            print(f"batch failed ({type(error).__name__}); translating one by one", file=sys.stderr)
        for source in chunk:
            for attempt in range(3):
                try:
                    cache[source] = translator._fallback(source).strip()
                    break
                except Exception:  # noqa: BLE001
                    time.sleep(2)
            time.sleep(0.1)
        if index % 60 < 30:
            CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"Progress {index}/{len(unique)}")

    CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")

    def tr(value: str) -> str:
        return cache.get(value, value)

    english = {}
    for module in curriculum:
        for lesson in module["lessons"]:
            blocks = []
            for block in lesson["blocks"]:
                if block["type"] == "objectives":
                    blocks.append({"type": "objectives", "items": [tr(item) for item in block["items"]]})
                elif block["type"] == "knowledge_check":
                    blocks.append({
                        "type": "knowledge_check",
                        "questions": [
                            {"prompt": tr(question["prompt"]), "answer": tr(question["answer"])}
                            for question in block["questions"]
                        ],
                    })
                else:
                    blocks.append({"type": block["type"], "text": tr(block["text"])})
            english[lesson["key"]] = {"title": tr(lesson["title"]), "blocks": blocks}

    lines = [
        "/** English translations of the 32 Amharic curriculum lessons. */",
        "export type CurriculumEnglishLesson = {",
        "  title: string;",
        "  blocks: Array<",
        "    | { type: \"objectives\"; items: string[] }",
        "    | { type: \"text\" | \"example\" | \"exercise\" | \"reflection\" | \"takeaway\"; text: string }",
        "    | { type: \"knowledge_check\"; questions: Array<{ prompt: string; answer: string }> }",
        "  >;",
        "};",
        "",
        "export const curriculumEnglish: Record<string, CurriculumEnglishLesson> = ",
        json.dumps(english, ensure_ascii=False, indent=2),
        ";",
        "",
        "export const courseEnglish = {",
        f"  title: {json.dumps(tr(curriculum[0]['title']) if False else 'ADHD Education and Self-Improvement Program', ensure_ascii=False)},",
        f"  description: {json.dumps('8 modules and 32 lessons. An educational and self-awareness program. It does not replace medical advice or an ADHD diagnosis.', ensure_ascii=False)},",
        "};",
    ]
    TARGET.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {TARGET} with {len(english)} lessons")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
