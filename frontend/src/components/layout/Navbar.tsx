import { useState, useEffect, useCallback, useRef } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  ShoppingCart,
  User,
  UserPlus,
  LogOut,
  Bell,
  Search,
  PawPrint,
  Sun,
  Moon,
  Menu,
  X,
  ClipboardList,
  CalendarDays,
  ChevronDown,
  Ticket,
  Stethoscope,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useAppSelector, useAppDispatch } from "@/store/hooks";
import { logout } from "@/store/authSlice";
import { authApi } from "@/api/auth";
import Dropdown, { dropdownItemClass } from "@/components/ui/Dropdown";
import { PET_CATEGORIES } from "@/utils/pets";
import { ENTER, EXIT } from "@/utils/motion";
import { applyTheme, getInitialTheme, type Theme } from "@/utils/theme";
import { cn } from "@/utils/cn";

const SESSION_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
const WARNING_BEFORE_MS = 2 * 60 * 1000; // Show warning 2 min before


const iconBox =
  "relative inline-flex items-center justify-center w-11 h-11 rounded-xl border border-surface-600 text-gray-300 hover:text-primary-600 hover:border-primary-600 transition";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    "px-3 py-2 rounded-lg text-[15px] font-medium transition",
    isActive ? "text-primary-600" : "text-gray-200 hover:text-primary-600"
  );

