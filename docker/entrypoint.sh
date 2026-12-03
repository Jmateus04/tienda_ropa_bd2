#!/usr/bin/env bash
# Arranque del contenedor de la aplicación: instala las bases la primera vez y luego inicia el servidor.
set -euo pipefail
cd /proyecto

SUPER="env PGPASSWORD=${POSTGRES_PASSWORD} psql -h ${PGHOST} -U postgres"

existe=$($SUPER -X -tA -d postgres -c "SELECT 1 FROM pg_database WHERE datname = 'tienda_ropa'" || true)
if [ "$existe" != "1" ]; then
  echo ">> Primera ejecución: instalando PostgreSQL (esquema, lógica de negocio y datos de prueba)"
  PSQL_SUPER="$SUPER" scripts/instalar_bd.sh
fi

productos=$(mongosh --quiet "${MONGO_URL}/tienda_ropa_nosql" --eval 'db.catalogo_productos.countDocuments()' || echo 0)
if [ "${productos:-0}" = "0" ]; then
  echo ">> Instalando MongoDB (colecciones, validación, GridFS y datos)"
  MONGOSH=mongosh scripts/instalar_mongo.sh
fi

cd app
exec node src/server.js
