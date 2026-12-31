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
| Ingreso con Google | Opcional: desde la invitación, sin elegir contraseña, o desde Ajustes, y la contraseña sigue sirviendo | No estaba en el doc |

---

## 1. Qué hay hecho

### 1.1 Funciones

| Sección | Qué hace |
|---|---|
| Panel | Accesos a todas las pantallas, valor del stock, cantidad de artículos, top 5 por stock, alertas de stock mínimo, fórmulas de precios de venta, cotización del dólar y generar un informe entre dos fechas |
| Inventario | Precio (en pesos o dólares) y stock de cada artículo, resumen de cada uno al tocar su nombre, alta y edición en páginas aparte, búsqueda por palabras, filtro por categoría y almacén, y vínculos con categorías y proveedores. Un artículo se elimina desde su resumen; si tiene movimientos, o unidades en un cierre mensual, se archiva: deja de aparecer, también al registrar un movimiento, pero los movimientos que ya tenía no cambian y se pueden filtrar por él. Ninguna pantalla los lista: para restaurar uno hay que abrir `/inventario/SKU/editar` y cambiar su estado |
| Movimientos | Entrada (con costo opcional, en pesos o dólares, y proveedor), venta (con forma de pago, cliente, canal y n.º de orden), consumo, pérdida, transferencia y ajuste, con varios artículos cada uno |
| Cierre mensual | Lista de los meses cerrados; cada uno abre su stock por artículo y almacén, con CSV e impresión. Se genera a mano o solo, un día fijo de cada mes |
| Catálogos | Almacenes, proveedores y clientes (con varios teléfonos, cada uno con su país) y categorías |
| Personal | Lista de usuarios. Los administradores además los invitan por correo, los editan, eligen su tipo y los dan de baja |
| Informe | Se genera desde el Panel y se abre en su página: ventas y stock por categoría, entradas y salidas entre dos fechas, con CSV e impresión |
| Ajustes | Cada usuario cambia su nombre, su email y su contraseña, conecta o desconecta su cuenta de Google y elige el tema: sistema (por defecto), claro u oscuro. Se guarda en el dispositivo. Abajo muestra la versión instalada |

### 1.2 Reglas de stock

- El stock solo cambia registrando un movimiento. Los movimientos no se editan ni se borran. Al tocar uno en la lista se abre su resumen, con todo lo que se guardó. La lista se filtra por fecha y hora, tipo, productos, almacén, cliente, proveedor, forma de pago, canal y usuario, y un filtro busca en todos. Al entrar, sin nada elegido, muestra los posteriores al último cierre mensual ("Todos" muestra el resto, y al tocarlo de nuevo vuelve); si ese cierre es anterior a la migración V11 no se sabe a qué hora se hizo, y muestra los de todo ese mes en adelante.
- El descuento es atómico: si dos ventas piden la última unidad a la vez, solo entra una. Nunca queda negativo.
- Un movimiento entra completo o no entra.
- Una orden repetida para el mismo canal avisa, pero no se bloquea.
- Una entrada con precio actualiza el último precio de compra del artículo y recalcula los de venta con las fórmulas, salvo los puestos a mano (los que no coinciden con la fórmula).
- Una entrada en dólares pide la cotización y guarda el costo en las dos monedas. Si el artículo está en pesos, su precio de compra y los de venta quedan en pesos con la cotización de esa compra: si después cambia el dólar, no se actualizan.
- Un artículo en dólares tiene todos sus precios en dólares. Se pasan a pesos con lo que cuesta comprar un dólar en el BROU (la fila "Dólar", venta): al vender (la venta guarda los pesos de ese momento), en el valor del stock y en el cierre mensual. Sin cotización no se puede crear ninguno.
- La cotización se lee de la página del BROU al arrancar el backend y cada media hora. No se puede cambiar a mano. El BROU no tiene una API: si no responde, o cambia el diseño de esa página, queda la última y el log lo avisa. El Panel muestra de cuándo es.
- Una venta, un consumo, una pérdida o una transferencia solo ofrecen los productos con stock en el almacén elegido, los almacenes que tienen los productos elegidos, y hasta la cantidad que queda. Una entrada y un ajuste ofrecen todo.
- Los números se escriben con coma. Un punto separa miles si le siguen tres cifras (1.500 es mil quinientos); si no, también vale como decimal (99.50).
- Cambiar una fórmula recalcula los precios de venta de todos los artículos, salvo los puestos a mano. Los que quedaron viejos por cambios de fórmula anteriores a esta versión cuentan como puestos a mano: hay que corregirlos una vez.
- El proveedor de una entrada tiene que ser uno de los asociados al artículo.
- Las fotos que ningún artículo usa se borran solas a las 3:30, a partir de los 7 días de subidas.
- Cada movimiento guarda el nombre y el email de quien lo registró. Quedan aunque después se borre ese usuario; los anteriores a este cambio no los tienen.
- Cada venta guarda el precio del artículo en ese momento, según se pagó en efectivo o con tarjeta, y la forma de pago (las anteriores a la migración V10 no la tienen). Informes valoriza las ventas anteriores a este cambio con el precio actual.

