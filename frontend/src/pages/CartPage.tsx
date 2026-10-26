import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2, Minus, Plus, ShoppingBag } from "lucide-react";
import toast from "react-hot-toast";
import { cartApi } from "@/api/cart";
import { useAppDispatch } from "@/store/hooks";
import { setCart } from "@/store/cartSlice";
import Button from "@/components/ui/Button";

export default function CartPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: cart, isLoading } = useQuery({
    queryKey: ["cart"],
    queryFn: () => cartApi.get().then((r) => r.data),
  });

  useEffect(() => {
    queryClient.refetchQueries({ queryKey: ["cart"] });
  }, []);

  useEffect(() => {
    if (cart) dispatch(setCart(cart));
  }, [cart, dispatch]);

  const updateMutation = useMutation({
    mutationFn: ({ itemId, quantity }: { itemId: string; quantity: number }) =>
      cartApi.updateItem(itemId, quantity),
    onSuccess: (res) => {
      dispatch(setCart(res.data));
      queryClient.invalidateQueries({ queryKey: ["cart"] });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (itemId: string) => cartApi.removeItem(itemId),
    onSuccess: (res) => {
      dispatch(setCart(res.data));
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      toast.success("Producto eliminado");
    },
  });

  if (isLoading) {
    return <div className="max-w-4xl mx-auto px-4 py-8 animate-pulse">Cargando carrito...</div>;
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <ShoppingBag className="w-16 h-16 text-gray-600 mx-auto" />
        <h2 className="text-xl font-semibold text-white mt-4">Tu carrito está vacío</h2>
        <p className="text-gray-400 mt-2">Explorá nuestros productos y agregá los que más te gusten.</p>
        <Link
          to="/products"
          className="mt-6 inline-flex items-center justify-center rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-on-primary transition hover:bg-primary-700"
        >
          Ver productos
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl font-bold text-white mb-6">Mi carrito ({cart.item_count} items)</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          {cart.items.map((item) => (
            <div key={item.id} className="bg-surface-800 rounded-lg border border-surface-600 p-4 flex gap-4">
              <div className="w-20 h-20 bg-surface-700 rounded-lg shrink-0" />
              <div className="flex-1 min-w-0">
                <h3 className="font-medium text-white truncate">{item.product_name}</h3>
                <p className="text-sm text-gray-500">{item.variant_name}</p>
                <p className="text-sm text-gray-500">SKU: {item.sku}</p>
                <p className="font-semibold text-primary-600 mt-1">${Number(item.price).toLocaleString("es-AR")}</p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <button
                  onClick={() => removeMutation.mutate(item.id)}
                  className="text-gray-500 hover:text-red-400 transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <div className="flex items-center border border-surface-500 rounded">
                  <button
                    onClick={() =>
                      updateMutation.mutate({ itemId: item.id, quantity: item.quantity - 1 })
                    }
                    className="p-1 hover:bg-surface-700 text-gray-300"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="px-2 text-sm">{item.quantity}</span>
                  <button
                    onClick={() =>
                      updateMutation.mutate({ itemId: item.id, quantity: item.quantity + 1 })
                    }
                    className="p-1 hover:bg-surface-700 text-gray-300"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
                <p className="text-sm font-medium text-gray-200">${item.subtotal.toLocaleString("es-AR")}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Summary */}
        <div className="bg-surface-800 rounded-lg border border-surface-600 p-6 h-fit sticky top-20">
          <h3 className="font-semibold text-white mb-4">Resumen</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Subtotal</span>
              <span className="text-gray-200">${cart.total.toLocaleString("es-AR")}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Envío</span>
              <span className="text-gray-500">A calcular</span>
            </div>
          </div>
          <div className="border-t border-surface-600 mt-4 pt-4 flex justify-between font-semibold">
            <span className="text-white">Total</span>
            <span className="text-primary-600">${cart.total.toLocaleString("es-AR")}</span>
          </div>
          <Button className="w-full mt-4" size="lg" onClick={() => navigate("/checkout")}>
            Continuar compra
          </Button>
        </div>
      </div>
    </div>
  );
}
