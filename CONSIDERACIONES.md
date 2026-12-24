# Consideraciones: stack y despliegue en Oracle Cloud

Basado en `Conclusiones_Arquitectura_Stock_Cerrajeria_v4.pdf` (v4.0, 18/12/2026) comparado con el estado actual del repo (23/12/2026).

Lo marcado **(verificar)** es algo que hay que confirmar en la documentación oficial o en la consola antes de darlo por hecho.

## Decisiones tomadas

| Tema | Decisión | ¿Coincide con el doc v4? |
|---|---|---|
| Stack | El del apartado 2.2 del documento | Sí |
| Servidor | VM Arm A1 de Oracle Cloud Always Free | Sí (el doc lo dejaba pendiente de aprobación) |
| Base de datos | **PostgreSQL en la misma VM**, con `docker compose` | **No**: el doc dice Supabase |
| Proxy / HTTPS | **nginx** (`nginx/cerrajeria.conf`) + certbot | Parcial: el doc sugiere "un proxy como Caddy" |
| Deploy | **GitHub Actions** construye imágenes arm64, las sube a **GHCR** y la VM hace `docker compose pull` | Sí |
| Tiempo real | **WebSocket (STOMP)**: los cambios de stock llegan al instante a todos los dispositivos | Resuelve el pendiente "¿alcanza con refresco automático?" |

---

## 1. Urgente

### ~~1.1 Toda la API es pública~~ (resuelto)

Solo `/api/v1/auth/login` y `/api/v1/auth/verify` son públicos; el resto responde `401` sin token. `POST /auth/register` se eliminó: los usuarios los crea un usuario logueado con `POST /user/create`, y el primero se crea al arrancar desde `ADMIN_EMAIL`/`ADMIN_PASSWORD` si no hay ninguno.

### 1.2 La base de datos no puede quedar expuesta (resuelto en parte)

`docker-compose.yml` ahora publica PostgreSQL solo en `127.0.0.1:5432`: no se alcanza desde otras máquinas, tampoco en la VM. Falta: en producción usar una contraseña fuerte en `DB_PASSWORD` (hoy el valor por defecto es `postgres`).

---

## 2. Stack del documento vs. el repo

| Capa | Documento | Repo hoy | Falta |
|---|---|---|---|
| Frontend | React + TS + Vite | ✅ | |
| | React Router, Material UI, TanStack Query | ❌ | Instalarlos |
| Backend | Spring Boot, Web, Security, Data JPA, Validation | ✅ | |
| Tiempo real | — (pendiente en el doc) | `spring-boot-starter-websocket` + `JwtChannelInterceptor`, **sin endpoint registrado** | Registrar el endpoint STOMP en `/ws` (el path que ya espera nginx) y publicar los cambios de stock |
| Migraciones | **Flyway** con SQL versionado | ❌ usa `ddl-auto=update` (dev) / `validate` (prod) | Agregar Flyway y pasar el esquema a scripts |
| API docs | Springdoc / OpenAPI | ✅ (solo en `dev`) | |
| Base de datos | Supabase | `postgres:19` en `docker-compose.yml` | Ya alineado con la decisión (PostgreSQL en la VM) |
| CI/CD | GitHub Actions | Solo dependabot | Workflow: tests → imágenes arm64 → GHCR → deploy |
| Proxy / HTTPS | "un proxy como Caddy" | `nginx/cerrajeria.conf` | certbot en la VM |
| Estilo | Monolito modular, REST | ✅ | |

---

## 3. Oracle Cloud (VM Arm A1, Always Free)

### 3.1 La VM

