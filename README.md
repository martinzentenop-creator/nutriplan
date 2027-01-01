# NutriPlan

App de nutrición (iOS, Android y web) que calcula calorías y macros según tu objetivo, registra comidas, sugiere menús diarios y semanales con lista de compras, respeta alergias y sincroniza entre dispositivos.

**Stack:** Expo SDK 58 · React Native · Expo Router · TypeScript · Supabase (auth + Postgres + Edge Functions) · Open Food Facts.

**Qué incluye:** registro por búsqueda, foto, código de barras, etiqueta o texto · asistente con IA · menús con receta, semana y compras · comidas propias por porciones · meta que se ajusta con tu peso real (`src/domain/adaptive.ts`) · ejercicio, agua, suplementos, ayuno, medidas y fibra · recordatorios por notificación.

## Empezar

```bash
npm install
npm run web          # abre la app en el navegador
npm run test         # pruebas de la lógica (calorías, menús, alergias, sincronización)
npm run typecheck
```

Para probar en un teléfono: `npx expo start` y escanea el QR con **Expo Go**. El escáner de códigos de barras necesita la cámara; en Expo Go funciona, y para builds propios usa `eas build` (ver abajo).

Sin configurar nada, la app funciona **solo en local** (datos en el dispositivo).

## Activar cuentas y sincronización (Supabase)

1. Crea un proyecto en Supabase y aplica `supabase/migrations/0001_init.sql` (tablas `user_state` y `day_logs` con RLS: cada persona solo accede a lo suyo).
2. Copia `.env.example` a `.env` y completa `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` (la clave *anon/publishable*, nunca la `service_role`).
3. Reinicia `npx expo start`. En **Perfil → Cuenta y sincronización** aparecerá el inicio de sesión.

Resolución de conflictos: gana el cambio más reciente por día (`u`) y por perfil. "Borrar mis datos" también limpia la nube.

> Estado actual: el proyecto Supabase `nutriplan` (región `sa-east-1`) ya tiene las tablas y la función `estimate-meal` publicada, y `.env.local` apunta a él. Falta solo guardar `ANTHROPIC_API_KEY` como secreto (Dashboard → Edge Functions → Secrets). La función exige sesión iniciada: sin cuenta no se puede usar la IA.

### Registro con IA (opcional)

`supabase/functions/estimate-meal` reúne toda la IA: estima alimentos y macros desde texto o foto, lee tablas nutricionales (`mode: "label"`) y responde como asistente (`mode: "coach"`, con un resumen del día sin nombre ni correo). Usa la API de Claude. La clave vive solo en el servidor:

```bash
supabase secrets set ANTHROPIC_API_KEY=...
supabase functions deploy estimate-meal
```

La misma función estima también a partir de una **foto** del plato (botones "Cámara" y "Galería", en Hoy o al agregar comida; la foto se reduce a 1024 px antes de enviarla). Cada foto queda como un solo plato (`mode: "plate"`) con sus macros, tipos de grasa, vitaminas y minerales (`src/domain/micros.ts`). También aparece al describir una comida en el buscador, p. ej. "2 huevos y pan con palta". Ambas opciones solo se ven si Supabase está configurado. Al agregar la comida se guarda una versión pequeña de la foto (400 px) en el espacio privado `fotos` de Supabase, en la carpeta de cada cuenta; se borra con "Borrar mis datos".

