# API REST

Todas las rutas empiezan por `/api` y responden JSON. La sesión se maneja con cookie (`tienda.sid`), así que primero se hace `POST /api/login`.

**Regla de diseño:** la aplicación nunca escribe directamente en las tablas de PostgreSQL. Cada escritura llama un **procedimiento almacenado**, y las lecturas usan **vistas** o tablas de referencia como ciudades y marcas. El usuario de base de datos de la app (`app_tienda`) no tiene permiso para escribir en las tablas.

Respuestas de error comunes:

| Código | Cuándo |
|---|---|
| `400` | Datos de entrada inválidos |
| `401` | No hay sesión iniciada |
| `403` | El rol del usuario no tiene permiso |
| `404` | El recurso no existe o el vendedor no puede verlo (pedidos de otra sucursal) |
| `409` | Regla de negocio violada (por ejemplo, stock insuficiente), con el código del procedimiento |

Roles: **ADMIN**, **VENDEDOR** (solo su sucursal) y **ANALISTA** (indicadores, sin datos personales). "Sesión" significa cualquier usuario con sesión iniciada.

## Autenticación

| Método | Ruta | Acceso | Qué hace |
|---|---|---|---|
| POST | `/login` | Público | Valida usuario y contraseña (bcrypt) y abre la sesión. Registra el evento en MongoDB |
| POST | `/logout` | Público | Cierra la sesión |
| GET | `/yo` | Público | Devuelve el usuario de la sesión actual, si hay |

## Catálogo y reseñas

| Método | Ruta | Acceso | Qué hace | Motor |
|---|---|---|---|---|
| GET | `/catalogos` | Sesión | Categorías, marcas, sucursales y ciudades para los formularios | PostgreSQL |
| GET | `/catalogo` | Sesión | Productos paginados con filtros, imagen principal y calificación promedio | PostgreSQL + MongoDB |
| GET | `/productos/:id` | Sesión | Detalle con variantes, stock por sucursal, ficha técnica y últimas reseñas | PostgreSQL + MongoDB |
| GET | `/productos/:id/resenas` | Sesión | Reseñas paginadas y ordenables | MongoDB |
| POST | `/productos/:id/resenas` | ADMIN, VENDEDOR | Crea una reseña verificada: el cliente debe haber comprado el producto | PostgreSQL + MongoDB |
| POST | `/resenas/:id/respuesta` | ADMIN, VENDEDOR | Responde una reseña | MongoDB |
| DELETE | `/resenas/:id` | ADMIN | Elimina una reseña y recalcula el resumen de calificaciones | MongoDB |
| GET | `/imagenes/:id` | Sesión | Descarga una imagen | MongoDB (GridFS) |
| POST | `/productos/:id/imagenes` | ADMIN | Sube una imagen de producto | MongoDB (GridFS) |

## Clientes y carrito

| Método | Ruta | Acceso | Qué hace | Procedimiento o fuente |
|---|---|---|---|---|
| GET | `/clientes` | ADMIN, VENDEDOR | Lista y búsqueda de clientes | `vw_clientes` |
| GET | `/clientes/:id` | ADMIN, VENDEDOR | Detalle con direcciones, últimos pedidos y carrito | vistas + `carritos` |
| POST | `/clientes` | ADMIN, VENDEDOR | Registra un cliente | `sp_registrar_cliente` |
| POST | `/clientes/:id/direcciones` | ADMIN, VENDEDOR | Agrega una dirección | `sp_agregar_direccion` |
| GET | `/clientes/:id/carrito` | ADMIN, VENDEDOR | Consulta el carrito | MongoDB `carritos` |
| PUT | `/clientes/:id/carrito` | ADMIN, VENDEDOR | Guarda o vacía el carrito | MongoDB `carritos` |

## Pedidos