- **Región de origen (home region).** Se elige al crear la cuenta y no se puede cambiar; los recursos gratis solo existen ahí. Elegir una cercana (el doc sugiere São Paulo) y confirmar que haya capacidad A1 disponible.
- **Recuperación de instancias inactivas.** Oracle puede recuperar una VM A1 si durante 7 días la CPU (percentil 95), la red y la memoria quedan por debajo del 20%. Una app chica puede caer en eso. **Ahora es más grave: la base está en la VM**, así que perder la VM es perder los datos si no hay backup afuera. **(verificar)** Pasar la cuenta a Pay As You Go sin salir de los límites gratis evita esa recuperación.
- **Firewall, en dos capas.** Abrir 80/443 en la *Security List* (o NSG) de la VCN **y** en la VM. Las imágenes de Ubuntu de Oracle traen reglas de `iptables` que bloquean todo menos SSH; no alcanza con `ufw`.
- **Puertos de Docker.** Backend (8080) y frontend (3000) tienen que publicarse solo en `127.0.0.1`, para que únicamente nginx los alcance. La base no publica nada (ver 1.2).
- **Logs de Docker.** Por defecto no rotan y pueden llenar el disco. Configurar `max-size`/`max-file` en `/etc/docker/daemon.json` o en cada servicio.
- **Memoria.** Con 6 GB entran PostgreSQL, el backend y el frontend. Conviene poner límites de memoria por contenedor para que ninguno se lleve todo.
- **Claves JWT.** Si `keys/` no tiene las claves, el backend genera unas temporales y **todos los tokens dejan de servir en cada reinicio**. En producción tienen que existir, estar respaldadas fuera de la VM y, mejor, el backend debería negarse a arrancar sin ellas.
- **Healthcheck y monitoreo.** El backend no tiene `spring-boot-starter-actuator` ni healthcheck en compose, así que `docker compose up --wait` no espera a que esté listo y nada avisa si se cae.

### 3.2 PostgreSQL en la VM

- **Backups fuera de la VM.** Tarea diaria (cron o un contenedor) de `pg_dump` hacia Oracle Object Storage (20 GB gratis). Probar la restauración al menos una vez. Sin esto, la recuperación de la VM o un disco roto se llevan todo.
- **Los datos viven en el volumen `pgdata`.** `docker compose down -v` lo borra. En producción no hay que usar `-v` nunca.
- **Actualizaciones de versión mayor.** PostgreSQL no abre los datos de una versión mayor anterior: pasar de la 19 a la 20 requiere `pg_dump`/restore o `pg_upgrade`. Fijar la versión en la imagen (`postgres:19`, nunca `latest`).
- **Mismo motor en local y producción.** Ahora es la misma imagen en los dos lados, así que lo que funciona en local funciona en la VM.
- **Lo que ya no aplica del doc:** límites de Supabase (500 MB, pausa por inactividad, egress), Data API/RLS y el pooler.

### 3.3 nginx + HTTPS

- `nginx/cerrajeria.conf` ya enruta `/api/` y `/ws` (con WebSocket) al backend y el resto al frontend.
- HTTPS con `certbot --nginx`. La renovación es automática con el timer de certbot. **(verificar)** que quede activo después de instalarlo.
- Con nginx delante, el frontend llama a la API con rutas relativas (`/api/v1/...`) y no necesita CORS.

### 3.4 GitHub Actions + GHCR

- Construir para `linux/arm64` con `docker buildx`. En los runners de GitHub, arm64 se emula con QEMU, que es lento, o se usan runners arm64 nativos **(verificar)** disponibilidad en el plan.
- Las imágenes base que usamos (`maven:3.9-eclipse-temurin-25`, `eclipse-temurin:25-jre`, `node:26-alpine`) tienen versión arm64 (comprobado).
- `docker-compose.yml` necesita `image: ghcr.io/<usuario>/<imagen>:<tag>` además de (o en vez de) `build:`.
- Si el repo es privado, las imágenes de GHCR también: la VM necesita un token de solo lectura (`read:packages`) para hacer `docker login ghcr.io`.
- El deploy en la VM: Actions entra por SSH (clave guardada en *GitHub Secrets*) y corre `docker compose pull && docker compose up -d`.
- Etiquetar las imágenes con el SHA del commit, además de `latest`, para poder volver a una versión anterior.

---

## 4. Preguntas

### 4.1 Entornos
1. ¿Hay un entorno de pruebas/staging o solo `dev` local y producción?
2. ¿En qué región de Oracle? ¿São Paulo?

