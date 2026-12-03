# 👕 Tienda de Ropa · PostgreSQL + MongoDB

Sistema de ventas e inventario para una cadena de tiendas de ropa con **5 sucursales físicas y una tienda en línea**. Las reglas del negocio viven dentro de **PostgreSQL 16**, lo flexible va en **MongoDB 8** y una app **Node.js / Express** une todo.

![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql&logoColor=white)
![MongoDB 8](https://img.shields.io/badge/MongoDB-8-47A248?logo=mongodb&logoColor=white)
![Node.js 22](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-compose-2496ED?logo=docker&logoColor=white)

> Proyecto final de **Bases de Datos 2** · Ingeniería de Sistemas · Universidad El Bosque · 2026-2

![Catálogo](docs/img/capturas/catalogo.jpg)

---

## El problema

Si dos clientes compran la **última unidad** al mismo tiempo, el sistema no puede vender dos. Además, cada cambio de stock y de precio tiene que quedar registrado, los totales de pedidos, pagos y devoluciones no se pueden descuadrar, y cada tipo de prenda tiene atributos distintos (una camisa no se describe igual que unos zapatos).

## Lo más interesante

| | |
|---|---|
| 🔒 **Cero sobreventa** | Las compras bloquean las filas de inventario con `SELECT … FOR UPDATE`, ordenadas por variante para evitar *deadlocks*. Prueba real: **10 compradores simultáneos y 3 unidades → 3 ventas, 7 rechazos, stock final 0**. |
| 🧠 **Lógica en el motor** | **12 procedimientos, 11 funciones y 11 triggers** controlan estados del pedido, totales, devoluciones y el kardex. Las reglas se cumplen sin importar quién escriba. |
| 🛡️ **Mínimo privilegio** | La app **no puede escribir en tablas ni leer contraseñas**: solo llama procedimientos y lee vistas. Los vendedores ven únicamente su sucursal (seguridad por fila, RLS). Contraseñas con bcrypt. |
| ↩️ **Transacciones explícitas** | El ajuste masivo de precios usa `COMMIT`/`ROLLBACK` con un rol administrativo separado: se aplica todo o nada. |
| 🍃 **MongoDB donde tiene sentido** | Ficha técnica variable, reseñas, imágenes en **GridFS**, carritos y eventos. El dinero y el stock **nunca** salen de PostgreSQL. |
| 📊 **16 reportes gerenciales** | Ventas, rotación, devoluciones y fidelización, con planes de ejecución medidos con y sin índice. |

## Capturas

| Detalle del producto: ficha técnica desde MongoDB | Stock por variante y sucursal desde PostgreSQL |
|---|---|
| ![Detalle](docs/img/capturas/detalle-producto.jpg) | ![Disponibilidad](docs/img/capturas/disponibilidad.jpg) |

<details>
<summary>Reseñas verificadas (MongoDB)</summary>

![Reseñas](docs/img/capturas/resenas.jpg)

</details>

## Arquitectura

![Arquitectura](docs/img/arquitectura.png)

## Modelo de datos

21 tablas en tercera forma normal, con relaciones 1:1, 1:N y N:M.

![Modelo lógico](docs/img/modelo-logico.png)

<details>
<summary>Modelo entidad-relación (módulo clientes y ventas)</summary>

![ER clientes y ventas](docs/img/er-clientes-ventas.png)

</details>

## Cómo correrlo

### Opción rápida: Docker

Necesitas [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```bash
git clone https://github.com/Jmateus04/tienda_ropa_bd2.git
cd tienda_ropa_bd2
docker compose up --build
```

Abre **http://localhost:3000**. La primera vez instala las dos bases con datos de prueba y tarda un par de minutos. Para empezar de cero: `docker compose down -v`.

### Opción manual

Requisitos: PostgreSQL 16, MongoDB 8, `mongosh` y Node.js 22.

```bash
# 1. PostgreSQL (destruye y recrea la base tienda_ropa)
PGHOST=127.0.0.1 PGUSER=postgres scripts/instalar_bd.sh
#    Ubuntu con autenticación peer:
#    PSQL_SUPER="sudo -u postgres psql" PGHOST=127.0.0.1 scripts/instalar_bd.sh

# 2. Dependencias y MongoDB
cd app && npm ci && cd ..
PGHOST=127.0.0.1 MONGO_URL=mongodb://127.0.0.1:27017 scripts/instalar_mongo.sh

# 3. Ejecutar
cd app && cp .env.example .env && npm start
```

### Usuarios de demostración

| Usuario | Contraseña | Rol |
|---|---|---|
| `admin` | `Admin2026*` | Administrador |
| `vendedor1` | `Vende2026*` | Vendedor (solo ve su sucursal) |
| `analista` | `Analista2026*` | Analista (solo indicadores) |

> Estas cuentas y las contraseñas de los roles de base de datos (`db/postgres/00_crear_base_datos.sql`) existen **solo para la demo local**. Cámbialas antes de cualquier uso real.

## Pruebas

```bash
PGHOST=127.0.0.1 PGUSER=postgres scripts/probar_bd.sh
```

Crea una copia de la base, ejecuta los **casos funcionales** (éxito y error) y las **pruebas de concurrencia**, y guarda la evidencia en [`docs/evidencia/`](docs/evidencia/):

```
=== Prueba 1: 10 compradores simultaneos, 3 unidades en stock ===
Compras exitosas (codigo 0): 3 (esperado 3)
Rechazadas por stock insuficiente (codigo 2): 7 (esperado 7)
Stock final: 0 (esperado 0, nunca negativo)
RESULTADO: OK

=== Prueba 2: 40 transferencias cruzadas en paralelo (sucursales 1 y 2) ===
Transferencias exitosas: 40 (esperado 40)  |  Conflictos/deadlock (codigo 6): 0 (esperado 0)
Unidades antes: 200  despues: 200 (deben ser iguales: no se crean ni pierden unidades)
RESULTADO: OK
```

Los permisos de la API por rol se prueban sin bases de datos:

```bash
cd app && npm ci && npm run test:permisos
```

Los errores que aparecen en `pruebas_funcionales.txt` son intencionales: comprueban que los triggers y los permisos **bloquean** lo que deben bloquear.

Las consultas de MongoDB se prueban con `mongosh tienda_ropa_nosql --file db/mongo/02_crud.js` (y `03_consultas_complejas.js`, `04_agregaciones.js`).

## Estructura

```
app/            Aplicación web (src/ servidor y rutas, public/ interfaz, seed/ carga de MongoDB)
db/postgres/    Scripts SQL 00–11: esquema, funciones, triggers, procedimientos, datos, vistas,
                seguridad, diccionario, pruebas, reportes y optimización
db/mongo/       Modelo con validación de esquema, CRUD, consultas complejas y agregaciones
scripts/        Instalación, pruebas y reinicio de la demo
vm/             Instalación en Ubuntu Server 24.04 y servicio systemd
docker/         Arranque del contenedor
docs/           Documentación en PDF, diagramas y evidencia de pruebas
```

## Documentación

| Documento | Qué tiene |
|---|---|
| [API REST](docs/API.md) | Todas las rutas, quién puede usarlas y qué procedimiento llaman |
| [01 Propuesta y supuestos](docs/01_Propuesta_y_Supuestos.pdf) | Problema, alcance y supuestos |
| [02 Modelado de datos](docs/02_Modelado_de_Datos.pdf) | Modelo ER, lógico y normalización |
| [03 Diccionario de datos](docs/03_Diccionario_de_Datos.pdf) | Tablas, columnas, restricciones y rutinas |
| [04 Reportes SQL](docs/04_Reportes_SQL.pdf) | Los 16 reportes con sus resultados |
| [06 Selección de SO y RDBMS](docs/06_Seleccion_SO_y_RDBMS.pdf) | Matriz ponderada PostgreSQL vs MySQL, MariaDB y SQL Server |
| [07 Guía de despliegue](docs/07_Guia_Despliegue_VM.pdf) | Instalación en Ubuntu Server 24.04 |
| [08 Modelo documental MongoDB](docs/08_Modelo_Documental_MongoDB.pdf) | Colecciones, validación e índices |
| [09 Arquitectura y decisiones](docs/09_Arquitectura_y_Decisiones_Tecnicas.pdf) | Concurrencia, errores, seguridad y alternativas descartadas |
| [10 Informe ejecutivo](docs/10_Informe_Ejecutivo.pdf) | Resultados y lecciones aprendidas |

## Limitaciones conocidas

- Los pagos son simulados.
- Sesiones en memoria e instancia única de cada motor (sin alta disponibilidad).
- Proyecto académico: no está pensado para producción tal como está.

## Créditos

Proyecto en equipo de **Juan Diego Mateus** y **Diego Lemus** para Bases de Datos 2, con el docente Christian Felipe Duarte.
El diseño de la base de datos, la aplicación y los scripts los desarrolló **Juan Diego Mateus**, con apoyo de IA (Claude) como asistente de programación.
