// 1. Dibujar los productos en la página
const contenedor = document.getElementById("productos");

// Toma el nombre lindo de la categoría desde el menú de la izquierda
function nombreCategoria(clave) {
  const enlace = document.querySelector('.categorias a[data-categoria="' + clave + '"]');
  return enlace ? enlace.textContent.trim() : clave;
}

// ---- Stock desde Google Sheets (planilla publicada como CSV) ----
const URL_STOCK = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTLHQkUBVK2DCJkSjI6K-PfwIsahJwJAcEwkz4rmwJKdUeK5e2bmwyYWxedEtBk2oczirugYADufB97/pub?gid=2094675353&single=true&output=csv";
const ESPERA_MAXIMA_STOCK = 6000; // si la planilla tarda más que esto, se usa el respaldo

// Convierte el texto CSV en una lista de filas, y cada fila en una lista de celdas.
// Respeta las comillas: la coma de "jugo de arándanos 1,5L" no separa celdas.
function leerCSV(texto) {
  const filas = [];
  let fila = [];
  let celda = "";
  let entreComillas = false;

  for (let i = 0; i < texto.length; i++) {
    const letra = texto[i];

    if (entreComillas) {
      if (letra !== '"') {
        celda += letra;
      } else if (texto[i + 1] === '"') {   // dos comillas seguidas = una comilla de verdad
        celda += '"';
        i++;
      } else {
        entreComillas = false;
      }
    } else if (letra === '"') {
      entreComillas = true;
    } else if (letra === ",") {            // fin de celda
      fila.push(celda);
      celda = "";
    } else if (letra === "\n") {           // fin de fila
      fila.push(celda);
      filas.push(fila);
      fila = [];
      celda = "";
    } else if (letra !== "\r") {
      celda += letra;
    }
  }

  // la última fila puede no terminar con salto de línea
  if (celda !== "" || fila.length > 0) {
    fila.push(celda);
    filas.push(fila);
  }
  return filas;
}

// Pide la planilla y devuelve los nombres (normalizados) de los productos agotados
async function cargarAgotados() {
  const control = new AbortController();
  const reloj = setTimeout(function () { control.abort(); }, ESPERA_MAXIMA_STOCK);

  try {
    const respuesta = await fetch(URL_STOCK, { signal: control.signal, cache: "no-store" });
    if (!respuesta.ok) throw new Error("La planilla respondió " + respuesta.status);

    const filas = leerCSV(await respuesta.text());
    const encabezados = (filas[0] || []).map(normalizar);
    const colProducto = encabezados.indexOf("producto");
    const colAgotado = encabezados.indexOf("agotado");

    if (colProducto === -1 || colAgotado === -1 || filas.length < 2) {
      throw new Error("La planilla no tiene el formato esperado");
    }

    return filas
      .slice(1)
      .filter(function (fila) { return normalizar(fila[colAgotado]) === "true"; })
      .map(function (fila) { return normalizar(fila[colProducto]); });
  } finally {
    clearTimeout(reloj);
  }
}

// Crea la tarjeta de cada producto. "agotados" es la lista de nombres sin stock.
function dibujarProductos(agotados) {
  contenedor.innerHTML = catalogo.map(function (p) {
  // (no importan mayúsculas ni acentos)
  const agotado = agotados.includes(normalizar(p.nombre));

  return `
    <article class="${agotado ? "sin-stock" : ""}" data-nombre="${p.nombre}" data-precio="${p.precio}" data-categoria="${[].concat(p.categoria).join(',')}">
      ${agotado ? '<span class="cartel-sin-stock">Sin stock</span>' : ""}
      <img src="${p.imagen}" alt="${p.nombre}">
      <p class="categoria-producto">${[].concat(p.categoria).map(nombreCategoria).join(", ")}</p>
      <h2>${p.nombre}</h2>
      <p class="precio">$ ${p.precio.toLocaleString("es-AR", { minimumFractionDigits: 2 })}</p>
      <button type="button" class="ver-detalles">Ver detalles</button>

      <div class="selector-cantidad">
        <button type="button" class="menos" aria-label="Quitar una unidad">−</button>
        <input type="number" class="cantidad" value="1" min="1">
        <button type="button" class="mas" aria-label="Sumar una unidad">+</button>
      </div>

      <button class="boton" ${agotado ? "disabled" : ""}>
        <svg class="icono-boton" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="9" cy="21" r="1"></circle>
          <circle cx="20" cy="21" r="1"></circle>
          <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
        </svg>
        <span class="boton-texto">${agotado ? "Sin stock" : "Agregar"}</span>
      </button>
    </article>`;
  }).join("");
}

