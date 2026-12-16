import os
import certifi

# Ensure macOS Python 3.12 + aiohttp uses certifi CA bundle when SSL_CERT_FILE is unset
os.environ.setdefault("SSL_CERT_FILE", certifi.where())

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.ai_routes import router as ai_router
from app.api.health import router as health_router
from app.config import get_settings


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="DealMind AI Service",
        version="0.2.0",
        description="Deal Intelligence Agent powered by Hindsight Persistent Memory and OpenRouter",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(health_router)
    app.include_router(ai_router)
    return app


app = create_app()
