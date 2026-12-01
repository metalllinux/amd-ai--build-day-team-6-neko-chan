# /// script
# requires-python = ">=3.11"
# dependencies = ["openpyxl>=3.1,<4"]
# ///
"""Local, browser-based sales evidence agent."""

import base64
import csv
import json
import os
import re
from datetime import date
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO, StringIO
from pathlib import Path
from zipfile import BadZipFile

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.utils.exceptions import InvalidFileException

from engine import STAGES, replay

ROOT = Path(__file__).resolve().parent
FIXTURE = ROOT / "demo"
AS_OF = "2026-12-01"
MODEL_AVAILABLE = bool(os.environ.get("SALES_AGENT_MODEL_URL") and os.environ.get("SALES_AGENT_MODEL"))


def parse_seed(data):
    book = load_workbook(BytesIO(data), read_only=True, data_only=True)
    try:
        if "Seed Deals" not in book.sheetnames:
            raise ValueError("The workbook needs a Seed Deals sheet.")
        result = []
        for row in book["Seed Deals"].iter_rows(min_row=2, max_col=9, values_only=True):
            if not any(v is not None for v in row):
                continue
            ident, customer, name, owner, amount, reported, stage, evidence, evidence_date = row
            report_no, stage_no = int(reported), int(stage)
            if not all((ident, customer, name, evidence, evidence_date)) or not 1 <= report_no <= 7 or not 1 <= stage_no <= 7:
                raise ValueError("Every starting deal needs an ID, customer, stage 1–7 and dated evidence.")
            result.append(dict(id=str(ident), customer=str(customer), name=str(name), owner=str(owner or ""),
                               amount=int(amount), reported=report_no, stage=stage_no, evidence=str(evidence),
                               evidence_date=date.fromisoformat(str(evidence_date)[:10]).isoformat()))
        if not result or len({d["id"].casefold() for d in result}) != len(result):
            raise ValueError("Enter at least one deal and use unique deal IDs.")
        return result
    finally:
        book.close()


def parse_activities(name, content):
    if name.casefold().endswith(".csv"):
        rows = csv.DictReader(StringIO(content.removeprefix("\ufeff")))
        required = {"source_id", "timestamp", "sales_rep", "source_type", "subject", "body"}
        if not required.issubset(rows.fieldnames or []):
            raise ValueError("Use the column headers from baseline-activities.csv.")
    else:
        header, sep, body = content.replace("\r\n", "\n").partition("\n\n")
        if not sep:
            raise ValueError("A TXT needs source headers, a blank line, then the activity text.")
        record = dict(line.split(": ", 1) for line in header.splitlines())
        rows = [{"source_id": record["Source ID"], "timestamp": record["Timestamp"],
                 "sales_rep": record["Sales rep"], "source_type": record["Source"],
                 "subject": record["Subject"], "body": body}]
    result = []
    for row in rows:
        if not all(row.get(key) for key in ("source_id", "timestamp", "source_type", "body")):
            raise ValueError("Each activity needs an ID, timestamp, source, and body.")
        date.fromisoformat(row["timestamp"][:10])
        result.append(dict(id=row["source_id"], timestamp=row["timestamp"], rep=row["sales_rep"] or "",
                           kind=row["source_type"], subject=row["subject"] or "", body=row["body"].strip()))
    return result


