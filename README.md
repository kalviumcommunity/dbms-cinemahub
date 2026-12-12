# CinemaHub

Static site for DBMS Module 1, lesson 1. A movie ticket app with a real SQLite database running in the browser (sql.js 1.17.0, bundled in `vendor/`).

- Tabs: Use the app, Look inside, Break it (5 demos), Build map.
- No server, no build step. Serve the folder with any static host.
- Local run: `python3 -m http.server 8765` then open http://localhost:8765
- Each student's data lives in their own browser (localStorage). "Reset my data" restores the start state.
- Break-it demos run on private in-memory practice databases and never touch the main one.
- Honest limits: SQLite has no user accounts, so the Viewer demo uses a permissions table to stand in for GRANT. The two-user seat clash and the crash are staged inside one browser.