### 1.3 Tiempo real

- Al registrar un movimiento, cambiar un artículo o las fórmulas, o actualizarse el dólar, el backend avisa por WebSocket (`/ws`, tema `/topic/stock`) y todas las pantallas abiertas recargan stock, movimientos, artículos, Panel, precios e Informes. El Panel resalta cada valor que cambia. Los cambios de catálogos no se avisan.
- El aviso no lleva datos: cada dispositivo los vuelve a pedir a la API con su propia sesión.
- Conectarse pide un token válido, y los clientes solo escuchan: no pueden mandar avisos.
- Si se corta la conexión, vuelve sola a los pocos segundos y se pone al día.
- Funciona con una sola instancia del backend. Con más de una haría falta un broker externo.

### 1.4 Usuarios y seguridad

- Todo pide sesión, menos ingresar, verificar el token, recuperar la contraseña y crear el primer usuario.
- El primer usuario, si no hay ninguno: en `dev` se crea al arrancar con `ADMIN_EMAIL`/`ADMIN_PASSWORD`; en `prod` se carga desde el frontend y se crea al confirmar el email. Hace falta abrir un enlace con un código que el backend imprime en sus logs al arrancar, así que solo lo puede hacer quien tiene acceso al servidor.
- Hay dos tipos de usuario: **administrador** y **personal**. Solo los administradores pueden invitar, editar y borrar a otros usuarios, o desconectar su Google. Todo lo demás es igual para los dos, y el personal ve la lista sin poder cambiarla. El primer usuario es administrador, y los que ya existían antes de la migración V13 también. Para crear un usuario, o cambiar el email o el tipo de otro, el administrador confirma con su propia contraseña (o con Google, si no tiene). Al cambiarle el email a alguien, se avisa a la dirección anterior. Nadie se puede borrar a sí mismo ni dejar de ser administrador por su cuenta, así siempre queda al menos uno.
- El login responde lo mismo si el email no existe o si la contraseña está mal. Después de 10 intentos con un email desde una misma IP, los de esa IP se bloquean 15 minutos.
- **Contraseñas:** siguen la guía de Estados Unidos ([NIST SP 800-63B, revisión 4](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/)):
  - Al menos 15 caracteres, que es lo que pide cuando no hay un segundo factor. Valen espacios, acentos y emojis. No se exigen mayúsculas, números ni símbolos, ni cambiarla cada tanto: la guía lo prohíbe.
  - No pueden ser de las más usadas (`contrasenas-comunes.txt`), ni el nombre o el email de la persona, ni el nombre del local, aunque se les agreguen números.
  - Después de 100 intentos fallidos seguidos, esa contraseña deja de servir y hay que elegir otra desde "¿Olvidó su contraseña?". También cuentan los de la contraseña actual en Ajustes.
  - Se guardan con Argon2id. Las que ya existían siguen sirviendo, y `ADMIN_PASSWORD` (solo en `dev`) no se revisa.
