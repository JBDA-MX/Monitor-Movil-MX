# 📱 Monitor Móvil MX (AT&T & Telcel)

Widget nativo para **iOS / iPadOS** creado en **Scriptable** con diseño inspirado en **Apple HIG** y ventanas de **macOS**. Consulta automáticamente tus megas/gigas disponibles, calcula tu cuota diaria recomendada y te alerta antes de que se agote tu plan.

## ✨ Características Principales
* **Soporte Multi-Operador y Dual-SIM:** Monitorea 1 o 2 líneas simultáneamente (combinando AT&T México y Telcel).
* **Analítica Inteligente:** Calcula tu cuota diaria ideal (`GB/día`), ritmo de consumo vs. días transcurridos del ciclo y proyección al corte.
* **Panel de Control Interactivo:** Menú nativo dentro de Scriptable con vista previa en vivo, selector de 7 temas visuales (`macOS Sequoia`, `OLED Puro`, `AT&T`, `Telcel`, `Claro`, etc.) y modos de gráfico (**Anillo** o **Barra**).
* **Todos los Tamaños:** Compatible con widgets **Small (2x2)**, **Medium (4x2)**, **Large (4x4)**, **Extra Large** y **Pantalla de Bloqueo (Lock Screen)**.
* **Privacidad Total:** Tus credenciales se guardan cifradas exclusivamente en el **Keychain de iOS** de tu dispositivo. No se envían a ningún servidor externo.
* **Integración con Siri y Atajos:** Incluye URL Scheme para consultar tu saldo por voz o automatizaciones.

## 📲 Instalación y Uso
1. Descarga la app gratuita **[Scriptable](https://apps.apple.com/app/scriptable/id1405459188)** en tu iPhone o iPad.
2. Copia el contenido de `Monitor_Movil_MX.js` y créalo como un nuevo script en Scriptable.
3. Ejecuta el script por primera vez para abrir el **Asistente de Configuración**, elige tu operador (AT&T o Telcel) e ingresa tu número a 10 dígitos y contraseña del portal Mi AT&T / Mi Telcel.
4. Ve a tu pantalla de inicio, agrega un widget de **Scriptable** y selecciona el script `Monitor Móvil MX`.

### ⚡ Toque rápido para sincronizar
Mantén presionado el widget → **Editar widget** → En **When Interacting**, selecciona **Open URL**. Al tocar una tarjeta de línea, sincronizará esa línea al instante.

### 🎛️ Parámetros opcionales (`Parameter`)
Puedes personalizar cada widget individualmente escribiendo en el campo *Parameter*:
* `solo=1` o `solo=2` — Muestra únicamente la Línea 1 o la Línea 2.
* `att` o `telcel` — Filtra por compañía telefónica.
* `tema=oled` — Fuerza un tema (`macos`, `att`, `telcel`, `oled`, `light`, `cyber`, `emerald`).
* `vista=barra` — Cambia entre `anillo` o `barra`.
* *Puedes combinarlos separados por coma, ej:* `solo=2, tema=oled, vista=barra`

## ⚠️ Notas Técnicas
* El script realiza lectura automatizada mediante `WebView` local sobre los portales web oficiales. Si tu cuenta tiene verificación en dos pasos (2FA/SMS) activa en cada inicio de sesión, la sincronización automática en segundo plano podría verse limitada.
