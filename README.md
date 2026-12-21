# Cerrajeria

## Perfiles

| Perfil | Cómo activarlo | Notas |
|---|---|---|
| `dev` | por defecto | `ddl-auto=update`, SQL en consola, Swagger activo |
| `prod` | `SPRING_PROFILES_ACTIVE=prod` | `ddl-auto=validate`, sin Swagger, credenciales de BD obligatorias |

## Documentación de la API (Swagger)

Solo en el perfil `dev`:

- Swagger UI: http://localhost:8080/swagger-ui.html
- OpenAPI JSON: http://localhost:8080/v3/api-docs

## Endpoints

Base: `/api/v1`

### Auth — `/api/v1/auth`

| Método | Ruta | Body | Respuesta |
|---|---|---|---|
| POST | `/login` | `{ "email", "password" }` | `200` `LoginResponse` |
| POST | `/register` | `{ "name", "email", "password" }` | `200` `LoginResponse` |
| GET | `/verify` | — (header `Authorization: Bearer <token>`) | `200` `TokenResponse` |

### Usuarios — `/api/v1/user`

| Método | Ruta | Body | Respuesta |
|---|---|---|---|
| POST | `/create` | `{ "name", "email", "password" }` | `201` `UserResponse` |
| PUT | `/{publicId}` | `{ "name", "email", "password" }` | `200` `UserResponse` |
| DELETE | `/{publicId}` | — | `204` |

`publicId` es un UUID.