- nginx acepta 30 envíos por minuto por IP en `/api/v1/auth/`, con hasta 10 seguidos, y agrega cabeceras de seguridad, entre ellas CSP. Todo el local sale por la misma IP. Si se suma otro servicio externo a la página, hay que agregarlo a la CSP.
- Al cambiar la contraseña o el email se cierran las demás sesiones de ese usuario. En Ajustes, los dos cambios piden la contraseña actual, o confirmar con Google a quien no tiene contraseña.
- **Google:** se puede conectar cualquier cuenta, aunque el email sea otro, pero cada una sirve para un solo usuario. Para conectar o desconectar se pide la contraseña. Con una cuenta sin conectar no se puede entrar.
- **Usuarios sin contraseña:** quien acepta la invitación con Google no tiene una. Puede crearla en Ajustes, y hasta entonces no puede desconectar Google. Si pierde esa cuenta, o se la desconectan desde Personal, entra con "¿Olvidó su contraseña?". El primer usuario siempre se crea con contraseña.
- Desde Personal se puede desconectar el Google de otro usuario. Conectar o desconectar cierra las demás sesiones de ese usuario.
- La sesión dura 10 horas (`JWT_EXPIRATION_TIME`) y se guarda en `localStorage`. No hay refresh token: solo se entrega uno nuevo al ingresar, al cambiar la contraseña o al conectar o desconectar Google. Cerrar sesión lo borra del navegador, pero el token sirve hasta que vence.

### 1.5 Correos

- **Primer usuario (`prod`):** el enlace vence a las 24 horas y se puede pedir uno por minuto; solo sirve el último. Los datos esperan en memoria: si el backend se reinicia antes de confirmar, hay que cargarlos de nuevo. Sin el envío de correos configurado no se puede crear.
- **Invitación:** el usuario nuevo elige su contraseña, o entra con cualquier cuenta de Google, desde un enlace que vence a las 72 horas. Si el correo no sale, el usuario no se crea.
- **Recuperar contraseña:** el enlace vence a los 30 minutos y se puede pedir uno por minuto.
- **Cambio de email (Ajustes):** no se aplica hasta confirmarlo desde el enlace enviado a la dirección nueva, que vence a las 24 horas. A la anterior llega otro enlace que cancela el cambio durante 7 días, aunque ya esté confirmado. Desde Ajustes también se cancela mientras está pendiente. Sin el envío de correos configurado, el email solo se cambia desde Personal, donde se aplica en el momento y el aviso a la dirección anterior no sale.
- Los enlaces sirven una sola vez. Al abrir uno vencido o usado, la página lo avisa.
- Los diseños se cambian en `backend/src/main/resources/correos/` (ver el README).

---

## 2. Urgente, antes de subirlo al servidor

1. **Perfil `prod`.** Es el que viene en `.env.example`. Comprobar que el `.env` del servidor no diga `COMPOSE_PROFILES=dev`, que habilita Swagger y la consola de la base (`/h2-console`).
2. **`VITE_API_URL` vacía.** Descomentar `VITE_API_URL=` en el `.env` del servidor. Si no, el navegador de cada usuario busca el backend en su propia computadora y la app no funciona.
3. **Contraseña de la base.** `DB_PASSWORD` es obligatoria y ya no tiene un valor por defecto: elegir una larga antes del primer arranque. Cambiarla después en `.env` no la cambia en la base.
4. **Claves JWT.** Si `keys/` no tiene las claves, se generan unas temporales: en cada reinicio se cierran todas las sesiones y dejan de servir los enlaces de los correos. No se suben al repo: hay que crearlas en el servidor. Que solo las lean su dueño y el contenedor (usuario 1001): `sudo chgrp 1001 keys/private_jwt.pem && chmod 640 keys/private_jwt.pem`. El `.env`, con `chmod 600`.
5. **HTTPS antes de invitar gente.** Con un dominio en `WEB_URL`, los enlaces de los correos salen con `https://`.

---

## 3. Problemas conocidos

### 3.1 Stock e informes

