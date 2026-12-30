"""
Exports the three telecom knowledge sources (FAQ CSV, resolved SQLite tickets,
and chunked PDF guide) into a static JSON bundle for Cloudflare Pages Functions.

Usage:
    python scripts/export_knowledge.py
    # or without installing project dependencies:
    uv run --with pypdf python scripts/export_knowledge.py
"""
from __future__ import annotations

import csv
import json
import sqlite3
from pathlib import Path
from typing import Any

from pypdf import PdfReader

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
OUTPUT_PATH = ROOT_DIR / "web" / "functions" / "data" / "knowledge.json"

CHUNK_SIZE = 600
CHUNK_OVERLAP = 100
SEPARATORS = ["\n\n", "\n", ".", " ", ""]


def split_text_recursive(
    text: str,
    chunk_size: int = CHUNK_SIZE,
    chunk_overlap: int = CHUNK_OVERLAP,
    separators: list[str] | None = None,
) -> list[str]:
    """Lightweight equivalent of LangChain's RecursiveCharacterTextSplitter."""
    seps = separators if separators is not None else SEPARATORS
    text = text.strip()
    if not text:
        return []
    if len(text) <= chunk_size:
        return [text]

    sep = ""
    remaining_seps: list[str] = []
    for i, candidate in enumerate(seps):
        if candidate == "" or candidate in text:
            sep = candidate
            remaining_seps = seps[i + 1 :]
            break

    raw_parts = list(text) if sep == "" else text.split(sep)
    good_splits: list[str] = []
    for part in raw_parts:
        part = part.strip()
        if not part:
            continue
        if len(part) <= chunk_size or not remaining_seps:
            good_splits.append(part)
        else:
            good_splits.extend(
                split_text_recursive(part, chunk_size, chunk_overlap, remaining_seps)
            )

    chunks: list[str] = []
    current: list[str] = []
    current_len = 0
    joiner = sep if sep not in ("", " ") else " "

    for piece in good_splits:
        piece_len = len(piece)
        added_len = piece_len if not current else piece_len + len(joiner)
        if current and current_len + added_len > chunk_size:
            chunks.append(joiner.join(current).strip())
            # Keep overlap from the end of the previous chunk
            while current and current_len > chunk_overlap:
                removed = current.pop(0)
                current_len -= len(removed) + (len(joiner) if current else 0)
        current.append(piece)
        current_len += piece_len if len(current) == 1 else piece_len + len(joiner)

    if current:
        chunks.append(joiner.join(current).strip())

    return chunks


def load_faq_docs() -> list[dict[str, Any]]:
    docs: list[dict[str, Any]] = []
    csv_path = DATA_DIR / "faq.csv"
    with csv_path.open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            question = (row.get("question") or "").strip()
            answer = (row.get("answer") or "").strip()
            category = (row.get("category") or "general").strip()
            faq_id = str(row.get("id") or "").strip()
            docs.append(
                {
                    "id": f"faq-{faq_id}",
                    "source": "faq",
                    "category": category,
                    "title": question,
                    "content": f"Q: {question}\nA: {answer}",
                }
            )
    return docs


def load_ticket_docs() -> list[dict[str, Any]]:
    docs: list[dict[str, Any]] = []
    db_path = DATA_DIR / "tickets.db"
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    rows = conn.execute(
        "SELECT * FROM tickets WHERE status = 'resolved' ORDER BY ticket_id"
    ).fetchall()
    conn.close()

    for row in rows:
        ticket_id = str(row["ticket_id"])
        issue_type = str(row["issue_type"])
        description = str(row["description"])
        resolution = str(row["resolution"])
        category = str(row["category"])
        docs.append(
            {
                "id": f"ticket-{ticket_id}",
                "source": "ticket",
                "category": category,
                "ticket_id": ticket_id,
                "title": f"{ticket_id}: {issue_type}",
                "content": (
                    f"Issue: {issue_type}\n"
                    f"Description: {description}\n"
                    f"Resolution: {resolution}"
                ),
            }
        )
    return docs


def load_guide_docs() -> list[dict[str, Any]]:
    pdf_path = DATA_DIR / "telecom_guide.pdf"
    reader = PdfReader(str(pdf_path))
    docs: list[dict[str, Any]] = []
    chunk_index = 0
    for page_num, page in enumerate(reader.pages, start=1):
        text = (page.extract_text() or "").strip()
        if not text:
            continue
        for chunk in split_text_recursive(text):
            docs.append(
                {
                    "id": f"guide-{chunk_index}",
                    "source": "guide",
                    "page": page_num,
                    "chunk_index": chunk_index,
                    "title": f"Telecom Guide · p.{page_num}",
                    "content": chunk,
                }
            )
            chunk_index += 1
    return docs


def main() -> None:
    faq_docs = load_faq_docs()
    ticket_docs = load_ticket_docs()
    guide_docs = load_guide_docs()

    bundle = {
        "faq": faq_docs,
        "tickets": ticket_docs,
        "guides": guide_docs,
    }

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(
        json.dumps(bundle, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(
        f"Exported {len(faq_docs)} FAQ, {len(ticket_docs)} tickets, "
        f"and {len(guide_docs)} guide chunks -> {OUTPUT_PATH.relative_to(ROOT_DIR)}"
    )


if __name__ == "__main__":
    main()
