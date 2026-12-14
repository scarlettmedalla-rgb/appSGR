# Integración API REST + JWT en Django (Servidor AWS `98.95.123.158`)

Esta carpeta contiene el módulo Django **`sgr_api/`** listo para copiarse al proyecto Django desplegado en AWS y conectar la app móvil SGR sin cambiar el portal web actual.

## 1. Instalar dependencias en el entorno virtual de AWS

```bash
pip install djangorestframework djangorestframework-simplejwt django-cors-headers
```

## 2. Copiar el módulo `sgr_api/` al proyecto Django

Copia la carpeta `backend-django-api/sgr_api/` dentro de la raíz de tu proyecto Django (al mismo nivel que `manage.py` o tus otras apps).

## 3. Configurar `settings.py`

Agrega en `INSTALLED_APPS`:

```python
INSTALLED_APPS = [
    # ... tus apps actuales ...
    "rest_framework",
    "rest_framework_simplejwt",
    "corsheaders",
    "sgr_api",
]
```

Agrega `CorsMiddleware` al inicio de `MIDDLEWARE` (antes de `CommonMiddleware`):

```python
MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    # ... resto de tus middlewares ...
]
```

Agrega al final de `settings.py`:

```python
from datetime import timedelta

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticated",
    ),
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(hours=8),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "ROTATE_REFRESH_TOKENS": True,
}

# Asegúrate de incluir la IP/dominio en ALLOWED_HOSTS
# ALLOWED_HOSTS = ["98.95.123.158", "localhost", "127.0.0.1"]
```

## 4. Registrar las rutas en el `urls.py` principal de Django

```python
from django.urls import include, path

urlpatterns = [
    # ... tus rutas web actuales (login en "/", "/recuperar-clave/", etc.) ...
    path("api/", include("sgr_api.urls")),
]
```

## 5. Conectar tus modelos en `sgr_api/views.py`

Abre `sgr_api/views.py` y reemplaza las líneas:

```python
Compromiso = None
Evidencia = None
```

por los imports reales de tus modelos (por ejemplo `from sgr.models import Compromiso, Evidencia`) y ajusta los nombres de campos en `_serialize_commitment` y `_serialize_pending_evidence` si en tu base de datos tienen nombres distintos.

> **Nota sobre Login:** `/api/auth/login/` funciona de inmediato con tu modelo `User` actual (soporta `username`, `email` o `rut`) sin necesidad de tocar modelos.

## 6. Reiniciar Gunicorn / Nginx en AWS y probar

```bash
curl -X POST http://98.95.123.158/api/auth/login/ \
  -H "Content-Type: application/json" \
  -d '{"username":"tu_usuario","password":"tu_password"}'
```

Cuando responda `HTTP 200` con `access`, `refresh` y `user`, cambia en el `.env` de la app móvil:

```env
EXPO_PUBLIC_API_URL=http://98.95.123.158
EXPO_PUBLIC_DEMO_MODE=false
```
