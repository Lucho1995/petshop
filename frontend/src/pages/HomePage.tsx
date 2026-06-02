import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { PawPrint, Truck, ShieldCheck, Tag } from "lucide-react";
import { productsApi } from "@/api/products";
import ProductCard from "@/components/ui/ProductCard";

const petTypes = [
  { label: "Perros", value: "dog", emoji: "🐕" },
  { label: "Gatos", value: "cat", emoji: "🐈" },
  { label: "Aves", value: "bird", emoji: "🐦" },
  { label: "Peces", value: "fish", emoji: "🐠" },
  { label: "Roedores", value: "rodent", emoji: "🐹" },
  { label: "Reptiles", value: "reptile", emoji: "🦎" },
];

export default function HomePage() {
  const { data: featured } = useQuery({
    queryKey: ["products", "featured"],
    queryFn: () => productsApi.list({ per_page: 8 }),
    select: (res) => res.data.items,
  });

  return (
    <div>
      {/* Hero */}
      <section className="bg-gradient-to-br from-primary-600 to-primary-800 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="max-w-2xl">
            <h1 className="text-4xl sm:text-5xl font-bold leading-tight">
              Todo para tu mascota, en un solo lugar
            </h1>
            <p className="mt-4 text-lg text-primary-100">
              Encontrá alimentos, accesorios, juguetes y más de los mejores vendedores de Argentina.
            </p>
            <div className="mt-8 flex gap-4">
              <Link
                to="/products"
                className="px-6 py-3 bg-white text-primary-700 font-semibold rounded-lg hover:bg-primary-50 transition"
              >
                Ver productos
              </Link>
              <Link
                to="/register"
                className="px-6 py-3 border-2 border-white text-white font-semibold rounded-lg hover:bg-white/10 transition"
              >
                Crear cuenta
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Pet type categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">Comprá por mascota</h2>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-4">
          {petTypes.map((pt) => (
            <Link
              key={pt.value}
              to={`/products?pet_type=${pt.value}`}
              className="flex flex-col items-center p-4 bg-white rounded-xl border border-gray-200 hover:shadow-md hover:border-primary-300 transition"
            >
              <span className="text-3xl">{pt.emoji}</span>
              <span className="mt-2 text-sm font-medium text-gray-700">{pt.label}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured products */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Productos destacados</h2>
          <Link to="/products" className="text-primary-600 hover:text-primary-700 text-sm font-medium">
            Ver todos
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {featured?.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Value props */}
      <section className="bg-white border-t border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="flex items-start gap-3">
              <PawPrint className="w-8 h-8 text-primary-600 shrink-0" />
              <div>
                <h3 className="font-semibold text-gray-900">Miles de productos</h3>
                <p className="text-sm text-gray-500 mt-1">Alimentos, accesorios, juguetes y más</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Truck className="w-8 h-8 text-primary-600 shrink-0" />
              <div>
                <h3 className="font-semibold text-gray-900">Envío a todo el país</h3>
                <p className="text-sm text-gray-500 mt-1">OCA, Andreani y Correo Argentino</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-8 h-8 text-primary-600 shrink-0" />
              <div>
                <h3 className="font-semibold text-gray-900">Compra segura</h3>
                <p className="text-sm text-gray-500 mt-1">Pago con Mercado Pago y Stripe</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Tag className="w-8 h-8 text-primary-600 shrink-0" />
              <div>
                <h3 className="font-semibold text-gray-900">Ofertas exclusivas</h3>
                <p className="text-sm text-gray-500 mt-1">Promociones y cupones de descuento</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