def export_ledger(ledger):
    book = Workbook()
    deals = book.active
    deals.title = "Deal Ledger"
    deals.append(["Deal ID", "Customer", "Deal", "Reported stage", "Evidence stage", "Evidence source",
                  "Evidence quote", "Amount (JPY)", "Rep weighted (JPY)", "Evidence weighted (JPY)", "Gap (JPY)", "Alerts"])
    commits = book.create_sheet("Commitments")
    commits.append(["Deal ID", "Who", "Due date", "Completed", "Source", "Evidence quote"])
    logs = book.create_sheet("Activities")
    logs.append(["Source ID", "Timestamp", "Type", "Deal ID", "Status", "Review reason", "Subject", "Raw text"])
    for d in ledger["deals"]:
        deals.append([d["id"], d["customer"], d["name"], STAGES[d["reported"] - 1], d["stage_name"], d["source"],
                      d["evidence"], d["amount"], d["reported_weighted"], d["evidence_weighted"], d["gap"], ", ".join(d["alerts"])])
        for c in d["commitments"]:
            commits.append([d["id"], c["owner"], date.fromisoformat(c["due"]), c["completed"], c["source"], c["quote"]])
    for a in ledger["activities"]:
        logs.append([a["id"], a["timestamp"], a["kind"], a["deal_id"], a["status"], a["reason"], a["subject"], a["body"]])
    for sheet in book:
        sheet.freeze_panes = "B2"
        sheet.auto_filter.ref = sheet.dimensions
        for cell in sheet[1]:
            cell.font = Font(color="FFFFFF", bold=True)
            cell.fill = PatternFill("solid", fgColor="174741")
        for col in sheet.columns:
            sheet.column_dimensions[col[0].column_letter].width = min(70, max(12, max(len(str(c.value or "")) for c in col) + 2))
            for cell in col[1:]:
                if cell.data_type == "f":
                    cell.data_type = "s"  # User-supplied text must remain inert when opened in Excel.
    for row in deals.iter_rows(min_row=2, min_col=8, max_col=11):
        for cell in row:
            cell.number_format = '#,##0'
    output = BytesIO()
    book.save(output)
    return output.getvalue()


class Handler(BaseHTTPRequestHandler):
    def respond(self, data, mime="application/json", status=200, filename=None):
        if mime == "application/json":
            data = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        if filename:
            self.send_header("Content-Disposition", f'attachment; filename="{filename}"')
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        static = {"/": ("index.html", "text/html"), "/style.css": ("style.css", "text/css"),
                  "/interface.js": ("interface.js", "application/javascript")}
        if self.path in static:
            name, mime = static[self.path]
            return self.respond((ROOT / "web" / name).read_bytes(), mime + "; charset=utf-8")
        if self.path == "/api/demo":
            if not FIXTURE.exists():
                return self.respond({"error": "Demo files were not found. Import your seed workbook and activities."}, status=404)
            return self.respond({
                "seed": parse_seed((FIXTURE / "seed.xlsx").read_bytes()),
                "baseline": parse_activities("baseline-activities.csv", (FIXTURE / "baseline-activities.csv").read_text()),
                "sample": parse_activities("S031.txt", (FIXTURE / "demo-and-optional" / "S031.txt").read_text())[0],
                "as_of": AS_OF, "model_available": MODEL_AVAILABLE,
            })
        return self.respond({"error": "Page not found."}, status=404)

    def do_POST(self):
        # This app has no public listener or cross-origin API.
        origin = self.headers.get("Origin")
        if origin and origin != f'http://{self.headers.get("Host")}':
            return self.respond({"error": "Open the app directly to import data."}, status=403)
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 8_000_000:
                return self.respond({"error": "Request must be under 8 MB."}, status=413)
            payload = json.loads(self.rfile.read(size))
            if self.path == "/api/seed":
                return self.respond(parse_seed(base64.b64decode(payload["data"], validate=True)))
            if self.path == "/api/activities":
                return self.respond(parse_activities(payload["name"], payload["content"]))
            if self.path == "/api/run":
                if payload.get("model") and not MODEL_AVAILABLE:
                    raise ValueError("Set SALES_AGENT_MODEL_URL and SALES_AGENT_MODEL before enabling the model.")
                return self.respond(replay(payload["seed"], payload["activities"], payload["as_of"], payload.get("model", False)))
            if self.path == "/api/export":
                return self.respond(export_ledger(payload["ledger"]),
                                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", filename="sales-ledger.xlsx")
            return self.respond({"error": "Action not found."}, status=404)
        except (ValueError, KeyError, TypeError, BadZipFile, InvalidFileException) as exc:
            self.respond({"error": f"Could not process the input. {exc}"}, status=400)


if __name__ == "__main__":
    port = int(os.environ.get("SALES_AGENT_PORT", "8765"))
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"Sales Evidence Agent is running at http://127.0.0.1:{port}/", flush=True)
    server.serve_forever()