### 4.2 Acceso y seguridad
1. ¿Cuentas **individuales** por administrador o una **compartida**? (el doc lo deja pendiente)
2. ~~¿Quién crea usuarios?~~ Resuelto: no hay registro público; los crea un usuario logueado.
3. ¿Hace falta registrar *quién* hizo cada movimiento? El doc lo deja fuera, pero con cuentas individuales es casi gratis.
4. ¿Cuánto debe durar la sesión? Hoy el token dura 1 hora y no hay refresh token. ¿Qué pasa con un WebSocket abierto cuando el token vence?
5. ¿Dónde se guarda el token en el navegador? (cookie `HttpOnly` es más seguro que `localStorage` frente a XSS, pero requiere manejar CSRF)

### 4.3 Dominio y HTTPS
1. ¿Ya tienen dominio? ¿Cuál será (o subdominio)?
2. Si no hay dominio, ¿se acepta la IP sin HTTPS mientras tanto? (sin dominio no hay certificado de Let's Encrypt)

### 4.4 nginx
1. ¿nginx instalado en la VM (como está pensado `nginx/cerrajeria.conf`) o en un contenedor dentro de `docker compose`?

### 4.5 Deploy
1. ¿El deploy es automático al mergear a `main` o se dispara a mano desde Actions?
2. ¿El repo es público o privado? (define si la VM necesita token para bajar las imágenes de GHCR)
3. ¿Quién tiene acceso SSH a la VM? ¿Solo vos?
4. ¿Dónde vive el `.env` de producción y quién lo respalda? (contiene la contraseña de la base)

### 4.6 WebSocket
1. ¿Qué eventos se envían al instante? ¿Solo cambios de stock, o también movimientos nuevos, alertas de poco stock, cambios de catálogo?
2. ¿Todos los dispositivos ven todo, o cada sucursal recibe solo lo de sus almacenes?
3. Si un dispositivo pierde la conexión y vuelve, ¿alcanza con que recargue los datos al reconectar?

### 4.7 Backups y recuperación
1. ¿Cada cuánto backup (diario, como dice el doc) y cuántos se guardan?
2. ¿Cuánto tiempo sin sistema es aceptable si se cae la VM? ¿Y cuántos datos se pueden perder (horas, un día)?
3. ¿Quién recibe el aviso si falla un backup o se cae el servidor? ¿Por qué canal (mail, Telegram, etc.)?

### 4.8 Modelo de datos (apartado 6.1 del doc, sigue pendiente)
1. ¿Se aprueba el MER del apartado 05 tal cual o hay cambios?
2. ¿Existe un depósito central además de las dos sucursales?
3. ¿Las ventas de mostrador se registran como movimiento de venta?
4. ¿Qué precio se usa para valorizar un artículo que todavía no tuvo ninguna entrada con precio? (¿0, el precio de venta, se excluye?)
5. ¿Qué motivos de ajuste se permiten? ¿Lista fija o texto libre?
6. ¿Quién carga las ventas online y cuándo: al momento o en tandas?
7. ¿Los pedidos de compra entran en esta etapa?
8. ¿En qué moneda están los precios? ¿Puede haber compras en dólares y ventas en pesos?
9. ¿Qué zona horaria define el "cierre de mes" de `STOCK_MENSUAL`? ¿Se genera solo (tarea programada) o lo dispara alguien?
10. ¿Dónde se guardan las imágenes de productos (`imagen_url`)? ¿En el disco de la VM, en Oracle Object Storage o como links externos?
11. ¿El PDF/CSV del inventario físico lo genera el backend o el navegador?

---

## 5. Otros pendientes del repo

- `PUT`/`DELETE /api/v1/user/{id}` con un id que no existe devuelven 500: `UserNotFoundException` cae en el manejador genérico en vez de responder 404.
- `backend/mvnw.cmd` está en el repo pero faltan `mvnw` y `.mvn/wrapper/`: el wrapper de Maven no funciona.
- Hay un solo test de integración (`contextLoads`) y necesita una base levantada. El doc pide pruebas de concurrencia sobre el descuento de stock (paso 4 del 6.2).
