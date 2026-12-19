#!/usr/bin/env python3
"""Translate OCR .txt and .json files to Amharic with Google Translate.

Uses the deep-translator GoogleTranslator first. When Google blocks that
endpoint (HTTP 429 from this network), it falls back to the Google Translate
"clients5" JSON endpoint, which is also Google Translate.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
from pathlib import Path

from deep_translator import GoogleTranslator
from deep_translator.exceptions import RequestError, TooManyRequests, TranslationNotFound

FALLBACK_URL = "https://clients5.google.com/translate_a/t"
CHUNK_MAX_CHARS = 3000
CHUNK_MAX_LINES = 40
HAS_LETTER = re.compile(r"[A-Za-z]")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="Folder with English .txt/.json files.")
    parser.add_argument("output", type=Path, help="Folder for Amharic files.")
    parser.add_argument("--source", default="en")
    parser.add_argument("--target", default="am")
    parser.add_argument("--force", action="store_true", help="Rewrite existing translated files.")
    return parser.parse_args()


class Translator:
    def __init__(self, source: str, target: str):
        self.source = source
        self.target = target
        self.cache: dict[str, str] = {}
        self.use_fallback = False
        self.google = GoogleTranslator(source=source, target=target)
        import requests

        self.session = requests.Session()
        self.session.headers.update(
            {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36"}
        )

    # -- one request -------------------------------------------------------
    def _fallback_once(self, text: str) -> str:
        response = self.session.get(
            FALLBACK_URL,
            params={"client": "dict-chrome-ex", "sl": self.source, "tl": self.target, "q": text},
            timeout=30,
        )
        if response.status_code == 429:
            raise TooManyRequests()
        response.raise_for_status()
        data = response.json()
        if isinstance(data, str):
            return data
        if isinstance(data, list) and data:
            first = data[0]
            if isinstance(first, str):
                return first
            if isinstance(first, list) and first and isinstance(first[0], str):
                return "".join(first)
        raise TranslationNotFound(text)

    def _fallback(self, text: str, attempts: int = 5) -> str:
        delay = 2.0
        for attempt in range(attempts):
            try:
                return self._fallback_once(text)
            except Exception as error:  # noqa: BLE001
                if attempt == attempts - 1:
                    raise
                print(f"  retry after error: {type(error).__name__}", file=sys.stderr)
                time.sleep(delay)
                delay = min(delay * 2, 30)
        return text

    def translate(self, text: str) -> str:
        if not text.strip():
            return text
        if text in self.cache:
            return self.cache[text]
        if not HAS_LETTER.search(text):
            self.cache[text] = text
            return text

        if not self.use_fallback:
            try:
                result = self.google.translate(text)
                if result and result.strip():
                    self.cache[text] = result
                    return result
            except (TooManyRequests, RequestError, TranslationNotFound, Exception) as error:  # noqa: BLE001
                print(f"deep-translator endpoint blocked ({type(error).__name__}); using clients5 Google endpoint")
                self.use_fallback = True

        result = self._fallback(text)
        time.sleep(0.1)
        self.cache[text] = result
        return result

    def translate_lines(self, lines: list[str]) -> list[str]:
        """Translate lines, batching the ones not yet in the cache."""
        results = list(self.cache.get(line, "") for line in lines)
        pending = []
        seen = set()
        for line, done in zip(lines, results):
            if done:
                continue
            if not line.strip() or not HAS_LETTER.search(line):
                self.cache[line] = line
                continue
            if line not in seen:
                seen.add(line)
                pending.append(line)
        if not pending:
            return [self.cache.get(line, line) for line in lines]

        if not self.use_fallback:
            # Probe deep-translator once; if it fails we switch to the JSON endpoint.
            first = pending[0]
            self.translate(first)
            pending = pending[1:]

        # Batch through the working Google endpoint: join with newlines.
        index = 0
        while index < len(pending):
            chunk = []
            size = 0
            while (
                index < len(pending)
                and len(chunk) < CHUNK_MAX_LINES
                and (not chunk or size + len(pending[index]) + 1 <= CHUNK_MAX_CHARS)
            ):
                item = pending[index]
                chunk.append(item)
                size += len(item) + 1
                index += 1
            joined = "\n".join(chunk)
            try:
                translated = self._fallback(joined)
                parts = translated.split("\n")
                if len(parts) == len(chunk):
                    for english, amharic in zip(chunk, parts):
                        self.cache[english] = amharic.strip()
                    continue
                print(f"  line count mismatch ({len(parts)} vs {len(chunk)}); translating one by one")
            except Exception as error:  # noqa: BLE001
                print(f"  batch failed ({type(error).__name__}); translating one by one", file=sys.stderr)
            for english in chunk:
                self.cache[english] = self._fallback(english).strip()
                time.sleep(0.1)

        return [self.cache.get(line, line) for line in lines]


def load_cache(path: Path) -> dict[str, str]:
    if path.exists():
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def main() -> int:
    args = parse_args()
    input_dir: Path = args.input
    output_dir: Path = args.output
    output_dir.mkdir(parents=True, exist_ok=True)
    cache_path = input_dir.parent / ".cache" / f"translation-{args.target}.json"
    cache_path.parent.mkdir(parents=True, exist_ok=True)

    translator = Translator(args.source, args.target)
    translator.cache = load_cache(cache_path)

    txt_files = sorted(input_dir.glob("*.txt"))
    json_files = sorted(input_dir.glob("*.json"))
    if not txt_files and not json_files:
        print(f"No .txt/.json files in {input_dir}", file=sys.stderr)
        return 2

    # Collect unique strings from txt lines and json rec_texts.
    all_lines: set[str] = set()
    for path in txt_files:
        for line in path.read_text(encoding="utf-8").splitlines():
            if line.strip():
                all_lines.add(line)
    for path in json_files:
        data = json.loads(path.read_text(encoding="utf-8"))
        items = data if isinstance(data, list) else [data]
        for item in items:
            res = item.get("res", item) if isinstance(item, dict) else {}
            for text in res.get("rec_texts") or []:
                if str(text).strip():
                    all_lines.add(str(text))

    todo = [line for line in sorted(all_lines) if line not in translator.cache]
    print(f"{len(txt_files)} txt, {len(json_files)} json, {len(all_lines)} unique lines, {len(todo)} to translate")

    if todo:
        translator.translate_lines(todo)

    # Some lines can come back unchanged from a multi-line batch. Retry them alone.
    retry = [
        line for line, value in translator.cache.items()
        if line == value and HAS_LETTER.search(line) and len(line.strip()) > 3
    ]
    if retry:
        print(f"Retrying {len(retry)} unchanged lines one by one")
        for line in retry:
            try:
                value = translator._fallback(line).strip()
                if value:
                    translator.cache[line] = value
            except Exception as error:  # noqa: BLE001
                print(f"  retry failed for {line!r}: {type(error).__name__}", file=sys.stderr)
            time.sleep(0.1)

    cache_path.write_text(
        json.dumps(translator.cache, ensure_ascii=False, indent=1), encoding="utf-8"
    )
    print(f"Translated. Cache entries: {len(translator.cache)}")

    # Write translated txt and json.
    done_txt = 0
    for path in txt_files:
        out = output_dir / path.name
        if out.exists() and not args.force:
            done_txt += 1
            continue
        lines = path.read_text(encoding="utf-8").splitlines()
        out_lines = [translator.cache.get(line, line) for line in lines]
        out.write_text("\n".join(out_lines).strip() + "\n", encoding="utf-8")
        done_txt += 1
    print(f"Wrote {done_txt} txt files")

    done_json = 0
    for path in json_files:
        out = output_dir / path.name
        if out.exists() and not args.force:
            done_json += 1
            continue
        data = json.loads(path.read_text(encoding="utf-8"))
        items = data if isinstance(data, list) else [data]
        for item in items:
            if not isinstance(item, dict):
                continue
            res = item.get("res", item)
            texts = res.get("rec_texts") if isinstance(res, dict) else None
            if isinstance(texts, list):
                res["rec_texts"] = [translator.cache.get(str(t), str(t)) for t in texts]
        out.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        done_json += 1
    print(f"Wrote {done_json} json files -> {output_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