export default function Navbar() {
  const { isAuthenticated, user } = useAppSelector((s) => s.auth);
  const cart = useAppSelector((s) => s.cart.cart);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showSessionWarning, setShowSessionWarning] = useState(false);
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warningRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Close the mobile menu whenever the route changes
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname, search]);

  const toggleTheme = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    applyTheme(next);
  };

  const doLogout = useCallback(() => {
    setShowLogoutConfirm(false);
    setShowSessionWarning(false);
    // Clear the httpOnly cookies server-side; log out locally regardless
    authApi.logout().catch(() => {});
    dispatch(logout());
    navigate("/home");
  }, [dispatch, navigate]);

  const resetSessionTimer = useCallback(() => {
    if (!isAuthenticated) return;
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (warningRef.current) clearTimeout(warningRef.current);
    setShowSessionWarning(false);

    warningRef.current = setTimeout(() => {
      setShowSessionWarning(true);
    }, SESSION_TIMEOUT_MS - WARNING_BEFORE_MS);

    timeoutRef.current = setTimeout(() => {
      doLogout();
    }, SESSION_TIMEOUT_MS);
  }, [isAuthenticated, doLogout]);

  useEffect(() => {
    if (!isAuthenticated) return;
    resetSessionTimer();

    const events = ["mousedown", "keydown", "scroll", "touchstart"];
    const handler = () => resetSessionTimer();
    events.forEach((e) => window.addEventListener(e, handler));

    return () => {
      events.forEach((e) => window.removeEventListener(e, handler));
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (warningRef.current) clearTimeout(warningRef.current);
    };
  }, [isAuthenticated, resetSessionTimer]);

  const handleLogout = () => {
    setMobileOpen(false);
    setShowLogoutConfirm(true);
  };

  const submitSearch = (value: string) => {
    const term = value.trim();
    setMobileOpen(false);
    navigate(term ? `/products?search=${encodeURIComponent(term)}` : "/products");
  };

  const cartCount = cart?.item_count ?? 0;

  const searchForm = (id: string) => (
    <form
      role="search"
      className="relative w-full"
      onSubmit={(e) => {
        e.preventDefault();
        submitSearch(new FormData(e.currentTarget).get("q")?.toString() ?? "");
      }}
    >
      <label htmlFor={id} className="sr-only">Buscar productos</label>
      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden="true" />
      <input
        id={id}
        name="q"
        type="search"
        placeholder="Buscar alimento, juguetes, marcas..."
        className="w-full h-11 pl-10 pr-4 rounded-xl border border-surface-600 bg-surface-800 text-[15px] text-gray-200 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition"
      />
    </form>
  );

  const mobileLinkClass =
    "flex items-center gap-3 px-3 py-3 rounded-xl text-[15px] font-medium text-gray-200 hover:text-primary-600 hover:bg-surface-700 transition";

  return (
    <header className="print:hidden sticky top-0 z-[100] bg-surface-950/90 backdrop-blur-md border-b border-surface-600">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center h-[72px] gap-3 lg:gap-6">
          {/* Logo */}
          <Link to="/home" className="flex items-center gap-2.5 shrink-0" aria-label="PetShop, ir al inicio">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-primary-600 text-on-primary">
              <PawPrint className="w-6 h-6" aria-hidden="true" />
            </span>
            <span className="font-display text-2xl font-semibold text-white tracking-tight">PetShop</span>
          </Link>

          {/* Search */}
          <div className="hidden md:block flex-1 max-w-md">{searchForm("search-desktop")}</div>

          {/* Primary navigation */}
          <nav aria-label="Principal" className="hidden lg:flex items-center gap-1 ml-auto">
            <NavLink to="/home" className={navLinkClass}>Inicio</NavLink>
            <NavLink to="/products" end className={navLinkClass}>Tienda</NavLink>
            <Dropdown
              trigger={
                <>
                  Mascotas <ChevronDown className="w-4 h-4" aria-hidden="true" />
                </>
              }
              triggerClassName="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-[15px] font-medium text-gray-200 hover:text-primary-600 transition"
            >
              <ul className="grid grid-cols-2 gap-1 w-72">
                {PET_CATEGORIES.map(({ value, label, icon: Icon }) => (
                  <li key={value}>
                    <Link to={`/products?pet_type=${value}`} className={dropdownItemClass}>
                      <Icon className="w-5 h-5 text-primary-600" aria-hidden="true" />
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </Dropdown>
            <NavLink to="/turnos" className={navLinkClass}>
              <span className="inline-flex items-center gap-2">
                Veterinaria
                <span className="rounded-full bg-tint-mint px-2 py-0.5 text-xs font-semibold text-primary-600">Turnos</span>
              </span>
            </NavLink>
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-2 ml-auto lg:ml-2">
            <button
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
              className={cn(iconBox, "hidden sm:inline-flex border-transparent")}
            >
              {theme === "dark" ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>

            <Link
              to="/cart"
              aria-label={cartCount > 0 ? `Carrito, ${cartCount} productos` : "Carrito"}
              className={iconBox}
            >
              <ShoppingCart className="w-5 h-5" aria-hidden="true" />
              {cartCount > 0 && (
                <span className="absolute -top-2 -right-2 min-w-5 h-5 px-1 rounded-full bg-primary-600 text-on-primary text-xs font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </Link>

            {isAuthenticated ? (
              <div className="hidden md:block">
                <Dropdown
                  label="Mi cuenta"
                  align="right"
                  trigger={<User className="w-5 h-5" aria-hidden="true" />}
                  triggerClassName={iconBox}
                >
                  <ul className="w-56">
                    <li><Link to="/profile" className={dropdownItemClass}><User className="w-4 h-4" aria-hidden="true" /> Mi perfil</Link></li>
                    <li><Link to="/orders" className={dropdownItemClass}><ClipboardList className="w-4 h-4" aria-hidden="true" /> Mis pedidos</Link></li>
                    <li><Link to="/mis-turnos" className={dropdownItemClass}><CalendarDays className="w-4 h-4" aria-hidden="true" /> Mis turnos</Link></li>
                    {user?.role === "vet" && (
                      <li><Link to="/veterinario" className={dropdownItemClass}><Stethoscope className="w-4 h-4" aria-hidden="true" /> Panel veterinario</Link></li>
                    )}
                    <li><Link to="/mis-mascotas" className={dropdownItemClass}><PawPrint className="w-4 h-4" aria-hidden="true" /> Mis mascotas</Link></li>
                    <li><Link to="/mis-cupones" className={dropdownItemClass}><Ticket className="w-4 h-4" aria-hidden="true" /> Mis cupones</Link></li>
                    <li><Link to="/notifications" className={dropdownItemClass}><Bell className="w-4 h-4" aria-hidden="true" /> Notificaciones</Link></li>
                    <li className="my-1 border-t border-surface-600" aria-hidden="true" />
                    <li>
                      <button onClick={handleLogout} className={cn(dropdownItemClass, "w-full text-red-500 hover:text-red-500")}>
                        <LogOut className="w-4 h-4" aria-hidden="true" /> Cerrar sesión
                      </button>
                    </li>
                  </ul>
                </Dropdown>
              </div>
            ) : (
              <Link to="/login" aria-label="Ingresar" className={cn(iconBox, "hidden md:inline-flex")}>
                <User className="w-5 h-5" aria-hidden="true" />
              </Link>
            )}

            {/* Mobile menu toggle */}
            <button
              onClick={() => setMobileOpen((o) => !o)}
              aria-label={mobileOpen ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={mobileOpen}
              aria-controls="mobile-menu"
              className={cn(iconBox, "lg:hidden")}
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Search stays reachable on small screens */}
        <div className="md:hidden pb-3">{searchForm("search-mobile")}</div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            id="mobile-menu"
            aria-label="Menú"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0, transition: ENTER }}
            exit={{ opacity: 0, y: -8, transition: EXIT }}
            className="lg:hidden border-t border-surface-600 bg-surface-950 px-4 py-4 max-h-[calc(100dvh-8rem)] overflow-y-auto"
          >
            <div className="space-y-1">
              <Link to="/home" className={mobileLinkClass}><PawPrint className="w-5 h-5" aria-hidden="true" /> Inicio</Link>
              <Link to="/products" className={mobileLinkClass}><ShoppingCart className="w-5 h-5" aria-hidden="true" /> Tienda</Link>
              <Link to="/turnos" className={mobileLinkClass}><CalendarDays className="w-5 h-5" aria-hidden="true" /> Turnos veterinarios</Link>
            </div>

            <p className="mt-4 mb-2 px-3 text-xs font-semibold uppercase tracking-wide text-gray-500">Mascotas</p>
            <div className="grid grid-cols-2 gap-1">
              {PET_CATEGORIES.map(({ value, label, icon: Icon }) => (
                <Link key={value} to={`/products?pet_type=${value}`} className={mobileLinkClass}>
                  <Icon className="w-5 h-5 text-primary-600" aria-hidden="true" /> {label}
                </Link>
              ))}
            </div>

            <p className="mt-4 mb-2 px-3 text-xs font-semibold uppercase tracking-wide text-gray-500">Cuenta</p>
            <div className="space-y-1">
              {isAuthenticated ? (
                <>
                  <Link to="/profile" className={mobileLinkClass}><User className="w-5 h-5" aria-hidden="true" /> Mi perfil</Link>
                  <Link to="/orders" className={mobileLinkClass}><ClipboardList className="w-5 h-5" aria-hidden="true" /> Mis pedidos</Link>
                  <Link to="/mis-turnos" className={mobileLinkClass}><CalendarDays className="w-5 h-5" aria-hidden="true" /> Mis turnos</Link>
                  {user?.role === "vet" && (
                    <Link to="/veterinario" className={mobileLinkClass}><Stethoscope className="w-5 h-5" aria-hidden="true" /> Panel veterinario</Link>
                  )}
                  <Link to="/mis-mascotas" className={mobileLinkClass}><PawPrint className="w-5 h-5" aria-hidden="true" /> Mis mascotas</Link>
                  <Link to="/mis-cupones" className={mobileLinkClass}><Ticket className="w-5 h-5" aria-hidden="true" /> Mis cupones</Link>
                  <Link to="/notifications" className={mobileLinkClass}><Bell className="w-5 h-5" aria-hidden="true" /> Notificaciones</Link>
                </>
              ) : (
                <>
                  <Link to="/login" className={mobileLinkClass}><User className="w-5 h-5" aria-hidden="true" /> Ingresar</Link>
                  <Link to="/register" className={mobileLinkClass}><UserPlus className="w-5 h-5" aria-hidden="true" /> Crear cuenta</Link>
                </>
              )}
              <button onClick={toggleTheme} className={cn(mobileLinkClass, "w-full")}>
                {theme === "dark" ? <Sun className="w-5 h-5" aria-hidden="true" /> : <Moon className="w-5 h-5" aria-hidden="true" />}
                {theme === "dark" ? "Tema claro" : "Tema oscuro"}
              </button>
            </div>

            {isAuthenticated && (
              <div className="mt-4 pt-4 border-t border-surface-600">
                <button onClick={handleLogout} className={cn(mobileLinkClass, "w-full text-red-500 hover:text-red-500")}>
                  <LogOut className="w-5 h-5" aria-hidden="true" /> Cerrar sesión
                </button>
              </div>
            )}
          </motion.nav>
        )}
      </AnimatePresence>

      {/* Logout confirmation modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/50 px-4" role="dialog" aria-modal="true" aria-labelledby="logout-title">
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1, transition: ENTER }}
            className="bg-surface-800 border border-surface-600 rounded-2xl shadow-xl p-6 max-w-sm w-full"
          >
            <h2 id="logout-title" className="text-lg font-semibold text-white mb-2">Cerrar sesión</h2>
            <p className="text-sm text-gray-400 mb-6">¿Estás seguro que querés cerrar sesión?</p>
            <div className="flex gap-3 justify-end">
              <button
                autoFocus
                onClick={() => setShowLogoutConfirm(false)}
                className="px-4 py-2.5 text-sm font-medium text-gray-200 bg-surface-700 hover:bg-surface-600 rounded-xl transition"
              >
                Cancelar
              </button>
              <button
                onClick={doLogout}
                className="px-4 py-2.5 text-sm font-semibold text-on-danger bg-red-600 hover:bg-red-700 rounded-xl transition"
              >
                Cerrar sesión
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Session timeout warning modal */}
      {showSessionWarning && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/50 px-4" role="alertdialog" aria-modal="true" aria-labelledby="session-title">
          <div className="bg-surface-800 border border-surface-600 rounded-2xl shadow-xl p-6 max-w-sm w-full">
            <h2 id="session-title" className="text-lg font-semibold text-white mb-2">Sesión por expirar</h2>
            <p className="text-sm text-gray-400 mb-6">
              Tu sesión expirará en 2 minutos por inactividad. ¿Querés seguir conectado?
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={doLogout}
                className="px-4 py-2.5 text-sm font-medium text-gray-200 bg-surface-700 hover:bg-surface-600 rounded-xl transition"
              >
                Cerrar sesión
              </button>
              <button
                autoFocus
                onClick={resetSessionTimer}
                className="px-4 py-2.5 text-sm font-semibold text-on-primary bg-primary-600 hover:bg-primary-700 rounded-xl transition"
              >
                Seguir conectado
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
