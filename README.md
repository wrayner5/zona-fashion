# Zona Fashion — Sistema de Inventario y Ventas

Zona Fashion es una aplicación de escritorio desarrollada a la medida para la gestión integral de inventario, punto de venta, control de caja y cuentas por pagar a proveedores de la tienda de moda femenina **Zona Fashion** (Pitalito, Huila).

El sistema opera de manera **100% local** sin necesidad de conexión a internet e incorpora un asistente virtual con Inteligencia Artificial local (**Ollama**) para guiar paso a paso a los usuarios en la operación diaria del programa.

## Tabla de Contenidos

- [Características Principales](#características-principales)
- [Arquitectura y Tecnologías](#arquitectura-y-tecnologías)
- [Estructura del Proyecto](#estructura-del-proyecto)
- [Capturas del Sistema](#capturas-del-sistema)
- [Requisitos Previos](#requisitos-previos)
- [Instalación y Configuración](#instalación-y-configuración)
- [Roles y Permisos](#roles-y-permisos)
- [Equipo de Desarrollo](#equipo-de-desarrollo)
- [Licencia](#licencia)

## Características Principales

- **Autenticación y Control de Acceso por Roles:** Inicio de sesión con credenciales cifradas (`bcrypt`), diferenciando las vistas y permisos entre Administradora y Cajero.
- **Gestión de Inventario por Categorías:** Control CRUD de prendas clasificadas en Vestidos, Blusas, Jeans, Shorts y Pantalones en tela, identificación por referencia única, historial de movimientos y alertas visuales de stock bajo.
- **Punto de Venta Ágil:** Cobro rápido con descuento automático de existencias mediante transacciones atómicas en PostgreSQL, cálculo automático de cambio y soporte para múltiples medios de pago: Efectivo, Nequi, Llave, Bancolombia, Addi, Sistecrédito y Datáfono.
- **Control y Arqueo de Caja:** Apertura de turno con monto base inicial, registro de anulaciones o devoluciones con reintegro automático al inventario y cierre diario con cálculo de diferencias.
- **Proveedores y Cuentas por Pagar:** Directorio de proveedores con desactivación lógica (conservando historial contable), registro de obligaciones y abonos parciales con actualización automática de saldos.
- **Reportes Descargables:** Generación y exportación en formatos PDF y Excel de ventas diarias, estado crítico de inventario, ventas por cajero y cartera de proveedores.
- **Asistente Virtual IA sin Internet:** Chat integrado impulsado por Ollama que responde dudas operativas sobre el uso del software en menos de 3 segundos sin requerir conexión a la red.
- **Respaldo de Base de Datos:** Herramienta integrada para generar y restaurar copias de seguridad de PostgreSQL.

## Arquitectura y Tecnologías

El software sigue una arquitectura modular de escritorio dividida en cuatro capas principales:

- **Interfaz Gráfica (Frontend):** Electron + React + TypeScript (`Vite`), con pantallas responsivas de escritorio (Login, Dashboard, Inventario, POS, Caja, Proveedores, Reportes y Chat IA).
- **Lógica de Negocio (Backend):** Python (`FastAPI` / `SQLAlchemy` / `Alembic`), controladores, validación de reglas de negocio, seguridad y exportación de reportes (`ReportLab`, `OpenPyXL`).
- **Base de Datos:** PostgreSQL 17, persistencia relacional local con 8 tablas normalizadas e integridad referencial.
- **Inteligencia Artificial Local:** Ollama (`phi3` / `llama3.2`), servicio HTTP local (`localhost:11434`) entrenado mediante *system prompt* con el manual operativo del sistema.

## Estructura del Proyecto

```text
zona-fashion/
├── backend/
│   ├── migrations/
│   │   ├── versions/
│   │   ├── env.py
│   │   └── script.py.mako
│   ├── src/
│   │   └── zona_api/
│   │       ├── core/
│   │       ├── db/
│   │       ├── features/
│   │       ├── scripts/
│   │       ├── __init__.py
│   │       └── main.py
│   ├── .env.example
│   ├── README_INICIO.md
│   ├── alembic.ini
│   └── pyproject.toml
├── frontend/
│   ├── resources/
│   ├── src/
│   ├── .editorconfig
│   ├── .env.example
│   ├── .gitignore
│   ├── .npmrc
│   ├── .prettierignore
│   ├── .prettierrc.yaml
│   ├── README.md
│   ├── dev-app-update.yml
│   ├── electron-builder.yml
│   ├── electron.vite.config.ts
│   ├── eslint.config.mjs
│   ├── package-lock.json
│   ├── package.json
│   ├── tsconfig.json
│   ├── tsconfig.node.json
│   └── tsconfig.web.json
├── .gitignore
└── LICENSE.md
```

## Capturas del Sistema

- **Inicio de Sesión:**
  ![Inicio de Sesión](docs/inicio_sesion.jpeg)

- **Dashboard:**
  ![Dashboard](docs/dashboard.jpeg)

- **Punto de Venta:**
  ![Punto de Venta](docs/punto_de_venta.jpeg)

- **Gestión de Inventario:**
  ![Inventario](docs/inventario.jpeg)

## Requisitos Previos

Antes de instalar el proyecto en un entorno de desarrollo o en el equipo de la tienda, asegúrate de contar con:

- **Sistema Operativo:** Windows 10 o Windows 11 (64 bits).
- **Python:** Versión 3.10 o superior.
- **Node.js:** Versión 18 o superior (para compilar y ejecutar el frontend en Electron/React).
- **PostgreSQL:** Versión 15 o superior instalado y en ejecución local.
- **Ollama:** Instalado localmente con un modelo liviano descargado (ej. `ollama pull phi3` o `ollama pull llama3.2`).

## Instalación y Configuración

### 1. Clonar el repositorio

```bash
git clone https://github.com/wrayner5/zona-fashion.git
cd zona-fashion
```

### 2. Configurar la base de datos PostgreSQL

Crea una base de datos llamada `zona_fashion` en PostgreSQL:

```bash
psql -U postgres -c "CREATE DATABASE zona_fashion;"
```

### 3. Configurar el Backend (Python)

Ingresa a la carpeta `backend`, crea el entorno virtual, instala las dependencias, configura las variables de entorno y ejecuta las migraciones con Alembic:

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install .
copy .env.example .env
alembic upgrade head
cd ..
```

Edita el archivo `backend/.env` con tus credenciales locales de PostgreSQL (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`).

### 4. Configurar el Frontend (Electron + React)

```bash
cd frontend
npm install
npm run build
cd ..
```

### 5. Iniciar el Asistente IA Local (Ollama) y ejecutar la aplicación

Asegúrate de que el servicio de Ollama esté activo en segundo plano y ejecuta el backend y el frontend:

```bash
# Terminal 1: Modelo IA local
ollama run phi3

# Terminal 2: Backend API
cd backend
python src/zona_api/main.py

# Terminal 3: Interfaz de escritorio
cd frontend
npm run dev
```

## Roles y Permisos

![Roles y permisos](docs/roles.png)

## Equipo de Desarrollo

Proyecto formativo desarrollado dentro del programa **Tecnólogo en Análisis y Desarrollo de Software (Ficha 3410385)** — *Centro de Gestión y Desarrollo Sostenible Surcolombiano (SENA)*, bajo la metodología ágil **Scrum**.

- **Laura López Ortiz** — Diseño de interfaz y base de datos, Autenticación, Proveedores y Reportes.
- **Wrayner Castañeda** — Relación con el cliente, Módulo de Inventario y Punto de Venta (POS).
- **Xiomara Bustos** — Coordinación Scrum, Control de Caja, Devoluciones y Aseguramiento de Calidad (QA).
- **Instructor asesor:** Janier Ballesteros
- **Cliente:** Gina Collazos — *Tienda Zona Fashion (Pitalito, Huila)*

## Licencia

Este proyecto se distribuye bajo la licencia **MIT**. Consulta el archivo `LICENSE.md` para obtener más información.