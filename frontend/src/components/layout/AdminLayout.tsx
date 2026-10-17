import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, Navigate, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  Package,
  ShoppingCart,
  Store,
  UserCheck,
  LogOut,
  PawPrint,
  CreditCard,
  Truck,
  MapPin,
  Globe,
  Sun,
  Moon,
  Menu,
  X,
  CalendarClock,
  Stethoscope,
} from "lucide-react";
import { useAppSelector } from "@/store/hooks";
import PageTitle from "./PageTitle";
import { applyTheme, getInitialTheme, type Theme } from "@/utils/theme";

const navItems = [
  { to: "/admin", icon: LayoutDashboard, label: "Dashboard", end: true },
  { to: "/admin/users", icon: Users, label: "Usuarios" },
  { to: "/admin/products", icon: Package, label: "Productos" },
  { to: "/admin/orders", icon: ShoppingCart, label: "Pedidos" },
  { to: "/admin/stores", icon: Store, label: "Tiendas" },
  { to: "/admin/sellers", icon: UserCheck, label: "Vendedores" },
  { to: "/admin/payment-methods", icon: CreditCard, label: "Medios de pago" },
  { to: "/admin/shipping-methods", icon: Truck, label: "Métodos de envío" },
  { to: "/admin/shipping-zones", icon: MapPin, label: "Zonas de envío" },
  { to: "/admin/countries", icon: Globe, label: "Países" },
  { to: "/admin/appointments", icon: CalendarClock, label: "Turnos" },
  { to: "/admin/veterinarians", icon: Stethoscope, label: "Veterinarios" },
];

export default function AdminLayout() {
  const { user, isAuthenticated } = useAppSelector((s) => s.auth);
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();

  // Close the mobile sidebar after navigating
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  const toggleTheme = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    applyTheme(next);
  };

  if (!isAuthenticated || user?.role !== "admin") {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen flex bg-surface-950">
      <PageTitle />

      {/* Mobile top bar */}
      <div className="lg:hidden fixed top-0 inset-x-0 z-40 h-14 flex items-center justify-between px-4 bg-surface-900 border-b border-surface-600">
        <Link to="/admin" className="flex items-center gap-2 text-white">
          <PawPrint className="w-6 h-6 text-primary-600" />
          <span className="text-lg font-bold">PetShop Admin</span>
        </Link>
        <button
          onClick={() => setSidebarOpen(true)}
          aria-label="Abrir menú"
          aria-expanded={sidebarOpen}
          aria-controls="admin-sidebar"
          className="p-2 text-gray-400 hover:text-primary-600 transition"
        >
          <Menu className="w-6 h-6" />
        </button>
      </div>

      {/* Backdrop for mobile sidebar */}
      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/50"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        id="admin-sidebar"
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-surface-900 text-white flex flex-col shrink-0 border-r border-surface-600 transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="p-4 border-b border-surface-600 flex items-center justify-between">
          <Link to="/admin" className="flex items-center gap-2">
            <PawPrint className="w-6 h-6 text-primary-600" />
            <span className="text-lg font-bold">PetShop Admin</span>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            aria-label="Cerrar menú"
            className="lg:hidden p-1 text-gray-400 hover:text-primary-600 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                  isActive
                    ? "bg-primary-600 text-black font-semibold"
                    : "text-gray-400 hover:text-primary-600 hover:bg-surface-800"
                }`
              }
            >
              <item.icon className="w-5 h-5" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-surface-600">
          <div className="px-3 py-2 text-sm text-gray-500">
            {user?.first_name} {user?.last_name}
          </div>
          <button
            onClick={toggleTheme}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-400 hover:text-primary-600 hover:bg-surface-800 transition"
          >
            {theme === "dark" ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            {theme === "dark" ? "Tema claro" : "Tema oscuro"}
          </button>
          <NavLink
            to="/"
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-400 hover:text-primary-600 hover:bg-surface-800 transition"
          >
            <LogOut className="w-5 h-5" />
            Volver al sitio
          </NavLink>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 min-w-0 overflow-auto pt-14 lg:pt-0">
        <Outlet />
      </main>
    </div>
  );
}
