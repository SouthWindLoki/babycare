ARG NODE_IMAGE=public.ecr.aws/docker/library/node:22-bookworm-slim
FROM ${NODE_IMAGE} AS styles
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --include=dev
COPY styles ./styles
COPY scripts/build-fonts.mjs ./scripts/
COPY public/*.html public/soothing-audio.js ./public/
RUN npm run build:css

FROM ${NODE_IMAGE}

WORKDIR /app
COPY package.json server.js ./
COPY public ./public
COPY --from=styles /app/public/daisyui.css ./public/daisyui.css
COPY --from=styles /app/public/fonts/wenkai ./public/fonts/wenkai
COPY docs/vaccination-schedule.json ./docs/vaccination-schedule.json

RUN mkdir -p /app/data
ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/data
EXPOSE 3000
VOLUME ["/app/data"]

CMD ["node", "--experimental-sqlite", "server.js"]
