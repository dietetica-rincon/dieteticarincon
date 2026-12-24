// ---------------------------------------------------------------
// BANNERS DE LA PARTE SUPERIOR
//
// Para AGREGAR uno:
//   1) Guardá la imagen en la carpeta  img/banners
//      (nombre sin espacios ni acentos, por ejemplo: oferta-enero.jpg)
//   2) Copiá un bloque { ... }, pegalo debajo del último y cambiá los datos.
//      Todos los bloques menos el último terminan con coma.
//
// Para SACAR uno: borrá su bloque entero (o convertilo en comentario).
// Se muestran en este orden y se deslizan solos.
//
// Datos de cada banner:
//   imagen       (obligatorio) foto para computadora. Medida ideal: 1600 x 500 px
//   imagenMovil  (opcional)    foto para celular.      Medida ideal:  800 x 470 px
//   alt          (recomendado) texto corto que describe el banner
//   enlace       (opcional)    a dónde lleva al tocarlo. Ej: "https://wa.me/5493856479484"
//                              Si no querés enlace, dejalo vacío: ""
//
// IMPORTANTE: en computadora la barra de arriba (logo, buscador y botones)
// flota sobre el banner y tapa su cuarto superior. No pongas textos
// importantes ahí. En celular la barra va aparte y no tapa nada.
// ---------------------------------------------------------------

const TIEMPO_ENTRE_BANNERS = 5000; // milisegundos (5000 = 5 segundos)

const banners = [
  {
    imagen: "img/banner-1.jpg",
    imagenMovil: "img/banner-1-movil.jpg",
    alt: "Bienvenido a Dietética Rincón. Hacé tu pedido online.",
    enlace: ""
  },
  {
    imagen: "img/banner-2.jpg",
    imagenMovil: "img/banner-2-movil.jpg",
    alt: "5% de descuento llevando 10 o más unidades",
    enlace: ""
  },
  {
    imagen: "img/banner-3.jpg",
    imagenMovil: "img/banner-3-movil.jpg",
    alt: "Yerbas, frutos secos, semillas y más",
    enlace: ""
  }
];
