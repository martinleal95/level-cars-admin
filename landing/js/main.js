/* =====================================================================
   Level Cars · Landing de tasación
   Navegación, apariciones suaves, formulario por pasos con validación
   en tiempo real, fotos y envío.
   Sin dependencias externas. Los datos a reemplazar están en js/config.js.
   ===================================================================== */
(function () {
  "use strict";

  var CONFIG = window.LEVEL_CARS || {};
  var ENVIO = CONFIG.ENVIO || { modo: "whatsapp" };
  var MAX_FOTOS = 8;
  var MAX_MB = 10;
  var ANIO_MAX = new Date().getFullYear() + 1;
  var sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.documentElement.classList.add("js");

  /* ---------- WhatsApp ---------- */
  function enlaceWhatsApp(mensaje) {
    var numero = String(CONFIG.WHATSAPP_NUMERO || "").replace(/\D/g, "");
    return "https://wa.me/" + numero + "?text=" + encodeURIComponent(mensaje || CONFIG.WHATSAPP_MENSAJE || "");
  }
  document.querySelectorAll("[data-whatsapp]").forEach(function (a) {
    a.href = enlaceWhatsApp();
    if (a.hasAttribute("data-telefono") && CONFIG.TELEFONO_VISIBLE) a.textContent = CONFIG.TELEFONO_VISIBLE;
  });
  var anioActual = document.getElementById("anio-actual");
  if (anioActual) anioActual.textContent = new Date().getFullYear();

  /* ---------- Navegación: línea inferior al bajar ---------- */
  var nav = document.getElementById("nav");
  function enScroll() { nav.classList.toggle("nav--solida", window.scrollY > 8); }
  window.addEventListener("scroll", enScroll, { passive: true });
  enScroll();

  /* ---------- Aparición suave al hacer scroll ---------- */
  var animables = document.querySelectorAll(".cabecera, .modalidad, .proceso__foto, .proceso__texto, .tasacion__intro, .tarjeta-form, .entrega, .ubicacion__datos, .ubicacion__mapa");
  if ("IntersectionObserver" in window && !sinMovimiento) {
    var observador = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("revelar--visible"); observador.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    animables.forEach(function (el, i) {
      el.classList.add("revelar");
      el.style.transitionDelay = (i % 4) * 70 + "ms";
      observador.observe(el);
    });
  }

  /* =====================================================================
     FORMULARIO
     ===================================================================== */
  var form = document.getElementById("form-tasacion");
  if (!form) return;
  var btnEnviar = document.getElementById("btn-enviar");
  var errorGeneral = document.getElementById("form-error");
  var exito = document.getElementById("exito");
  var fotos = []; // archivos elegidos (File)

  /* Formato de miles en el kilometraje: 45000 -> 45.000 */
  var km = document.getElementById("kilometraje");
  km.addEventListener("input", function () {
    var digitos = km.value.replace(/\D/g, "").slice(0, 7);
    km.value = digitos ? Number(digitos).toLocaleString("es-AR") : "";
  });
  var anio = document.getElementById("anio");
  anio.addEventListener("input", function () { anio.value = anio.value.replace(/\D/g, "").slice(0, 4); });

  function soloDigitos(v) { return String(v || "").replace(/\D/g, ""); }

  /* Normaliza un número argentino al formato 549 + área + número */
  function normalizarWhatsApp(v) {
    var d = soloDigitos(v);
    if (d.indexOf("549") === 0) d = d.slice(3);
    else if (d.indexOf("54") === 0) d = d.slice(2);
    if (d.charAt(0) === "0") d = d.slice(1);
    // quita el 15 después del código de área (2, 3 o 4 dígitos)
    var conQuince = d.match(/^(\d{2,4})15(\d{6,8})$/);
    if (conQuince && (conQuince[1] + conQuince[2]).length === 10) d = conQuince[1] + conQuince[2];
    return d.length === 10 ? "549" + d : null;
  }

  /* Reglas de validación: devuelven el mensaje de error o "" si está bien */
  var reglas = {
    marca: function (v) { return v.trim().length < 2 ? "Escribí la marca de tu auto." : ""; },
    modelo: function (v) { return v.trim().length < 1 ? "Escribí el modelo." : ""; },
    anio: function (v) {
      if (!v) return "Indicá el año.";
      var n = Number(v);
      return n < 1950 || n > ANIO_MAX ? "El año debe estar entre 1950 y " + ANIO_MAX + "." : "";
    },
    kilometraje: function (v) {
      var d = soloDigitos(v);
      if (!d) return "Indicá los kilómetros (aproximado está bien).";
      return Number(d) > 2000000 ? "Revisá el kilometraje." : "";
    },
    transmision: function (v) { return v ? "" : "Elegí el tipo de transmisión."; },
    estado_general: function (v) { return v ? "" : "Elegí el estado general del auto."; },
    operacion: function (v) { return v ? "" : "Elegí cómo querés vender tu auto."; },
    nombre: function (v) {
      v = v.trim();
      if (v.length < 3) return "Escribí tu nombre completo.";
      return /\d/.test(v) ? "El nombre no debería tener números." : "";
    },
    localidad: function (v) { return v.trim().length < 2 ? "Indicá tu localidad." : ""; },
    whatsapp: function (v) {
      if (!soloDigitos(v)) return "Necesitamos tu WhatsApp para enviarte la tasación.";
      return normalizarWhatsApp(v) ? "" : "Revisá el número: código de área + número, sin 0 ni 15 (10 dígitos).";
    },
  };

  var IDS_ERROR = { estado_general: "estado-error", operacion: "operacion-error" };

  function valorDe(nombre) {
    var el = form.elements[nombre];
    if (!el) return "";
    if (el instanceof RadioNodeList) return el.value;
    return el.value;
  }

  function contenedorDe(nombre) {
    var el = form.elements[nombre];
    var primero = el instanceof RadioNodeList ? el[0] : el;
    return primero.closest(".campo");
  }

  /* Valida un campo, pinta el estado y devuelve true si está bien */
  function validar(nombre) {
    var mensaje = reglas[nombre](valorDe(nombre));
    var campo = contenedorDe(nombre);
    var error = document.getElementById(IDS_ERROR[nombre] || nombre + "-error");
    var el = form.elements[nombre];
    var controles = el instanceof RadioNodeList ? Array.prototype.slice.call(el) : [el];
    campo.classList.toggle("campo--invalido", !!mensaje);
    campo.classList.toggle("campo--valido", !mensaje && !(el instanceof RadioNodeList));
    controles.forEach(function (c) { c.setAttribute("aria-invalid", mensaje ? "true" : "false"); });
    if (error) error.textContent = mensaje;
    return !mensaje;
  }

  /* Tiempo real: valida al salir del campo y, una vez tocado, mientras se escribe */
  var tocados = {};
  Object.keys(reglas).forEach(function (nombre) {
    var el = form.elements[nombre];
    var controles = el instanceof RadioNodeList ? Array.prototype.slice.call(el) : [el];
    controles.forEach(function (c) {
      c.addEventListener("blur", function () {
        if (c.value || tocados[nombre]) { tocados[nombre] = true; validar(nombre); }
      });
      c.addEventListener(c.type === "radio" || c.tagName === "SELECT" ? "change" : "input", function () {
        if (tocados[nombre] || c.type === "radio" || c.tagName === "SELECT") { tocados[nombre] = true; validar(nombre); }
      });
    });
  });

  /* ---------- Fotos: arrastrar y soltar con miniaturas ---------- */
  var inputFotos = document.getElementById("fotos");
  var zona = document.getElementById("subida");
  var lista = document.getElementById("miniaturas");
  var errorFotos = document.getElementById("fotos-error");

  function agregarFotos(archivos) {
    var rechazadas = 0;
    Array.prototype.forEach.call(archivos, function (f) {
      if (fotos.length >= MAX_FOTOS) { rechazadas++; return; }
      if (!/^image\//.test(f.type) || f.size > MAX_MB * 1024 * 1024) { rechazadas++; return; }
      fotos.push(f);
    });
    errorFotos.textContent = rechazadas
      ? "Algunas fotos no se agregaron (máximo " + MAX_FOTOS + ", solo imágenes de hasta " + MAX_MB + " MB)."
      : "";
    pintarMiniaturas();
  }

  function pintarMiniaturas() {
    lista.querySelectorAll("img").forEach(function (img) { URL.revokeObjectURL(img.src); });
    lista.textContent = "";
    fotos.forEach(function (f, i) {
      var li = document.createElement("li");
      li.className = "miniatura";
      var img = document.createElement("img");
      img.src = URL.createObjectURL(f);
      img.alt = "Foto " + (i + 1);
      var quitar = document.createElement("button");
      quitar.type = "button";
      quitar.setAttribute("aria-label", "Quitar foto " + (i + 1));
      var x = document.createElement("span");
      x.setAttribute("aria-hidden", "true");
      x.textContent = "×";
      quitar.appendChild(x);
      quitar.addEventListener("click", function () {
        fotos.splice(i, 1);
        pintarMiniaturas();
        inputFotos.focus();
      });
      li.appendChild(img);
      li.appendChild(quitar);
      lista.appendChild(li);
    });
  }

  inputFotos.addEventListener("change", function () {
    agregarFotos(inputFotos.files);
    inputFotos.value = ""; // permite volver a elegir la misma foto
  });
  ["dragenter", "dragover"].forEach(function (ev) {
    zona.addEventListener(ev, function (e) { e.preventDefault(); zona.classList.add("subida--arrastrando"); });
  });
  ["dragleave", "drop"].forEach(function (ev) {
    zona.addEventListener(ev, function (e) { e.preventDefault(); zona.classList.remove("subida--arrastrando"); });
  });
  zona.addEventListener("drop", function (e) {
    if (e.dataTransfer && e.dataTransfer.files) agregarFotos(e.dataTransfer.files);
  });

  /* ---------- Formulario por pasos ---------- */
  var CAMPOS_PASO = {
    1: ["marca", "modelo", "anio", "kilometraje", "transmision"],
    2: ["estado_general", "operacion"],
    3: ["nombre", "localidad", "whatsapp"],
  };
  var pasoActual = 1;
  var indicadores = document.querySelectorAll("[data-paso-indicador]");

  function pasoDe(nombre) {
    for (var n in CAMPOS_PASO) { if (CAMPOS_PASO[n].indexOf(nombre) >= 0) return Number(n); }
    return 1;
  }
  function mostrarPaso(n, enfocar) {
    pasoActual = n;
    form.querySelectorAll(".paso-form").forEach(function (fs) {
      fs.classList.toggle("paso-form--activo", Number(fs.getAttribute("data-paso")) === n);
    });
    indicadores.forEach(function (li) {
      var k = Number(li.getAttribute("data-paso-indicador"));
      li.classList.toggle("pasos-form__item--activo", k === n);
      li.classList.toggle("pasos-form__item--hecho", k < n);
      if (k === n) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });
    if (enfocar !== false) {
      var primero = form.querySelector('.paso-form--activo input:not([type="file"]), .paso-form--activo select');
      if (primero) primero.focus({ preventScroll: true });
      var tarjeta = document.getElementById("tarjeta-form").getBoundingClientRect();
      if (tarjeta.top < 0) document.getElementById("tarjeta-form").scrollIntoView({ block: "start" });
    }
  }
  function validarPaso(n) {
    var primerError = null;
    CAMPOS_PASO[n].forEach(function (nombre) {
      tocados[nombre] = true;
      if (!validar(nombre) && !primerError) {
        var el = form.elements[nombre];
        primerError = el instanceof RadioNodeList ? el[0] : el;
      }
    });
    if (primerError) primerError.focus();
    return !primerError;
  }
  form.querySelectorAll("[data-siguiente]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (validarPaso(pasoActual)) mostrarPaso(Number(b.getAttribute("data-siguiente")));
    });
  });
  form.querySelectorAll("[data-anterior]").forEach(function (b) {
    b.addEventListener("click", function () { mostrarPaso(Number(b.getAttribute("data-anterior"))); });
  });
  // Enter en un campo de texto avanza de paso en vez de enviar
  form.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && pasoActual < 3 && e.target.tagName === "INPUT") {
      e.preventDefault();
      if (validarPaso(pasoActual)) mostrarPaso(pasoActual + 1);
    }
  });

  /* ---------- Tarjetas de modalidad: preseleccionan la operación ---------- */
  document.querySelectorAll("[data-operacion]").forEach(function (a) {
    a.addEventListener("click", function () {
      var opcion = form.querySelector('input[name="operacion"][value="' + a.getAttribute("data-operacion") + '"]');
      if (opcion) { opcion.checked = true; tocados.operacion = true; validar("operacion"); }
    });
  });

  /* ---------- Datos del formulario ---------- */
  var ETIQUETAS = {
    manual: "Manual", automatica: "Automática",
    excelente: "Excelente", muy_bueno: "Muy bueno", con_detalles: "Con detalles",
    venta_directa: "Venta directa", consignacion: "Consignación", parte_de_pago: "Parte de pago",
  };

  function leerDatos() {
    return {
      marca: valorDe("marca").trim(),
      modelo: valorDe("modelo").trim(),
      anio: Number(valorDe("anio")),
      version: valorDe("version").trim(),
      kilometraje: Number(soloDigitos(valorDe("kilometraje"))),
      transmision: valorDe("transmision"),
      estado_general: valorDe("estado_general"),
      operacion: valorDe("operacion"),
      nombre: valorDe("nombre").trim(),
      localidad: valorDe("localidad").trim(),
      whatsapp: normalizarWhatsApp(valorDe("whatsapp")),
      cantidad_fotos: fotos.length,
    };
  }

  function mensajeResumen(d, conFotos) {
    var lineas = [
      "Hola Level Cars, quiero cotizar mi auto:",
      "• " + d.marca + " " + d.modelo + (d.version ? " " + d.version : "") + " " + d.anio,
      "• " + d.kilometraje.toLocaleString("es-AR") + " km · " + ETIQUETAS[d.transmision],
      "• Estado: " + ETIQUETAS[d.estado_general],
      "• Quiero: " + ETIQUETAS[d.operacion],
      "• " + d.nombre + " (" + d.localidad + ")",
    ];
    if (conFotos) lineas.push("Te mando las fotos por acá.");
    return lineas.join("\n");
  }

  /* ---------- Envío según el modo configurado ---------- */
  function enviarSupabase(d) {
    var url = String(ENVIO.supabaseUrl || "").replace(/\/$/, "") + "/rest/v1/rpc/solicitar_tasacion";
    var clave = ENVIO.supabaseClavePublicable;
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: clave, Authorization: "Bearer " + clave },
      body: JSON.stringify({
        p_marca: d.marca, p_modelo: d.modelo, p_anio: d.anio, p_version: d.version,
        p_kilometraje: d.kilometraje, p_transmision: d.transmision, p_estado_general: d.estado_general,
        p_operacion: d.operacion, p_nombre: d.nombre, p_localidad: d.localidad,
        p_whatsapp: d.whatsapp, p_cantidad_fotos: d.cantidad_fotos,
      }),
    }).then(function (r) {
      if (r.ok) return;
      return r.json().catch(function () { return {}; }).then(function (j) {
        // los mensajes de la función (P0001) están pensados para mostrarse al visitante
        throw new Error(j && j.code === "P0001" && j.message ? j.message : "");
      });
    });
  }

  function enviarEndpoint(d) {
    var datos = new FormData();
    Object.keys(d).forEach(function (k) { datos.append(k, d[k] == null ? "" : d[k]); });
    fotos.forEach(function (f) { datos.append("fotos", f, f.name); });
    return fetch(ENVIO.endpointUrl, { method: "POST", body: datos, headers: { Accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error(""); });
  }

  function configurado() {
    if (ENVIO.modo === "supabase") return !!(ENVIO.supabaseUrl && ENVIO.supabaseClavePublicable);
    if (ENVIO.modo === "endpoint") return !!ENVIO.endpointUrl;
    return false;
  }

  function mostrarExito(d, modoWhatsApp) {
    document.getElementById("exito-nombre").textContent = d.nombre.split(" ")[0];
    document.getElementById("exito-auto").textContent = d.marca + " " + d.modelo + " " + d.anio;
    var botonWA = document.getElementById("exito-whatsapp");
    botonWA.href = enlaceWhatsApp(mensajeResumen(d, true));
    document.getElementById("exito-whatsapp-texto").textContent = modoWhatsApp
      ? "Abrir WhatsApp de nuevo"
      : (fotos.length ? "Enviar mis fotos por WhatsApp" : "Sumar fotos por WhatsApp (opcional)");
    form.hidden = true;
    document.querySelector(".pasos-form").hidden = true;
    exito.hidden = false;
    exito.focus({ preventScroll: true });
    document.getElementById("tasacion").scrollIntoView({ block: "start" });
  }

  function mostrarErrorGeneral(texto, d) {
    errorGeneral.hidden = false;
    errorGeneral.textContent = texto
      ? texto + " También podés "
      : "No pudimos enviar la solicitud. Revisá tu conexión e intentá de nuevo, o ";
    var a = document.createElement("a");
    a.href = enlaceWhatsApp(mensajeResumen(d, fotos.length > 0));
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = "mandanos los datos por WhatsApp";
    errorGeneral.appendChild(a);
    errorGeneral.appendChild(document.createTextNode("."));
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    errorGeneral.hidden = true;

    var ok = true;
    var primerError = null;
    Object.keys(reglas).forEach(function (nombre) {
      tocados[nombre] = true;
      if (!validar(nombre)) {
        ok = false;
        if (!primerError) {
          var el = form.elements[nombre];
          primerError = el instanceof RadioNodeList ? el[0] : el;
        }
      }
    });
    if (!ok) {
      var pasoError = pasoDe(primerError.name);
      if (pasoError !== pasoActual) mostrarPaso(pasoError, false);
      primerError.focus();
      return;
    }

    // Trampa anti spam: si un robot la completó, simulamos éxito sin enviar.
    var d = leerDatos();
    if (form.elements.sitio_web.value) { mostrarExito(d, false); return; }

    // Sin backend configurado: se abre WhatsApp con los datos (dentro del clic,
    // para que el navegador no bloquee la ventana).
    if (!configurado()) {
      window.open(enlaceWhatsApp(mensajeResumen(d, fotos.length > 0)), "_blank", "noopener");
      mostrarExito(d, true);
      return;
    }

    btnEnviar.classList.add("btn--cargando");
    btnEnviar.disabled = true;
    btnEnviar.querySelector(".btn__texto").textContent = "Enviando…";
    var envio = ENVIO.modo === "supabase" ? enviarSupabase(d) : enviarEndpoint(d);
    envio
      .then(function () { mostrarExito(d, false); })
      .catch(function (err) { mostrarErrorGeneral(err && err.message, d); })
      .then(function () {
        btnEnviar.classList.remove("btn--cargando");
        btnEnviar.disabled = false;
        btnEnviar.querySelector(".btn__texto").textContent = "Solicitar Tasación Gratuita";
      });
  });

  document.getElementById("btn-otra").addEventListener("click", function () {
    form.reset();
    fotos = [];
    pintarMiniaturas();
    tocados = {};
    form.querySelectorAll(".campo--valido, .campo--invalido").forEach(function (c) {
      c.classList.remove("campo--valido", "campo--invalido");
    });
    form.querySelectorAll("[aria-invalid]").forEach(function (c) { c.removeAttribute("aria-invalid"); });
    exito.hidden = true;
    form.hidden = false;
    document.querySelector(".pasos-form").hidden = false;
    mostrarPaso(1);
  });
})();
