# Sterium automatic event discovery

Deploy the API normally. Create a separate Railway cron service from the same repository and Dockerfile. Do not configure cron on the existing web API service.

- Start command: npm run sterium:discover-events
- Cron: 0 12 * * * (UTC, suggested daily schedule)
- Restart policy: Never
- Variables: MONGODB_URI and GROQ_API_KEY (reference existing API service variables).
- Optional: EVENT_DISCOVERY_LOOKAHEAD_DAYS (default 7, max 7); EVENT_DISCOVERY_AI_MODEL (default openai/gpt-oss-20b).

The job connects to MongoDB, reads source-backed observances, classifies and enriches new date/title records, publishes them, disconnects and exits. No internal scheduler is installed. Existing published records are retained. Failed candidates are retried on the next scheduled run.

Initial source: English Wikipedia On This Day holidays feed. Coverage is limited to that source; additional source adapters and independent historical verification are future work. AI suggestions are distinct from source-grounded historical summaries. This initial implementation does not guarantee exhaustive category coverage or update existing records when source information changes.

GET /api/sterium/discovered-events?from=YYYY-MM-DD&to=YYYY-MM-DD

Enrichment requests are spaced by EVENT_DISCOVERY_PAUSE_MS (default 30000, minimum 15000). A persistent HTTP 429 ends the run; the next cron execution resumes using stored records. The job checks a two-hour time budget before new enrichment requests.
