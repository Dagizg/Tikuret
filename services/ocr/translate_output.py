#!/usr/bin/env python3
"""Translate English OCR .txt lesson files to Amharic with Google Translate.

Markdown structure is kept:
- `## Title` lines keep the `## ` prefix and only the title text is translated.
- `*Key idea*` marker lines stay as they are.
- Bold/italic asterisks in lesson text are removed before translating.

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
HEADING_RE = re.compile(r"^(#{1,6})\s+(.*)$")
KEY_IDEA_RE = re.compile(r"^\*+\s*Key idea\s*\*+$", re.IGNORECASE)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="Folder with English .txt files.")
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


def split_markdown(line: str) -> tuple[str | None, str]:
    """Return (heading_prefix, text_to_translate) for one Markdown line."""
    if KEY_IDEA_RE.match(line.strip()):
        return None, ""
    heading = HEADING_RE.match(line)
    if heading:
        return heading.group(1), heading.group(2).strip()
    return None, line.replace("*", "").strip()


def main() -> int:
    args = parse_args()
    input_dir: Path = args.input
    output_dir: Path = args.output
    output_dir.mkdir(parents=True, exist_ok=True)
    cache_path = input_dir.parent / ".cache" / f"translation-{args.target}.json"
    cache_path.parent.mkdir(parents=True, exist_ok=True)

    translator = Translator(args.source, args.target)
    cached = load_cache(cache_path)
    translator.cache = cached

    txt_files = sorted(input_dir.glob("*.txt"))
    if not txt_files:
        print(f"No .txt files in {input_dir}", file=sys.stderr)
        return 2

    # Collect the text to translate from every unique Markdown line.
    all_lines: set[str] = set()
    for path in txt_files:
        for line in path.read_text(encoding="utf-8").splitlines():
            if line.strip():
                all_lines.add(line.strip())

    targets: dict[str, tuple[str | None, str]] = {}
    unique_texts: set[str] = set()
    for line in sorted(all_lines):
        prefix, text = split_markdown(line)
        targets[line] = (prefix, text)
        if text:
            unique_texts.add(text)

    todo = [text for text in sorted(unique_texts) if text not in cached]
    print(f"{len(txt_files)} txt, {len(all_lines)} unique lines, {len(unique_texts)} unique text, {len(todo)} to translate")

    if todo:
        translator.translate_lines(todo)

    # Some lines can come back unchanged from a multi-line batch. Retry them alone.
    retry = [
        text for text in unique_texts
        if translator.cache.get(text, text) == text and HAS_LETTER.search(text) and len(text.strip()) > 3
    ]
    if retry:
        print(f"Retrying {len(retry)} unchanged lines one by one")
        for text in retry:
            try:
                value = translator._fallback(text).strip()
                if value:
                    translator.cache[text] = value
            except Exception as error:  # noqa: BLE001
                print(f"  retry failed for {text!r}: {type(error).__name__}", file=sys.stderr)
            time.sleep(0.1)

    # Cache maps each original Markdown line to its translated Markdown line.
    line_cache: dict[str, str] = {}
    for line, (prefix, text) in targets.items():
        if not text:
            line_cache[line] = line
            continue
        translated = translator.cache.get(text, text)
        line_cache[line] = f"{prefix} {translated}" if prefix else translated

    cache_path.write_text(
        json.dumps(line_cache, ensure_ascii=False, indent=1), encoding="utf-8"
    )
    print(f"Translated. Cache entries: {len(line_cache)}")

    # Write translated txt files.
    done_txt = 0
    for path in txt_files:
        out = output_dir / path.name
        if out.exists() and not args.force:
            done_txt += 1
            continue
        lines = [line.strip() for line in path.read_text(encoding="utf-8").splitlines()]
        out_lines = [line_cache.get(line, line) if line else "" for line in lines]
        out.write_text("\n".join(out_lines).strip() + "\n", encoding="utf-8")
        done_txt += 1
    print(f"Wrote {done_txt} txt files -> {output_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