// Botones − y + del selector de cantidad
contenedor.addEventListener("click", function (evento) {
  const boton = evento.target.closest(".menos, .mas");
  if (!boton) return;

  const campo = boton.parentElement.querySelector(".cantidad");
  let valor = Number(campo.value) || 1;
  valor += boton.classList.contains("mas") ? 1 : -1;
  campo.value = Math.max(1, valor);
});

// 2. Carrito
const items = {};

// ---- Descuento por cantidad ----
const UNIDADES_PARA_DESCUENTO = 10; // el descuento se aplica con 10 unidades o más
const PORCENTAJE_DESCUENTO = 5;

function calcularTotales() {
  let unidades = 0;
  let subtotal = 0;
  for (const nombre in items) {
    unidades += items[nombre].cantidad;
    subtotal += items[nombre].precio * items[nombre].cantidad;
  }
  const descuento =
    unidades >= UNIDADES_PARA_DESCUENTO
      ? Math.round(subtotal * PORCENTAJE_DESCUENTO / 100)
      : 0;
  return { unidades: unidades, subtotal: subtotal, descuento: descuento, total: subtotal - descuento };
}

// Cartelito del carrito que avisa del descuento (se crea solo, arriba del total)
const avisoDescuento = document.createElement("p");
avisoDescuento.id = "aviso-descuento";
const filaTotal = document.getElementById("total").closest(".carrito-total") || document.getElementById("total").parentElement;
filaTotal.insertAdjacentElement("beforebegin", avisoDescuento);

function mostrarAvisoDescuento(t) {
  if (t.descuento > 0) {
    avisoDescuento.textContent = "🎉 " + PORCENTAJE_DESCUENTO + "% de descuento: -$" + t.descuento.toLocaleString("es-AR");
    avisoDescuento.className = "descuento-aplicado";
  } else if (t.unidades > 0) {
    const faltan = UNIDADES_PARA_DESCUENTO - t.unidades;
    avisoDescuento.textContent =
      "Sumá " + faltan + (faltan === 1 ? " producto más" : " productos más") +
      " y tenés " + PORCENTAJE_DESCUENTO + "% de descuento";
    avisoDescuento.className = "descuento-falta";
  } else {
    avisoDescuento.textContent = "";
    avisoDescuento.className = "";
  }
}

const TIEMPO_AGREGADO = 3000; // milisegundos que el botón queda bloqueado

// Se escucha en el contenedor (y no en cada botón) porque las tarjetas
// se crean después, cuando llega la planilla
contenedor.addEventListener("click", function (evento) {
  const boton = evento.target.closest("button.boton");
  if (!boton) return;

  const articulo = boton.closest("article");
  const nombre = articulo.dataset.nombre;
  const precio = Number(articulo.dataset.precio);
  const cantidad = Number(articulo.querySelector(".cantidad").value);

  if (cantidad < 1) return;

  // Bloquear el botón hasta que termine todo
  boton.disabled = true;

  if (items[nombre]) {
    items[nombre].cantidad += cantidad;
  } else {
    items[nombre] = {
      precio: precio,
      cantidad: cantidad,
      imagen: articulo.querySelector("img").getAttribute("src")
    };
  }

  mostrarCarrito();
  articulo.querySelector(".cantidad").value = 1;

  volarAlCarrito(articulo);

  boton.querySelector(".boton-texto").textContent = "Agregado ✓";
  boton.classList.add("agregado");
  setTimeout(function () {
    boton.querySelector(".boton-texto").textContent = "Agregar";
    boton.classList.remove("agregado");
    boton.disabled = false;
  }, TIEMPO_AGREGADO);
});

