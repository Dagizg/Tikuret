# OCR bulk tool (PaddleOCR)

Standalone OCR tool for converting many images or PDFs to plain text files.
It is separate from `apps/*` and `packages/*`; it has its own Python virtual
environment and no effect on pnpm workspaces or the API.

## Requirements

- Python 3.9+ (tested with Python 3.12)
- About 2 GB free disk space for the virtual environment and model files

## Install

```bash
python3.12 -m venv services/ocr/.venv
services/ocr/.venv/bin/python -m pip install -r services/ocr/requirements.txt
```

On other machines, replace `python3.12` with a compatible Python 3.9–3.13
interpreter. PaddlePaddle 3.2.0 is pinned because 3.3.x crashes the CPU
pipeline of PaddleOCR 3.8.0.

The first run downloads the selected models to the PaddleX cache (`~/.paddlex`).

## Usage

```bash
# Convert one image, folder, or PDF to services/ocr/output
services/ocr/.venv/bin/python services/ocr/bulk_ocr.py ./scans -o ./text

# Use PP-OCRv5 instead of the default PP-OCRv6
services/ocr/.venv/bin/python services/ocr/bulk_ocr.py ./scans -o ./text --ocr-version PP-OCRv5

# Other language and PDF resolution
services/ocr/.venv/bin/python services/ocr/bulk_ocr.py ./scans -o ./text --lang ch --dpi 300

# Also keep raw OCR JSON, and rewrite existing outputs
services/ocr/.venv/bin/python services/ocr/bulk_ocr.py ./scans -o ./text --dump-json --overwrite
```

Supported inputs: `.png`, `.jpg`, `.jpeg`, `.webp`, `.bmp`, `.tif`, `.tiff`,
`.pdf`. Subfolders are scanned by default (`--no-recursive` disables this).
For each input, the tool writes a UTF-8 `.txt` file under the output folder with
the same relative path and `.txt` appended (for example `scan.png` becomes
`scan.png.txt`). PDF pages are separated with `--- Page N ---`. Existing `.txt`
files are skipped unless `--overwrite` is passed.

Run with `--help` to see all options:

| Option | Default | Meaning |
| --- | --- | --- |
| `--ocr-version` | `PP-OCRv6` | Model generation: `PP-OCRv6` or `PP-OCRv5` |
| `--lang` | `en` | PaddleOCR language code |
| `--device` | `cpu` | `cpu` or `gpu` |
| `--dpi` | `200` | PDF render resolution |
| `--no-recursive` | off | Only scan the top folder |
| `--overwrite` | off | Rewrite existing `.txt` files |
| `--dump-json` | off | Also write raw PaddleOCR `.json` results |

The exit code is `0` when all files convert, `1` when some files fail, and `2`
for invalid input.
