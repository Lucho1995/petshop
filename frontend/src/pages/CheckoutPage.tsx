import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import { MapPin, Plus, Truck, CreditCard, ShieldCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { cartApi } from "@/api/cart";
import { ordersApi } from "@/api/orders";
import { usersApi } from "@/api/users";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import type { Address } from "@/types";

interface NewAddressForm {
  street: string;
  number: string;
  floor?: string;
  apartment?: string;
  city: string;
  state: string;
  zip_code: string;
}

export default function CheckoutPage() {
  const navigate = useNavigate();
  const [selectedAddress, setSelectedAddress] = useState<string>("");
  const [showNewAddress, setShowNewAddress] = useState(false);
  const [notes, setNotes] = useState("");
  const [coupon, setCoupon] = useState("");

  const { register, handleSubmit, reset, formState: { errors } } = useForm<NewAddressForm>();

  const { data: cart, isLoading: cartLoading } = useQuery({
    queryKey: ["cart"],
    queryFn: () => cartApi.get().then((r) => r.data),
  });

  const { data: addresses, isLoading: addrLoading, refetch: refetchAddresses } = useQuery({
    queryKey: ["addresses"],
    queryFn: () => usersApi.listAddresses().then((r) => r.data),
  });

  const addAddressMutation = useMutation({
    mutationFn: (data: NewAddressForm) =>
      usersApi.addAddress({ ...data, label: "casa", country: "Argentina", is_default: false }),
    onSuccess: (res) => {
      refetchAddresses();
      setSelectedAddress(res.data.id);
      setShowNewAddress(false);
      reset();
      toast.success("Dirección agregada");
    },
  });

  const createOrderMutation = useMutation({
    mutationFn: () =>
      ordersApi.create({
        shipping_address_id: selectedAddress,
        notes: notes || undefined,
        coupon_code: coupon || undefined,
      }),
    onSuccess: () => {
      toast.success("¡Pedido creado con éxito!");
      navigate(`/orders`);
    },
    onError: () => {
      toast.error("Error al crear el pedido");
    },
  });

  // Auto-select default address
  if (addresses && addresses.length > 0 && !selectedAddress) {
    const defaultAddr = addresses.find((a: Address) => a.is_default) ?? addresses[0];
    if (defaultAddr) setSelectedAddress(defaultAddr.id);
  }

  if (cartLoading || addrLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-gray-200 rounded w-48" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-4">
              <div className="h-40 bg-gray-200 rounded-xl" />
              <div className="h-40 bg-gray-200 rounded-xl" />
            </div>
            <div className="h-60 bg-gray-200 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    navigate("/cart");
    return null;
  }

  const subtotal = cart.total;
  const shipping = 2500;
  const tax = subtotal * 0.21;
  const total = subtotal + shipping + tax;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-8">Checkout</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: Steps */}
        <div className="lg:col-span-2 space-y-6">
          {/* Shipping Address */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <div className="flex items-center gap-2 mb-4">
              <MapPin className="w-5 h-5 text-primary-600" />
              <h2 className="text-lg font-semibold text-gray-900">Dirección de envío</h2>
            </div>

            {addresses && addresses.length > 0 ? (
              <div className="space-y-3">
                {addresses.map((addr: Address) => (
                  <label
                    key={addr.id}
                    className={`flex items-start gap-3 p-4 border rounded-lg cursor-pointer transition ${
                      selectedAddress === addr.id
                        ? "border-primary-500 bg-primary-50"
                        : "border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="address"
                      value={addr.id}
                      checked={selectedAddress === addr.id}
                      onChange={() => setSelectedAddress(addr.id)}
                      className="mt-1 accent-primary-600"
                    />
                    <div>
                      <p className="font-medium text-gray-900">
                        {addr.street} {addr.number}
                        {addr.floor && `, Piso ${addr.floor}`}
                        {addr.apartment && ` ${addr.apartment}`}
                      </p>
                      <p className="text-sm text-gray-500">
                        {addr.city}, {addr.state} - CP {addr.zip_code}
                      </p>
                      {addr.is_default && (
                        <span className="inline-flex mt-1 text-xs bg-primary-100 text-primary-700 px-2 py-0.5 rounded">
                          Predeterminada
                        </span>
                      )}
                    </div>
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500 mb-3">No tenés direcciones guardadas.</p>
            )}

            {!showNewAddress ? (
              <button
                onClick={() => setShowNewAddress(true)}
                className="mt-4 flex items-center gap-2 text-sm text-primary-600 hover:text-primary-700 font-medium"
              >
                <Plus className="w-4 h-4" /> Agregar nueva dirección
              </button>
            ) : (
              <form
                onSubmit={handleSubmit((data) => addAddressMutation.mutate(data))}
                className="mt-4 bg-gray-50 rounded-lg p-4 space-y-3"
              >
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Calle"
                    {...register("street", { required: "Requerido" })}
                    error={errors.street?.message}
                  />
                  <Input
                    label="Número"
                    {...register("number", { required: "Requerido" })}
                    error={errors.number?.message}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Piso (opcional)" {...register("floor")} />
                  <Input label="Depto (opcional)" {...register("apartment")} />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <Input
                    label="Ciudad"
                    {...register("city", { required: "Requerido" })}
                    error={errors.city?.message}
                  />
                  <Input
                    label="Provincia"
                    {...register("state", { required: "Requerido" })}
                    error={errors.state?.message}
                  />
                  <Input
                    label="Código postal"
                    {...register("zip_code", { required: "Requerido" })}
                    error={errors.zip_code?.message}
                  />
                </div>
                <div className="flex gap-2">
                  <Button type="submit" size="sm" isLoading={addAddressMutation.isPending}>
                    Guardar
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowNewAddress(false)}
                  >
                    Cancelar
                  </Button>
                </div>
              </form>
            )}
          </div>

          {/* Shipping Method */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <div className="flex items-center gap-2 mb-4">
              <Truck className="w-5 h-5 text-primary-600" />
              <h2 className="text-lg font-semibold text-gray-900">Método de envío</h2>
            </div>
            <div className="space-y-3">
              <label className="flex items-center justify-between p-4 border border-primary-500 bg-primary-50 rounded-lg cursor-pointer">
                <div className="flex items-center gap-3">
                  <input type="radio" name="shipping" defaultChecked className="accent-primary-600" />
                  <div>
                    <p className="font-medium text-gray-900">Envío estándar</p>
                    <p className="text-sm text-gray-500">3-5 días hábiles</p>
                  </div>
                </div>
                <span className="font-medium text-gray-900">${shipping.toLocaleString("es-AR")}</span>
              </label>
              <label className="flex items-center justify-between p-4 border border-gray-200 rounded-lg cursor-pointer hover:border-gray-300">
                <div className="flex items-center gap-3">
                  <input type="radio" name="shipping" className="accent-primary-600" />
                  <div>
                    <p className="font-medium text-gray-900">Envío express</p>
                    <p className="text-sm text-gray-500">1-2 días hábiles</p>
                  </div>
                </div>
                <span className="font-medium text-gray-900">${(4500).toLocaleString("es-AR")}</span>
              </label>
            </div>
          </div>

          {/* Notes & Coupon */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <div className="flex items-center gap-2 mb-4">
              <CreditCard className="w-5 h-5 text-primary-600" />
              <h2 className="text-lg font-semibold text-gray-900">Información adicional</h2>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Notas del pedido (opcional)
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  placeholder="Instrucciones especiales de entrega..."
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Cupón de descuento
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={coupon}
                    onChange={(e) => setCoupon(e.target.value.toUpperCase())}
                    placeholder="CÓDIGO"
                    className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                  <Button variant="outline" size="sm" onClick={() => toast.success("Cupón aplicado")}>
                    Aplicar
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Order Summary */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-gray-200 p-6 sticky top-20">
            <h3 className="font-semibold text-gray-900 mb-4">Resumen del pedido</h3>

            <div className="space-y-3 mb-4 max-h-60 overflow-y-auto">
              {cart.items.map((item) => (
                <div key={item.id} className="flex justify-between text-sm">
                  <div className="flex-1 min-w-0">
                    <p className="text-gray-900 truncate">{item.product_name}</p>
                    <p className="text-gray-500 text-xs">{item.variant_name} x{item.quantity}</p>
                  </div>
                  <span className="font-medium text-gray-900 ml-2">
                    ${item.subtotal.toLocaleString("es-AR")}
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-gray-200 pt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Subtotal</span>
                <span>${subtotal.toLocaleString("es-AR")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Envío</span>
                <span>${shipping.toLocaleString("es-AR")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">IVA (21%)</span>
                <span>${Math.round(tax).toLocaleString("es-AR")}</span>
              </div>
              {coupon && (
                <div className="flex justify-between text-green-600">
                  <span>Cupón ({coupon})</span>
                  <span>-$0</span>
                </div>
              )}
            </div>

            <div className="border-t border-gray-200 mt-4 pt-4 flex justify-between font-bold text-lg">
              <span>Total</span>
              <span className="text-primary-700">${Math.round(total).toLocaleString("es-AR")}</span>
            </div>

            <Button
              className="w-full mt-6"
              size="lg"
              disabled={!selectedAddress || createOrderMutation.isPending}
              isLoading={createOrderMutation.isPending}
              onClick={() => createOrderMutation.mutate()}
            >
              Confirmar pedido
            </Button>

            <div className="mt-4 flex items-center gap-2 text-xs text-gray-500">
              <ShieldCheck className="w-4 h-4 text-green-500" />
              <span>Compra protegida. Datos encriptados.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