function volarAlCarrito(articulo) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const imagen = articulo.querySelector("img");
  const origen = imagen.getBoundingClientRect();
  const destino = botonCarrito.getBoundingClientRect();

  const volador = imagen.cloneNode();
  volador.style.cssText = `
    position: fixed;
    left: ${origen.left}px;
    top: ${origen.top}px;
    width: ${origen.width}px;
    height: ${origen.height}px;
    margin: 0;
    object-fit: cover;
    border-radius: 50%;
    box-shadow: 0 4px 12px color-mix(in srgb, var(--sombra) 35%, transparent);
    pointer-events: none;
    z-index: 30;
  `;
  document.body.appendChild(volador);

  const dx = destino.left + destino.width / 2 - (origen.left + origen.width / 2);
  const dy = destino.top + destino.height / 2 - (origen.top + origen.height / 2);

  const animacion = volador.animate(
    [
      { transform: "translate(0, 0) scale(1)", opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.1)`, opacity: 0.4 }
    ],
    { duration: 700, easing: "ease-in" }
  );

  animacion.onfinish = function () {
    volador.remove();
    botonCarrito.animate(
      [{ transform: "scale(1)" }, { transform: "scale(1.25)" }, { transform: "scale(1)" }],
      { duration: 300 }
    );
  };
}

function mostrarCarrito() {
  const lista = document.getElementById("lista-carrito");
  lista.innerHTML = "";
  let total = 0;
  let unidades = 0;

  for (const nombre in items) {
    const item = items[nombre];
    const subtotal = item.precio * item.cantidad;
    total += subtotal;
    unidades += item.cantidad;

    const li = document.createElement("li");

    const spanNombre = document.createElement("span");
    spanNombre.className = "item-nombre";

    const miniatura = document.createElement("img");
    miniatura.className = "item-miniatura";
    miniatura.src = item.imagen;
    miniatura.alt = "";

    const textoNombre = document.createElement("span");
    textoNombre.textContent = nombre;

    spanNombre.append(miniatura, textoNombre);

    const spanCantidad = document.createElement("span");
    spanCantidad.className = "item-cantidad";
    spanCantidad.textContent = "x" + item.cantidad;

    const spanPrecio = document.createElement("span");
    spanPrecio.className = "item-precio";
    spanPrecio.textContent = "$" + subtotal.toLocaleString("es-AR");

    const botonQuitar = document.createElement("button");
    botonQuitar.type = "button";
    botonQuitar.className = "item-quitar";
    botonQuitar.textContent = "×";
        botonQuitar.title = "Quitar una unidad de " + nombre;
    botonQuitar.addEventListener("click", function () {
      items[nombre].cantidad -= 1;

      if (items[nombre].cantidad <= 0) {
        delete items[nombre];
      }

      mostrarCarrito();
    });

    li.append(spanNombre, spanCantidad, spanPrecio, botonQuitar);
    lista.appendChild(li);
  }

  const t = calcularTotales();
  document.getElementById("total").textContent = t.total.toLocaleString("es-AR");
  document.getElementById("contador").textContent = t.unidades;
  mostrarAvisoDescuento(t);
  document.getElementById("carrito-vacio").style.display = unidades === 0 ? "block" : "none";
}


// 3. Abrir y cerrar el carrito
const botonCarrito = document.getElementById("boton-carrito");
const panelCarrito = document.getElementById("carrito");

botonCarrito.addEventListener("click", function () {
  panelCarrito.classList.toggle("abierto");
});

// 4. Filtros: categoría + búsqueda
function normalizar(texto) {
  return (texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

const buscador = document.getElementById("buscador");
const enlacesCategoria = document.querySelectorAll(".categorias a");

let categoriaActual = "todos";

const mensajeVacio = document.createElement("p");
mensajeVacio.textContent = "No hay productos que coincidan.";
mensajeVacio.style.display = "none";
mensajeVacio.style.gridColumn = "1 / -1";

// Ordenar por categoría y poner un título antes de cada grupo (se ve solo en "Todos")
// El orden de los grupos es el mismo del menú de la izquierda.
const gruposCategoria = {};   // clave normalizada -> lista de tarjetas
const titulosCategoria = {};  // clave normalizada -> elemento del título

function agruparPorCategoria() {
  const tarjetas = Array.from(contenedor.querySelectorAll("article"));
  const clavesOriginales = {};

  tarjetas.forEach(function (tarjeta) {
    // si un producto tuviera varias categorías, se agrupa por la primera
    const original = tarjeta.dataset.categoria.split(",")[0];
    const clave = normalizar(original);
    clavesOriginales[clave] = original;
    (gruposCategoria[clave] = gruposCategoria[clave] || []).push(tarjeta);
  });

  const ordenMenu = Array.from(enlacesCategoria)
    .map(function (enlace) { return normalizar(enlace.dataset.categoria); })
    .filter(function (clave) { return clave !== "todos" && gruposCategoria[clave]; });

  // las categorías que no estén en el menú van al final
  const sobrantes = Object.keys(gruposCategoria).filter(function (clave) {
    return !ordenMenu.includes(clave);
  });

  ordenMenu.concat(sobrantes).forEach(function (clave) {
    const titulo = document.createElement("h3");
    titulo.className = "titulo-categoria";
    titulo.dataset.nombre = nombreCategoria(clavesOriginales[clave]);
    titulosCategoria[clave] = titulo;

    // se mueven los nodos que ya existen (así los botones "Agregar" siguen funcionando)
    contenedor.insertBefore(titulo, mensajeVacio);
    gruposCategoria[clave].forEach(function (tarjeta) {
      contenedor.insertBefore(tarjeta, mensajeVacio);
    });
  });
}

function aplicarFiltros() {
  // Mientras se espera la planilla todavía no hay tarjetas para filtrar
  if (!productosListos) return;

  const texto = normalizar(buscador.value);

  // Marca la página mientras se busca: en celular el CSS oculta el banner
  document.body.classList.toggle("buscando", texto !== "");
  // y si se había bajado por el catálogo, sube para mostrar los primeros resultados
  if (texto !== "" && window.matchMedia("(max-width: 800px)").matches) {
    window.scrollTo(0, 0);
  }

  const tarjetas = document.querySelectorAll("#productos article");
  let coincidencias = 0;

  tarjetas.forEach(function (tarjeta) {
    const coincideCategoria =
      categoriaActual === "todos" ||
      tarjeta.dataset.categoria.split(",").map(normalizar).includes(categoriaActual);
    const coincideTexto = normalizar(tarjeta.dataset.nombre).includes(texto);

    if (coincideCategoria && coincideTexto) {
      tarjeta.style.display = "";
      coincidencias++;
    } else {
      tarjeta.style.display = "none";
    }
  });

  // Títulos de categoría: solo en "Todos", y solo si queda algún producto en ese grupo
  Object.keys(gruposCategoria).forEach(function (clave) {
    const visibles = gruposCategoria[clave].filter(function (tarjeta) {
      return tarjeta.style.display !== "none";
    }).length;
    const titulo = titulosCategoria[clave];
    titulo.textContent = titulo.dataset.nombre + " (" + visibles + ")";
    // mientras se busca no hay títulos: los resultados se ven en una sola lista
    titulo.style.display = categoriaActual === "todos" && texto === "" && visibles > 0 ? "" : "none";
  });

  mensajeVacio.style.display = coincidencias === 0 ? "block" : "none";
}

// Cambia la categoría elegida y la marca en el menú
function elegirCategoria(enlaceElegido) {
  categoriaActual = normalizar(enlaceElegido.dataset.categoria);

  enlacesCategoria.forEach(function (otro) {
    otro.classList.toggle("activa", otro === enlaceElegido);
  });
}

enlacesCategoria.forEach(function (enlace) {
  enlace.addEventListener("click", function (evento) {
    evento.preventDefault();

    buscador.value = ""; // elegir una categoría termina la búsqueda
    elegirCategoria(enlace);
    aplicarFiltros();
  });
});

// La búsqueda tiene prioridad: al escribir se vuelve a "Todos"
const enlaceTodos = document.querySelector('.categorias a[data-categoria="todos"]');

buscador.addEventListener("input", function () {
  if (normalizar(buscador.value) !== "") {
    elegirCategoria(enlaceTodos);
    enlaceTodos.parentElement.scrollLeft = 0; // en celular, para que se vea "Todos"
  }
  aplicarFiltros();
});

// 4b. Sugerencias e historial del buscador
const panelSugerencias = document.getElementById("sugerencias");
const CLAVE_HISTORIAL = "historialBusquedas";
const MAX_HISTORIAL = 8;      // cuántas búsquedas guarda
const MAX_SUGERENCIAS = 6;    // cuántas sugerencias muestra

// --- Historial (localStorage) ---
function leerHistorial() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_HISTORIAL)) || [];
  } catch (error) {
    return [];
  }
}

function guardarHistorial(lista) {
  try { localStorage.setItem(CLAVE_HISTORIAL, JSON.stringify(lista)); } catch (error) {}
}

function agregarAlHistorial(texto) {
  texto = texto.trim();
  if (!texto) return;
  // saca la misma búsqueda si ya estaba, y la pone primera
  const lista = leerHistorial().filter(function (t) {
    return normalizar(t) !== normalizar(texto);
  });
  lista.unshift(texto);
  guardarHistorial(lista.slice(0, MAX_HISTORIAL));
}

function borrarDelHistorial(texto) {
  guardarHistorial(leerHistorial().filter(function (t) { return t !== texto; }));
}

// --- Cuadro desplegable ---
function cerrarPanel() {
  panelSugerencias.classList.remove("abierto");
}

function dibujarPanel() {
  const texto = normalizar(buscador.value);
  const esHistorial = texto === "";
  let filas;

  if (esHistorial) {
    filas = leerHistorial();
  } else {
    const nombres = Array.from(new Set(catalogo.map(function (p) { return p.nombre; })));
    filas = nombres
      .filter(function (nombre) { return normalizar(nombre).includes(texto); })
      .slice(0, MAX_SUGERENCIAS);
  }

  panelSugerencias.innerHTML = "";
  if (filas.length === 0) { cerrarPanel(); return; }

  filas.forEach(function (nombre) {
    const li = document.createElement("li");
    li.textContent = nombre;
    li.dataset.valor = nombre;

    if (esHistorial) {               // solo el historial tiene la ×
      const x = document.createElement("button");
      x.type = "button";
      x.className = "borrar";
      x.textContent = "×";
      x.title = "Quitar del historial";
      x.dataset.borrar = nombre;
      li.appendChild(x);
    }
    panelSugerencias.appendChild(li);
  });

  panelSugerencias.classList.add("abierto");
}

function elegir(nombre) {
  buscador.value = nombre;
  elegirCategoria(enlaceTodos);      // la búsqueda se hace en todo el catálogo
  aplicarFiltros();                  // no salta solo, hay que llamarla
  agregarAlHistorial(nombre);
  cerrarPanel();
}

// --- Eventos ---
buscador.addEventListener("focus", dibujarPanel);   // al hacer clic: historial
buscador.addEventListener("input", dibujarPanel);   // al escribir: sugerencias

buscador.addEventListener("keydown", function (evento) {
  if (evento.key === "Enter") {
    agregarAlHistorial(buscador.value);
    cerrarPanel();
  }
  if (evento.key === "Escape") cerrarPanel();
});

panelSugerencias.addEventListener("click", function (evento) {
  evento.stopPropagation();          // para que no llegue al "cerrar al hacer clic afuera"

  const botonBorrar = evento.target.closest(".borrar");
  if (botonBorrar) {
    borrarDelHistorial(botonBorrar.dataset.borrar);
    dibujarPanel();                  // se redibuja sin esa búsqueda
    return;
  }

  const fila = evento.target.closest("li");
  if (fila) elegir(fila.dataset.valor);
});

// clic en cualquier otro lado: se cierra
document.addEventListener("click", function (evento) {
  if (!evento.target.closest(".caja-buscador")) cerrarPanel();
});

// En celular las categorías quedan fijas debajo de la barra superior,
// así que el CSS necesita saber cuánto mide la barra (cambia según la pantalla)
const barraSuperior = document.querySelector(".barra-superior");
new ResizeObserver(function () {
  document.documentElement.style.setProperty("--alto-barra", barraSuperior.offsetHeight + "px");
}).observe(barraSuperior);

// ---- Arranque: primero se pide el stock y recién después se dibuja ----
let productosListos = false;
contenedor.innerHTML = '<p style="grid-column: 1 / -1">Cargando productos...</p>';

cargarAgotados()
  .catch(function (error) {
    // Respaldo: la lista "sinStock" de productos.js
    console.warn("No se pudo leer la planilla de stock, uso productos.js:", error);
    return (typeof sinStock !== "undefined" ? sinStock : []).map(normalizar);
  })
  .then(function (agotados) {
    dibujarProductos(agotados);
    contenedor.appendChild(mensajeVacio);
    agruparPorCategoria();
    productosListos = true;
    aplicarFiltros(); // respeta lo que ya se haya buscado o elegido mientras cargaba
  });

// 5. Botones del carrito y pedido por WhatsApp
const NUMERO_WHATSAPP = "5493856479484"; // CAMBIAR por el número del negocio

const modalPedido = document.getElementById("modal-pedido");
const formPedido = document.getElementById("form-pedido");

document.getElementById("vaciar-carrito").addEventListener("click", function () {
  for (const nombre in items) {
    delete items[nombre];
  }
  mostrarCarrito();
});

document.getElementById("finalizar-compra").addEventListener("click", function () {
  if (Object.keys(items).length === 0) {
    alert("El carrito está vacío.");
    return;
  }
  panelCarrito.classList.remove("abierto");
  modalPedido.classList.add("abierto");
  document.getElementById("nombre-cliente").focus();
});

document.getElementById("cancelar-pedido").addEventListener("click", function () {
  modalPedido.classList.remove("abierto");
});

formPedido.addEventListener("submit", function (evento) {
  evento.preventDefault();

  const nombreCliente = document.getElementById("nombre-cliente").value.trim();
  const medioPago = document.querySelector('input[name="medio-pago"]:checked').value;

  let mensaje = "Hola! Quiero hacer un pedido:\n\n";
  let total = 0;

  for (const producto in items) {
    const item = items[producto];
    const subtotal = item.precio * item.cantidad;
    total += subtotal;
    mensaje += "- " + producto + " x" + item.cantidad + ": $" + subtotal.toLocaleString("es-AR") + "\n";
  }

  const t = calcularTotales();
  if (t.descuento > 0) {
    mensaje += "\nSubtotal: $" + t.subtotal.toLocaleString("es-AR");
    mensaje += "\nDescuento " + PORCENTAJE_DESCUENTO + "% (" + UNIDADES_PARA_DESCUENTO + " o más productos): -$" + t.descuento.toLocaleString("es-AR");
  }
  mensaje += "\nTotal: $" + t.total.toLocaleString("es-AR");
  mensaje += "\n\nNombre: " + nombreCliente;
  mensaje += "\nMedio de pago: " + medioPago;

  const enlace = "https://wa.me/" + NUMERO_WHATSAPP + "?text=" + encodeURIComponent(mensaje);
  window.open(enlace, "_blank");

  modalPedido.classList.remove("abierto");
});
// 6. Ventana "Cómo comprar"
const modalComo = document.getElementById("modal-como-comprar");

function cerrarComo() {
  modalComo.classList.remove("abierto");
}

document.getElementById("boton-como-comprar").addEventListener("click", function () {
  panelCarrito.classList.remove("abierto");   // si el carrito estaba abierto, lo cierra
  modalComo.classList.add("abierto");
});

document.getElementById("cerrar-como-comprar").addEventListener("click", cerrarComo);

// también se cierra tocando afuera de la ventana o con la tecla Esc
modalComo.addEventListener("click", function (evento) {
  if (evento.target === modalComo) cerrarComo();
});
document.addEventListener("keydown", function (evento) {
  if (evento.key === "Escape") cerrarComo();
});
// Cerrar el carrito con la cruz (o con la tecla Esc)
document.getElementById("cerrar-carrito").addEventListener("click", function () {
  panelCarrito.classList.remove("abierto");
});
document.addEventListener("keydown", function (evento) {
  if (evento.key === "Escape") panelCarrito.classList.remove("abierto");
});// 7. Ventana "Contacto"
const modalContacto = document.getElementById("modal-contacto");

function cerrarContacto() {
  modalContacto.classList.remove("abierto");
}

document.getElementById("boton-contacto").addEventListener("click", function () {
  panelCarrito.classList.remove("abierto");   // si el carrito estaba abierto, lo cierra
  modalContacto.classList.add("abierto");
});

document.getElementById("cerrar-contacto").addEventListener("click", cerrarContacto);

// también se cierra tocando afuera de la ventana o con la tecla Esc
modalContacto.addEventListener("click", function (evento) {
  if (evento.target === modalContacto) cerrarContacto();
});
document.addEventListener("keydown", function (evento) {
  if (evento.key === "Escape") cerrarContacto();
});

// 8. Ventana de detalle del producto (foto grande, características y beneficios)
const modalProducto = document.getElementById("modal-producto");
const detalleImagen = document.getElementById("detalle-imagen");
const detalleCategoria = document.getElementById("detalle-categoria");
const detalleNombre = document.getElementById("detalle-nombre");
const detalleSinStock = document.getElementById("detalle-sin-stock");
const detallePrecio = document.getElementById("detalle-precio");
const detalleCaracteristicas = document.getElementById("detalle-caracteristicas");
const detalleBeneficios = document.getElementById("detalle-beneficios");
const detalleVacio = document.getElementById("detalle-vacio");

// Llena una lista (<ul>) y muestra u oculta su bloque según tenga datos o no
function llenarSeccion(bloque, datos) {
  const lista = bloque.querySelector("ul");
  lista.innerHTML = "";

  const textos = [].concat(datos || []);   // acepta una lista o un solo texto
  textos.forEach(function (texto) {
    const li = document.createElement("li");
    li.textContent = texto;
    lista.appendChild(li);
  });

  bloque.classList.toggle("oculto", textos.length === 0);
  return textos.length > 0;
}

function abrirDetalle(articulo) {
  const producto = catalogo.find(function (p) {
    return p.nombre === articulo.dataset.nombre;
  });
  if (!producto) return;

  detalleImagen.src = producto.imagen;
  detalleImagen.alt = producto.nombre;
  detalleCategoria.textContent = [].concat(producto.categoria).map(nombreCategoria).join(", ");
  detalleNombre.textContent = producto.nombre;
  detallePrecio.textContent = "$ " + producto.precio.toLocaleString("es-AR", { minimumFractionDigits: 2 });
  detalleSinStock.classList.toggle("oculto", !articulo.classList.contains("sin-stock"));

  const hayCaracteristicas = llenarSeccion(detalleCaracteristicas, producto.caracteristicas);
  const hayBeneficios = llenarSeccion(detalleBeneficios, producto.beneficios);
  detalleVacio.classList.toggle("oculto", hayCaracteristicas || hayBeneficios);

  modalProducto.classList.add("abierto");
}

function cerrarDetalle() {
  modalProducto.classList.remove("abierto");
}

// Se abre tocando la foto, el nombre o "Ver detalles" de cualquier tarjeta
contenedor.addEventListener("click", function (evento) {
  if (!evento.target.closest(".ver-detalles, article img, article h2")) return;
  abrirDetalle(evento.target.closest("article"));
});

document.getElementById("cerrar-detalle").addEventListener("click", cerrarDetalle);

// también se cierra tocando afuera de la ventana o con la tecla Esc
modalProducto.addEventListener("click", function (evento) {
  if (evento.target === modalProducto) cerrarDetalle();
});
document.addEventListener("keydown", function (evento) {
  if (evento.key === "Escape") cerrarDetalle();
});

// 9. Banner de arriba (se desliza solo) y barra transparente
const TIEMPO_BANNER = typeof TIEMPO_ENTRE_BANNERS !== "undefined" ? TIEMPO_ENTRE_BANNERS : 5000;
const DURACION_DESLIZAMIENTO = 600; // milisegundos que tarda en deslizar de un banner al otro

(function iniciarBanner() {
  const barra = document.querySelector(".barra-superior");
  const banner = document.getElementById("banner");
  const lista = (typeof banners !== "undefined" ? banners : []).filter(function (b) {
    return b && b.imagen;
  });

  // Sin banners cargados: se esconde y la barra vuelve a ser blanca y fija, como antes
  if (lista.length === 0) {
    banner.classList.add("oculto");
    barra.classList.add("sin-banner");
    return;
  }

  const pista = document.getElementById("banner-pista");
  const cajaPuntos = document.getElementById("banner-puntos");
  const total = lista.length;
  const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const duracion = reducido ? 0 : DURACION_DESLIZAMIENTO;

  // ----- Armar los banners -----
  function crearSlide(datos, esCopia) {
    const slide = document.createElement("div");
    slide.className = "banner-slide";
    if (esCopia) slide.setAttribute("aria-hidden", "true");

    const imagen = document.createElement("img");
    imagen.src = datos.imagen;
    imagen.alt = esCopia ? "" : (datos.alt || "");
    imagen.draggable = false;

    let contenido = imagen;
    if (datos.imagenMovil) {
      const picture = document.createElement("picture");
      const fuente = document.createElement("source");
      fuente.media = "(max-width: 600px)";
      fuente.srcset = encodeURI(datos.imagenMovil);
      picture.append(fuente, imagen);
      contenido = picture;
    }

    if (datos.enlace) {
      const enlace = document.createElement("a");
      enlace.href = datos.enlace;
      if (/^https?:/i.test(datos.enlace)) {
        enlace.target = "_blank";
        enlace.rel = "noopener";
      }
      if (esCopia) enlace.tabIndex = -1;
      enlace.appendChild(contenido);
      slide.appendChild(enlace);
    } else {
      slide.appendChild(contenido);
    }
    return slide;
  }

  lista.forEach(function (datos) {
    pista.appendChild(crearSlide(datos, false));
  });

  // Se agrega una copia del primero al final: así, después del último, el
  // banner sigue deslizando hacia el costado en vez de "rebobinar" hasta el principio.
  if (total > 1) {
    pista.appendChild(crearSlide(lista[0], true));
  } else {
    banner.classList.add("banner-unico");
  }

  // ----- Movimiento -----
  let actual = 0;
  let animando = false;
  let temporizadorFin;

  const puntos = total > 1 ? lista.map(function (_, i) {
    const punto = document.createElement("button");
    punto.type = "button";
    punto.className = "banner-punto";
    punto.setAttribute("aria-label", "Ir al banner " + (i + 1));
    punto.addEventListener("click", function () {
      irA(i);
      programar();
    });
    cajaPuntos.appendChild(punto);
    return punto;
  }) : [];

  function marcarPunto() {
    const visible = actual % total;
    puntos.forEach(function (punto, i) {
      punto.classList.toggle("activo", i === visible);
    });
  }

  function ponerPosicion(indice) {
    pista.style.transform = "translateX(" + (-100 * indice) + "%)";
  }

  function saltarA(indice) {            // cambia de lugar sin animación
    pista.style.transition = "none";
    ponerPosicion(indice);
    actual = indice;
    void pista.offsetWidth;             // obliga al navegador a aplicar el cambio ya
    marcarPunto();
  }

  function deslizarA(indice) {
    clearTimeout(temporizadorFin);
    animando = true;
    pista.style.transition = "transform " + duracion + "ms ease-in-out";
    ponerPosicion(indice);
    actual = indice;
    marcarPunto();
    temporizadorFin = setTimeout(function () {
      animando = false;
      if (actual === total) saltarA(0); // llegó a la copia del primero: vuelve al verdadero sin que se note
    }, duracion + 50);
  }

  function siguiente() {
    if (animando || total < 2) return;
    deslizarA(actual + 1);
  }

  function anterior() {
    if (animando || total < 2) return;
    if (actual === 0) saltarA(total);   // se ubica en la copia del primero y retrocede desde ahí
    deslizarA(actual - 1);
  }

  function irA(indice) {
    if (animando || indice === actual) return;
    deslizarA(indice);
  }

  saltarA(0);

  // ----- Pasar solo cada tanto -----
  let temporizadorAuto;
  let pausado = false;

  function programar() {
    clearTimeout(temporizadorAuto);
    if (total < 2 || reducido || pausado || document.hidden) return;
    temporizadorAuto = setTimeout(function () {
      siguiente();
      programar();
    }, TIEMPO_BANNER);
  }

  function pausar(valor) {
    pausado = valor;
    programar();
  }

  // Se frena mientras el mouse está encima o hay un botón del banner con foco
  if (window.matchMedia("(hover: hover)").matches) {
    banner.addEventListener("mouseenter", function () { pausar(true); });
    banner.addEventListener("mouseleave", function () { pausar(false); });
  }
  banner.addEventListener("focusin", function () { pausar(true); });
  banner.addEventListener("focusout", function () { pausar(false); });
  document.addEventListener("visibilitychange", programar);

  document.getElementById("banner-siguiente").addEventListener("click", function () {
    siguiente();
    programar();
  });
  document.getElementById("banner-anterior").addEventListener("click", function () {
    anterior();
    programar();
  });

  // Deslizar con el dedo en el celular
  let inicioX = 0;
  let inicioY = 0;
  banner.addEventListener("touchstart", function (evento) {
    inicioX = evento.touches[0].clientX;
    inicioY = evento.touches[0].clientY;
  }, { passive: true });
  banner.addEventListener("touchend", function (evento) {
    const toque = evento.changedTouches[0];
    const dx = toque.clientX - inicioX;
    const dy = toque.clientY - inicioY;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx < 0) siguiente(); else anterior();
    programar();
  }, { passive: true });

  programar();

  // ----- Barra transparente -----
  // Es transparente solo mientras se ve el banner y nadie la está usando.
  // Solo en pantallas grandes: en el celular la barra tiene varias filas y taparía el banner
  const pantallaGrande = window.matchMedia("(min-width: 801px)");
  let mouseEncima = false;

  function tieneFoco() {
    try {
      return barra.contains(document.activeElement) && document.activeElement.matches(":focus-visible");
    } catch (error) {
      return false;
    }
  }

  function actualizarBarra() {
    const pasoElBanner = window.scrollY >= banner.offsetHeight - barra.offsetHeight;
    const carritoAbierto = panelCarrito.classList.contains("abierto");
    barra.classList.toggle(
      "barra-transparente",
      pantallaGrande.matches && !pasoElBanner && !mouseEncima && !tieneFoco() && !carritoAbierto
    );
  }

  barra.addEventListener("mouseenter", function () { mouseEncima = true; actualizarBarra(); });
  barra.addEventListener("mouseleave", function () { mouseEncima = false; actualizarBarra(); });
  barra.addEventListener("focusin", actualizarBarra);
  barra.addEventListener("focusout", function () { setTimeout(actualizarBarra, 0); });
  window.addEventListener("scroll", actualizarBarra, { passive: true });
  window.addEventListener("resize", actualizarBarra);
  new MutationObserver(actualizarBarra).observe(panelCarrito, { attributes: true, attributeFilter: ["class"] });

  actualizarBarra();
})();

// 10. Tema claro / oscuro (el tema inicial lo elige el <script> de index.html)
const raiz = document.documentElement;
const botonTema = document.getElementById("boton-tema");
let temporizadorTema;

function aplicarTema(tema) {
  raiz.dataset.tema = tema;
  const texto = tema === "oscuro" ? "Cambiar a tema claro" : "Cambiar a tema oscuro";
  botonTema.setAttribute("aria-label", texto);
  botonTema.title = texto;
}

function cambiarConTransicion(tema) {
  raiz.classList.add("cambiando-tema");
  aplicarTema(tema);
  clearTimeout(temporizadorTema);
  temporizadorTema = setTimeout(function () {
    raiz.classList.remove("cambiando-tema");
  }, 450);
}

aplicarTema(raiz.dataset.tema);

botonTema.addEventListener("click", function () {
  const nuevo = raiz.dataset.tema === "oscuro" ? "claro" : "oscuro";
  cambiarConTransicion(nuevo);
  try { localStorage.setItem("tema", nuevo); } catch (error) {} // recuerda la elección
});