| Método | Ruta | Acceso | Qué hace | Procedimiento o fuente |
|---|---|---|---|---|
| GET | `/pedidos` | ADMIN, VENDEDOR | Lista con filtros por estado, canal, sucursal, cliente y fechas | `vw_pedidos` |
| GET | `/pedidos/:id` | ADMIN, VENDEDOR | Detalle con líneas y pagos | vistas |
| POST | `/pedidos` | ADMIN, VENDEDOR | Crea el pedido y registra el pago en una sola transacción. Bloquea el stock para evitar sobreventa | `sp_crear_pedido` |
| POST | `/pedidos/:id/estado` | ADMIN, VENDEDOR | Cambia el estado. Un trigger impide transiciones inválidas | `sp_cambiar_estado_pedido` |
| POST | `/pedidos/:id/devoluciones` | ADMIN, VENDEDOR | Registra una devolución y su reembolso | `sp_registrar_devolucion` |

El vendedor solo puede operar pedidos de su sucursal; la base aplica la misma regla con seguridad por fila (RLS).

## Inventario

| Método | Ruta | Acceso | Qué hace | Procedimiento o fuente |
|---|---|---|---|---|
| GET | `/inventario/buscar` | Sesión | Busca variantes y su stock por sucursal | `vw_variantes_stock` |
| GET | `/inventario/bajo` | Sesión | Variantes por debajo del stock mínimo | `vw_stock_bajo` |
| GET | `/kardex` | Sesión | Movimientos de un SKU | `vw_kardex` |
| POST | `/inventario/ajuste` | ADMIN | Ajuste de stock con motivo | `sp_ajustar_stock` |
| POST | `/inventario/transferencia` | ADMIN | Traslado entre sucursales, sin deadlocks | `sp_transferir_stock` |
| POST | `/inventario/reposicion` | ADMIN | Repone automáticamente lo que está bajo | `sp_reponer_stock_bajo` |

## Administración

| Método | Ruta | Acceso | Qué hace | Procedimiento o fuente |
|---|---|---|---|---|
| POST | `/admin/productos` | ADMIN | Crea producto con sus variantes y su ficha técnica | `sp_crear_producto` + MongoDB |
| PUT | `/admin/productos/:id/precio` | ADMIN | Cambia el precio; queda auditado por trigger | `sp_actualizar_precio` |
| POST | `/admin/precios/ajuste-masivo` | ADMIN | Ajusta precios de una categoría con `COMMIT`/`ROLLBACK` explícitos | `sp_ajuste_masivo_precios` (rol `app_admin`) |
| GET | `/admin/bitacora` | ADMIN | Bitácora de ejecución de procedimientos | `vw_bitacora` |
| GET | `/admin/auditoria-precios` | ADMIN | Historial de cambios de precio | `vw_auditoria_precio` |
| GET | `/admin/promociones` | ADMIN | Promociones vigentes y pasadas | `vw_promociones` |

## Reportes

| Método | Ruta | Acceso | Qué hace | Fuente |
|---|---|---|---|---|
| GET | `/reportes/resumen` | ADMIN, ANALISTA | Indicadores del tablero: ventas 30 días, stock bajo, clientes oro, reseñas y sesiones | PostgreSQL + MongoDB |
| GET | `/reportes/ventas-mensuales` | ADMIN, ANALISTA | Ventas de los últimos 12 meses por canal | `vw_ventas_diarias` |
| GET | `/reportes/sucursales` | ADMIN, ANALISTA | Ventas por sucursal en un periodo | `vw_ventas_diarias` |
| GET | `/reportes/top-productos` | ADMIN, ANALISTA | Los 10 productos más vendidos | `fn_top_productos` |
| GET | `/reportes/web` | ADMIN, ANALISTA | Embudo de navegación, búsquedas, tráfico por hora y mejor calificados | MongoDB (agregaciones) |

## Pruebas de permisos

`npm run test:permisos` (desde `app/`) monta estas rutas con una base simulada y verifica, para cada rol y sin sesión, que reciba `401`, `403` o acceso según esta tabla.
