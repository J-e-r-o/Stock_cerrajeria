# Consideraciones: estado del proyecto y despliegue en Oracle Cloud

Basado en `Conclusiones_Arquitectura_Stock_Cerrajeria_v4.pdf` (v4.0, 18/12/2026) comparado con el estado actual del repo (25/12/2026).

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
| Usuarios | Cuentas **individuales**, por invitación. Sin registro público | Resuelve el pendiente "¿individuales o compartida?" |
| Correos | **Gmail** por SMTP, con contraseña de aplicación | No estaba en el doc |
| Ingreso con Google | Opcional: cada usuario conecta su cuenta y la contraseña sigue sirviendo | No estaba en el doc |

---

## 1. Qué hay hecho

### 1.1 Funciones

| Sección | Qué hace |
|---|---|
| Panel | Accesos a todas las pantallas, valor del stock, cantidad de artículos, top 5 por stock, alertas de stock mínimo, fórmulas de precios de venta y generar un informe entre dos fechas |
| Inventario | Precio y stock de cada artículo, resumen de cada uno al tocar su nombre, alta y edición en páginas aparte, búsqueda por palabras, filtro por categoría y almacén, y vínculos con categorías y proveedores. Los artículos no se borran: se pasan a inactivos y dejan de aparecer |
| Movimientos | Entrada (con costo opcional), venta (con forma de pago, canal y n.º de orden), consumo, pérdida, transferencia y ajuste, con varios artículos cada uno |
| Cierre mensual | Lista de los meses cerrados; cada uno abre su stock por artículo y almacén, con CSV e impresión. Se genera a mano o solo, un día fijo de cada mes |
| Catálogos | Almacenes, proveedores, categorías y clientes |
| Personal | Alta con invitación por correo, edición y baja de usuarios |
| Informe | Se genera desde el Panel y se abre en su página: ventas y stock por categoría, entradas y salidas entre dos fechas, con CSV e impresión |
| Ajustes | Cada usuario cambia su nombre, su email y su contraseña, conecta o desconecta su cuenta de Google y elige el tema: sistema (por defecto), claro u oscuro. Se guarda en el dispositivo |

### 1.2 Reglas de stock

- El stock solo cambia registrando un movimiento. Los movimientos no se editan ni se borran.
- El descuento es atómico: si dos ventas piden la última unidad a la vez, solo entra una. Nunca queda negativo.
- Un movimiento entra completo o no entra.
- Una orden repetida para el mismo canal avisa, pero no se bloquea.
- Una entrada con precio actualiza el último precio de compra del artículo y recalcula los de venta con las fórmulas, salvo los puestos a mano (los que no coinciden con la fórmula).
- Cada venta guarda el precio del artículo en ese momento, según se pagó en efectivo o con tarjeta. Informes valoriza las ventas anteriores a este cambio con el precio actual.

### 1.3 Tiempo real

- Al registrar un movimiento, el backend avisa por WebSocket (`/ws`, tema `/topic/stock`) y todas las pantallas abiertas recargan stock, movimientos, artículos, Panel e Informes. Los cambios de catálogos no se avisan.
- El aviso no lleva datos: cada dispositivo los vuelve a pedir a la API con su propia sesión.
- Conectarse pide un token válido, y los clientes solo escuchan: no pueden mandar avisos.
- Si se corta la conexión, vuelve sola a los pocos segundos y se pone al día.
- Funciona con una sola instancia del backend. Con más de una haría falta un broker externo.

### 1.4 Usuarios y seguridad

- Todo pide sesión, menos ingresar, verificar el token, recuperar la contraseña y crear el primer usuario.
- El primer usuario, si no hay ninguno: en `dev` se crea al arrancar con `ADMIN_EMAIL`/`ADMIN_PASSWORD`; en `prod` se carga desde el frontend y se crea al confirmar el email. Hace falta abrir un enlace con un código que el backend imprime en sus logs al arrancar, así que solo lo puede hacer quien tiene acceso al servidor.
- Por ahora no hay roles: todos los usuarios ven Personal y pueden invitar, editar y borrar a los demás. Nadie se puede borrar a sí mismo.
- El login responde lo mismo si el email no existe o si la contraseña está mal. Después de 10 intentos con un email, lo bloquea 15 minutos.
- Al cambiar la contraseña o el email se cierran las demás sesiones de ese usuario. En Ajustes, los dos cambios piden la contraseña actual.
- **Google:** se puede conectar cualquier cuenta, aunque el email sea otro, pero cada una sirve para un solo usuario. Para conectar o desconectar se pide la contraseña. Con una cuenta sin conectar no se puede entrar.
- Desde Personal se puede desconectar el Google de otro usuario. Conectar o desconectar cierra las demás sesiones de ese usuario.
- La sesión dura 10 horas (`JWT_EXPIRATION_TIME`) y se guarda en `localStorage`. No hay refresh token.

