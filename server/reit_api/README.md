# REIT analysis API

The Astro page submits a stock code, polls a background job, and renders the existing
schema-v2 dashboard. Colab and local JSON import remain optional tools.

## Local development

From the repository root (Python 3.11+):

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r server/reit_api/requirements.txt
export DART_API_KEY=your_key
.venv/bin/python -m uvicorn server.reit_api.app:app --port 8000 --workers 1 --no-proxy-headers
```

Put `PUBLIC_REIT_API_URL=http://localhost:8000` in the site's `.env`, then run
`npm run dev`. Never prefix the DART key with `PUBLIC_`. The visitor supplies no key.
The server validates the optional corporate code against DART's stock-code mapping.
It does not verify that a company is a REIT.

## Deployment

Build the Docker image from the **repository root**:

```sh
docker build -f server/reit_api/Dockerfile -t mathblog-reit-api .
docker run --env DART_API_KEY --env REIT_ALLOWED_ORIGINS=https://jadoonoona.github.io -p 8000:8000 -v reit-data:/data mathblog-reit-api
```

Host this container on a Python/container host with outbound HTTPS access and a
public HTTPS URL. Set these server environment variables through the host's secret
settings:

- `DART_API_KEY`: operator's OpenDART key, required for analysis.
- `REIT_ALLOWED_ORIGINS`: comma-separated website origins, without paths or trailing
  slashes. For GitHub Pages use `https://jadoonoona.github.io`, not `/mathblog/`.
- `REIT_DB_PATH`: SQLite queue/cache file; defaults to `/tmp/reit-api.sqlite3` outside
  Docker. The image uses `/data/reit-api.sqlite3`; mount a persistent writable volume.
- `PORT`: container HTTP port, default 8000.

Keep **one replica and one Uvicorn worker**. The queue has one analysis worker;
scaling requires a shared queue and distributed rate limiting. Jobs survive process
restarts; interrupted jobs fail safely and can be retried. Container startup does not
check upstream access; `/health` reports whether a key is configured.

In GitHub repository **Settings → Secrets and variables → Actions → Variables**, set
`PUBLIC_REIT_API_URL` to the API's HTTPS URL (without a trailing slash). Rebuild/deploy
the Pages site; the existing workflow passes that variable into Astro's build. The
blog stays on GitHub Pages. Until configured, the page explicitly says the online
service is unavailable; it does not fabricate a result or fall back to a demo.

## Operational bounds

- Successful results cached for 6 hours by stock + optional corporate code.
- Concurrent identical requests share a job; at most 20 pending jobs globally.
- Each collection runs in a subprocess with a 300-second timeout.
- 10 submissions per client address per minute; status polling does not run analysis.
- Proxy headers are disabled to prevent IP spoofing. Behind a reverse proxy this
  deliberately shares a limit across that proxy's clients. Configure a trusted proxy
  and edge rate limiting before enabling forwarded client addresses.
- Results contain public data and opaque job identifiers, no user accounts or keys.
- Old finished jobs expire after 24 hours during submissions. Failed jobs are retryable.
- CORS restricts browser access; it is not authentication. Use hosting-level request
  limits for protection against direct scripted traffic and polling floods.
- Financial data can succeed when price collection fails; the existing warning and
  financial charts remain available. External data source availability still applies.

Run API tests without upstream calls:

```sh
.venv/bin/python -m pip install httpx
.venv/bin/python -m unittest server.reit_api.test_app
```
