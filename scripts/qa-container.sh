#!/bin/sh
set -eu

if ! python - <<'PY'
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright


class Health(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"babycare-qa-ready")

    def log_message(self, *_):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), Health) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page()
                page.goto(f"http://127.0.0.1:{server.server_port}/", timeout=5000)
                assert page.locator("body").inner_text() == "babycare-qa-ready"
                print(f"Chromium {browser.version} and loopback HTTP ready")
            finally:
                browser.close()
    finally:
        server.shutdown()
PY
then
    echo "Babycare QA environment check failed" >&2
    exit 75
fi

node --version
if [ "${1:-}" = "--check" ]; then
    exit 0
fi

scratch=$(mktemp -d)
mkdir "$scratch/source" "$scratch/npm-cache"
cp -R /candidate/. "$scratch/source/"
cp -R /opt/babycare-npm-cache/. "$scratch/npm-cache/"
cd "$scratch/source"

if ! npm ci --include=dev --offline --cache "$scratch/npm-cache" > /evidence/npm-ci.log 2>&1; then
    cat /evidence/npm-ci.log >&2
    echo "Babycare QA dependency cache could not install this candidate's lockfile" >&2
    exit 75
fi

regression=0
browser=0
npm test > /evidence/regression.log 2>&1 || regression=$?
python /qa/browser.py "$scratch/source" /evidence "$@" > /evidence/browser.log 2>&1 || browser=$?
printf '%s\n' "$regression" > /evidence/regression.exit
printf '%s\n' "$browser" > /evidence/browser.exit