### 1.5 Correos

- **Primer usuario (`prod`):** el enlace vence a las 24 horas y se puede pedir uno por minuto; solo sirve el último. Los datos esperan en memoria: si el backend se reinicia antes de confirmar, hay que cargarlos de nuevo. Sin el envío de correos configurado no se puede crear.
- **Invitación:** el usuario nuevo elige su contraseña desde un enlace que vence a las 72 horas. Si el correo no sale, el usuario no se crea.
- **Recuperar contraseña:** el enlace vence a los 30 minutos y se puede pedir uno por minuto.
- **Cambio de email (Ajustes):** no se aplica hasta confirmarlo desde el enlace enviado a la dirección nueva, que vence a las 24 horas. A la anterior llega otro enlace que cancela el cambio durante 7 días, aunque ya esté confirmado. Desde Ajustes también se cancela mientras está pendiente. Sin el envío de correos configurado, el email solo se cambia desde Personal, donde se aplica en el momento y sin avisos.
- Los enlaces sirven una sola vez. Al abrir uno vencido o usado, la página lo avisa.
- Los diseños se cambian en `backend/src/main/resources/correos/` (ver el README).

---

## 2. Urgente, antes de subirlo al servidor

1. **Activar el perfil `prod`.** Poner `COMPOSE_PROFILES=prod` en el `.env` del servidor, o usar siempre `docker compose --profile prod`. Si no, arranca en `dev`, que deja abiertos Swagger y la consola de la base (`/h2-console`). `.env.example` trae `dev`: hay que cambiarlo en el servidor.
2. **No publicar el backend ni el frontend.** `docker-compose.yml` abre los puertos 8080 y 3000 a toda la red. Tienen que quedar en `127.0.0.1`, como ya está PostgreSQL, para que solo los alcance nginx.
3. **Contraseña de la base.** `DB_PASSWORD` por defecto es `postgres`.
4. **`JPA_DDL_AUTO`.** Nunca `create` en el servidor: borra todas las tablas cada vez que arranca el backend. `.env.example` trae `update`, que también pisa el `validate` del perfil `prod`: Hibernate cambiaría las tablas de producción solo. Con `validate`, en cambio, el esquema se tiene que crear antes. Se resuelve con Flyway (ver 4).
5. **Claves JWT.** Si `keys/` no tiene las claves, se generan unas temporales: en cada reinicio se cierran todas las sesiones y dejan de servir los enlaces de los correos. Hoy `keys/` está vacía.
6. **HTTPS antes de invitar gente.** Con un dominio en `WEB_URL`, los enlaces de los correos salen con `https://`.

---

## 3. Problemas conocidos

### 3.1 Stock e informes

- **Bases creadas antes de permitir el ajuste a 0:** la base sigue exigiendo una cantidad mayor que 0, porque Hibernate no cambia las restricciones que ya existen. Correr una vez: `ALTER TABLE movimiento_linea DROP CONSTRAINT movimiento_linea_cantidad_check, ADD CONSTRAINT movimiento_linea_cantidad_check CHECK (cantidad >= 0);`
- **Bases creadas antes de poder adjuntar imágenes:** `imagen_url` sigue limitada a 255 caracteres y una dirección web larga no entra. Correr una vez: `ALTER TABLE articulo ALTER COLUMN imagen_url TYPE text;`. La tabla `imagen` la crea Hibernate con `update`; con `validate` hay que crearla antes: `CREATE TABLE imagen (id uuid PRIMARY KEY, datos bytea NOT NULL);`
- **Las fotos subidas no se borran solas** cuando el artículo cambia de imagen o no se llega a guardar. Cada una pesa unos 100 a 300 KB **(verificar)** y se guarda en la base.
- **El cierre mensual usa el stock de hoy**, así que solo se puede generar el del mes actual. Hay que hacerlo el último día del mes: si se pasa, ese mes queda sin cierre. Se puede programar para que se haga solo a las 23:50 (hora de Uruguay) del día elegido; **si esa noche el backend está apagado, no se hace** y no se recupera después. Un cierre ya hecho en ese mes no se reemplaza.
- **Los días son los de Uruguay.** Las fechas se guardan con su zona horaria e Informes corta el día a la medianoche de `America/Montevideo`, sin importar la zona del servidor. Las fechas que proponen Informes y Cierre mensual salen del reloj de cada dispositivo.
- **Un artículo con varias categorías se cuenta en cada una**, así que la suma por categoría puede dar más que el total.
- **Cambiar una fórmula no cambia los precios ya guardados**, y desde ahí esos precios cuentan como puestos a mano: hay que actualizarlos artículo por artículo.
- **El formulario de movimientos no pide proveedor ni cliente**, aunque la API los acepta.
- **Rendimiento.** Movimientos trae todo sin paginar, con consultas por cada fila, e Informes lee todas las líneas de la base para cualquier rango de fechas. Con pocos datos no se nota; con el uso se va a poner lento.

