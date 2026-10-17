import { useState, useEffect, useCallback, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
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
  Package,
  ClipboardList,
  Stethoscope,
  CalendarDays,
} from "lucide-react";
import { useAppSelector, useAppDispatch } from "@/store/hooks";
import { logout } from "@/store/authSlice";
import { authApi } from "@/api/auth";
import { applyTheme, getInitialTheme, type Theme } from "@/utils/theme";

const SESSION_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
const WARNING_BEFORE_MS = 2 * 60 * 1000; // Show warning 2 min before

export default function Navbar() {
  const { isAuthenticated } = useAppSelector((s) => s.auth);
  const cart = useAppSelector((s) => s.cart.cart);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // Close the mobile menu whenever the route changes
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname, search]);
  const [showSessionWarning, setShowSessionWarning] = useState(false);
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  const toggleTheme = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    applyTheme(next);
  };
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warningRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  const searchInput = (
    <div className="relative w-full">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
      <input
        type="search"
        aria-label="Buscar productos"
        placeholder="Buscar productos, marcas..."
        className="w-full pl-10 pr-4 py-2 border border-surface-500 bg-surface-800 text-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent text-sm placeholder:text-gray-500"
        onKeyDown={(e) => {
          if (e.key === "Enter") submitSearch(e.currentTarget.value);
        }}
      />
    </div>
  );

  const mobileLinkClass =
    "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-gray-300 hover:text-primary-600 hover:bg-surface-800 transition";

  return (
    <header className="print:hidden sticky top-0 z-[100] bg-surface-900/95 backdrop-blur-md border-b border-surface-600 shadow-lg shadow-black/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-2">
          {/* Logo */}
          <Link to="/home" className="flex items-center gap-2 text-primary-600 font-bold text-xl shrink-0">
            <PawPrint className="w-7 h-7" />
            <span>PetShop</span>
          </Link>

          {/* Search */}
          <div className="hidden md:flex flex-1 max-w-lg mx-8">{searchInput}</div>

          {/* Actions */}
          <div className="flex items-center gap-1 sm:gap-4">
            <Link
              to="/turnos"
              aria-label="Turnos veterinarios"
              className="hidden md:inline-flex items-center gap-1.5 p-2 text-sm font-medium text-gray-400 hover:text-primary-600 transition"
            >
              <Stethoscope className="w-5 h-5" />
              <span className="hidden lg:inline">Turnos</span>
            </Link>
            <button
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
              className="hidden md:block p-2 text-gray-400 hover:text-primary-600 transition"
            >
              {theme === "dark" ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            {isAuthenticated ? (
              <>
                <Link
                  to="/notifications"
                  aria-label="Notificaciones"
                  className="hidden md:block relative p-2 text-gray-400 hover:text-primary-600 transition"
                >
                  <Bell className="w-5 h-5" />
                </Link>

                <Link
                  to="/cart"
                  aria-label="Carrito"
                  className="relative p-2 text-gray-400 hover:text-primary-600 transition"
                >
                  <ShoppingCart className="w-5 h-5" />
                  {cart && cart.item_count > 0 && (
                    <span className="absolute -top-1 -right-1 bg-primary-600 text-black text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
                      {cart.item_count}
                    </span>
                  )}
                </Link>

                <Link
                  to="/profile"
                  aria-label="Mi perfil"
                  className="hidden md:block p-2 text-gray-400 hover:text-primary-600 transition"
                >
                  <User className="w-5 h-5" />
                </Link>

                <button
                  onClick={handleLogout}
                  aria-label="Cerrar sesión"
                  className="hidden md:block p-2 text-gray-400 hover:text-red-400 transition"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </>
            ) : (
              <div className="hidden md:flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-4 py-2 text-sm font-medium text-primary-600 hover:bg-surface-700 rounded-lg transition"
                >
                  Ingresar
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 text-sm font-medium text-black bg-primary-600 hover:bg-primary-700 rounded-lg transition font-semibold"
                >
                  Registrarse
                </Link>
              </div>
            )}

            {/* Mobile menu toggle */}
            <button
              onClick={() => setMobileOpen((o) => !o)}
              aria-label={mobileOpen ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={mobileOpen}
              aria-controls="mobile-menu"
              className="md:hidden p-2 text-gray-400 hover:text-primary-600 transition"
            >
              {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <nav id="mobile-menu" className="md:hidden border-t border-surface-600 bg-surface-900 px-4 py-4 space-y-3">
          {searchInput}
          <div className="space-y-1">
            <Link to="/products" className={mobileLinkClass}>
              <Package className="w-5 h-5" />
              Productos
            </Link>
            <Link to="/turnos" className={mobileLinkClass}>
              <Stethoscope className="w-5 h-5" />
              Turnos veterinarios
            </Link>
            {isAuthenticated ? (
              <>
                <Link to="/notifications" className={mobileLinkClass}>
                  <Bell className="w-5 h-5" />
                  Notificaciones
                </Link>
                <Link to="/orders" className={mobileLinkClass}>
                  <ClipboardList className="w-5 h-5" />
                  Mis pedidos
                </Link>
                <Link to="/mis-turnos" className={mobileLinkClass}>
                  <CalendarDays className="w-5 h-5" />
                  Mis turnos
                </Link>
                <Link to="/profile" className={mobileLinkClass}>
                  <User className="w-5 h-5" />
                  Mi perfil
                </Link>
              </>
            ) : (
              <>
                <Link to="/login" className={mobileLinkClass}>
                  <User className="w-5 h-5" />
                  Ingresar
                </Link>
                <Link to="/register" className={mobileLinkClass}>
                  <UserPlus className="w-5 h-5" />
                  Registrarse
                </Link>
              </>
            )}
            <button onClick={toggleTheme} className={`w-full ${mobileLinkClass}`}>
              {theme === "dark" ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              {theme === "dark" ? "Tema claro" : "Tema oscuro"}
            </button>
            {isAuthenticated && (
              <button
                onClick={handleLogout}
                className={`w-full ${mobileLinkClass} hover:!text-red-400`}
              >
                <LogOut className="w-5 h-5" />
                Cerrar sesión
              </button>
            )}
          </div>
        </nav>
      )}
      {/* Logout confirmation modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40">
          <div className="bg-surface-800 border border-surface-600 rounded-xl shadow-xl p-6 max-w-sm w-full mx-4">
            <h3 className="text-lg font-semibold text-white mb-2">Cerrar sesión</h3>
            <p className="text-sm text-gray-400 mb-6">¿Estás seguro que querés cerrar sesión?</p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowLogoutConfirm(false)}
                className="px-4 py-2 text-sm font-medium text-gray-300 bg-surface-600 hover:bg-surface-500 rounded-lg transition"
              >
                Cancelar
              </button>
              <button
                onClick={doLogout}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition"
              >
                Cerrar sesión
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Session timeout warning modal */}
      {showSessionWarning && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40">
          <div className="bg-surface-800 border border-surface-600 rounded-xl shadow-xl p-6 max-w-sm w-full mx-4">
            <h3 className="text-lg font-semibold text-white mb-2">Sesión por expirar</h3>
            <p className="text-sm text-gray-400 mb-6">
              Tu sesión expirará en 2 minutos por inactividad. ¿Querés seguir conectado?
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={doLogout}
                className="px-4 py-2 text-sm font-medium text-gray-300 bg-surface-600 hover:bg-surface-500 rounded-lg transition"
              >
                Cerrar sesión
              </button>
              <button
                onClick={resetSessionTimer}
                className="px-4 py-2 text-sm font-medium text-black bg-primary-600 hover:bg-primary-700 rounded-lg transition"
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
