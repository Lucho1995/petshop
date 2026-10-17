import { Link } from "react-router-dom";
import { PawPrint } from "lucide-react";

const linkClass = "hover:text-primary-600 transition";

export default function Footer() {
  return (
    <footer className="print:hidden bg-surface-900 text-gray-400 mt-auto border-t border-surface-600">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8">
          <div>
            <Link to="/home" className="inline-flex items-center gap-2 text-primary-600 font-bold text-lg mb-4">
              <PawPrint className="w-6 h-6" />
              <span>PetShop</span>
            </Link>
            <p className="text-sm">
              El marketplace de mascotas más grande de Argentina. Todo lo que tu
              mascota necesita en un solo lugar.
            </p>
          </div>

          <div>
            <h4 className="text-primary-600 font-semibold mb-3">Categorías</h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/products?pet_type=dog" className={linkClass}>Perros</Link></li>
              <li><Link to="/products?pet_type=cat" className={linkClass}>Gatos</Link></li>
              <li><Link to="/products?pet_type=bird" className={linkClass}>Aves</Link></li>
              <li><Link to="/products?pet_type=fish" className={linkClass}>Peces</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-primary-600 font-semibold mb-3">Cuenta</h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/profile" className={linkClass}>Mi perfil</Link></li>
              <li><Link to="/orders" className={linkClass}>Mis pedidos</Link></li>
              <li><Link to="/cart" className={linkClass}>Mi carrito</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-primary-600 font-semibold mb-3">Veterinaria</h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/turnos" className={linkClass}>Reservar turno</Link></li>
              <li><Link to="/mis-turnos" className={linkClass}>Mis turnos</Link></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-surface-600 mt-8 pt-8 text-sm text-center">
          <p>&copy; {new Date().getFullYear()} PetShop Marketplace. Todos los derechos reservados.</p>
        </div>
      </div>
    </footer>
  );
}