Las ilustraciones de `assets/food` son de [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (MIT) y las fotos de productos, de Open Food Facts (CC BY-SA).

### Conectar Strava (opcional)

Cada persona conecta su propia cuenta de Strava desde Perfil → Strava. Solo se leen actividades (permiso `activity:read_all`) y las calorías quemadas se suman a la meta del día (0 %, 50 % o 100 %, a elección). Los tokens viven en la tabla `strava_connections`, sin acceso desde la app (RLS sin políticas): solo los usa la función `strava`.

1. En https://www.strava.com/settings/api crea una aplicación. En **Authorization Callback Domain** pon el dominio de tu proyecto Supabase (por ejemplo `abcdefgh.supabase.co`, sin `https://`).
2. Guarda las claves como secretos de la función (Dashboard → Edge Functions → Secrets), nunca en el código ni en la app:

```bash
supabase secrets set STRAVA_CLIENT_ID=... STRAVA_CLIENT_SECRET=...
supabase functions deploy strava --no-verify-jwt   # el regreso de Strava no lleva sesión; la función valida la sesión por su cuenta
```

3. Aplica `supabase/migrations/0002_strava.sql`.

Notas: la lista de actividades de Strava no incluye calorías, por eso la función pide el detalle de cada actividad (máx. 40 por consulta; la API de Strava permite 100 consultas cada 15 min y 1000 al día por aplicación). Las actividades sin calorías se muestran con «—» y no suman. Una app de Strava en modo de desarrollo admite un solo atleta (el dueño de la aplicación) hasta que Strava apruebe más cupos.

## Estructura

```
src/domain/   Lógica pura y probada: cálculo de objetivos, alimentos, menús, alergias, fusión de sincronización
src/data/     Almacenamiento local, Supabase, Open Food Facts, IA, estado global
src/ui/       Tema (claro/oscuro) y componentes
src/app/      Pantallas (Expo Router): onboarding, Hoy, Menú, Progreso, Perfil, agregar alimento, escáner
supabase/     Migración SQL y Edge Function
```

## Publicar en las tiendas

```bash
npx eas-cli@latest login
npx eas-cli@latest build --profile preview --platform all    # builds internos de prueba
npx eas-cli@latest build --profile production                 # para las tiendas
npx eas-cli@latest submit
```

Antes de publicar: cambia `ios.bundleIdentifier` / `android.package` en `app.json` por los tuyos, reemplaza los íconos de `assets/images` y prepara la política de privacidad (la app maneja datos de salud).

## Pendiente / siguientes pasos

- Base de alimentos verificada (USDA / BEDCA) en lugar de la lista escrita a mano; las etiquetas de alérgenos son aproximadas.
- Probar en dispositivos reales (iOS y Android): hoy solo está verificada en la versión web y con pruebas unitarias.
- Importar datos del prototipo web (hoy hay que empezar de cero).
- Integración con Apple Salud / Google Health Connect.
- Revisión de un nutricionista del motor de recomendaciones antes de un lanzamiento público.

## Generar el instalador para Android (APK)

Requisitos: JDK 17, Android SDK (platform 37.0, build-tools 37.0.0, NDK 27.1.12297006, CMake 3.30.5) y `ANDROID_HOME`.

```bash
npx expo prebuild -p android        # genera android/ (no se edita ni se sube a git)
cd android
./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a \
  -Pandroid.injected.signing.store.file=/ruta/nutriplan-release.keystore \
  -Pandroid.injected.signing.store.password="$CLAVE" \
  -Pandroid.injected.signing.key.alias=nutriplan \
  -Pandroid.injected.signing.key.password="$CLAVE"
```

El APK queda en `android/app/build/outputs/apk/release/`. Para que una versión nueva se instale **encima** de la anterior
sin perder los datos, fírmala siempre con la misma llave y sube `android.versionCode` en `app.json`. La llave no va en git.

Alternativa sin instalar nada: `npx eas-cli@latest build -p android --profile preview` (requiere cuenta de Expo). En ese caso agrega
antes `"android": { "buildType": "apk" }` al perfil si EAS entrega un `.aab`.

## iPhone (web instalable)

Apple no permite instalar archivos sueltos como el APK: hace falta una cuenta de Apple Developer (de pago) para TestFlight o la App Store.
Sin ella, la app se publica como web instalable (PWA): ícono propio, pantalla completa y uso sin conexión.

- `npm run build:pwa` genera `dist/`. Usa `WEB_BASE_URL=/subcarpeta` si no se publica en la raíz del dominio.
- `.github/workflows/web.yml` la publica en GitHub Pages con cada cambio en la rama principal. Una sola vez: Settings → Pages → Source: "GitHub Actions".
  En el plan gratis de GitHub, Pages requiere que el repositorio sea público.
- En el iPhone: abrir el enlace en Safari → Compartir → "Agregar a inicio".

### Recordatorios

Usan Web Push (iPhone con iOS 16.4 o superior y la app en la pantalla de inicio). Cada 5 minutos la base (`pg_cron`) llama a la función
`supabase/functions/remind`, que decide qué toca según la hora local y lo ya anotado (`due.ts`) y envía el aviso.
Para montarlo en otro proyecto: cambia la dirección en `0005_reminders.sql` y `APP` en la función, aplica la migración, despliega `remind`
sin verificación de JWT, y copia `select public_key from push_keys` en `EXPO_PUBLIC_VAPID_KEY`.

## Widget del iPhone

El widget vive en la app de Claude (no en este repositorio) y lee y escribe por `supabase/functions/widget`. Muestra un código de 6 letras
que se escribe en Perfil → Widget del iPhone; desde ahí queda unido a la cuenta. Lo que se toca en el widget (agua, suplementos) queda en
`widget_changes` y la app lo suma a lo suyo al abrirse. Para montarlo en otro proyecto: aplica `0006_widget.sql` y despliega `widget` sin
verificación de JWT.
