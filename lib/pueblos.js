// Pueblos del Alto Putumayo con página propia de lugares y fotos/vídeos.
// Colón conserva su página /colon (con eventos, clima y contador de visitas);
// los demás usan /pueblos/<slug>.
export const PUEBLOS = [
  {
    slug: "colon",
    nombre: "Colón",
    ruta: "/colon",
    descripcion: "Eventos y cultura de nuestro pueblo.",
  },
  {
    slug: "sibundoy",
    nombre: "Sibundoy",
    ruta: "/pueblos/sibundoy",
    descripcion: "Sibundoy, en el corazón del Valle: sus lugares, su gente y su cultura.",
  },
  {
    slug: "santiago",
    nombre: "Santiago",
    ruta: "/pueblos/santiago",
    descripcion: "Santiago, Putumayo: conoce sus lugares y comparte lo mejor del pueblo.",
  },
  {
    slug: "san-francisco",
    nombre: "San Francisco",
    ruta: "/pueblos/san-francisco",
    descripcion: "San Francisco, Putumayo: lugares, paisajes y gente del Valle de Sibundoy.",
  },
];

export const pueblosPorSlug = Object.fromEntries(PUEBLOS.map((p) => [p.slug, p]));
export const esPuebloValido = (slug) => Object.prototype.hasOwnProperty.call(pueblosPorSlug, slug);
