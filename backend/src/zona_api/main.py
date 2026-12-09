from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

from zona_api.core.config import get_settings
from zona_api.features.assistant.router import router as assistant_router
from zona_api.features.auth.router import router as auth_router
from zona_api.features.health.router import router as health_router
from zona_api.features.inventory.router import router as inventory_router
from zona_api.features.purchases.router import router as purchases_router
from zona_api.features.sales.router import router as sales_router
from zona_api.features.cash.router import router as cash_router
from zona_api.features.returns.router import router as returns_router
from zona_api.features.finance.router import router as finance_router
from zona_api.features.reports.router import router as reports_router
from zona_api.features.suppliers.router import router as suppliers_router
from zona_api.features.users.router import router as users_router

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="API central del sistema de escritorio Zona Fashion.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(health_router, prefix=settings.api_v1_prefix, tags=["Salud"])
app.include_router(auth_router, prefix=f"{settings.api_v1_prefix}/auth", tags=["Autenticación"])
app.include_router(users_router, prefix=f"{settings.api_v1_prefix}/users", tags=["Usuarios"])
app.include_router(
    inventory_router,
    prefix=f"{settings.api_v1_prefix}/inventory",
    tags=["Inventario"],
)
app.include_router(
    suppliers_router,
    prefix=f"{settings.api_v1_prefix}/suppliers",
    tags=["Proveedores"],
)
app.include_router(
    purchases_router,
    prefix=f"{settings.api_v1_prefix}/purchases",
    tags=["Compras y cuentas por pagar"],
)
app.include_router(
    sales_router,
    prefix=f"{settings.api_v1_prefix}/sales",
    tags=["Ventas"],
)
app.include_router(
    cash_router,
    prefix=f"{settings.api_v1_prefix}/cash",
    tags=["Control de caja"],
)
app.include_router(
    returns_router,
    prefix=f"{settings.api_v1_prefix}/returns",
    tags=["Devoluciones"],
)
app.include_router(
    finance_router,
    prefix=f"{settings.api_v1_prefix}/finance",
    tags=["Finanzas"],
)
app.include_router(
    reports_router,
    prefix=f"{settings.api_v1_prefix}/reports",
    tags=["Reportes"],
)
app.include_router(
    assistant_router,
    prefix=f"{settings.api_v1_prefix}/assistant",
    tags=["Asistente IA"],
)


@app.get("/", tags=["Información"])
def root() -> dict[str, str]:
    return {"application": "Zona Fashion API", "status": "running", "docs": "/docs"}


if __name__ == "__main__":
    uvicorn.run(
        "zona_api.main:app",
        host=settings.api_host,
        port=settings.api_port,
        reload=False,
    )
