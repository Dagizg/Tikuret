#!/usr/bin/env python3
"""Review and normalize Markdown headings in the seeded English lesson .txt files.

- Every seeded lesson title becomes a single `## Title` line.
- A title split across the heading and the next line is rejoined, and the rest
  of that next line stays as the first sentence.
- A title merged with the first sentence on the same line is split apart.
- Key idea files keep their `*Key idea*` marker as the last line.

Usage:
  python normalize_markdown.py [--apply]
"""

from __future__ import annotations

import argparse
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EN_DIR = ROOT / "services" / "ocr" / "output"
MANIFEST = ROOT / "apps" / "api" / "prisma" / "inflowLessons.ts"
TOKEN_RE = re.compile(r"[A-Za-z0-9]+(?:'[A-Za-z]+)?")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="Write the changes.")
    return parser.parse_args()


def word_tokens(text: str) -> list[str]:
    tokens = []
    for match in TOKEN_RE.finditer(text):
        token = match.group(0).lower()
        if token.endswith("'s"):
            token = token[:-2]
        tokens.extend(part for part in re.split(r"[^a-z0-9]+", token) if part)
    return tokens


def split_words(text: str, token_count: int) -> tuple[str, str]:
    """Split text after the word that contains the token_count-th token."""
    seen = 0
    end = 0
    for word in text.split():
        seen += len(word_tokens(word))
        end += len(word) + 1
        if seen >= token_count:
            break
    head = text[: end - 1].strip() if end else ""
    rest = text[end:].strip() if end < len(text) else ""
    return head, rest


def normalize(file: str) -> tuple[list[str], list[str]]:
    path = EN_DIR / f"{file}.txt"
    lines = [line.strip() for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
    notes: list[str] = []
    first = lines[0]
    heading_match = re.match(r"^(#+)\s*(.*)$", first)
    if heading_match:
        level, title = heading_match.groups()
        if level != "##":
            notes.append(f"heading level {level} -> ##")
        lines = lines[1:]
        has_heading = True
    else:
        title = first
        lines = lines[1:]
        has_heading = False

    base = re.sub(r"_\d+$", "", file).replace("_", " ")
    base_tokens = word_tokens(base)
    title_tokens = word_tokens(title)

    if base_tokens and title_tokens == base_tokens[: len(title_tokens)] and len(title_tokens) < len(base_tokens):
        missing = base_tokens[len(title_tokens) :]
        if lines and word_tokens(lines[0])[: len(missing)] == missing:
            moved, rest = split_words(lines[0], len(missing))
            title = f"{title} {moved}".strip()
            lines = ([rest] if rest else []) + lines[1:]
            notes.append(f"title completed with '{moved}'")
    elif base_tokens and not has_heading and len(title_tokens) > len(base_tokens) and title_tokens[: len(base_tokens)] == base_tokens:
        head, rest = split_words(title, len(base_tokens))
        title = head
        lines = ([rest] if rest else []) + lines
        notes.append("title split from first sentence")

    if not has_heading:
        notes.append("added ## heading")
    new_lines = [f"## {title.strip()}", *lines]
    return [line.rstrip() for line in new_lines], notes


def main() -> int:
    args = parse_args()
    manifest = MANIFEST.read_text(encoding="utf-8")
    files = re.findall(r'file: "([^"]+)"', manifest)
    changed = 0
    for file in files:
        path = EN_DIR / f"{file}.txt"
        if not path.exists():
            print(f"MISSING English file: {file}")
            continue
        old_text = path.read_text(encoding="utf-8")
        new_lines, notes = normalize(file)
        new_text = "\n".join(new_lines) + "\n"
        if new_text != old_text:
            changed += 1
            print(f"{file}: {'; '.join(notes) or 'formatting cleaned'}")
            print(f"  title: {new_lines[0]}")
            if args.apply:
                path.write_text(new_text, encoding="utf-8")
    print(f"{changed} lesson files {'updated' if args.apply else 'need changes'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
