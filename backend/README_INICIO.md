# Zona Fashion — backend inicial

Esta primera base conecta React/Electron con FastAPI y FastAPI con PostgreSQL. El cliente de escritorio **nunca** se conecta directamente a PostgreSQL.

## 1. Preparar entorno

Desde PowerShell:

```powershell
cd C:\Users\edins\ZonaFashion\backend
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -e .
Copy-Item .env.example .env
```

Abre `backend\.env` y reemplaza `CAMBIAR_PASSWORD` por la contraseña real del rol `zona_app`. Genera una clave para `SECRET_KEY` localmente:

```powershell
py -3.13 -c "import secrets; print(secrets.token_urlsafe(64))"
```

Copia el resultado en `SECRET_KEY`. No lo compartas ni lo subas a Git.

## 2. Crear el rol y la base de datos (solo una vez)

Primero entra a PostgreSQL como administrador:

```powershell
psql -U postgres -h 127.0.0.1 -p 5432 -d postgres
```

Comprueba si ya existen:

```sql
SELECT rolname FROM pg_roles WHERE rolname = 'zona_app';
SELECT datname FROM pg_database WHERE datname = 'zona_fashion_db';
```

Si NO existe el rol, créalo y asigna una contraseña segura cuando `\password` la solicite:

```sql
CREATE ROLE zona_app LOGIN;
\password zona_app
```

Si NO existe la base de datos:

```sql
CREATE DATABASE zona_fashion_db OWNER zona_app ENCODING 'UTF8';
```

Sal con `\q`. No uses el usuario `postgres` en el archivo `.env` de la aplicación.

## 3. Crear las tablas y el primer administrador

Con el entorno virtual activo, desde la carpeta `backend`:

```powershell
alembic upgrade head
python -m zona_api.scripts.create_admin
```

El asistente crea el primer Administrador y guarda la contraseña con Argon2id. No hay una contraseña predeterminada.

## 4. Iniciar la API

```powershell
uvicorn zona_api.main:app --reload --host 127.0.0.1 --port 8000
```

También puedes iniciar usando `API_HOST` y `API_PORT` definidos en `.env` con `python -m zona_api.main`. Para una futura instalación LAN, el servidor escuchará en la interfaz configurada en `API_HOST`; no lo cambies a `0.0.0.0` hasta configurar el firewall y la URL del cliente.

Prueba estas direcciones en el navegador:

- `http://127.0.0.1:8000/`
- `http://127.0.0.1:8000/docs`
- `http://127.0.0.1:8000/api/v1/health/ready`

El último endpoint debe responder `{"status":"ready","database":"connected"}`.

## 5. Permisos y seguridad ya incluidos

- Roles iniciales: `ADMIN` y `CASHIER`.
- Endpoint `POST /api/v1/auth/login` con usuario y contraseña en JSON.
- Endpoint `GET /api/v1/auth/me` protegido con token Bearer.
- Dependencia `require_roles(...)` para proteger futuras operaciones por rol en el backend.
- Hash de contraseñas con Argon2id y tokens JWT con vencimiento.
- Validación de usuario activo en cada solicitud autenticada.

Los permisos deben comprobarse siempre en FastAPI. Ocultar un botón en React no es una medida de seguridad suficiente.

## 6. Uso en una red local

En el computador servidor, cuando configuremos el despliegue LAN, se podrá iniciar FastAPI escuchando en `0.0.0.0` y permitir el puerto 8000 únicamente en la red local. Los computadores clientes apuntarán a la API del servidor. PostgreSQL permanecerá accesible solo para el backend, no para los clientes Electron. No abras el puerto 5432 a toda la LAN o Internet.
