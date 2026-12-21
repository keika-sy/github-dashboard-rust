# syntax=docker/dockerfile:1

# ---- Build stage -----------------------------------------------------------
FROM rust:1-slim AS builder

WORKDIR /build

# Copy manifests first so dependency downloads cache across source changes.
# Cargo.lock is optional (glob) so the image also builds before a lockfile
# has been generated/committed.
COPY Cargo.toml Cargo.lock* ./

# Application sources. static/ is embedded into the binary via include_str!,
# so it must be present at compile time.
COPY src ./src
COPY static ./static

RUN cargo build --release \
    && cp target/release/github-dashboard-rust /usr/local/bin/github-dashboard-rust

# ---- Runtime stage ---------------------------------------------------------
FROM debian:bookworm-slim AS runtime

# ca-certificates for outbound HTTPS to api.github.com.
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --no-create-home appuser

COPY --from=builder /usr/local/bin/github-dashboard-rust /usr/local/bin/github-dashboard-rust

USER appuser

# Bind on all interfaces inside the container; publish with -p on the host.
ENV HOST=0.0.0.0 \
    PORT=3000 \
    RUST_LOG=info

EXPOSE 3000

ENTRYPOINT ["/usr/local/bin/github-dashboard-rust"]