- **Bases de desarrollo anteriores a Flyway:** se toman como si ya estuvieran en la V1. Si una es muy vieja y el backend no arranca (`Schema validation`), hay que borrarla y empezar de nuevo: `docker compose down` y `sudo rm -rf data`, solo en desarrollo.
- **El cierre mensual usa el stock de hoy**, así que solo se puede generar el del mes actual. Hay que hacerlo el último día del mes: si se pasa, ese mes queda sin cierre. Se puede programar para que se haga solo a las 23:50 (hora de Uruguay) del día elegido; **si esa noche el backend está apagado, no se hace** y no se recupera después. Un cierre ya hecho en ese mes no se reemplaza.
- **Los días son los de Uruguay.** Las fechas se guardan con su zona horaria e Informes corta el día a la medianoche de `America/Montevideo`, sin importar la zona del servidor. Las fechas que proponen Informes y Cierre mensual salen del reloj de cada dispositivo.
- **Un artículo con varias categorías se cuenta en cada una**, así que la suma por categoría puede dar más que el total.
- **Rendimiento.** Movimientos se pide a la API de a 50, a medida que se baja por la lista. Las demás listas también se muestran de a 50, pero se descargan enteras: las usan la búsqueda, los desplegables y las planillas. Informes lee todas las líneas de la base para cualquier rango de fechas: con pocos datos no se nota, con el uso se va a poner lento.

### 3.2 Usuarios y seguridad

- Alguien que conozca el email de otro puede bloquearle la contraseña con 100 intentos fallidos seguidos, hasta que elija otra por correo. Las sesiones abiertas y el ingreso con Google siguen andando.
- El conteo de los 15 minutos está en memoria (el de los 100 se guarda en la base): se reinicia con el backend y no se comparte entre varias instancias.
- **Un administrador puede entrar con la cuenta de otro:** le cambia el email desde Personal, confirmando con su contraseña, y pide una nueva. A la dirección anterior le llega un aviso. La contraseña de otro no se puede cambiar directamente.
- **Dependencias.** Revisadas con OSV el 2026-12-30, backend y frontend. Solo aparece `jjwt-impl` 0.13.0 (CVE-2026-142242, todavía sin versión corregida): afecta a tokens cifrados, que el sistema no usa. Actualizarla cuando salga.
- **Imágenes de artículos desde otra web.** El navegador de cada usuario las pide a ese sitio, que ve su IP. Las fotos subidas no tienen ese problema.
- Quien no tiene contraseña confirma los cambios de Ajustes con Google. Si dejó la sesión abierta en una PC compartida con su Google también abierto, otra persona podría hacerlos.
- Si le roban a alguien su cuenta de Google y su email del sistema es ese mismo Gmail, desconectar Google no alcanza: podrían pedir una contraseña nueva por correo. Hay que cambiar también el email, desde Ajustes o desde Personal.

### 3.3 Correos

- En las pruebas con `localhost`, Gmail los mandó a spam. Volver a probar con el dominio y HTTPS. Si sigue pasando, enviar desde el dominio propio con SPF, DKIM y DMARC.
- Una cuenta común de Gmail permite unos 500 correos por día **(verificar)**.
- Si se cambia la contraseña de la cuenta de Gmail, la de aplicación deja de servir y hay que generar otra.

### 3.4 Repo y tests

- **Versión.** El backend (`pom.xml`) y el frontend (`package.json`) dicen `0.9.2`, previa a la primera entrega. El número se ve en Ajustes y sale de `package.json`. Al entregar, pasarlos a `1.0.0` y marcar el commit con el tag `v1.0.0`.
- Hay 87 tests del backend (`./mvnw test`): movimientos, concurrencia de stock, tiempo real, Panel, Informes, fórmulas, fotos, seguridad, usuarios y correos. Del cierre mensual solo se prueba la lista, el cierre programado y que no se cierre otro mes.
- Hay 37 tests del frontend (`npm test`): el cálculo de las fórmulas, los números con coma, los teléfonos, registrar una entrada y una venta, el stock que ofrece cada movimiento, los precios de un artículo, los contactos de un proveedor, Panel e Informe. El resto de las pantallas no tiene.
- Los tests necesitan PostgreSQL en `localhost:5432` con una base `stock_test`, que se borra en cada corrida, y algunos usan la base del `.env`. Testcontainers está en el `pom.xml` pero no se usa; serviría para que corran solos, también en CI.
- Panel e Informes tienen la lógica en el controlador; el resto del backend usa servicios.

---

## 4. Stack del documento vs. el repo

