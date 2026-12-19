#!/usr/bin/env python3
"""Convert a folder of images or PDFs to plain text files with PaddleOCR."""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff"}
PDF_EXTENSIONS = {".pdf"}
SUPPORTED_EXTENSIONS = IMAGE_EXTENSIONS | PDF_EXTENSIONS


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Bulk OCR: convert images and PDFs to UTF-8 .txt files with PaddleOCR."
    )
    parser.add_argument("input", type=Path, help="Input image/PDF file or a folder.")
    parser.add_argument(
        "-o",
        "--output",
        type=Path,
        default=Path("output"),
        help="Output folder for .txt files (default: output).",
    )
    parser.add_argument(
        "--ocr-version",
        choices=["PP-OCRv6", "PP-OCRv5"],
        default="PP-OCRv6",
        help="PaddleOCR model generation (default: PP-OCRv6).",
    )
    parser.add_argument(
        "--lang",
        default="en",
        help="Language code, for example en, ch, japan (default: en).",
    )
    parser.add_argument(
        "--device",
        default="cpu",
        help="Inference device: cpu or gpu (default: cpu).",
    )
    parser.add_argument(
        "--dpi",
        type=int,
        default=200,
        help="Rendering resolution for PDF pages (default: 200).",
    )
    parser.add_argument(
        "--no-recursive",
        action="store_true",
        help="Do not scan subfolders.",
    )
    parser.add_argument(
        "--overwrite",
        action="store_true",
        help="Rewrite existing .txt files.",
    )
    parser.add_argument(
        "--dump-json",
        action="store_true",
        help="Also write the raw PaddleOCR result as .json next to each .txt file.",
    )
    return parser.parse_args()


def collect_files(input_path: Path, recursive: bool) -> list[Path]:
    if input_path.is_file():
        return [input_path]

    pattern = "**/*" if recursive else "*"
    return sorted(
        path
        for path in input_path.glob(pattern)
        if path.is_file() and path.suffix.lower() in SUPPORTED_EXTENSIONS
    )


def result_texts(result: object) -> list[str]:
    """Read recognized text lines from a PaddleOCR 3.x result object."""
    texts = result.get("rec_texts") if hasattr(result, "get") else None
    if texts is None:
        data = result.json if hasattr(result, "json") else None
        if isinstance(data, dict):
            texts = data.get("res", {}).get("rec_texts", [])
    return [str(text) for text in (texts or [])]


def result_json(result: object) -> dict:
    data = result.json if hasattr(result, "json") else None
    if isinstance(data, dict) and "res" in data:
        return data
    if hasattr(result, "json"):
        return {"res": data}
    return {}


def predict_image(ocr: object, image: object) -> list[object]:
    return list(ocr.predict(image))


def ocr_pdf(ocr: object, pdf_path: Path, dpi: int) -> tuple[str, list[dict]]:
    import numpy as np
    import pypdfium2 as pdfium

    pdf = pdfium.PdfDocument(str(pdf_path))
    page_texts: list[str] = []
    raw_results: list[dict] = []
    try:
        scale = dpi / 72.0
        for page_index in range(len(pdf)):
            page = pdf[page_index]
            bitmap = page.render(scale=scale)
            image = np.array(bitmap.to_pil().convert("RGB"))
            results = predict_image(ocr, image)
            texts = [line for result in results for line in result_texts(result)]
            page_texts.append("\n".join(texts))
            raw_results.extend(result_json(result) for result in results)
            page.close()
    finally:
        pdf.close()

    blocks = []
    for page_number, text in enumerate(page_texts, start=1):
        blocks.append(f"--- Page {page_number} ---\n{text}")
    return "\n\n".join(blocks).strip() + "\n", raw_results


def ocr_image(ocr: object, image_path: Path) -> tuple[str, list[dict]]:
    results = predict_image(ocr, str(image_path))
    texts = [line for result in results for line in result_texts(result)]
    return "\n".join(texts).strip() + "\n", [result_json(result) for result in results]


def main() -> int:
    args = parse_args()
    input_path: Path = args.input

    if not input_path.exists():
        print(f"Input not found: {input_path}", file=sys.stderr)
        return 2
    if input_path.is_file() and input_path.suffix.lower() not in SUPPORTED_EXTENSIONS:
        print(
            f"Unsupported file type: {input_path.suffix}. "
            f"Supported: {', '.join(sorted(SUPPORTED_EXTENSIONS))}",
            file=sys.stderr,
        )
        return 2

    files = collect_files(input_path, recursive=not args.no_recursive)
    if not files:
        print(f"No supported images or PDFs found in {input_path}", file=sys.stderr)
        return 2

    from paddleocr import PaddleOCR

    print(f"Loading PaddleOCR {args.ocr_version} (lang={args.lang}, device={args.device})...")
    ocr = PaddleOCR(
        ocr_version=args.ocr_version,
        lang=args.lang,
        device=args.device,
        use_doc_orientation_classify=False,
        use_doc_unwarping=False,
        use_textline_orientation=False,
    )

    output_root: Path = args.output
    base_dir = input_path if input_path.is_dir() else input_path.parent

    converted = 0
    skipped = 0
    failed: list[tuple[Path, str]] = []
    started = time.time()

    for index, file_path in enumerate(files, start=1):
        relative = file_path.relative_to(base_dir)
        text_path = output_root / relative.parent / (relative.name + ".txt")
        json_path = text_path.with_suffix(".json")

        if text_path.exists() and not args.overwrite:
            skipped += 1
            print(f"[{index}/{len(files)}] skip {relative} (already exists)")
            continue

        try:
            if file_path.suffix.lower() in PDF_EXTENSIONS:
                text, raw_results = ocr_pdf(ocr, file_path, args.dpi)
            else:
                text, raw_results = ocr_image(ocr, file_path)

            text_path.parent.mkdir(parents=True, exist_ok=True)
            text_path.write_text(text, encoding="utf-8")
            if args.dump_json:
                json_path.write_text(
                    json.dumps(raw_results, ensure_ascii=False, indent=2),
                    encoding="utf-8",
                )

            converted += 1
            print(f"[{index}/{len(files)}] ok   {relative} -> {text_path} ({len(text)} chars)")
        except Exception as error:  # keep going on a bad file
            failed.append((file_path, str(error)))
            print(f"[{index}/{len(files)}] fail {relative}: {error}", file=sys.stderr)

    elapsed = time.time() - started
    print(
        f"\nDone: {converted} converted, {skipped} skipped, "
        f"{len(failed)} failed in {elapsed:.1f}s -> {output_root}"
    )

    if failed:
        print("\nFailed files:", file=sys.stderr)
        for file_path, message in failed:
            print(f"- {file_path}: {message}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
