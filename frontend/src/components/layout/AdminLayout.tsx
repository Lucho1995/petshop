import { useState } from "react";
import { NavLink, Outlet, Navigate } from "react-router-dom";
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
} from "lucide-react";
import { useAppSelector } from "@/store/hooks";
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
];

export default function AdminLayout() {
  const { user, isAuthenticated } = useAppSelector((s) => s.auth);
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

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
      {/* Sidebar */}
      <aside className="w-64 bg-surface-900 text-white flex flex-col shrink-0 border-r border-surface-600">
        <div className="p-4 border-b border-surface-600">
          <div className="flex items-center gap-2">
            <PawPrint className="w-6 h-6 text-primary-600" />
            <span className="text-lg font-bold">PetShop Admin</span>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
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
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
