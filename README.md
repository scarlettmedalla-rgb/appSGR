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
EXPO_PUBLIC_API_URL=https://98.95.123.158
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

### Evidencia desde terreno

La web y la app comparten el folio. Usa la API de la plataforma municipal que devuelve `tube_status`, `validation_status`, `intake_block_reason` y `awaiting_review`. El servidor calcula el avance de cada etapa. El porcentaje del folio es distinto del resultado trimestral de una persona.

1. En la web, registra la atención con compromiso y asigna a la persona que hará la visita. El verificador debe aprobar el ingreso.
2. Registra el seguimiento e inicia la gestión en la web. Antes de llegar a **En proceso** la app solo permite adjuntar respaldos tras la aprobación.
3. Abre el folio en la app y toca **Registrar evidencia**. **Guardar avance** añade una foto y su descripción al historial. El folio sigue en proceso.
4. Cuando esté resuelto, toca **Solicitar cierre**, adjunta la foto final, describe el resultado y confirma. Si el servidor confirma la revisión, la app bloquea nuevos envíos hasta la decisión. Los PDF solo sirven como respaldo.
5. El verificador revisa en la web. Si pide correcciones, consulta el historial y vuelve a solicitar el cierre. Si aprueba, actualiza el detalle deslizando hacia abajo para ver el compromiso cumplido.

Los envíos usan `accion` (`adjuntar`, `avance` o `solicitar_cierre`), `descripcion` y `archivo`. Para verificar las reglas con Node 22.6 o posterior ejecuta `node --experimental-strip-types --test tests/evidenceFlow.test.mjs` y `npm run typecheck`.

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

La compilación para AWS usa HTTPS. Revisa que el archivo `.env` de la máquina de compilación apunte a la API correcta. El flujo de GitHub Actions de este repositorio genera una clave temporal en cada ejecución. Android exige la misma clave para actualizar una instalación existente. Prueba el APK en un equipo de ensayo o con la clave original de firma.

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
