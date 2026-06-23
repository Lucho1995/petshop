import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PawPrint, Truck, ShieldCheck, Tag, ChevronLeft, ChevronRight, Bone } from "lucide-react";
import { productsApi } from "@/api/products";
import { cartApi } from "@/api/cart";
import { useAppSelector, useAppDispatch } from "@/store/hooks";
import { setCart } from "@/store/cartSlice";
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
  const { isAuthenticated } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const carouselRef = useRef<HTMLDivElement>(null);

  const { data: featured } = useQuery({
    queryKey: ["products", "featured"],
    queryFn: () => productsApi.listFeatured().then((r) => r.data),
  });

  const { data: cartData } = useQuery({
    queryKey: ["cart"],
    queryFn: () => cartApi.get().then((r) => r.data),
    enabled: isAuthenticated,
  });

  useEffect(() => {
    queryClient.refetchQueries({ queryKey: ["products", "featured"] });
    if (isAuthenticated) {
      queryClient.refetchQueries({ queryKey: ["cart"] });
    }
  }, []);

  useEffect(() => {
    if (cartData) dispatch(setCart(cartData));
  }, [cartData, dispatch]);

  const scrollCarousel = (direction: "left" | "right") => {
    if (carouselRef.current) {
      const scrollAmount = 320;
      carouselRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  useEffect(() => {
    const interval = setInterval(() => {
      scrollCarousel("right");
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div>
      {/* Hero / Logo Section */}
      <section className="bg-gradient-to-br from-surface-900 via-surface-800 to-surface-900 text-white border-b border-surface-600">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 text-center">
          <div className="flex justify-center mb-2">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-primary-600/10 border border-primary-600/30 flex items-center justify-center">
              <Bone className="w-6 h-6 sm:w-7 sm:h-7 text-primary-600" />
            </div>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
            <span className="text-primary-600">Pet</span>Shop
          </h1>
          <p className="mt-2 text-base sm:text-lg text-gray-400 max-w-xl mx-auto">
            Todo lo que tu mascota necesita, en un solo lugar.
          </p>
          <div className="mt-4 flex justify-center gap-3">
            <Link
              to="/products"
              className="px-6 py-2.5 bg-primary-600 text-black font-semibold rounded-xl hover:bg-primary-500 transition shadow-lg shadow-primary-600/20"
            >
              Ver productos
            </Link>
            {!isAuthenticated && (
              <Link
                to="/register"
                className="px-6 py-2.5 border-2 border-primary-600 text-primary-600 font-semibold rounded-xl hover:bg-primary-600/10 transition"
              >
                Crear cuenta
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Featured Products Carousel */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl font-bold text-white">Destacados</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => scrollCarousel("left")}
              className="p-1.5 rounded-lg bg-surface-700 border border-surface-600 text-gray-300 hover:text-white hover:bg-surface-600 transition"
              aria-label="Anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => scrollCarousel("right")}
              className="p-1.5 rounded-lg bg-surface-700 border border-surface-600 text-gray-300 hover:text-white hover:bg-surface-600 transition"
              aria-label="Siguiente"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div
          ref={carouselRef}
          className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory scrollbar-hide"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          {featured && featured.length > 0 ? (
            featured.map((product) => (
              <div key={product.id} className="min-w-[200px] snap-start">
                <ProductCard product={product} />
              </div>
            ))
          ) : (
            <p className="text-gray-500 text-sm py-4">No hay productos destacados por el momento.</p>
          )}
        </div>
      </section>

      {/* Pet type categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <h2 className="text-xl font-bold text-white mb-4">Comprá por mascota</h2>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
          {petTypes.map((pt) => (
            <Link
              key={pt.value}
              to={`/products?pet_type=${pt.value}`}
              className="flex flex-col items-center p-3 bg-surface-800 rounded-xl border border-surface-600 hover:shadow-md hover:border-primary-600/40 hover:shadow-primary-600/5 transition"
            >
              <span className="text-2xl">{pt.emoji}</span>
              <span className="mt-1 text-sm font-medium text-gray-300">{pt.label}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Value props */}
      <section className="bg-surface-900 border-t border-surface-600">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="flex items-start gap-2">
              <PawPrint className="w-6 h-6 text-primary-600 shrink-0" />
              <div>
                <h3 className="font-semibold text-white text-sm">Miles de productos</h3>
                <p className="text-xs text-gray-500 mt-0.5">Alimentos, accesorios, juguetes y más</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Truck className="w-6 h-6 text-primary-600 shrink-0" />
              <div>
                <h3 className="font-semibold text-white text-sm">Envío a todo el país</h3>
                <p className="text-xs text-gray-500 mt-0.5">OCA, Andreani y Correo Argentino</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <ShieldCheck className="w-6 h-6 text-primary-600 shrink-0" />
              <div>
                <h3 className="font-semibold text-white text-sm">Compra segura</h3>
                <p className="text-xs text-gray-500 mt-0.5">Pago con Mercado Pago y Stripe</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Tag className="w-6 h-6 text-primary-600 shrink-0" />
              <div>
                <h3 className="font-semibold text-white text-sm">Ofertas exclusivas</h3>
                <p className="text-xs text-gray-500 mt-0.5">Promociones y cupones de descuento</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
