# Level Cars · Landing de tasación

Página pública de una sola página para captar a quienes quieren **vender o entregar su auto**.
Es HTML, CSS y JavaScript sin dependencias ni compilación: se abre directo en el navegador
y se publica como sitio estático. Vive aparte del panel de administración (la app Next.js de
la raíz), así no comparte su seguridad de login ni su CSP estricta.

```
landing/
├── index.html        estructura y textos
├── css/estilos.css   estilos (identidad de marca: grafito, acero y naranja #F0530F)
├── js/config.js      ⚠️ datos a completar: WhatsApp, teléfono y envío del formulario
├── js/main.js        menú, validación, fotos y envío
├── img/              fotos reales del salón y logos
└── vercel.json       encabezados de seguridad para publicar en Vercel
```

## Probar en la compu

```bash
cd landing
python3 -m http.server 8080   # y abrir http://localhost:8080
```

## Publicar en Vercel

Crear un proyecto **nuevo** en Vercel con este mismo repositorio y, en
*Settings > General > Root Directory*, elegir `landing`. Framework: *Other*, sin comando de build.
El panel sigue publicándose como hasta ahora desde la raíz.

## Envío del formulario

Se configura en `js/config.js` → `ENVIO.modo`:

| Modo | Qué hace |
|------|----------|
| `whatsapp` (por defecto) | Sin backend: al enviar se abre WhatsApp con todos los datos escritos. |
| `supabase` | Guarda la solicitud en la base del panel (tabla `solicitudes_tasacion`). Requiere aplicar la migración `supabase/migrations/20261128000015_solicitudes_tasacion.sql` y completar la URL y la clave **publicable**. |
| `endpoint` | POST multipart (con las fotos) a cualquier URL: Formspree, Make, n8n, un backend propio. |

En modo `supabase` el visitante solo puede llamar a la función `solicitar_tasacion`, que valida
los datos y limita los envíos (3 por número por hora, 120 por hora en total). No puede leer nada.
Las fotos no se suben a la base: la confirmación invita a mandarlas por WhatsApp.

## Antes de publicar

Buscá `REEMPLAZAR` en `index.html` y `js/config.js`.
