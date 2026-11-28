"""Pilot smoke check (go/no-go G3, A11-T06/T07): run case C1 against a running build.

Uses only the Python standard library, so it runs on any machine with Python 3:

    python3 docs/pilot/smoke_check.py http://localhost:8080 p06@pilot.moneta.test PASSWORD \
        backend/samples/kaspi_gold_sample.pdf

It walks the same API calls as the app (log in, add a Kaspi account, start an October
review, upload the sample statement, enter 8 000 ₸ cash, keep both coffees, open the
overview, mark the Halyk transfer as own, open the overview again, open Cafés) and
compares every number with case C1 in reference-cases.md. Use the backup login: the
account must be fresh. Exit code 0 means every check passed.
"""

import json
import sys
import urllib.error
import urllib.request
import uuid

C1 = {"spending": 23000, "remaining": 77000, "income": 42000, "cafes": 2400}


class Api:
    def __init__(self, base):
        self.base = base.rstrip("/") + "/api"
        self.token = None

    def call(self, method, path, body=None, files=None):
        headers = {}
        data = None
        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        if files:
            boundary = uuid.uuid4().hex
            parts = []
            for name, value in (body or {}).items():
                parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n'.encode())
            for name, (filename, content) in files.items():
                parts.append(
                    f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"; filename="{filename}"\r\n'
                    "Content-Type: application/pdf\r\n\r\n".encode() + content + b"\r\n"
                )
            parts.append(f"--{boundary}--\r\n".encode())
            data = b"".join(parts)
            headers["Content-Type"] = f"multipart/form-data; boundary={boundary}"
        elif body is not None:
            data = json.dumps(body).encode()
            headers["Content-Type"] = "application/json"
        request = urllib.request.Request(self.base + path, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(request, timeout=90) as response:
                raw = response.read()
                return response.status, json.loads(raw) if raw else None
        except urllib.error.HTTPError as exc:
            raw = exc.read()
            return exc.code, json.loads(raw) if raw else None


def main(base, email, password, pdf_path):
    api = Api(base)
    results = []

    def check(name, ok, detail=""):
        results.append(ok)
        print(f"{'PASS' if ok else 'FAIL'}  {name}{'  ' + detail if detail else ''}")
        return ok

    status, body = api.call("POST", "/auth/login/", {"email": email, "password": password})
    if not check("log in", status == 200, f"HTTP {status}"):
        return 1
    api.token = body["access"]

    _, account = api.call("POST", "/accounts/", {"bank": "kaspi", "label": "Kaspi Gold"})
    _, review = api.call(
        "POST", "/reviews/", {"month": "2026-10-01", "budget_kzt": 100000, "accounts": [account["id"]]}
    )
    rid = review["id"]
    with open(pdf_path, "rb") as fh:
        status, upload = api.call(
            "POST", f"/reviews/{rid}/statements/", {"account": account["id"]}, {"file": ("kaspi.pdf", fh.read())}
        )
    check("upload sample statement", status == 201 and upload.get("row_count") == 8, f"HTTP {status}")

    status, _ = api.call("POST", f"/reviews/{rid}/submit/", {"cash_kzt": "8000"})
    check("enter cash 8 000", status == 200, f"HTTP {status}")
    _, flags = api.call("GET", f"/reviews/{rid}/flags/")
    for flag in flags or []:
        api.call("POST", f"/flags/{flag['id']}/resolve/", {"resolution": "keep_both"})
    check("answer the duplicate question", len(flags or []) == 1, f"{len(flags or [])} question(s)")

    status, first = api.call("GET", f"/reviews/{rid}/overview/")
    check("overview opens", status == 200, f"HTTP {status}")
    check("before Mine: spent = 43 000 (case C2)", first["spending"] == 43000, str(first["spending"]))
    transfer = next(t for t in first["transactions"] if t["own_transfer_toggle"] == "mark" and t["amount"] < 0)
    status, _ = api.call("POST", f"/transactions/{transfer['id']}/own-transfer/", {"own": True})
    check("mark the Halyk transfer as own", status == 200, f"HTTP {status}")

    _, final = api.call("GET", f"/reviews/{rid}/overview/")
    cafes = next((c["amount"] for c in final["categories"] if c["name"] == "Cafés"), None)
    check("spent = 23 000", final["spending"] == C1["spending"], str(final["spending"]))
    check("remaining = 77 000", final["remaining"] == C1["remaining"], str(final["remaining"]))
    check("income = 42 000", final["income"] == C1["income"], str(final["income"]))
    check("Cafés = 2 400", cafes == C1["cafes"], str(cafes))

    status, _ = api.call(
        "POST", "/events/", {"name": "category_detail_opened", "review": rid, "properties": {"category": "Cafés"}}
    )
    check("category_detail_opened accepted", status == 201, f"HTTP {status}")

    passed = sum(results)
    print(f"\n{passed} of {len(results)} checks passed (review {rid}).")
    print("Now run pilot_report: this login must show 1 review_completed event, 1 own_transfer_mark and final_spending 23000.00.")
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    if len(sys.argv) != 5:
        print(__doc__)
        sys.exit(2)
    sys.exit(main(*sys.argv[1:]))
