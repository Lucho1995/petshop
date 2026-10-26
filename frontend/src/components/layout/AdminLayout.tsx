import { Suspense, useEffect, useState } from "react";
import { Link, NavLink, Navigate, Outlet, matchPath, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  BadgePercent,
  CalendarClock,
  CreditCard,
  Plug,
  ExternalLink,
  Globe,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Package,
  PawPrint,
  ShoppingCart,
  Stethoscope,
  Store,
  Sun,
  Truck,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { logout } from "@/store/authSlice";
import { authApi } from "@/api/auth";
import PageLoader from "@/components/ui/PageLoader";
import Dropdown, { dropdownItemClass } from "@/components/ui/Dropdown";
import PageTitle from "./PageTitle";
import { loginUrlFor } from "@/utils/redirect";
import { applyTheme, getInitialTheme, type Theme } from "@/utils/theme";
import { ENTER, EXIT } from "@/utils/motion";
import { cn } from "@/utils/cn";

interface NavItem {
  to: string;
  icon: React.ElementType;
  label: string;
  end?: boolean;
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Principal",
    items: [{ to: "/admin", icon: LayoutDashboard, label: "Dashboard", end: true }],
  },
  {
    title: "Tienda",
    items: [
      { to: "/admin/orders", icon: ShoppingCart, label: "Pedidos" },
      { to: "/admin/products", icon: Package, label: "Productos" },
      { to: "/admin/stores", icon: Store, label: "Tiendas" },
      { to: "/admin/sellers", icon: UserCheck, label: "Vendedores" },
    ],
  },
  {
    title: "Marketing",
    items: [{ to: "/admin/promotions", icon: BadgePercent, label: "Promociones y cupones" }],
  },
  {
    title: "Clientes",
    items: [{ to: "/admin/users", icon: Users, label: "Usuarios" }],
  },
  {
    title: "Veterinaria",
    items: [
      { to: "/admin/appointments", icon: CalendarClock, label: "Turnos" },
      { to: "/admin/veterinarians", icon: Stethoscope, label: "Veterinarios" },
    ],
  },
  {
    title: "Configuración",
    items: [
      { to: "/admin/payment-methods", icon: CreditCard, label: "Medios de pago" },
      { to: "/admin/payment-gateways", icon: Plug, label: "Pasarelas de pago" },
      { to: "/admin/shipping-methods", icon: Truck, label: "Métodos de envío" },
      { to: "/admin/carriers", icon: Plug, label: "Empresas de envío" },
      { to: "/admin/shipping-zones", icon: MapPin, label: "Zonas de envío" },
      { to: "/admin/countries", icon: Globe, label: "Países" },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g.title })));

function currentSection(pathname: string) {
  // Longest matching prefix wins (e.g. /admin/users/123 -> Usuarios)
  return [...ALL_ITEMS]
    .sort((a, b) => b.to.length - a.to.length)
    .find((i) => matchPath({ path: i.to, end: !!i.end }, pathname) || (!i.end && pathname.startsWith(i.to + "/")));
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <>
      <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-surface-600 px-5">
        <Link to="/admin" className="flex items-center gap-2.5" onClick={onNavigate}>
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600 text-on-primary">
            <PawPrint className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="font-display text-lg font-semibold text-white">
            PetShop <span className="font-sans text-sm font-medium text-gray-400">Admin</span>
          </span>
        </Link>
      </div>
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Panel de administración">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-gray-400">{group.title}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        "relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
                        isActive
                          ? "bg-tint-mint text-primary-600 before:absolute before:-left-3 before:bottom-1.5 before:top-1.5 before:w-1 before:rounded-r-full before:bg-primary-600"
                          : "text-gray-300 hover:bg-surface-800 hover:text-white"
                      )
                    }
                  >
                    <item.icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </>
  );
}

