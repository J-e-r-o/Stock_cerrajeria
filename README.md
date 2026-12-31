# Cerrajeria

## Estructura

| Carpeta | Qué es |
|---|---|
| `backend/` | API Spring Boot (Java 25) |
| `frontend/` | React + TypeScript (Vite) |
| raíz | `docker-compose.yml`, `.env.example`, `keys/` (claves JWT) |

## Frontend

```sh
cd frontend
npm install
npm run dev      # http://localhost:5173
npm run build    # genera frontend/dist/
npm test         # tests del frontend
```

El frontend llama a la API con rutas relativas (`/api/v1/...`). En desarrollo, Vite las reenvía al backend en `http://localhost:8080` (hay que tenerlo levantado, por ejemplo con `docker compose up -d app`); en producción lo hace nginx.

Con `docker compose` sin nginx (frontend en el puerto 3000), la imagen se construye con `VITE_API_URL=http://localhost:<SERVER_PORT>` y el navegador llama directo al backend. Para producción detrás de nginx, la imagen se construye con `VITE_API_URL` vacía (`VITE_API_URL=`).

Stack: React Router, Material UI y TanStack Query. El diseño sigue a [cerrajeriaps.com](https://cerrajeriaps.com/): azul `#295073`, títulos en Oswald, texto en Figtree y esquinas rectas (`frontend/src/theme.ts`).

### Despliegue

Con Docker se levanta todo junto (base de datos, backend y frontend):

```sh
cp .env.example .env   # obligatorio: completar DB_PASSWORD, y MAIL_USERNAME y MAIL_PASSWORD (para desarrollar: COMPOSE_PROFILES=dev, ADMIN_EMAIL y ADMIN_PASSWORD)
chmod 600 .env
docker compose up -d --build
```

Solo el backend (con su base de datos, sin el frontend):

```sh
docker compose up -d --build app        # en prod: app-prod
```

| Servicio | URL | Qué hace |
|---|---|---|
| `web` | http://localhost:3000 (`WEB_PORT`) | Frontend: `frontend/dist/` servido con [`serve`](https://github.com/vercel/serve) |
| `app` | http://localhost:8080 (`SERVER_PORT`) | API Spring Boot |
| `db` | `localhost:5432` (`DB_PORT`) | PostgreSQL 19 |

Los datos de PostgreSQL se guardan en `data/`, en la raíz del proyecto (fuera de git). Antes estaban en el volumen `cerrajeria_pgdata`; para traerlos, con `data/` todavía sin crear:

```sh
docker compose down
docker run --rm -v cerrajeria_pgdata:/de:ro -v "$PWD/data":/a postgres:19 cp -a /de/. /a/
docker compose up -d
```

Con el perfil `prod`, `ADMIN_*` no se usa: mientras no haya usuarios, el primero se crea desde un enlace que imprime el backend al arrancar. Ahí se cargan nombre, email y contraseña, y el usuario se crea recién al confirmar desde el enlace que llega a ese email. El enlace usa `WEB_URL` y cambia en cada arranque: `docker compose --profile prod logs app-prod | grep Enlace`.

Los puertos se cambian en `.env` (`WEB_PORT` y `SERVER_PORT`).

Los dos puertos solo se abren en la misma máquina (`127.0.0.1`). En un servidor se entra por nginx, con `VITE_API_URL=` (vacía) y `COMPOSE_PROFILES=prod` en `.env`.

Sin nginx, el frontend llama al backend directamente en su puerto, así que pasa por CORS. Desde `localhost` ya está permitido.

No hay pipeline de CI/CD: el despliegue es correr `docker compose` en el servidor.

### Datos de prueba

`./datos-prueba.sh` carga artículos, almacenes, proveedores y movimientos de los últimos meses, con códigos que empiezan con `PRU-`. Pide el backend levantado y usa `ADMIN_EMAIL` y `ADMIN_PASSWORD` de `.env`. No usarlo en producción: los movimientos no se pueden borrar desde la app.

### nginx en el servidor

`nginx/cerrajeria.conf` es el reverse proxy para poner delante de `docker compose`, con todo bajo un mismo dominio:

| Ruta | Va a |
|---|---|
| `/api/` | backend (`127.0.0.1:8080`). En `/api/v1/auth/`, con un límite de envíos por IP |
| `/ws` | backend, con WebSocket (STOMP): avisa los cambios de stock, artículos y precios |
| todo lo demás | frontend (`127.0.0.1:3000`) |

1. Copiar `nginx/cerrajeria.conf` a `/etc/nginx/conf.d/` y cambiar `server_name` por el dominio.
2. Si se cambian `WEB_PORT` o `SERVER_PORT` en `.env`, cambiar también los `upstream` del archivo.
3. `sudo nginx -t && sudo systemctl reload nginx`
4. HTTPS: `sudo certbot --nginx -d <dominio>` agrega el certificado a este mismo archivo.

Al estar en el mismo dominio, el frontend puede llamar a la API con rutas relativas (`/api/v1/...`). `WEB_URL` va con el dominio sin puerto (por ejemplo `cerrajeria.com`).

## Correos

El sistema manda la confirmación del primer usuario (perfil `prod`), la invitación a un usuario nuevo (para que elija su contraseña o entre con Google), la recuperación de contraseña y, al cambiar el email en Ajustes, uno a la dirección nueva para confirmarlo y otro a la anterior para poder cancelarlo. Se configuran en `.env`:

| Variable | Valor |
|---|---|
| `MAIL_USERNAME` | Cuenta de Gmail que envía |
| `MAIL_PASSWORD` | [Contraseña de aplicación](https://myaccount.google.com/apppasswords) de esa cuenta, sin espacios |

Los enlaces usan `WEB_URL`: `localhost` lleva a `http://localhost:<WEB_PORT>`, un host con puerto (`192.168.0.10:3000`) va con `http://` y un dominio solo (`cerrajeria.com`) va con `https://`.

Los diseños están en `backend/src/main/resources/correos/`:

| Archivo | Qué es |
|---|---|
| `estilos.css` | Colores, letras y espacios de todos los correos |
| `base.html` | Estructura común: encabezado con logo y pie |
| `confirmar-cuenta.html`, `invitacion.html`, `recuperar.html`, `confirmar-email.html`, `cancelar-email.html`, `email-cambiado.html` | Texto de cada correo; la primera línea es el asunto |
| `logo.png` | Logo del encabezado |

Se pueden usar `{{nombre}}`, `{{email}}`, `{{emailNuevo}}` (solo en los de cambio de email), `{{enlace}}` y `{{vencimiento}}`. Los cambios se aplican al reconstruir (`docker compose up -d --build`, con `--profile prod` si corresponde).

## Ingresar con Google

Es opcional. Un usuario nuevo puede aceptar la invitación con Google, sin elegir contraseña. Los demás conectan su cuenta desde Ajustes y después entran con Google o con su contraseña. Para activarlo hace falta un ID de cliente, que es gratis:

1. Entrar a [Google Cloud Console](https://console.cloud.google.com/) y crear un proyecto.
2. En **Google Auth Platform**, completar el nombre de la app y el email de contacto, con público **Externo**.
3. En **Clientes**, crear uno de tipo **Aplicación web**.
4. En **Orígenes autorizados de JavaScript**, agregar `http://localhost` y `http://localhost:3000` (el puerto de `WEB_PORT`) para probar, y `https://<dominio>` para el servidor. No hace falta ninguna URI de redireccionamiento. Google no acepta una IP ni `http://` fuera de `localhost`.
5. Copiar el ID de cliente (termina en `.apps.googleusercontent.com`) en `GOOGLE_CLIENT_ID` del `.env` y correr `docker compose up -d --build`. El secreto de cliente no se usa.
6. En **Público**, publicar la app. Mientras esté en modo de prueba, puede que solo entren las cuentas cargadas como usuarios de prueba.

Si `GOOGLE_CLIENT_ID` está vacío, la opción no aparece.

## Perfiles

| Perfil | Cómo activarlo | Notas |
|---|---|---|
| `dev` | `COMPOSE_PROFILES=dev` en `.env`; sin Docker, `./mvnw spring-boot:run`, o `SPRING_PROFILES_ACTIVE=dev` en el IDE | SQL en consola, Swagger activo |
| `prod` | por defecto (`COMPOSE_PROFILES=prod` en `.env.example`), o `docker compose --profile prod up --build` | Sin Swagger, credenciales de BD obligatorias, el primer usuario se crea desde el frontend |

## Cambios en la base de datos

Las tablas las crea y las cambia Flyway al arrancar el backend, en todos los perfiles; Hibernate solo comprueba que coincidan con las entidades. Para cambiar una entidad hay que agregar un archivo en `backend/src/main/resources/db/migration/` con el número siguiente (`V7__que_cambia.sql`). Los que ya se aplicaron no se tocan: el backend no arrancaría.

Una base de desarrollo creada antes de Flyway se conserva. `JPA_DDL_AUTO` ya no se usa: se puede sacar del `.env`.

## Documentación de la API (Swagger)

Solo en el perfil `dev`:

- Swagger UI: http://localhost:8080/swagger-ui.html
- OpenAPI JSON: http://localhost:8080/v3/api-docs

## Consola de la base de datos

Solo en el perfil `dev`: http://localhost:8080/h2-console (la consola web de H2, conectada a PostgreSQL por JDBC). En `prod` está desactivada y responde `401`.

El formulario ya aparece con la conexión a PostgreSQL del backend; solo hay que escribir la contraseña (`DB_PASSWORD`).

| Campo | Valor |
|---|---|
| Driver Class | `org.postgresql.Driver` |
| JDBC URL | `jdbc:postgresql://db:5432/backend` con `docker compose`; `jdbc:postgresql://localhost:5432/backend` si el backend corre fuera de Docker |
| User Name / Password | `DB_USERNAME` / `DB_PASSWORD` (los de `.env`) |

