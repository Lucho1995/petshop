import { useState, useEffect, useCallback, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ShoppingCart,
  User,
  LogOut,
  Store,
  Bell,
  Search,
  PawPrint,
  Sun,
  Moon,
} from "lucide-react";
import { useAppSelector, useAppDispatch } from "@/store/hooks";
import { logout } from "@/store/authSlice";
import { applyTheme, getInitialTheme, type Theme } from "@/utils/theme";

const SESSION_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
const WARNING_BEFORE_MS = 2 * 60 * 1000; // Show warning 2 min before

export default function Navbar() {
  const { isAuthenticated, user } = useAppSelector((s) => s.auth);
  const cart = useAppSelector((s) => s.cart.cart);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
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
    setShowLogoutConfirm(true);
  };

  return (
    <header className="sticky top-0 z-[100] bg-surface-900/95 backdrop-blur-md border-b border-surface-600 shadow-lg shadow-black/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/home" className="flex items-center gap-2 text-primary-600 font-bold text-xl">
            <PawPrint className="w-7 h-7" />
            <span>PetShop</span>
          </Link>

          {/* Search */}
          <div className="hidden md:flex flex-1 max-w-lg mx-8">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="text"
                placeholder="Buscar productos, marcas..."
                className="w-full pl-10 pr-4 py-2 border border-surface-500 bg-surface-800 text-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent text-sm placeholder:text-gray-500"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    const target = e.target as HTMLInputElement;
                    navigate(`/products?search=${target.value}`);
                  }
                }}
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-4">
            <button
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
              className="p-2 text-gray-400 hover:text-primary-600 transition"
            >
              {theme === "dark" ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            {isAuthenticated ? (
              <>
                <Link
                  to="/notifications"
                  className="relative p-2 text-gray-400 hover:text-primary-600 transition"
                >
                  <Bell className="w-5 h-5" />
                </Link>

                <Link
                  to="/cart"
                  className="relative p-2 text-gray-400 hover:text-primary-600 transition"
                >
                  <ShoppingCart className="w-5 h-5" />
                  {cart && cart.item_count > 0 && (
                    <span className="absolute -top-1 -right-1 bg-primary-600 text-black text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
                      {cart.item_count}
                    </span>
                  )}
                </Link>

                {user?.role === "seller" && (
                  <Link
                    to="/seller/dashboard"
                    className="p-2 text-gray-400 hover:text-primary-600 transition"
                  >
                    <Store className="w-5 h-5" />
                  </Link>
                )}

                <Link
                  to="/profile"
                  className="p-2 text-gray-400 hover:text-primary-600 transition"
                >
                  <User className="w-5 h-5" />
                </Link>

                <button
                  onClick={handleLogout}
                  className="p-2 text-gray-400 hover:text-red-400 transition"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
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
          </div>
        </div>
      </div>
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
