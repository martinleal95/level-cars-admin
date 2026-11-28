/* =====================================================================
   Level Cars · Configuración de la landing
   Este es el ÚNICO archivo que hay que tocar para poner la web en marcha.
   ===================================================================== */
window.LEVEL_CARS = {
  /* REEMPLAZAR: número de WhatsApp de la concesionaria, solo dígitos,
     con código de país (54), el 9 de celulares y código de área, sin 0 ni 15.
     Ejemplo para Tucumán: 381 555-1234  ->  "5493815551234" */
  WHATSAPP_NUMERO: "5493810000000",

  /* Cómo se ve el teléfono en la sección Ubicación. REEMPLAZAR. */
  TELEFONO_VISIBLE: "381 000-0000",

  /* Mensaje que aparece escrito al abrir WhatsApp desde los botones. */
  WHATSAPP_MENSAJE: "Hola Level Cars, quiero cotizar mi auto.",

  /* -------------------------------------------------------------------
     ENVÍO DEL FORMULARIO
     modo:
       "supabase"  -> guarda la solicitud en la base del panel de Level Cars
                      (función solicitar_tasacion, migración 0015). Completar
                      supabaseUrl y supabaseClavePublicable (la clave PUBLICABLE
                      sb_publishable_..., NUNCA la secreta / service_role).
       "endpoint"  -> envía un POST multipart (con las fotos) a la URL que pongas
                      en endpointUrl (Formspree, Make, n8n, un backend propio...).
                      Si el servicio no es Supabase, sumá su dominio a connect-src
                      en landing/vercel.json o el navegador bloqueará el envío.
       "whatsapp"  -> sin backend: al enviar se abre WhatsApp con todos los datos
                      escritos. Es el modo por defecto mientras no haya backend.
     ------------------------------------------------------------------- */
  ENVIO: {
    modo: "whatsapp",
    supabaseUrl: "",              // REEMPLAZAR: https://<proyecto>.supabase.co
    supabaseClavePublicable: "",  // REEMPLAZAR: sb_publishable_...
    endpointUrl: "",              // REEMPLAZAR si usás modo "endpoint"
  },
};
