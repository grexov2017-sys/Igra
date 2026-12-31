FROM denoland/deno:2.2.7
WORKDIR /app
COPY black_tide_tick_worker.ts ./black_tide_tick_worker.ts
USER deno
CMD ["run","--allow-net","--allow-env","black_tide_tick_worker.ts"]
