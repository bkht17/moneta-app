# Release note: MONETA Version C.1 (pilot build)

- Upload is now a large "Upload … PDF statement" area with drag and drop and a
  "How do I get the PDF?" note (fixes D-01, where a student could not find the upload).
- New Learn section: 15 money tips and 5 "Money Minute" videos (A10-P09, P11); it can
  be switched off with `VITE_FEATURE_LEARN=false`.
- Tips are shown one at a time with arrows, keys and swipe (CR-04, asked by Madina).
- Pilot tools: `seed_pilot` creates fresh test logins, `pilot_report` counts completed
  reviews, own-transfer marks and final totals per login (D-05), and `smoke_check.py`
  runs case C1 against the pilot build.
- The Kaspi parser also reads two-column summary lines and checks that the opening
  balance plus all rows gives the closing balance (D-06, found on a real statement).
- Known limits: one real Kaspi Gold statement (one week) passes every check; other
  banks and languages, a full-month real file and email delivery over SMTP are not
  tested yet.
