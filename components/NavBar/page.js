"use client";
import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import styles from "@/components/NavBar/NavBar.module.scss";
import ThemeSwitcher from "@/app/_components/ThemeSwitcher";
import AccesibilidadMenu from "@/app/_components/AccesibilidadMenu";
import useUbicacionA11y from "@/hooks/useUbicacionA11y";
import StoreStatus from "../StoreStatus";
import {
  SignInButton,
  SignedIn,
  SignedOut,
  UserButton,
  useUser,
} from "@clerk/nextjs";
import { esES } from "@clerk/localizations/es-ES";
import { isAdmin } from "@/lib/auth/roles";
import CartIcon from "../CartIcon";
import GlobalSearch from "../GlobalSearch/GlobalSearch";
import { useMinecraftTheme } from "@/contexts/MinecraftThemeContext";
import LogoNeurai from "@/components/LogoNeurai/LogoNeurai";
import {
  Smartphone,
  Laptop,
  Package,
  LayoutGrid,
  Wrench,
  CodeXml,
  ChevronRight,
} from "lucide-react";

const AVISO_SENSORES =
  "Tu navegador está bloqueando los sensores de movimiento en este sitio. Permítelos en la configuración del sitio (Sensores de movimiento) y vuelve a tocar el botón.";

const NavBar = () => {
  const { user } = useUser();
  const { isMinecraftTheme, toggleMinecraftTheme } = useMinecraftTheme();
  const ubicacionA11y = useUbicacionA11y(); // dónde va el botón de accesibilidad según el ancho
  const [burgerOpen, setBurgerOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [serviciosDropdownOpen, setServiciosDropdownOpen] = useState(false);
  const [negociosDropdownOpen, setNegociosDropdownOpen] = useState(false);
  const [showAccessibilityPanel, setShowAccessibilityPanel] = useState(false);
  const menuRef = useRef(null);
  const dropdownRef = useRef(null);
  const serviciosDropdownRef = useRef(null);
  const negociosDropdownRef = useRef(null);

  const [mounted, setMounted] = useState(false);

  // Navegar el menú móvil inclinando el celular (opcional, se activa con un toque)
  const listaMenuRef = useRef(null);
  const [inclinacionDisponible, setInclinacionDisponible] = useState(false);
  const [inclinacionActiva, setInclinacionActiva] = useState(false);
  const [inclinacionAviso, setInclinacionAviso] = useState("");

  // Verificar si el usuario es administrador o dueño de tienda
  const userIsAdmin = user && isAdmin(user);
  const userIsTienda = user?.publicMetadata?.role === "tienda";

  const menuBurger = () => {
    setBurgerOpen(!burgerOpen);
  };

  // iOS (y algunos navegadores como Brave) piden permiso para leer el
  // movimiento, y solo tras un toque del usuario
  const alternarInclinacion = async () => {
    setInclinacionAviso("");
    if (inclinacionActiva) {
      setInclinacionActiva(false);
      return;
    }
    const Evento = window.DeviceOrientationEvent;
    if (!Evento) {
      setInclinacionAviso("Tu celular no permite navegar inclinando.");
      return;
    }
    if (typeof Evento.requestPermission === "function") {
      try {
        const permiso = await Evento.requestPermission();
        if (permiso !== "granted") {
          setInclinacionAviso(AVISO_SENSORES);
          return;
        }
      } catch {
        setInclinacionAviso(AVISO_SENSORES);
        return;
      }
    }
    setInclinacionActiva(true);
  };

  const toggleDropdown = (e) => {
    e.preventDefault();
    setDropdownOpen(!dropdownOpen);
    setServiciosDropdownOpen(false); // Close other dropdown
    setNegociosDropdownOpen(false); // Close other dropdown
  };

  const toggleServiciosDropdown = (e) => {
    e.preventDefault();
    setServiciosDropdownOpen(!serviciosDropdownOpen);
    setDropdownOpen(false); // Close other dropdown
    setNegociosDropdownOpen(false); // Close other dropdown
  };

  const toggleNegociosDropdown = (e) => {
    e.preventDefault();
    setNegociosDropdownOpen(!negociosDropdownOpen);
    setDropdownOpen(false); // Close other dropdown
    setServiciosDropdownOpen(false); // Close other dropdown
  };

  // Manejadores de hover para desktop
  const handleTiendaMouseEnter = () => {
    if (window.innerWidth >= 1024) {
      setDropdownOpen(true);
      setServiciosDropdownOpen(false);
      setNegociosDropdownOpen(false);
    }
  };

  const handleTiendaMouseLeave = () => {
    // No hacer nada aquí - el dropdown se cerrará solo cuando el mouse salga completamente
  };

  const handleServiciosMouseEnter = () => {
    if (window.innerWidth >= 1024) {
      setServiciosDropdownOpen(true);
      setDropdownOpen(false);
      setNegociosDropdownOpen(false);
    }
  };

  const handleServiciosMouseLeave = () => {
    // No hacer nada aquí - el dropdown se cerrará solo cuando el mouse salga completamente
  };

  const handleNegociosMouseEnter = () => {
    if (window.innerWidth >= 1024) {
      setNegociosDropdownOpen(true);
      setDropdownOpen(false);
      setServiciosDropdownOpen(false);
    }
  };

  const handleNegociosMouseLeave = () => {
    // No hacer nada aquí - el dropdown se cerrará solo cuando el mouse salga completamente
  };

  // Teclado: al enfocar con Tab el menú se abre (escritorio), Escape lo cierra
  // y al salir el foco del grupo se cierra. El ratón y el táctil siguen igual.
  const tecladoSubmenu = (abrir, cerrar) => ({
    onFocus: (e) => {
      if (window.innerWidth >= 1024 && e.target.matches?.(":focus-visible")) {
        abrir();
      }
    },
    onBlur: (e) => {
      if (!e.currentTarget.contains(e.relatedTarget)) cerrar();
    },
    onKeyDown: (e) => {
      if (e.key === "Escape") {
        cerrar();
        e.currentTarget.querySelector("a")?.focus();
      }
    },
  });

  const handleLinkClick = () => {
    setBurgerOpen(false); // Close the menu when a link is clicked
    setDropdownOpen(false); // Close the dropdown when a link is clicked
    setServiciosDropdownOpen(false); // Close the servicios dropdown when a link is clicked
    setNegociosDropdownOpen(false); // Close the negocios dropdown when a link is clicked
  };

  const handleOutsideClick = (event) => {
    if (menuRef.current && !menuRef.current.contains(event.target)) {
      setBurgerOpen(false); // Close the menu when clicking outside
    }

    // Close dropdown when clicking outside of it
    if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
      setDropdownOpen(false);
    }

    // Close servicios dropdown when clicking outside of it
    if (
      serviciosDropdownRef.current &&
      !serviciosDropdownRef.current.contains(event.target)
    ) {
      setServiciosDropdownOpen(false);
    }

    // Close negocios dropdown when clicking outside of it
    if (
      negociosDropdownRef.current &&
      !negociosDropdownRef.current.contains(event.target)
    ) {
      setNegociosDropdownOpen(false);
    }
  };

  // Solo en pantallas táctiles con sensor de orientación
  useEffect(() => {
    setInclinacionDisponible(
      "DeviceOrientationEvent" in window &&
        window.matchMedia("(pointer: coarse)").matches,
    );
  }, []);

  // Al cerrar el menú se apaga la inclinación
  useEffect(() => {
    if (!burgerOpen) {
      setInclinacionActiva(false);
      setInclinacionAviso("");
    }
  }, [burgerOpen]);

  // Inclinar hacia adelante baja por la lista; hacia atrás, sube.
  // La posición en que se activa es el punto neutro, con un margen
  // para que el menú no se mueva con temblores pequeños.
  useEffect(() => {
    if (!inclinacionActiva || !burgerOpen) return;
    const lista = listaMenuRef.current;
    if (!lista) return;

    const ZONA_MUERTA = 6; // grados
    const VELOCIDAD_MAX = 12; // px por cuadro
    let base = null;
    let inclinacion = 0;
    let recibido = false;
    let cuadro;

    const leer = (e) => {
      if (e.beta == null) return;
      recibido = true;
      if (base === null) base = e.beta;
      inclinacion = e.beta - base;
    };

    const mover = () => {
      const exceso = Math.abs(inclinacion) - ZONA_MUERTA;
      if (exceso > 0) {
        const velocidad = Math.min(exceso * 0.6, VELOCIDAD_MAX);
        lista.scrollTop += inclinacion < 0 ? velocidad : -velocidad;
      }
      cuadro = requestAnimationFrame(mover);
    };

    const sinSensor = setTimeout(() => {
      if (!recibido) {
        setInclinacionActiva(false);
        setInclinacionAviso(AVISO_SENSORES);
      }
    }, 1200);

    window.addEventListener("deviceorientation", leer);
    cuadro = requestAnimationFrame(mover);
    return () => {
      window.removeEventListener("deviceorientation", leer);
      cancelAnimationFrame(cuadro);
      clearTimeout(sinSensor);
    };
  }, [inclinacionActiva, burgerOpen]);

  useEffect(() => {
    setMounted(true);
    document.addEventListener("click", handleOutsideClick);
    return () => {
      document.removeEventListener("click", handleOutsideClick);
    };
  }, []);

  return (
    <div
      className={`${styles.container} dark:text-white`}
      ref={menuRef}
    >
      <div className={styles.logo}>
        <Link href="/" aria-label="Ir a la página principal">
          <div className={styles.container__principal}>
            <LogoNeurai
              size="var(--nav-logo-size, 50px)"
              title="Neurai.dev - Logo de la empresa"
            />
          </div>
        </Link>
      </div>

      {/* <div className={styles.storeStatusWrapper}>
        <StoreStatus />
      </div> */}

      <div className={styles.themeSwitcher}>
        <ThemeSwitcher />
        {ubicacionA11y === "tema" && <AccesibilidadMenu variante="tema" />}
      </div>

      <nav className={styles.nav_container} aria-label="Navegación principal">
        <ul
          ref={listaMenuRef}
          className={`${styles.enlaces__menu}  ${
            burgerOpen ? styles.open : styles.closed
          } `}
        >
          <li>
            <Link
              className="text-black"
              href="/"
              onClick={handleLinkClick}
              title="Ir a la página principal"
            >
              Inicio
            </Link>
          </li>
          <li>
            <Link
              href="/blog"
              title="Ir al blog"
              onClick={handleLinkClick}
            >
              Blog
            </Link>
          </li>

          {/* Dropdown de Tienda */}
          <li
            ref={dropdownRef}
            className={styles.dropdownContainer}
            {...tecladoSubmenu(handleTiendaMouseEnter, () => setDropdownOpen(false))}
            onMouseEnter={handleTiendaMouseEnter}
            onMouseLeave={() => {
              if (window.innerWidth >= 1024) {
                setTimeout(() => setDropdownOpen(false), 300);
              }
            }}
          >
            <Link
              href="/accesorios"
              title="Ir a la tienda de productos"
              aria-haspopup="true"
              aria-expanded={dropdownOpen}
              className={`${styles.dropdown_toggle} ${dropdownOpen ? styles.active : ""}`}
              onClick={(e) => {
                // Solo prevenir navegación en móvil para toggle
                if (window.innerWidth < 1024) {
                  e.preventDefault();
                  toggleDropdown(e);
                }
              }}
            >
              Productos{" "}
              <span
                className={`${styles.dropdown_arrow} ${dropdownOpen ? styles.rotated : ""}`}
                aria-hidden="true"
              >
                ▾
              </span>
            </Link>
            {dropdownOpen && (
              <ul className={styles.dropdown}>
                {[
                  {
                    href: "/accesorios/celulares",
                    label: "Accesorios Celulares",
                    title: "Accesorios para celulares",
                    Icon: Smartphone,
                  },
                  {
                    href: "/accesorios/computadoras",
                    label: "Accesorios computadoras",
                    Icon: Laptop,
                  },
                  {
                    href: "/accesorios/generales",
                    label: "Generales",
                    Icon: Package,
                  },
                ].map(({ href, label, title, Icon }, i) => (
                  <li key={href} style={{ "--i": i }}>
                    <Link
                      href={href}
                      onClick={handleLinkClick}
                      title={title}
                      className={styles.dropdown_item}
                    >
                      <span className={styles.dropdown_icon} aria-hidden="true">
                        <Icon size={20} strokeWidth={2} />
                      </span>
                      <span className={styles.dropdown_label}>{label}</span>
                      <ChevronRight
                        className={styles.dropdown_chevron}
                        size={18}
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>

          {/* Dropdown de Servicios */}
          <li
            ref={serviciosDropdownRef}
            className={styles.dropdownContainer}
            {...tecladoSubmenu(handleServiciosMouseEnter, () => setServiciosDropdownOpen(false))}
            onMouseEnter={handleServiciosMouseEnter}
            onMouseLeave={() => {
              if (window.innerWidth >= 1024) {
                setTimeout(() => setServiciosDropdownOpen(false), 300);
              }
            }}
          >
            <Link
              href="/servicios"
              title="Ver servicios profesionales"
              aria-haspopup="true"
              aria-expanded={serviciosDropdownOpen}
              className={`${styles.dropdown_toggle} ${serviciosDropdownOpen ? styles.active : ""}`}
              onClick={(e) => {
                // Solo prevenir navegación en móvil para toggle
                if (window.innerWidth < 1024) {
                  e.preventDefault();
                  toggleServiciosDropdown(e);
                }
              }}
            >
              Servicios{" "}
              <span
                className={`${styles.dropdown_arrow} ${serviciosDropdownOpen ? styles.rotated : ""}`}
                aria-hidden="true"
              >
                ▾
              </span>
            </Link>
            {serviciosDropdownOpen && (
              <ul className={styles.dropdown}>
                {[
                  {
                    href: "/servicios",
                    label: "Ver servicios profesionales",
                    title: "Ver todos los servicios profesionales",
                    Icon: LayoutGrid,
                  },
                  {
                    href: "/servicios/tecnico-sistemas",
                    label: "Técnico en Sistemas",
                    title: "Técnico en sistemas",
                    Icon: Wrench,
                  },
                  {
                    href: "/servicios/desarrollador-software",
                    label: "Desarrollador Web",
                    Icon: CodeXml,
                  },
                ].map(({ href, label, title, Icon }, i) => (
                  <li key={href} style={{ "--i": i }}>
                    <Link
                      href={href}
                      onClick={handleLinkClick}
                      title={title}
                      className={styles.dropdown_item}
                    >
                      <span className={styles.dropdown_icon} aria-hidden="true">
                        <Icon size={20} strokeWidth={2} />
                      </span>
                      <span className={styles.dropdown_label}>{label}</span>
                      <ChevronRight
                        className={styles.dropdown_chevron}
                        size={18}
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
                {/* <li>
                  <Link
                    href="/para-tiendas"
                    onClick={handleLinkClick}
                    title="Crea tu tienda en Neurai"
                  >
                    🏪 Vende en Neurai
                  </Link>
                </li> */}
              </ul>
            )}
          </li>

          {/* Dropdown de Negocios Externos */}
          {/* <li
            ref={negociosDropdownRef}
            className={styles.dropdownContainer}
            onMouseEnter={handleNegociosMouseEnter}
            onMouseLeave={() => {
              if (window.innerWidth >= 1024) {
                setTimeout(() => setNegociosDropdownOpen(false), 300);
              }
            }}
          >
            <Link
              href="#"
              title="Ver negocios aliados"
              onClick={(e) => {
                e.preventDefault();
                if (window.innerWidth < 1024) {
                  toggleNegociosDropdown(e);
                }
              }}
            >
              Del Valle ▾
            </Link>
            {negociosDropdownOpen && (
              <ul className={styles.dropdown}>
                <li>
                  <Link
                    href="/selecta"
                    onClick={handleLinkClick}
                    title="Escuchar Selecta FM en vivo"
                  >
                    📻 Selecta FM 93.3
                  </Link>
                </li>
                // Aquí puedes agregar más negocios externos en el futuro
              </ul>
            )}
          </li> */}

          <li>
            <Link
              href="/directorio"
              title="Directorio de negocios y servicios del Putumayo"
              onClick={handleLinkClick}
            >
              Directorio
            </Link>
          </li>

          <li>
            <Link
              href="/sobre-nosotros"
              title="Sobre nosotros"
              onClick={handleLinkClick}
            >
              Sobre nosotros
            </Link>
          </li>

          {/* Enlace a Mi Cuenta solo para usuarios autenticados */}
          <SignedIn>
            <li>
              <Link
                href="/perfil"
                title="Ir a mi cuenta"
                onClick={handleLinkClick}
              >
                Mi Cuenta
              </Link>
            </li>
            {/* Mis Anuncios solo para el admin */}
            {mounted && userIsAdmin && (
              <li>
                <Link
                  href="/mis-anuncios"
                  title="Gestionar mis anuncios"
                  onClick={handleLinkClick}
                >
                  Mis Anuncios
                </Link>
              </li>
            )}
            {/* Enlace a panel de tienda para dueños de tienda */}
            {mounted && userIsTienda && (
              <li>
                <Link
                  href="/tienda/dashboard"
                  title="Ir al panel de mi tienda"
                  onClick={handleLinkClick}
                >
                  Mi Tienda
                </Link>
              </li>
            )}
          </SignedIn>

          {/* Botón de Dashboard solo para admins */}
          {mounted && userIsAdmin && (
            <li>
              <Link
                href="/dashboard"
                title="Ir al dashboard"
                onClick={handleLinkClick}
                className={styles.dashboardLink}
              >
                Dashboard
              </Link>
            </li>
          )}

          {/* Minecraft Theme Toggle - Solo visible en móvil */}
          <li className={styles.mobileAccessibilityItem}>
            <button
              onClick={() => {
                toggleMinecraftTheme();
                handleLinkClick();
              }}
              className={styles.accessibilityLink}
              title={
                isMinecraftTheme
                  ? "Desactivar tema Minecraft"
                  : "Activar tema Minecraft"
              }
            >
              {isMinecraftTheme
                ? "⛏️ Desactivar Minecraft"
                : "🎮 Tema Minecraft"}
            </button>
          </li>

          {/* Botones de autenticación en móvil */}
          <li className={styles.mobileAuthItem}>
            <SignedOut>
              <SignInButton mode="modal">
                <button
                  className={styles.mobileSignInBtn}
                  onClick={handleLinkClick}
                >
                  Iniciar Sesión
                </button>
              </SignInButton>
            </SignedOut>
            <SignedIn>
              <div className={styles.mobileUserSection}>
                <UserButton
                  localization={esES}
                  fallbackRedirectUrl="/"
                  appearance={{
                    elements: {
                      avatarBox: "w-10 h-10",
                    },
                  }}
                />
              </div>
            </SignedIn>
          </li>

          {/* Celular (< 768 px): accesibilidad al final del menú, azul con icono blanco
              (y al revés en modo oscuro) */}
          {ubicacionA11y === "menu" && (
            <li className={styles.mobileAccessibilityItem}>
              <AccesibilidadMenu variante="menu" alAbrir={handleLinkClick} />
            </li>
          )}

          {/* Navegar inclinando: fijo al pie del panel móvil */}
          {inclinacionDisponible && (
            <li className={styles.tiltItem}>
              <button
                type="button"
                onClick={alternarInclinacion}
                aria-pressed={inclinacionActiva}
                className={`${styles.tiltBtn} ${inclinacionActiva ? styles.tiltBtnOn : ""}`}
              >
                <Smartphone size={18} aria-hidden="true" />
                {inclinacionActiva ? "Inclinando: toca para parar" : "Navegar inclinando"}
              </button>
              {inclinacionAviso && (
                <p className={styles.tiltAviso} role="status">
                  {inclinacionAviso}
                </p>
              )}
            </li>
          )}
        </ul>
      </nav>

      {/* Búsqueda, carrito y autenticación */}
      <div className={styles.authButtons}>
        {/* <GlobalSearch /> */}
        <CartIcon />
        {/* Escritorio (≥ 1024 px): accesibilidad entre el carrito y el acceso */}
        {ubicacionA11y === "derecha" && <AccesibilidadMenu variante="derecha" />}
        <SignedOut>
          <SignInButton mode="modal">
            <button className={styles.signInBtn} aria-label="Iniciar sesión">
              {/* user/login icon */}
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                className={styles.signInIcon}
              >
                <path d="M12 12c2.7 0 4.9-2.2 4.9-4.9S14.7 2.2 12 2.2 7.1 4.4 7.1 7.1 9.3 12 12 12zm0 2.6c-3.1 0-9.4 1.6-9.4 4.9v2.4h18.8v-2.4c0-3.3-6.3-4.9-9.4-4.9z" />
              </svg>
            </button>
          </SignInButton>
        </SignedOut>
        <SignedIn>
          <UserButton
            localization={esES}
            fallbackRedirectUrl="/"
            appearance={{
              elements: {
                avatarBox: "w-10 h-10",
              },
            }}
          />
        </SignedIn>
      </div>

      <div
        className={`${styles.circle} ${burgerOpen ? styles.circleOpen : ""}`}
      >
        <button
          onClick={menuBurger}
          aria-label={burgerOpen ? "Cerrar menu" : "Abrir menu"}
          aria-controls="mobile-menu"
          aria-expanded={burgerOpen}
        >
          <span className={burgerOpen ? styles.spanTop : ""}></span>
          <span className={burgerOpen ? styles.spanMid : ""}></span>
          <span className={burgerOpen ? styles.spanBot : ""}></span>
        </button>
      </div>
    </div>
  );
};

export default NavBar;
