FROM node:22-bookworm-slim

# Cliente de PostgreSQL (psql) y mongosh para instalar las bases desde los scripts del repo
RUN apt-get update \
 && apt-get install -y --no-install-recommends postgresql-client ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && npm install -g mongosh

WORKDIR /proyecto
COPY app/package.json app/package-lock.json app/
RUN cd app && npm ci --omit=dev
COPY db db
COPY scripts scripts
COPY app app
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
# Por si el repo se clonó en Windows con saltos de línea CRLF
RUN sed -i 's/\r$//' /usr/local/bin/entrypoint.sh scripts/*.sh db/postgres/*.sql db/mongo/*.js \
 && chmod +x /usr/local/bin/entrypoint.sh scripts/*.sh

EXPOSE 3000
ENTRYPOINT ["entrypoint.sh"]
