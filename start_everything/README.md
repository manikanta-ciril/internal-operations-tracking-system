# Start CIRIL CRM and reset the local IOTS workspace

These scripts are for this Windows development machine. Creating or previewing them does not reset any data. Use the batch files in this folder; they work regardless of the terminal working directory.

For daily startup, double-click **`Start_CIRIL_IOTS.bat` in the repository root**. It starts the latest CRM runtime, CRM MariaDB, IOTS MySQL, IOTS API and frontend, checks readiness, and displays the local URLs. The launcher also verifies an authenticated CRM API read using the existing IOTS `.env` configuration without printing credentials or lead records. Keep the BAT in the repository root; use a Windows shortcut if you want to launch it from the Desktop. Closing the startup window leaves the hidden services running.

To stop the same five services, double-click **`Stop_CIRIL_IOTS.bat` in the repository root**. It verifies the process paths/launcher identities and database shutdown permissions before stopping anything, stops the recognised web/API processes and their recognised watchers, then requests clean SQL shutdowns for both databases. It verifies that ports 5174, 3001, 8080, 3307 and 3306 are closed. Already stopped services are skipped. Unrecognised listeners cause an error; databases are never force-killed. It does not delete records, files or browser data. `powershell -NoProfile -File start_everything/stop-services.ps1 -Preview` checks the process plan without stopping services.

Database shutdown uses the existing local CRM database account from its runtime `.env` and the same local IOTS administrator as `iots-app/scripts/dev.cjs`. If local admin credentials change, supply `CRM_SHUTDOWN_USER`, `CRM_SHUTDOWN_PASSWORD`, `IOTS_SHUTDOWN_USER` and/or `IOTS_SHUTDOWN_PASSWORD` through environment variables. Credentials are not printed or passed on command lines.

## Batch files

| File | Action |
| --- | --- |
| `start_everything.bat` | Start/reuse CRM, IOTS databases, API and frontend. |
| `start_crm.bat` | Start CRM MariaDB on 3306 and the latest CRM runtime/API on 8080. |
| `start_iots.bat` | Start IOTS MySQL on 3307, API on 3001 and frontend on 5174. |
| `stop_iots.bat` | Stop recognised IOTS API/frontend processes. Databases and browsers stay open. |
| `preview_reset.bat` | Show database counts, preserved tables and selected browser profiles/cache plan. No deletion. The IOTS database must already be running. |
| `reset_all.bat` | Preview, require `RESET IOTS`, back up, reset IOTS, clear selected browser caches, restart IOTS and open local-storage cleanup tabs. |
| `reset_browser_cache.bat` | Require `CLEAR CACHE`, then clear browser cache files only. No database reset. |
| `finish_browser_cleanup.bat` | Retry only local IOTS browser-storage cleanup. Starts/reuses IOTS; does not reset database records. |

Startup processes run hidden. Logs and process details are in `.local/launcher-logs`. No installation, database initialisation, account creation, seeding, or credential change occurs. Missing dependencies/data cause an error. Existing listeners are not replaced. If port 8080 already serves an old CRM runtime, close the old CRM launcher first to switch to `CRM/latest_code/local-runtime`.

## Reset procedure

1. Save any real work you need. Close Chrome, Edge and Brave, including background processes. The scripts will not force-close personal browser windows.
2. Close old `npm run dev` watcher terminals if they automatically restart the API/frontend. The reset stops recognised IOTS processes only. If a watcher restarts them, reset stops before deleting database records.
3. Run `preview_reset.bat` and review the counts. This reset clears **all local operational history**, not only rows that happen to be labelled dummy.
4. Run `reset_all.bat` and type `RESET IOTS` exactly. A complete database/evidence backup must succeed before deletion.
5. Chrome opens only the profile indexed under `devamanikanta.dev@gmail.com`. Edge and Brave open their indexed local profiles. Each opens cleanup tabs for `localhost:5174` and `127.0.0.1:5174`. Successful tabs return to sign-in. Check any tab reporting a blocked/failed local database cleanup.
6. If browser cleanup needs retrying, close other IOTS tabs and run `finish_browser_cleanup.bat`. Do not repeat a database reset after entering new real work merely to retry a browser step.

## Cleared operational data

- Chats, conversations, membership/presence, message votes/checks and attachments.
- All assigned work, task updates/events, command receipts, task evidence and daily reports.
- Punch-in/out photo evidence, remote attendance sessions, location/device/session checks and login events.
- Notifications and sign-in challenges/sessions: employees must sign in again.
- IOTS royalty and membership fee/collection test records, approvals, lead access grants and membership contact follow-ups.
- Availability is reset to Available, with empty message/return time.

Employee identities, password hashes, roles, profile preferences/avatars, the imported member-office directory, holiday data and read-only CRM lead snapshots stay intact. Real CRM source tables, CRM API tokens, source code, Excel source files, `.env` files and old backups are not reset. The script refuses any database other than local `iots_auth_temp` on port 3307, unknown tables and non-InnoDB tables.

## Browser scope

The cache-file step clears HTTP/code/GPU/media caches and cached service-worker resources for the selected profiles. It refuses unexpected profile paths, junctions/symbolic links and active browser processes. If the requested Chrome account cannot be matched, it stops rather than guessing another profile.

Bookmarks, saved passwords, browser accounts, cookies and unrelated website storage stay. Temporary per-origin cleanup tabs clear localStorage, sessionStorage, IndexedDB, Cache Storage, service-worker registrations and script-visible cookies **only for the current local IOTS origins** on port 5174. Server-side IOTS sessions are invalidated by the database reset. Historical development origins on other ports, incognito profiles, other Windows users and cloud browser history are not wiped.

The cleanup links are random, local-only and expire after 30 minutes. Generated pages are ignored by Git under frontend/public/iots-local-reset-*.html; they are maintenance pages, not product routes. Browser cache files and browser-local drafts are not backed up. Cache can be fetched again; discarded local drafts cannot be recovered through the SQL backup.

## Backups and recovery

Each applied reset writes `.local/reset-backups/full-reset-<timestamp>/` with `restore-data.sql`, `schema.sql`, `manifest.json` and the archived evidence directories. The SQL snapshot includes account password hashes, private conversations and evidence metadata: keep backups private. Evidence paths are recorded in the manifest. Files are moved to backup before deletion; transaction failure rolls back SQL and restores those directories.

The SQL restore replaces the entire IOTS database data with the snapshot. Stop IOTS first, use only the dedicated local database on port 3307, and review the snapshot before restoring. Restore evidence directories from the manifest as well. Do not run this SQL against CRM or production. A database reset is not automatically undone if a later browser or startup step fails; the backup remains available.

## Validation performed

PowerShell syntax parsing, batch/path inspection, real read-only table/profile previews, mocked reset success/rollback tests, and isolated-browser cleanup tests. No live operational data, personal profile cache, or browser storage was cleared while preparing these scripts.
