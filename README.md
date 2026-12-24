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
```

El frontend llama a la API con rutas relativas (`/api/v1/...`). En desarrollo, Vite las reenvía al backend en `http://localhost:8080` (hay que tenerlo levantado, por ejemplo con `docker compose up -d app`); en producción lo hace nginx.

Con `docker compose` sin nginx (frontend en el puerto 3000), la imagen se construye con `VITE_API_URL=http://localhost:<SERVER_PORT>` y el navegador llama directo al backend. Para producción detrás de nginx, la imagen se construye con `VITE_API_URL` vacía (`VITE_API_URL=`).

Stack: React Router, Material UI y TanStack Query. El diseño sigue a [cerrajeriaps.com](https://cerrajeriaps.com/): azul `#295073`, títulos en Oswald, texto en Figtree y esquinas rectas (`frontend/src/theme.ts`).

### Despliegue

Con Docker se levanta todo junto (base de datos, backend y frontend):

```sh
cp .env.example .env   # opcional: todo tiene valores por defecto
docker compose up -d --build
```

Solo el backend (con su base de datos, sin el frontend):

```sh
docker compose up -d --build app
```

| Servicio | URL | Qué hace |
|---|---|---|
| `web` | http://localhost:3000 (`WEB_PORT`) | Frontend: `frontend/dist/` servido con [`serve`](https://github.com/vercel/serve) |
| `app` | http://localhost:8080 (`SERVER_PORT`) | API Spring Boot |
| `db` | `localhost:5432` | PostgreSQL 19 |

Los puertos se cambian en `.env` (`WEB_PORT` y `SERVER_PORT`).

El frontend llama al backend directamente en su puerto, así que pasa por CORS. Desde `localhost` ya está permitido. En un servidor, poner en `WEB_URL` el host del frontend tal como lo ve el navegador, sin `http://`/`https://` y con el puerto si no es 80/443 (por ejemplo `cerrajeria.com:3000`).

No hay pipeline de CI/CD: el despliegue es correr `docker compose` en el servidor.

### nginx en el servidor

`nginx/cerrajeria.conf` es el reverse proxy para poner delante de `docker compose`, con todo bajo un mismo dominio:

| Ruta | Va a |
|---|---|
| `/api/` | backend (`127.0.0.1:8080`) |
| `/ws` | backend, con WebSocket (STOMP) |
| todo lo demás | frontend (`127.0.0.1:3000`) |

1. Copiar `nginx/cerrajeria.conf` a `/etc/nginx/conf.d/` y cambiar `server_name` por el dominio.
2. Si se cambian `WEB_PORT` o `SERVER_PORT` en `.env`, cambiar también los `upstream` del archivo.
3. `sudo nginx -t && sudo systemctl reload nginx`
4. HTTPS: `sudo certbot --nginx -d <dominio>` agrega el certificado a este mismo archivo.

Al estar en el mismo dominio, el frontend puede llamar a la API con rutas relativas (`/api/v1/...`). `WEB_URL` va con el dominio sin puerto (por ejemplo `cerrajeria.com`).

## Perfiles

| Perfil | Cómo activarlo | Notas |
|---|---|---|
| `dev` | por defecto | `ddl-auto=update`, SQL en consola, Swagger activo, crea un usuario de prueba al arrancar |
| `prod` | `SPRING_PROFILES_ACTIVE=prod` | `ddl-auto=validate`, sin Swagger, credenciales de BD obligatorias |

Primer usuario: si la tabla de usuarios está vacía, el backend crea uno al arrancar con `ADMIN_NAME`, `ADMIN_EMAIL` y `ADMIN_PASSWORD` del `.env`. En `dev`, si no están definidas, es `demo@example.com` / `Demo1234!`. En `prod` no tienen valor por defecto: hay que definirlas para el primer arranque (con una contraseña fuerte) y después se pueden quitar.

## Documentación de la API (Swagger)

Solo en el perfil `dev`:

- Swagger UI: http://localhost:8080/swagger-ui.html
- OpenAPI JSON: http://localhost:8080/v3/api-docs

## Consola de la base de datos

Solo en el perfil `dev`: http://localhost:8080/h2-console (la consola web de H2, conectada a PostgreSQL por JDBC). En `prod` está desactivada y responde `401`.

| Campo | Valor |
|---|---|
| Driver Class | `org.postgresql.Driver` |
| JDBC URL | `jdbc:postgresql://db:5432/backend` con `docker compose`; `jdbc:postgresql://localhost:5432/backend` si el backend corre fuera de Docker |
| User Name / Password | `DB_USERNAME` / `DB_PASSWORD` (por defecto `postgres` / `postgres`) |

PostgreSQL se publica solo en `127.0.0.1:5432`: se puede usar desde la misma máquina (backend con `mvn`, DBeaver, IntelliJ) pero no desde otras.

## Endpoints

Base: `/api/v1`

Solo `/auth/login` y `/auth/verify` son públicos; el resto necesita el header `Authorization: Bearer <token>` y sin él responde `401`. Los usuarios los crea un usuario logueado con `POST /user/create`.

### Auth — `/api/v1/auth`

| Método | Ruta | Body | Respuesta |
|---|---|---|---|
| POST | `/login` | `{ "email", "password" }` | `200` `LoginResponse` |
| GET | `/verify` | — (header `Authorization: Bearer <token>`) | `200` `TokenResponse` (`verified: false` si falta o no es válido) |

### Usuarios — `/api/v1/user`

| Método | Ruta | Body | Respuesta |
|---|---|---|---|
| POST | `/create` | `{ "name", "email", "password" }` | `201` `UserResponse` |
| PUT | `/{publicId}` | `{ "name", "email", "password" }` | `200` `UserResponse` |
| DELETE | `/{publicId}` | — | `204` |

`publicId` es un UUID.
