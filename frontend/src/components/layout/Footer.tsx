import { Link } from "react-router-dom";
import { PawPrint, ShieldCheck, Truck } from "lucide-react";

const linkClass = "text-gray-400 hover:text-primary-600 transition";

const COLUMNS = [
  {
    title: "Tienda",
    links: [
      { to: "/products", label: "Todos los productos" },
      { to: "/products?pet_type=dog", label: "Perros" },
      { to: "/products?pet_type=cat", label: "Gatos" },
      { to: "/products?pet_type=bird", label: "Aves" },
      { to: "/products?pet_type=fish", label: "Peces" },
    ],
  },
  {
    title: "Veterinaria",
    links: [
      { to: "/turnos", label: "Reservar turno" },
      { to: "/mis-turnos", label: "Mis turnos" },
    ],
  },
  {
    title: "Mi cuenta",
    links: [
      { to: "/profile", label: "Mi perfil" },
      { to: "/orders", label: "Mis pedidos" },
      { to: "/cart", label: "Mi carrito" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="print:hidden mt-auto border-t border-surface-600 bg-surface-900">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Link to="/home" className="inline-flex items-center gap-2.5">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary-600 text-on-primary">
                <PawPrint className="h-6 w-6" aria-hidden="true" />
              </span>
              <span className="font-display text-2xl font-semibold text-white">PetShop</span>
            </Link>
            <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-gray-400">
              El marketplace de mascotas de Argentina: alimento, accesorios y turnos veterinarios en un solo lugar.
            </p>
            <ul className="mt-6 space-y-2 text-sm text-gray-300">
              <li className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-primary-600" aria-hidden="true" /> Envíos a todo el país
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary-600" aria-hidden="true" /> Pagos protegidos con Mercado Pago y Stripe
              </li>
            </ul>
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h2 className="font-sans text-sm font-bold uppercase tracking-wide text-white">{col.title}</h2>
              <ul className="mt-4 space-y-3 text-[15px]">
                {col.links.map((l) => (
                  <li key={l.to}>
                    <Link to={l.to} className={linkClass}>{l.label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-surface-600 pt-6 text-sm text-gray-400 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {new Date().getFullYear()} PetShop Marketplace. Todos los derechos reservados.</p>
          <p>Hecho con cariño para las mascotas.</p>
        </div>
      </div>
    </footer>
  );
}
