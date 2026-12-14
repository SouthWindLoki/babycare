FROM docker.io/library/alpine:3.20@sha256:d9e853e87e55526f6b2917df91a2115c36dd7c696a35be12163d44e6e2a4b6bc AS certificates
FROM docker.io/library/node:22-bookworm-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb

COPY --from=certificates /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/ca-certificates.crt
ENV PATH="/opt/babycare-playwright/bin:${PATH}" PLAYWRIGHT_BROWSERS_PATH=/opt/babycare-browsers
RUN sed -i 's|http://deb.debian.org|https://deb.debian.org|g' /etc/apt/sources.list.d/debian.sources \
    && apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates python3-venv \
    && python3 -m venv /opt/babycare-playwright \
    && pip install --no-cache-dir 'playwright==1.58.0' \
    && python -m playwright install --with-deps --only-shell chromium \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /opt/babycare-lock
COPY package.json package-lock.json ./
RUN npm ci --include=dev --ignore-scripts --cache /opt/babycare-npm-cache \
    && rm -rf node_modules \
    && chmod -R a+rX /opt/babycare-npm-cache

COPY --chmod=755 scripts/qa-container.sh /usr/local/bin/babycare-qa
ENTRYPOINT ["/usr/local/bin/babycare-qa"]
