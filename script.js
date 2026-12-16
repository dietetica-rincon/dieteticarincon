// 1. Dibujar los productos en la página
const contenedor = document.getElementById("productos");

// Toma el nombre lindo de la categoría desde el menú de la izquierda
function nombreCategoria(clave) {
  const enlace = document.querySelector('.categorias a[data-categoria="' + clave + '"]');
  return enlace ? enlace.textContent.trim() : clave;
}

catalogo.forEach(function (p) {
  // ¿Está en la lista "sinStock" de productos.js? (no importan mayúsculas ni acentos)
  const agotado =
    typeof sinStock !== "undefined" &&
    sinStock.map(normalizar).includes(normalizar(p.nombre));

  contenedor.innerHTML += `
    <article class="${agotado ? "sin-stock" : ""}" data-nombre="${p.nombre}" data-precio="${p.precio}" data-categoria="${[].concat(p.categoria).join(',')}">
      ${agotado ? '<span class="cartel-sin-stock">Sin stock</span>' : ""}
      <img src="${p.imagen}" alt="${p.nombre}">
      <p class="categoria-producto">${[].concat(p.categoria).map(nombreCategoria).join(", ")}</p>
      <h2>${p.nombre}</h2>
      <p class="precio">$ ${p.precio.toLocaleString("es-AR", { minimumFractionDigits: 2 })}</p>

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
});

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
const UNIDADES_PARA_DESCUENTO = 5;  // el descuento se aplica con MÁS de 5 unidades
const PORCENTAJE_DESCUENTO = 10;

function calcularTotales() {
  let unidades = 0;
  let subtotal = 0;
  for (const nombre in items) {
    unidades += items[nombre].cantidad;
    subtotal += items[nombre].precio * items[nombre].cantidad;
  }
  const descuento =
    unidades > UNIDADES_PARA_DESCUENTO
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
    const faltan = UNIDADES_PARA_DESCUENTO + 1 - t.unidades;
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

const botonesAgregar = document.querySelectorAll("button.boton");

botonesAgregar.forEach(function (boton) {
  boton.addEventListener("click", function () {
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
      items[nombre] = { precio: precio, cantidad: cantidad };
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
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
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
    spanNombre.textContent = nombre;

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
contenedor.appendChild(mensajeVacio);

// Ordenar por categoría y poner un título antes de cada grupo (se ve solo en "Todos")
// El orden de los grupos es el mismo del menú de la izquierda.
const gruposCategoria = {};   // clave normalizada -> lista de tarjetas
const titulosCategoria = {};  // clave normalizada -> elemento del título

(function agruparPorCategoria() {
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

  aplicarFiltros();
})();

function aplicarFiltros() {
  const texto = normalizar(buscador.value);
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
    titulo.style.display = categoriaActual === "todos" && visibles > 0 ? "" : "none";
  });

  mensajeVacio.style.display = coincidencias === 0 ? "block" : "none";
}

enlacesCategoria.forEach(function (enlace) {
  enlace.addEventListener("click", function (evento) {
    evento.preventDefault();

    categoriaActual = normalizar(enlace.dataset.categoria);
    aplicarFiltros();

    enlacesCategoria.forEach(function (otro) {
      otro.classList.remove("activa");
    });
    enlace.classList.add("activa");
  });
});

buscador.addEventListener("input", aplicarFiltros);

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
    mensaje += "\nDescuento " + PORCENTAJE_DESCUENTO + "% (más de " + UNIDADES_PARA_DESCUENTO + " productos): -$" + t.descuento.toLocaleString("es-AR");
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
