import { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ShoppingCart, Star, Minus, Plus, Truck } from "lucide-react";
import toast from "react-hot-toast";
import { productsApi } from "@/api/products";
import { cartApi } from "@/api/cart";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setCart } from "@/store/cartSlice";
import Button from "@/components/ui/Button";

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [selectedVariant, setSelectedVariant] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const dispatch = useAppDispatch();
  const { isAuthenticated } = useAppSelector((s) => s.auth);

  const { data: product, isLoading } = useQuery({
    queryKey: ["product", id],
    queryFn: () => productsApi.get(id!),
    select: (res) => res.data,
    enabled: !!id,
  });

  const handleAddToCart = async () => {
    if (!isAuthenticated) {
      toast.error("Debés iniciar sesión para agregar al carrito");
      return;
    }
    const variantId = selectedVariant || product?.variants[0]?.id;
    if (!variantId) return;

    setAdding(true);
    try {
      const res = await cartApi.addItem(variantId, quantity);
      dispatch(setCart(res.data));
      toast.success("Agregado al carrito");
    } catch {
      toast.error("Error al agregar al carrito");
    } finally {
      setAdding(false);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8 animate-pulse">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="aspect-square bg-surface-700 rounded-xl" />
          <div className="space-y-4">
            <div className="h-8 bg-surface-600 rounded w-3/4" />
            <div className="h-6 bg-surface-600 rounded w-1/4" />
            <div className="h-20 bg-surface-600 rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) return <div className="p-8 text-center text-gray-400">Producto no encontrado</div>;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Images */}
        <div className="space-y-4">
          <div className="aspect-square bg-surface-800 rounded-xl overflow-hidden">
            {product.images.length > 0 ? (
              <img
                src={product.images[0]?.url}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-gray-600">
                <ShoppingCart className="w-16 h-16" />
              </div>
            )}
          </div>
          {product.images.length > 1 && (
            <div className="grid grid-cols-4 gap-2">
              {product.images.map((img) => (
                <div key={img.id} className="aspect-square bg-surface-800 rounded-lg overflow-hidden border-2 border-transparent hover:border-primary-600 cursor-pointer">
                  <img src={img.url} alt={img.alt_text || ""} className="w-full h-full object-cover" />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Info */}
        <div>
          {product.brand && (
            <p className="text-sm text-primary-600 font-medium uppercase tracking-wider">{product.brand}</p>
          )}
          <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">{product.name}</h1>

          <div className="flex items-center gap-2 mt-2">
            <div className="flex items-center text-accent-400">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className="w-4 h-4 fill-current" />
              ))}
            </div>
            <span className="text-sm text-gray-500">Sin reseñas aún</span>
          </div>

          <p className="text-3xl font-bold text-primary-600 mt-4">
            ${Number(product.base_price).toLocaleString("es-AR")}
          </p>

          {product.description && (
            <p className="text-gray-400 mt-4 leading-relaxed">{product.description}</p>
          )}

          {/* Variants */}
          {product.variants.length > 0 && (
            <div className="mt-6">
              <h3 className="text-sm font-medium text-gray-300 mb-2">Variantes</h3>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => setSelectedVariant(v.id)}
                    className={`px-4 py-2 border rounded-lg text-sm transition ${
                      selectedVariant === v.id
                        ? "border-primary-600 bg-primary-50 text-primary-600"
                        : "border-surface-500 text-gray-300 hover:border-gray-500"
                    }`}
                  >
                    {v.name} - ${Number(v.price).toLocaleString("es-AR")}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity */}
          <div className="mt-6 flex items-center gap-4">
            <span className="text-sm font-medium text-gray-300">Cantidad:</span>
            <div className="flex items-center border border-surface-500 rounded-lg">
              <button
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                className="p-2 hover:bg-surface-700 transition text-gray-300"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-4 text-sm font-medium text-gray-200">{quantity}</span>
              <button
                onClick={() => setQuantity(quantity + 1)}
                className="p-2 hover:bg-surface-700 transition text-gray-300"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Add to cart */}
          <div className="mt-6 flex gap-4">
            <Button onClick={handleAddToCart} isLoading={adding} size="lg" className="flex-1">
              <ShoppingCart className="w-5 h-5 mr-2" />
              Agregar al carrito
            </Button>
          </div>

          {/* Shipping info */}
          <div className="mt-6 p-4 bg-surface-800 rounded-lg border border-surface-600 flex items-start gap-3">
            <Truck className="w-5 h-5 text-primary-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-gray-200">Envío a todo el país</p>
              <p className="text-sm text-gray-500">Calculá el costo de envío ingresando tu código postal</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