export default function AdminLayout() {
  const { user, isAuthenticated } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const { pathname } = location;

  // Close the mobile sidebar after navigating
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  if (!isAuthenticated) {
    // Come back to the requested admin page after logging in
    return <Navigate to={loginUrlFor(pathname + location.search)} replace />;
  }
  if (user?.role !== "admin") {
    return <Navigate to="/home" replace />;
  }

  const toggleTheme = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    applyTheme(next);
  };

  const signOut = () => {
    authApi.logout().catch(() => {});
    dispatch(logout());
    navigate("/login", { replace: true });
  };

  const section = currentSection(pathname);
  const initials = `${user?.first_name?.[0] ?? ""}${user?.last_name?.[0] ?? ""}`.toUpperCase();

  return (
    <div className="flex min-h-screen bg-surface-950">
      <PageTitle />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:rounded-lg focus:bg-primary-600 focus:px-4 focus:py-2 focus:font-semibold focus:text-on-primary"
      >
        Saltar al contenido
      </a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-surface-600 bg-surface-900 lg:flex">
        <SidebarContent />
      </aside>

      {/* Mobile sidebar */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              className="fixed inset-0 z-40 bg-black/50 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: ENTER }}
              exit={{ opacity: 0, transition: EXIT }}
              onClick={() => setSidebarOpen(false)}
              aria-hidden="true"
            />
            <motion.aside
              id="admin-sidebar"
              className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-surface-600 bg-surface-900 lg:hidden"
              initial={{ x: "-100%" }}
              animate={{ x: 0, transition: ENTER }}
              exit={{ x: "-100%", transition: EXIT }}
            >
              <button
                onClick={() => setSidebarOpen(false)}
                aria-label="Cerrar menú"
                className="absolute right-3 top-3.5 inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 hover:bg-surface-800"
              >
                <X className="h-5 w-5" />
              </button>
              <SidebarContent onNavigate={() => setSidebarOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-surface-600 bg-surface-950/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <button
            onClick={() => setSidebarOpen(true)}
            aria-label="Abrir menú"
            aria-expanded={sidebarOpen}
            aria-controls="admin-sidebar"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-surface-600 text-gray-300 hover:text-primary-600 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <nav aria-label="Ubicación" className="min-w-0 flex-1 text-sm">
            <ol className="flex items-center gap-2 truncate">
              <li className="hidden text-gray-400 sm:block">{section?.group ?? "Admin"}</li>
              <li className="hidden text-gray-400 sm:block" aria-hidden="true">/</li>
              <li className="truncate font-semibold text-white" aria-current="page">{section?.label ?? "Panel"}</li>
            </ol>
          </nav>

          <Link
            to="/home"
            className="hidden items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-gray-300 transition hover:bg-surface-800 hover:text-primary-600 sm:inline-flex"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" /> Ver tienda
          </Link>
          <button
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-gray-300 transition hover:bg-surface-800 hover:text-primary-600"
          >
            {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
          <Dropdown
            label="Mi cuenta"
            align="right"
            trigger={
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-tint-mint text-xs font-bold text-primary-600">
                {initials || "A"}
              </span>
            }
            triggerClassName="rounded-full"
          >
            <div className="w-60">
              <div className="border-b border-surface-600 px-3 pb-3 pt-1">
                <p className="truncate text-sm font-semibold text-white">{user?.first_name} {user?.last_name}</p>
                <p className="truncate text-xs text-gray-400">{user?.email}</p>
              </div>
              <ul className="pt-1">
                <li>
                  <Link to="/home" className={dropdownItemClass}>
                    <ExternalLink className="h-4 w-4" aria-hidden="true" /> Ver tienda
                  </Link>
                </li>
                <li>
                  <button onClick={signOut} className={cn(dropdownItemClass, "w-full text-red-500 hover:text-red-500")}>
                    <LogOut className="h-4 w-4" aria-hidden="true" /> Cerrar sesión
                  </button>
                </li>
              </ul>
            </div>
          </Dropdown>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
          <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <Suspense fallback={<PageLoader />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  );
}
