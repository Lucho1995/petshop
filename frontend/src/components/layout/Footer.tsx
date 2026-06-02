import { PawPrint } from "lucide-react";

export default function Footer() {
  return (
    <footer className="bg-gray-900 text-gray-300 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div>
            <div className="flex items-center gap-2 text-white font-bold text-lg mb-4">
              <PawPrint className="w-6 h-6" />
              <span>PetShop</span>
            </div>
            <p className="text-sm">
              El marketplace de mascotas más grande de Argentina. Todo lo que tu
              mascota necesita en un solo lugar.
            </p>
          </div>

          <div>
            <h4 className="text-white font-semibold mb-3">Categorías</h4>
            <ul className="space-y-2 text-sm">
              <li><a href="/products?pet_type=dog" className="hover:text-white transition">Perros</a></li>
              <li><a href="/products?pet_type=cat" className="hover:text-white transition">Gatos</a></li>
              <li><a href="/products?pet_type=bird" className="hover:text-white transition">Aves</a></li>
              <li><a href="/products?pet_type=fish" className="hover:text-white transition">Peces</a></li>
            </ul>
          </div>

          <div>
            <h4 className="text-white font-semibold mb-3">Cuenta</h4>
            <ul className="space-y-2 text-sm">
              <li><a href="/profile" className="hover:text-white transition">Mi perfil</a></li>
              <li><a href="/orders" className="hover:text-white transition">Mis pedidos</a></li>
              <li><a href="/seller/apply" className="hover:text-white transition">Vender en PetShop</a></li>
            </ul>
          </div>

          <div>
            <h4 className="text-white font-semibold mb-3">Ayuda</h4>
            <ul className="space-y-2 text-sm">
              <li><a href="#" className="hover:text-white transition">Preguntas frecuentes</a></li>
              <li><a href="#" className="hover:text-white transition">Envíos</a></li>
              <li><a href="#" className="hover:text-white transition">Devoluciones</a></li>
              <li><a href="#" className="hover:text-white transition">Contacto</a></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-gray-700 mt-8 pt-8 text-sm text-center">
          <p>&copy; {new Date().getFullYear()} PetShop Marketplace. Todos los derechos reservados.</p>
        </div>
      </div>
    </footer>
  );
}