### 3.2 Usuarios y seguridad

- **Falta seguridad en las contraseñas.** Solo se controla que no estén vacías: se acepta una de un solo carácter o una muy común, como `1234`. Falta exigir un largo mínimo y rechazar las más usadas, en el backend y en los formularios (primer usuario, invitación, recuperar y Ajustes).
- El límite de intentos de ingreso es por email: alguien que conozca el email de otro puede bloquearle el ingreso 15 minutos. Las sesiones abiertas siguen andando, y recuperar la contraseña lo desbloquea.
- El conteo de intentos está en memoria: se reinicia con el backend y no se comparte entre varias instancias.
- **Falta agregar roles.** Cualquier usuario puede borrar a otro o cambiarle el email desde Personal, y con eso pedir una contraseña nueva y entrar con esa cuenta. También puede cambiar ahí su propio email sin la contraseña actual, que es lo que haría alguien con una sesión robada. La contraseña de otro ya no se puede cambiar directamente.
- **Falta un límite de pedidos por IP.** El de ingreso es por email, y cada intento usa unos 64 MB de memoria (Argon2): muchos intentos juntos con emails distintos podrían tirar el servidor. Se resuelve con `limit_req` en nginx.
- **Faltan cabeceras de seguridad en nginx**, como CSP. La sesión se guarda en `localStorage`, así que un script malicioso en la página podría leerla; CSP reduce ese riesgo.
- **Falta revisar las vulnerabilidades de las dependencias del backend.** En el frontend, `npm audit` dio 0 el 2026-12-26.
- Si le roban a alguien su cuenta de Google y su email del sistema es ese mismo Gmail, desconectar Google no alcanza: podrían pedir una contraseña nueva por correo. Hay que cambiar también el email, desde Ajustes o desde Personal.
- **Los movimientos no guardan quién los hizo**, así que no se puede saber quién registró una salida si falta stock.

### 3.3 Correos

- En las pruebas con `localhost`, Gmail los mandó a spam. Volver a probar con el dominio y HTTPS. Si sigue pasando, enviar desde el dominio propio con SPF, DKIM y DMARC.
- Una cuenta común de Gmail permite unos 500 correos por día **(verificar)**.
- Si se cambia la contraseña de la cuenta de Gmail, la de aplicación deja de servir y hay que generar otra.

### 3.4 Repo y tests

- **Falta ponerle versión al programa.** El backend dice `0.0.1-SNAPSHOT` (`pom.xml`), el frontend `0.0.0` (`package.json`) y no hay tags en git. Falta usar un mismo número en los dos, marcar cada entrega con un tag (por ejemplo `v1.0.0`) y mostrarlo en la pantalla, para saber qué versión está instalada en el servidor.
- Hay 61 tests del backend: movimientos, concurrencia de stock, tiempo real, seguridad, usuarios y correos. **Panel casi no tiene tests**, el cierre mensual solo prueba la lista, el cierre programado y que no se cierre otro mes, Informes solo prueba el corte de los días, y el frontend tampoco.
- Los tests necesitan PostgreSQL en `localhost:5432` con una base `stock_test`, y algunos usan la base del `.env`. Testcontainers está en el `pom.xml` pero no se usa; serviría para que corran solos, también en CI.
- `backend/mvnw.cmd` está en el repo pero faltan `mvnw` y `.mvn/wrapper/`: el wrapper de Maven no funciona.
- Panel e Informes tienen la lógica en el controlador; el resto del backend usa servicios.

---

## 4. Stack del documento vs. el repo

