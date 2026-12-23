# Campus Ready site: robustness pass (23 Dec 2026)

Scope: public page (index.html), registration form, admin page and Excel export, Supabase rules (setup.sql, update-1.sql, update-2.sql), handover zip and set-url.sh.

## Standards

| # | Standard | Status | Evidence |
|---|---|---|---|
| 1 | Network: timeout, retry, back-off with jitter | **Fixed** | 15 s timeout on every call (20 s admin). Up to 2 retries for network, timeout and 5xx only, full-jitter back-off (clean.js `backoff`). Browser tests: refused x2 then ok, hang then ok. |
| 1 | Trust of "already exists" | **Fixed** | A duplicate after a lost reply now counts as success ("You're in"). A true second visit says "You're already in" and shows the join link. Test: stored-but-reply-lost gives 1 row. |
| 1 | One failure blocking others | Holds | One form, one row per submit. |
| 2 | File size / resumable upload | Not applicable | No uploads. |
| 3 | Cleanup (object URLs, listeners) | **Fixed** | Admin .vcf object URL now revoked. No media, recorders or streams. |
| 4 | Re-renders | Not measured | Static page, no framework. Not profiled on a cheap phone. |
| 5 | Double submit | **Fixed** | In-flight lock plus disabled button. Database unique key on (event, lower(email)). Test: double-click + Enter spam = 1 insert. |
| 6 | Drafts | **Fixed** | Unsent answers saved on this device for 7 days, restored after reload, cleared on success. Test passes. |
| 7 | Steps enforced in the database | **Fixed** | One step (register). Server now sets `event` and `created_at`; visitors can only write the form's own columns (column grants). Role is a whitelist; consent must be true. Self-attested: name, college, role, designation (cannot be verified). |
| 8 | Row level security | Holds, tightened | Public can insert only, cannot read, update or delete, cannot read the target-college list, cannot set id/event/time. Admin reads only through the passcode function (bcrypt hash). 13 refusal tests pass. |
| 9 | Text input rules | **Fixed** | Same rules in browser (clean.js) and database (`cr_clean` trigger): NFC, control and zero-width/bidi characters removed, tags stripped until stable, spaces squeezed, cut by code points (emoji never split), limits equal in app and DB, email lowercased, mobile digits with one leading +, source link `[a-z0-9_-]{1,40}`. 14 unit tests + DB tests. |
| 10 | Accessible errors | **Fixed** | `role="status"` live region, `aria-invalid` + `aria-describedby` on the failing field, focus moves to it; success panel receives focus. No real screen reader was used. |
| + | Flood guard | **Fixed** | Database refuses new sign-ups past 120 in one minute (race can let 1 extra through: load test gave 121). No captcha; the honeypot field stops simple bots. |
| + | Excel formula injection | Holds | SheetJS writes all values as text cells, never formulas. |
| + | Admin XSS | Holds | Every cell is HTML-escaped. |
| + | Meet link | Holds | Not in the page source; returned only to an email that has registered. Anyone who types a registered email can get it (accepted: registrants get it anyway). |
| + | set-url.sh | **Fixed** | Validates https and plain characters; safe to run again (reads the current address). |

## Where each rule lives
- Browser: clean.js (text, mobile, email, source, back-off), index.html (lock, retry, draft, a11y).
- Database: unique email index, check constraints (setup.sql), source shape and target list (update-1.sql), cleaning trigger, server-set event/time, column grants, flood guard (update-2.sql).

## Data model
`webinar_registrations`: id, event, full_name, role, college, district, dept_year (designation, or dept and year for students), mobile, email, question, heard_from, consent, source, created_at. `target_colleges` (private). `admin_keys` (bcrypt hash only).

## Proof (rerun)
- `node campus-ready/tests/clean.test.js` -> 14 passed.
- `node campus-ready/tests/form.browser.js` -> 9 passed (fake Supabase, no live data).
- Database: setup + update-1 + update-2 applied twice on a local UTF-8 Postgres 16; cleaning asserts pass; 13 refusals refused.
- Load: `tests/load.sh 100 20` -> 90 rows, 90 distinct (no duplicates). `load.sh 200 0` -> 121 (flood guard). Refuses to run against anything but the local test database. Local results prove the logic, not Supabase free-tier speed.

## Not tested / limits
- Real screen reader; cheap-phone performance.
- Supabase free tier rate limits and cold starts under a real burst.
- WhatsApp preview on a real phone after a host move (check with the link-preview step in README).
- setup.sql must NOT be run again (it would fail and undo update-2 grants). Only update files are re-runnable.
