# HOSTNAME del contenedor se pisa al arrancar (0.0.0.0).
# NEXT_PUBLIC_* deben entrar como ARG/ENV en el build (Next las incrusta ahí).
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY zunela-web/package.json zunela-web/package-lock.json ./
RUN npm ci

FROM node:22-bookworm-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY zunela-web/ ./
ENV NEXT_TELEMETRY_DISABLED=1

# Railway inyecta estas variables al build; ARG las hace visibles en esta etapa.
ARG NEXT_PUBLIC_ZUNELA_BACKEND=supabase
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_ZUNELA_BACKEND=$NEXT_PUBLIC_ZUNELA_BACKEND
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY

RUN if [ "$NEXT_PUBLIC_ZUNELA_BACKEND" != "supabase" ]; then \
      echo "ERROR: production Docker build requires NEXT_PUBLIC_ZUNELA_BACKEND=supabase" >&2; \
      exit 1; \
    fi \
  && if [ -z "$NEXT_PUBLIC_SUPABASE_URL" ] || [ -z "$NEXT_PUBLIC_SUPABASE_ANON_KEY" ]; then \
      echo "ERROR: production Docker build requires NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY" >&2; \
      exit 1; \
    fi \
  && npm run build \
  && test -f .next/standalone/server.js \
  && test -d .next/static

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ARG NEXT_PUBLIC_ZUNELA_BACKEND=supabase
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_ZUNELA_BACKEND=$NEXT_PUBLIC_ZUNELA_BACKEND
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY
RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
CMD ["sh", "-c", "HOSTNAME=0.0.0.0 exec node server.js"]
