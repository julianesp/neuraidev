"use client";

import { createContext, useContext, useState, useEffect, useMemo, useRef } from "react";
import { tieneConsentimiento, obtenerVisitanteId, EVENTO_CONSENT } from "@/lib/consentimientoCookies";
import { useToast } from "@/contexts/ToastContext";
import { calcularDescuentosPromociones } from "@/lib/promociones";
import { useUser } from "@clerk/nextjs";
import { montoDescuentoCliente, descuentoUsable, baseDescuentoCliente } from "@/lib/descuento-cliente";
import { leerMetadata, stockDeColor } from "@/lib/stockColor";
import { buildProductUrl, generateProductSlug } from "@/utils/slugify";

const CartContext = createContext();

export function CartProvider({ children }) {
  const [cart, setCart] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  // Promociones vigentes (p. ej. "10% llevando 5 o más"): el descuento se
  // calcula con lo que hay en el carrito, igual que el checkout en el servidor.
  const [promociones, setPromociones] = useState([]);
  const toast = useToast();
  // 15% de cliente de servicio técnico (una compra), activado por el admin
  const { user } = useUser();

  useEffect(() => {
    fetch("/api/promociones?activas=true")
      .then((r) => r.json())
      .then((d) => setPromociones(d.promociones || []))
      .catch(() => {});
  }, []);

  // Cargar carrito del localStorage al iniciar
  useEffect(() => {
    const savedCart = localStorage.getItem("neuraidev_cart");
    if (savedCart) {
      try {
        const parsedCart = JSON.parse(savedCart);
        setCart(parsedCart);
      } catch (err) {
        console.error("Error al cargar carrito:", err);
      }
    }
  }, []);

  // Guardar carrito en localStorage cuando cambie
  useEffect(() => {
    localStorage.setItem("neuraidev_cart", JSON.stringify(cart));
  }, [cart]);

  // Copia del carrito en el servidor para el panel (/dashboard/cookies), solo
  // si el visitante aceptó cookies de estadísticas. Espera 2 s entre cambios.
  const ultimoEnviado = useRef(null);
  const [consentVersion, setConsentVersion] = useState(0);
  useEffect(() => {
    const alCambiar = () => setConsentVersion((v) => v + 1);
    window.addEventListener(EVENTO_CONSENT, alCambiar);
    return () => window.removeEventListener(EVENTO_CONSENT, alCambiar);
  }, []);
  useEffect(() => {
    if (!tieneConsentimiento("estadisticas")) return;
    const items = cart.map((it) => ({
      id: it.id,
      nombre: it.nombre,
      cantidad: it.cantidad,
      precio: it.precio,
      variacion: typeof it.variacion === "string" ? it.variacion : null,
    }));
    const firma = JSON.stringify(items);
    if (firma === ultimoEnviado.current) return;
    // Un carrito vacío al entrar no se envía (no hay nada que mostrar)
    if (items.length === 0 && ultimoEnviado.current === null) return;
    const t = setTimeout(() => {
      ultimoEnviado.current = firma;
      fetch("/api/cookies/carrito", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vid: obtenerVisitanteId(), items }),
        keepalive: true,
      }).catch(() => {});
    }, 2000);
    return () => clearTimeout(t);
  }, [cart, consentVersion]);

  // Verificar stock disponible
  const checkStock = async (productId) => {
    throw new Error('Not implemented: migrating to Cloudflare D1');
  };

  // Agregar producto al carrito
  const addToCart = async (producto, cantidad = 1, variacion = null) => {
    // Producto con colores: el color es obligatorio (el stock se lleva por color).
    // Los botones rápidos de las tarjetas no lo eligen: se lleva al cliente a la
    // ficha para que lo elija ahí.
    const colores = leerMetadata(producto?.metadata).colores_disponibles;
    if (Array.isArray(colores) && colores.length > 0 && !(typeof variacion === "string" && colores.includes(variacion))) {
      if (colores.length === 1) {
        variacion = colores[0];
      } else {
        toast.warning("Este producto viene en varios colores: elige el tuyo.", {
          title: "Elige el color",
          duration: 4000,
        });
        if (typeof window !== "undefined") {
          window.location.href = buildProductUrl(
            producto.categoria || "generales",
            generateProductSlug(producto)
          );
        }
        return false;
      }
    }

    // Tope de unidades: las del color elegido si el producto lleva stock por color
    const stockGeneral = producto.stock ?? 999;
    const deColor = stockDeColor(producto?.metadata, variacion);
    const stockAgregado = deColor === null ? stockGeneral : Math.min(deColor, stockGeneral);

    setCart((prevCart) => {
      const existingItemIndex = prevCart.findIndex(
        (item) =>
          item.id === producto.id &&
          JSON.stringify(item.variacion) === JSON.stringify(variacion),
      );

      if (existingItemIndex > -1) {
        const newCart = [...prevCart];
        const previo = newCart[existingItemIndex];
        newCart[existingItemIndex] = {
          ...previo,
          stock: stockAgregado,
          cantidad: Math.min(previo.cantidad + cantidad, stockAgregado),
        };
        return newCart;
      }

      // Normalizar imágenes: el producto puede traer `imagenes` como array
      // de objetos {url}, array de strings, o un JSON string ("[...]").
      // También soporta `imagen_principal` (productos de la tabla D1).
      let imagenesArr = producto.imagenes;
      if (typeof imagenesArr === "string" && imagenesArr.trim().startsWith("[")) {
        try {
          imagenesArr = JSON.parse(imagenesArr);
        } catch {
          imagenesArr = null;
        }
      }
      if (!Array.isArray(imagenesArr)) {
        imagenesArr = producto.imagen ? [producto.imagen] : [];
      }
      const primeraImagen =
        producto.imagen_principal ||
        (imagenesArr[0] && typeof imagenesArr[0] === "object"
          ? imagenesArr[0].url
          : imagenesArr[0]) ||
        producto.imagen ||
        null;

      const newItem = {
        id: producto.id,
        nombre: producto.nombre,
        precio: producto.precio,
        // precio normal tachado si ya viene con oferta/campaña (el 15% de
        // cliente no se suma sobre productos rebajados)
        precioAnterior: producto.precioAnterior || null,
        imagen: primeraImagen,
        imagenes: imagenesArr,
        cantidad,
        variacion,
        categoria: producto.categoria,
        stock: stockAgregado,
        metadata: producto.metadata || {},
        // seller_clerk_user_id solo aplica a tiendas externas (tienen seller_whatsapp)
        seller_clerk_user_id: producto.seller_whatsapp ? (producto.seller_clerk_user_id || null) : null,
        seller_whatsapp: producto.seller_whatsapp || null,
        seller_nombre: producto.seller_nombre || null,
      };
      return [...prevCart, newItem];
    });

    return true;
  };

  // Remover producto del carrito
  const removeFromCart = (itemId, variacion = null) => {
    setCart((prevCart) =>
      prevCart.filter(
        (item) =>
          !(
            item.id === itemId &&
            JSON.stringify(item.variacion) === JSON.stringify(variacion)
          ),
      ),
    );
  };

  // Actualizar cantidad de un producto
  const updateQuantity = async (itemId, variacion, newQuantity) => {
    if (newQuantity <= 0) {
      removeFromCart(itemId, variacion);
      return true;
    }

    setCart((prevCart) =>
      prevCart.map((item) =>
        item.id === itemId &&
        JSON.stringify(item.variacion) === JSON.stringify(variacion)
          ? { ...item, cantidad: newQuantity }
          : item,
      ),
    );

    return true;
  };

  // Limpiar carrito
  const clearCart = () => {
    setCart([]);
  };

  // Obtener cantidad total de items
  const getTotalItems = () => {
    return cart.reduce((total, item) => total + item.cantidad, 0);
  };

  // Subtotal sin promociones
  const getSubtotal = () => {
    return cart.reduce((total, item) => total + item.precio * item.cantidad, 0);
  };

  // Descuentos de promociones sobre los productos propios del carrito
  const promosCarrito = useMemo(
    () =>
      calcularDescuentosPromociones(
        cart
          .filter((item) => !item.seller_clerk_user_id)
          .map((item) => ({ id: item.id, cantidad: item.cantidad, precio: item.precio })),
        promociones,
      ),
    [cart, promociones],
  );

  // Parte del descuento de promociones que le toca a una línea del carrito
  // (si hay varias líneas del mismo producto, p. ej. colores, se reparte
  // según la cantidad de cada una). Sirve para mostrar el precio con
  // descuento en cada producto y no solo en el total.
  const getDescuentoLinea = (item) => {
    if (item.seller_clerk_user_id) return 0;
    const monto = promosCarrito.porLinea[String(item.id)] || 0;
    if (!monto) return 0;
    const totalProducto = cart
      .filter((i) => String(i.id) === String(item.id) && !i.seller_clerk_user_id)
      .reduce((s, i) => s + i.cantidad, 0);
    return totalProducto ? Math.round((monto * item.cantidad) / totalProducto) : 0;
  };

  // 15% de cliente sobre los productos propios, igual que en el checkout del
  // servidor. Los descuentos no se suman: no aplica a productos con oferta,
  // campaña o promoción por cantidad.
  const lineasPropias = cart.filter((item) => !item.seller_clerk_user_id);
  const baseCliente = baseDescuentoCliente(
    lineasPropias.map((item) => ({
      subtotal: item.precio * item.cantidad,
      rebajado:
        Number(item.precioAnterior) > Number(item.precio) ||
        Boolean(promosCarrito.porLinea[String(item.id)]),
    })),
  );
  const descuentoCliente = montoDescuentoCliente(baseCliente, user?.publicMetadata);
  // Tiene el 15% disponible pero todo lo del carrito ya está rebajado: lo
  // conserva para otra compra (se avisa en el carrito)
  const descuentoClienteGuardado =
    descuentoCliente === 0 && lineasPropias.length > 0 && Boolean(descuentoUsable(user?.publicMetadata));

  // Total a pagar (con promociones y descuento de cliente)
  const getTotalPrice = () => getSubtotal() - promosCarrito.total - descuentoCliente;

  // Abrir/cerrar carrito
  const toggleCart = () => {
    setIsOpen((prev) => !prev);
  };

  const value = {
    cart,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    getTotalItems,
    getTotalPrice,
    getSubtotal,
    descuentosPromociones: promosCarrito.descuentos,
    getDescuentoLinea,
    descuentoCliente: descuentoCliente > 0
      ? {
          monto: descuentoCliente,
          porcentaje: descuentoUsable(user?.publicMetadata)?.porcentaje,
          origen: descuentoUsable(user?.publicMetadata)?.origen || "calificacion",
        }
      : null,
    descuentoClienteGuardado,
    promociones,
    checkStock,
    isOpen,
    toggleCart,
    setIsOpen,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart debe usarse dentro de un CartProvider");
  }
  return context;
}