| Capa | Documento | Repo hoy | Falta |
|---|---|---|---|
| Frontend | React + TS + Vite, React Router, Material UI, TanStack Query | ✅ | |
| Backend | Spring Boot, Web, Security, Data JPA, Validation | ✅ | |
| Tiempo real | — (pendiente en el doc) | ✅ WebSocket (STOMP) en `/ws` | |
| Migraciones | **Flyway** con SQL versionado | ❌ usa `ddl-auto` | Agregar Flyway y pasar el esquema a scripts |
| API docs | Springdoc / OpenAPI | ✅ (solo en `dev`) | |
| Base de datos | Supabase | `postgres:19` en `docker-compose.yml` | Ya alineado con la decisión (PostgreSQL en la VM) |
| CI/CD | GitHub Actions | Solo dependabot | Workflow: tests → imágenes arm64 → GHCR → deploy |
| Proxy / HTTPS | "un proxy como Caddy" | `nginx/cerrajeria.conf` | certbot en la VM |
| Estilo | Monolito modular, REST | ✅ | |

---

## 5. Oracle Cloud (VM Arm A1, Always Free)

### 5.1 La VM

- **Región de origen (home region).** Se elige al crear la cuenta y no se puede cambiar; los recursos gratis solo existen ahí. Elegir una cercana (el doc sugiere São Paulo) y confirmar que haya capacidad A1 disponible.
- **Recuperación de instancias inactivas.** Oracle puede recuperar una VM A1 si durante 7 días la CPU (percentil 95), la red y la memoria quedan por debajo del 20%. Una app chica puede caer en eso. **La base está en la VM**, así que perderla es perder los datos si no hay backup afuera. **(verificar)** Pasar la cuenta a Pay As You Go sin salir de los límites gratis evita esa recuperación.
- **Firewall, en dos capas.** Abrir 80/443 en la *Security List* (o NSG) de la VCN **y** en la VM. Las imágenes de Ubuntu de Oracle traen reglas de `iptables` que bloquean todo menos SSH; no alcanza con `ufw`.
- **Salida de correo.** El backend necesita salir a `smtp.gmail.com` por el puerto 587. **(verificar)** que Oracle no lo bloquee.
- **Logs de Docker.** Por defecto no rotan y pueden llenar el disco. Configurar `max-size`/`max-file` en `/etc/docker/daemon.json` o en cada servicio.
- **Memoria.** Con 6 GB entran PostgreSQL, el backend y el frontend. Conviene poner límites de memoria por contenedor para que ninguno se lleve todo.
- **Claves JWT.** Respaldarlas fuera de la VM. Mejor todavía si en producción el backend se niega a arrancar sin ellas.
- **Healthcheck y monitoreo.** El backend no tiene `spring-boot-starter-actuator` ni healthcheck en compose, así que `docker compose up --wait` no espera a que esté listo y nada avisa si se cae.

### 5.2 PostgreSQL en la VM

- **Backups fuera de la VM.** Tarea diaria (cron o un contenedor) de `pg_dump` hacia Oracle Object Storage (20 GB gratis). Probar la restauración al menos una vez. Sin esto, la recuperación de la VM o un disco roto se llevan todo.
- **Los datos viven en el volumen `pgdata`.** `docker compose down -v` lo borra. En producción no hay que usar `-v` nunca.
- **Actualizaciones de versión mayor.** PostgreSQL no abre los datos de una versión mayor anterior: pasar de la 19 a la 20 requiere `pg_dump`/restore o `pg_upgrade`. Mantener fija la versión en la imagen (`postgres:19`, nunca `latest`).
- **Lo que ya no aplica del doc:** límites de Supabase (500 MB, pausa por inactividad, egress), Data API/RLS y el pooler.

### 5.3 nginx + HTTPS

- `nginx/cerrajeria.conf` ya enruta `/api/` y `/ws` (con WebSocket) al backend y el resto al frontend. El tiempo real está probado a través de esa configuración.
- HTTPS con `certbot --nginx`. La renovación es automática con el timer de certbot. **(verificar)** que quede activo después de instalarlo.
- Con nginx delante, la imagen del frontend se construye con `VITE_API_URL=` (vacía): llama a la API con rutas relativas y no necesita CORS.
- `WEB_URL` lleva el dominio solo, sin `https://` ni puerto. Se usa para CORS y para los enlaces de los correos.

### 5.4 GitHub Actions + GHCR

