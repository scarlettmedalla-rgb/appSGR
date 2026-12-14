# SGR Móvil — Ilustre Municipalidad de La Serena

Aplicación móvil oficial del **Sistema de Gestión de Resultados (SGR)** de la Ilustre Municipalidad de La Serena, construida con **React Native + Expo + TypeScript**, replicando la identidad visual del portal web institucional y conectada a la API REST desplegada en AWS.

## Estructura del Proyecto

```text
appSGR/
├── App.tsx
├── app.json
├── .env.example
├── assets/
│   ├── faro-laserena-bg.jpg        # Fotografía del Faro Monumental de La Serena
│   ├── logo-laserena-blanco.png    # Logo institucional monocromático blanco
│   ├── icon.png
│   ├── adaptive-icon.png
│   └── splash-icon.png
└── src/
    ├── components/   # Header institucional, StatusBadge, ProgressBar, modales y tarjetas
    ├── context/      # AuthContext con persistencia JWT en SecureStore y guard 401
    ├── navigation/   # Navegación por roles (Funcionario vs Coordinador)
    ├── screens/      # Login, Compromisos, Evidencias, Revisión, Delegación y Perfil
    ├── services/     # Cliente Axios (api.ts), mapa de endpoints Django y servicios REST
    ├── theme/        # Paleta institucional (#C8104B → #7A0E29), glassmorphism y badges
    ├── types/        # Modelos TypeScript del dominio SGR
    └── utils/        # Formateadores de fechas, tamaños y porcentajes
```

## Requisitos Previos

- **Node.js** 20+ y **npm**
- App **Expo Go** instalada en tu celular físico (Android o iOS)
- Celular y computador conectados a la misma red Wi-Fi (o usando `--tunnel`)

## 1. Configuración de Variables de Entorno

Copia `.env.example` a `.env`:

```bash
cp .env.example .env
```

Contenido base de `.env`:

```env
EXPO_PUBLIC_API_URL=http://98.95.123.158
EXPO_PUBLIC_DEMO_MODE=false
```

> Si más adelante se habilita un dominio institucional con HTTPS (ej. `https://sgr.laserena.cl`), solo debes actualizar `EXPO_PUBLIC_API_URL`.

### Ajustar rutas exactas del backend Django

Todas las rutas REST están centralizadas en [`src/services/endpoints.ts`](src/services/endpoints.ts):

- Login JWT: `API_ENDPOINTS.auth.login` (`/api/auth/login/`)
- Refresco JWT: `API_ENDPOINTS.auth.refresh` (`/api/auth/token/refresh/`)
- Perfil actual: `API_ENDPOINTS.auth.me` (`/api/auth/me/`)
- Recuperación de clave: `API_ENDPOINTS.auth.passwordReset` (`/api/auth/password-reset/`)
- Listado / detalle de compromisos: `API_ENDPOINTS.commitments.list` y `detail(id)`
- Subida de evidencias (`multipart/form-data`): `API_ENDPOINTS.commitments.submitEvidence(id)`
- Bandeja y aprobación/rechazo del Coordinador: `API_ENDPOINTS.coordinator.*`

## 2. Ejecutar en Celular Físico (Expo Go)

```bash
# Instalar dependencias
npm install

# Verificar tipos TypeScript
npm run typecheck

# Iniciar servidor de desarrollo Expo
npx expo start
```

Escanea el código QR con **Expo Go** (Android) o la **Cámara** (iOS).  
Si tu red corporativa bloquea conexiones LAN, inicia con túnel:

```bash
npx expo start --tunnel
```

## 3. Generar APK para Android (Instalable en Celular Físico)

El proyecto ya incluye `expo-build-properties` con `usesCleartextTraffic: true` en `app.json` para permitir tráfico HTTP hacia el servidor AWS (`http://98.95.123.158`) en dispositivos Android modernos.

```bash
# Instalar EAS CLI (una sola vez)
npm install -g eas-cli

# Iniciar sesión en Expo
eas login

# Configurar perfil de compilación si aún no existe eas.json
eas build:configure

# Generar APK de pruebas apuntando al servidor AWS
eas build -p android --profile preview
```

## 4. Modo Demo Local (Opcional para Ensayos Offline)

Para ensayar en vivo los flujos de **Funcionario** y **Coordinador** sin conexión al backend REST, establece `EXPO_PUBLIC_DEMO_MODE=true` en `.env` y reinicia Expo (`npx expo start -c`):

- **Perfil Funcionario:** usuario `funcionario` + cualquier contraseña de 4+ caracteres.
- **Perfil Coordinador:** usuario `coordinador` + cualquier contraseña de 4+ caracteres.
