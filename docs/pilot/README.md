# MONETA pilot kit (A11 plan, A12 release)

Everything the team needs to run the five-student pilot of Version C.1. Owners follow
the A11 plan: Bakhyt runs the build, Madina books participants and takes notes, Alima
moderates and decides go/no-go.

| File | A11 task | Owner |
|---|---|---|
| [reference-cases.md](reference-cases.md) | T01 reference cases and expected totals | Alima |
| [task-script.md](task-script.md) | T09 neutral task script | Madina |
| [observation-sheet.md](observation-sheet.md) | T09/T10 one record per participant | Madina |
| [consent.md](consent.md) | T09 consent note read before each session | Madina |
| [release-note.md](release-note.md) | T08 release note for Version C.1 | Bakhyt |
| [smoke_check.py](smoke_check.py) | T06/T07 case C1 against the pilot build (go/no-go G3) | Bakhyt |

## Start the pilot build

On the machine that serves the pilot (Docker Desktop running). Every compose command
needs the same `SECRET_KEY`, so put it in the shell (or in `.env`) once:

```bash
export SECRET_KEY=$(openssl rand -hex 32)
docker compose -f docker-compose.pilot.yml up --build -d
docker compose -f docker-compose.pilot.yml exec backend python manage.py seed_pilot --reset
```

`seed_pilot` prints six logins (five participants and one backup) once.

The statement each participant uploads is the synthetic Kaspi sample. Make it on a
development machine (the production image has no PDF writer) and copy it to the
pilot device:

```bash
cd backend && .venv/bin/python manage.py make_sample_statements --out samples
```

Use `backend/samples/kaspi_gold_sample.pdf`. Participants' own statements are optional
and need consent (see consent.md).

Open http://localhost:8080 on the pilot machine. Participants on the same Wi-Fi use
`http://<machine address>:8080`; add that address to `ALLOWED_HOSTS` when starting.

## Smoke check before every session (Bakhyt, 5 minutes)

Run case C1 against the pilot build with the backup login (it must be fresh):

```bash
python3 docs/pilot/smoke_check.py http://localhost:8080 p06@pilot.moneta.test <password> backend/samples/kaspi_gold_sample.pdf
docker compose -f docker-compose.pilot.yml exec backend python manage.py pilot_report
```

Go only if all 12 checks pass and the report shows, for that login, one
`review_completed` event, one own-transfer mark and `final_spending` 23000.00. Reset the
backup login afterwards with `seed_pilot --reset` (it prints new passwords).

## Feature toggle

The Learn section (cards and videos) can be left out of the pilot build without a code
change: run `VITE_FEATURE_LEARN=false docker compose -f docker-compose.pilot.yml up --build -d`.

## Recovery

If a session shows a wrong total or the build fails: stop the sessions, note the
defect, and run the previous passing build (`git checkout <last passing tag>` and
`up --build -d`) or the backup laptop with the same setup. Re-run the smoke check
before continuing.

## After the sessions

```bash
docker compose -f docker-compose.pilot.yml exec backend python manage.py pilot_report --csv > pilot-report.csv
```

Combine the report with the observation sheets: an independent completion needs
`final_spending` equal to the reference **and** no hint on the sheet.
`first_open_spending` is what the overview showed before the student marked the own
transfer, so it is normally 43000.00 (D-05).