- Construir para `linux/arm64` con `docker buildx`. En los runners de GitHub, arm64 se emula con QEMU, que es lento, o se usan runners arm64 nativos **(verificar)** disponibilidad en el plan.
- Las imágenes base que usamos (`maven:3.9-eclipse-temurin-25`, `eclipse-temurin:25-jre`, `node:26-alpine`) tienen versión arm64 (comprobado).
- Los tests del workflow necesitan un servicio de PostgreSQL (ver 3.4).
- `docker-compose.yml` necesita `image: ghcr.io/<usuario>/<imagen>:<tag>` además de (o en vez de) `build:`.
- Si el repo es privado, las imágenes de GHCR también: la VM necesita un token de solo lectura (`read:packages`) para hacer `docker login ghcr.io`.
- El deploy en la VM: Actions entra por SSH (clave guardada en *GitHub Secrets*) y corre `docker compose pull && docker compose up -d`.
- Etiquetar las imágenes con el SHA del commit, además de `latest`, para poder volver a una versión anterior.

---

## 6. Preguntas pendientes

### 6.1 Entornos
1. ¿Hay un entorno de pruebas/staging o solo `dev` local y producción?
2. ¿En qué región de Oracle? ¿São Paulo?

### 6.2 Acceso y seguridad
1. ¿Hace falta registrar *quién* hizo cada movimiento? El doc lo deja fuera, pero con cuentas individuales es casi gratis.
2. ¿Está bien que la sesión dure 10 horas? En una PC compartida queda abierta toda la jornada. Una pantalla que queda abierta pide ingresar de nuevo con el primer aviso que llega después de vencer el token.
3. ¿El token sigue en `localStorage`? (una cookie `HttpOnly` es más segura frente a XSS, pero requiere manejar CSRF)

### 6.3 Dominio y HTTPS
1. ¿Ya tienen dominio? ¿Cuál será (o subdominio)?
2. Si no hay dominio, ¿se acepta la IP sin HTTPS mientras tanto? (sin dominio, los enlaces de los correos van con `http://` y es más probable que caigan en spam)
3. ¿Los correos siguen saliendo de Gmail o van a salir del dominio propio?

### 6.4 nginx
1. ¿nginx instalado en la VM (como está pensado `nginx/cerrajeria.conf`) o en un contenedor dentro de `docker compose`?

### 6.5 Deploy
1. ¿El deploy es automático al mergear a `main` o se dispara a mano desde Actions?
2. ¿El repo es público o privado? (define si la VM necesita token para bajar las imágenes de GHCR)
3. ¿Quién tiene acceso SSH a la VM?
4. ¿Dónde vive el `.env` de producción y quién lo respalda? (contiene las contraseñas de la base y del correo)

### 6.6 WebSocket
1. ¿Alcanza con avisar los movimientos, o también los cambios de catálogos?
2. ¿Todos los dispositivos ven todo, como ahora, o cada sucursal solo lo de sus almacenes?

### 6.7 Backups y recuperación
1. ¿Cada cuánto backup (diario, como dice el doc) y cuántos se guardan?
2. ¿Cuánto tiempo sin sistema es aceptable si se cae la VM? ¿Y cuántos datos se pueden perder (horas, un día)?
3. ¿Quién recibe el aviso si falla un backup o se cae el servidor? ¿Por qué canal (mail, Telegram, etc.)?

### 6.8 Modelo de datos (apartado 6.1 del doc)

El código ya tomó una posición en varias; falta confirmar que sea la correcta:

| Pregunta | Cómo funciona hoy |
|---|---|
| ¿Existe un depósito central además de las sucursales? | Se pueden crear los almacenes que hagan falta y transferir entre ellos |
| ¿Las ventas de mostrador se registran como venta? | Sí, con canal `mostrador` |
| ¿Cómo se valoriza un artículo sin precio de compra? | Vale 0 en el Panel y en el cierre mensual |
| ¿Qué motivos de ajuste se permiten? | Texto libre, en la descripción |
| ¿El cierre de mes es automático? | Si se programa un día desde Cierre mensual. Si no, lo genera alguien ahí mismo |
| ¿Dónde se guardan las imágenes (`imagen_url`)? | Es un enlace externo; no se suben archivos y todavía no se muestran |
| ¿Quién genera el PDF/CSV? | El navegador |
| ¿En qué moneda están los precios? | No se guarda la moneda; la app muestra pesos uruguayos (UYU) |

Sin definir:
1. ¿Se aprueba el MER del apartado 05 tal como quedó en el código?
2. ¿Puede haber compras en dólares y ventas en pesos?
3. ¿Qué zona horaria usan los informes y el cierre de mes?
4. ¿Quién carga las ventas online y cuándo: al momento o en tandas?
5. ¿Los pedidos de compra entran en esta etapa? Hoy no existen.
