from contextlib import asynccontextmanager

from fastapi import FastAPI
from sqlalchemy import text

from app.api import analyses, plots
from app.core.config import settings
from app.core.database import engine
from app.models.models import Base


@asynccontextmanager
async def lifespan(app: FastAPI):
    with engine.begin() as conn:
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS postgis"))
    Base.metadata.create_all(engine)
    yield


app = FastAPI(title=settings.app_name, version="0.2.0", lifespan=lifespan)
app.include_router(plots.router)
app.include_router(analyses.router)


@app.get("/health")
def health():
    return {"status": "ok", "service": settings.app_name}