| Capa | Documento | Repo hoy | Falta |
|---|---|---|---|
| Frontend | React + TS + Vite, React Router, Material UI, TanStack Query | ✅ | |
| Backend | Spring Boot, Web, Security, Data JPA, Validation | ✅ | |
| Tiempo real | — (pendiente en el doc) | ✅ WebSocket (STOMP) en `/ws` | |
| Migraciones | **Flyway** con SQL versionado | ✅ `db/migration`; Hibernate solo valida | |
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
- **Logs de Docker.** Rotan solos (driver `local`): hasta 100 MB por contenedor.
- **Memoria.** Con 6 GB entran PostgreSQL, el backend y el frontend. Conviene poner límites de memoria por contenedor para que ninguno se lleve todo.
- **Claves JWT.** Respaldarlas fuera de la VM. Mejor todavía si en producción el backend se niega a arrancar sin ellas.
- **Healthcheck y monitoreo.** El backend no tiene `spring-boot-starter-actuator` ni healthcheck en compose, así que `docker compose up --wait` no espera a que esté listo y nada avisa si se cae.

### 5.2 PostgreSQL en la VM

- **Backups fuera de la VM.** Tarea diaria (cron o un contenedor) de `pg_dump` hacia Oracle Object Storage (20 GB gratis). Probar la restauración al menos una vez. Sin esto, la recuperación de la VM o un disco roto se llevan todo.
- **Los datos viven en la carpeta `data/`** del proyecto, fuera de git. `docker compose down -v` no la borra, pero borrar o volver a clonar el proyecto sí (también `git clean -fdx`). No copiarla con la base prendida: para los backups, `pg_dump`.
- **Actualizaciones de versión mayor.** PostgreSQL no abre los datos de una versión mayor anterior: pasar de la 19 a la 20 requiere `pg_dump`/restore o `pg_upgrade`. Mantener fija la versión en la imagen (`postgres:19`, nunca `latest`). Las imágenes están fijadas por su digest: Dependabot propone las actualizaciones, y sin aceptarlas no llegan los parches.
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
- **Versiones:** empezar a mano: subir el número, crear el tag en git y, en el servidor, `git checkout` de ese tag y `docker compose up -d --build`. Cuando esté este deploy, subir el tag (`v1.1.0`) puede construir las imágenes con ese número (`:1.1.0`). Así, actualizar o volver atrás es solo cambiar el número en el servidor, sin compilar nada.
- Volver a una versión anterior no deshace los cambios de tablas de la base: hacer un backup antes de cada actualización.

---

## 6. Preguntas pendientes

### 6.1 Entornos
1. ¿Hay un entorno de pruebas/staging o solo `dev` local y producción?
2. ¿En qué región de Oracle? ¿São Paulo?

### 6.2 Acceso y seguridad
1. ~~¿Hace falta registrar *quién* hizo cada movimiento?~~ Sí, ya se guarda.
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
2. Hoy el repo es **público**, y este documento describe fallas de seguridad pendientes. ¿Se pasa a privado? (en ese caso la VM necesita un token para bajar las imágenes de GHCR)
3. ¿Quién tiene acceso SSH a la VM?
4. ¿Dónde vive el `.env` de producción y quién lo respalda? (contiene las contraseñas de la base y del correo)

### 6.6 WebSocket
1. ¿Alcanza con avisar los movimientos, los artículos y los precios, o también los cambios de catálogos?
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
| ¿Dónde se guardan las imágenes (`imagen_url`)? | En la base (tabla `imagen`), o es un enlace externo |
| ¿Quién genera el PDF/CSV? | El navegador |
| ¿En qué moneda están los precios? | En pesos uruguayos (UYU), salvo los artículos marcados en dólares. Los movimientos, Informes y cierres están siempre en pesos. Las compras en dólares guardan además el costo en dólares y la cotización |

Sin definir:
1. ¿Se aprueba el MER del apartado 05 tal como quedó en el código?
2. ~~¿Puede haber compras en dólares y ventas en pesos?~~ La app ya lo permite: la moneda se elige en cada entrada.
3. ¿Qué zona horaria usan los informes y el cierre de mes?
4. ¿Quién carga las ventas online y cuándo: al momento o en tandas?
5. ¿Los pedidos de compra entran en esta etapa? Hoy no existen.
