FROM debian:trixie-slim

LABEL org.opencontainers.image.source=https://github.com/ronykax/ned

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl git \
  && rm -rf /var/lib/apt/lists/*
