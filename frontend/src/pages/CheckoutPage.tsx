import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { MapPin, Plus, Truck, CreditCard, ShieldCheck, Wallet } from "lucide-react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { cartApi } from "@/api/cart";
import { checkoutApi } from "@/api/checkout";
import type { PaymentMethodResponse, ShippingMethodResponse } from "@/api/checkout";
import { paymentsApi } from "@/api/payments";
import { usersApi } from "@/api/users";
import { useAppDispatch } from "@/store/hooks";
import { setCart as setCartState } from "@/store/cartSlice";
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
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();
  const [selectedAddress, setSelectedAddress] = useState<string>("");
  const [selectedShipping, setSelectedShipping] = useState<string>("");
  const [selectedPayment, setSelectedPayment] = useState<string>("");
  const [showNewAddress, setShowNewAddress] = useState(false);
  const [notes, setNotes] = useState("");
  const [coupon, setCoupon] = useState("");
  const [sessionCreated, setSessionCreated] = useState(false);
  const [isRedirectingToStripe, setIsRedirectingToStripe] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<NewAddressForm>();

  const { data: cart, isLoading: cartLoading } = useQuery({
    queryKey: ["cart"],
    queryFn: () => cartApi.get().then((r) => r.data),
  });

  useEffect(() => {
    queryClient.refetchQueries({ queryKey: ["cart"] });
  }, []);

  // Keep Redux cart state in sync
  useEffect(() => {
    if (cart) dispatch(setCartState(cart));
  }, [cart, dispatch]);

  // Fetch addresses
  const { data: addresses, isLoading: addrLoading, refetch: refetchAddresses } = useQuery({
    queryKey: ["addresses"],
    queryFn: () => usersApi.listAddresses().then((r) => r.data),
  });

  // Fetch shipping methods from backend
  const { data: shippingMethods } = useQuery({
    queryKey: ["checkout", "shipping-methods"],
    queryFn: () => checkoutApi.getShippingMethods().then((r) => r.data),
  });

  // Fetch payment methods from backend
  const { data: paymentMethods } = useQuery({
    queryKey: ["checkout", "payment-methods"],
    queryFn: () => checkoutApi.getPaymentMethods().then((r) => r.data),
  });

  // Create checkout session
  const createCheckoutMutation = useMutation({
    mutationFn: () => checkoutApi.create(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["checkout"] });
    },
  });

  // Update checkout
  const updateCheckoutMutation = useMutation({
    mutationFn: (data: Record<string, string | null | undefined>) => checkoutApi.update(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["checkout"] });
    },
  });

  // Complete checkout
  const completeMutation = useMutation({
    mutationFn: () => checkoutApi.complete(),
    onSuccess: (res) => {
      const data = res.data;
      console.log("[Checkout] complete response:", data);
      setCheckoutError(null);
      setOrderId(data.order_id);
      queryClient.invalidateQueries({ queryKey: ["cart"] });

      // If Stripe is the selected provider, initiate payment and redirect to Stripe Checkout
      if (data.payment_provider === "stripe" && data.order_id) {
        setIsRedirectingToStripe(true);
        const returnUrl = `${window.location.origin}/payment-result`;
        paymentsApi
          .create({ order_id: data.order_id, provider: "stripe", return_url: returnUrl })
          .then((paymentRes) => {
            console.log("[Checkout] payment created:", paymentRes.data);
            if (paymentRes.data.redirect_url) {
              window.location.href = paymentRes.data.redirect_url;
            } else {
              setIsRedirectingToStripe(false);
              setCheckoutError("El proveedor de pago no devolvió una URL de redirección.");
            }
          })
          .catch((err: unknown) => {
            console.error("[Checkout] payment creation failed:", err);
            setIsRedirectingToStripe(false);
            const axiosErr = err as { response?: { data?: { message?: string } } };
            const msg = axiosErr?.response?.data?.message || "Error al iniciar el pago con Stripe";
            setCheckoutError(msg);
          });
        return;
      }

      toast.success("¡Pedido creado con éxito!");
      navigate("/orders");
    },
    onError: (err: unknown) => {
      console.error("[Checkout] complete error:", err);
      const axiosErr = err as { response?: { data?: { message?: string } } };
      const msg = axiosErr?.response?.data?.message || "Error al confirmar el pedido";
      setCheckoutError(msg);
    },
  });

  // Fetch active checkout
  const { data: checkout } = useQuery({
    queryKey: ["checkout", "session"],
    queryFn: () => checkoutApi.get().then((r) => r.data).catch(() => null),
    enabled: !!cart && cart.items.length > 0,
    staleTime: 0,
  });

  // Auto-create checkout session when cart has items and no session exists
  useEffect(() => {
    if (cart && cart.items.length > 0 && checkout === null && !sessionCreated && !createCheckoutMutation.isPending) {
      setSessionCreated(true);
      createCheckoutMutation.mutate();
    }
  }, [cart, checkout, sessionCreated]);

  const addAddressMutation = useMutation({
    mutationFn: (data: NewAddressForm) =>
      usersApi.addAddress({ ...data, label: "casa", country: "Argentina", is_default: false }),
    onSuccess: (res) => {
      refetchAddresses();
      handleSelectAddress(res.data.id);
      setShowNewAddress(false);
      reset();
      toast.success("Dirección agregada");
    },
  });

  // Handlers that update checkout session
  const handleSelectAddress = (id: string) => {
    setSelectedAddress(id);
    updateCheckoutMutation.mutate({ shipping_address_id: id });
  };

  const handleSelectShipping = (id: string) => {
    setSelectedShipping(id);
    updateCheckoutMutation.mutate({ shipping_method_id: id });
  };

  const handleSelectPayment = (id: string) => {
    setSelectedPayment(id);
    updateCheckoutMutation.mutate({ payment_method_id: id });
  };

  const handleApplyCoupon = () => {
    if (coupon) {
      updateCheckoutMutation.mutate({ coupon_code: coupon });
      toast.success("Cupón aplicado");
    }
  };

  const handleConfirm = () => {
    setCheckoutError(null);
    // Always sync all current selections to the backend before completing
    const doComplete = () => {
      completeMutation.mutate();
    };

    const updateData: Record<string, string | null> = {
      shipping_address_id: selectedAddress,
      shipping_method_id: selectedShipping,
      payment_method_id: selectedPayment,
      coupon_code: coupon || null,
      notes: notes || null,
    };

    if (!checkout) {
      createCheckoutMutation.mutate(undefined, {
        onSuccess: () => {
          updateCheckoutMutation.mutate(updateData, { onSuccess: doComplete });
        },
      });
    } else {
      updateCheckoutMutation.mutate(updateData, { onSuccess: doComplete });
    }
  };

  // Auto-select from checkout session (on page reload)
  useEffect(() => {
    if (checkout?.shipping_address_id && !selectedAddress) {
      setSelectedAddress(checkout.shipping_address_id);
    }
    if (checkout?.shipping_method_id && !selectedShipping) {
      setSelectedShipping(checkout.shipping_method_id);
    }
    if (checkout?.payment_method_id && !selectedPayment) {
      setSelectedPayment(checkout.payment_method_id);
    }
  }, [checkout]);

  // Auto-select defaults if checkout has nothing yet
  useEffect(() => {
    if (addresses && addresses.length > 0 && !selectedAddress) {
      const defaultAddr = addresses.find((a: Address) => a.is_default) ?? addresses[0];
      if (defaultAddr) setSelectedAddress(defaultAddr.id);
    }
  }, [addresses, selectedAddress]);

  useEffect(() => {
    if (shippingMethods && shippingMethods.length > 0 && !selectedShipping && shippingMethods[0]) {
      setSelectedShipping(shippingMethods[0].id);
    }
  }, [shippingMethods, selectedShipping]);

  useEffect(() => {
    if (paymentMethods && paymentMethods.length > 0 && !selectedPayment && paymentMethods[0]) {
      setSelectedPayment(paymentMethods[0].id);
    }
  }, [paymentMethods, selectedPayment]);

  if (cartLoading || addrLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-surface-600 rounded w-48" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-4">
              <div className="h-40 bg-surface-700 rounded-xl" />
              <div className="h-40 bg-surface-700 rounded-xl" />
            </div>
            <div className="h-60 bg-surface-700 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  // Don't redirect to cart while completing order or redirecting to Stripe
  if ((!cart || cart.items.length === 0) && !completeMutation.isPending && !isRedirectingToStripe) {
    navigate("/cart");
    return null;
  }

  // Use checkout totals if available, otherwise estimate from cart
  const subtotal = checkout ? Number(checkout.subtotal) : cart?.total ?? 0;
  const shippingCost = checkout ? Number(checkout.shipping_cost) : (
    shippingMethods?.find((m) => m.id === selectedShipping)
      ? Number(shippingMethods.find((m) => m.id === selectedShipping)!.base_cost)
      : 0
  );
  const tax = checkout ? Number(checkout.tax_amount) : subtotal * 0.21;
  const surcharge = checkout ? Number(checkout.surcharge_amount) : 0;
  const discount = checkout ? Number(checkout.discount_amount) : 0;
  const total = checkout ? Number(checkout.total) : subtotal + shippingCost + tax + surcharge - discount;

  const canConfirm = selectedAddress && selectedShipping && selectedPayment;

  const selectedPaymentProvider = paymentMethods?.find(
    (m: PaymentMethodResponse) => m.id === selectedPayment
  )?.provider;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl font-bold text-white mb-8">Checkout</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: Steps */}
        <div className="lg:col-span-2 space-y-6">
          {/* 1. Shipping Address */}
          <div className="bg-surface-800 rounded-xl border border-surface-600 p-6">
            <div className="flex items-center gap-2 mb-4">
              <MapPin className="w-5 h-5 text-primary-600" />
              <h2 className="text-lg font-semibold text-white">1. Dirección de envío</h2>
            </div>

            {addresses && addresses.length > 0 ? (
              <div className="space-y-3">
                {addresses.map((addr: Address) => (
                  <label
                    key={addr.id}
                    className={`flex items-start gap-3 p-4 border rounded-lg cursor-pointer transition ${
                      selectedAddress === addr.id
                        ? "border-primary-600 bg-primary-900/30"
                        : "border-surface-500 hover:border-gray-500"
                    }`}
                  >
                    <input
                      type="radio"
                      name="address"
                      value={addr.id}
                      checked={selectedAddress === addr.id}
                      onChange={() => handleSelectAddress(addr.id)}
                      className="mt-1 accent-primary-600"
                    />
                    <div>
                      <p className="font-medium text-gray-200">
                        {addr.street} {addr.number}
                        {addr.floor && `, Piso ${addr.floor}`}
                        {addr.apartment && ` ${addr.apartment}`}
                      </p>
                      <p className="text-sm text-gray-500">
                        {addr.city}, {addr.state} - CP {addr.zip_code}
                      </p>
                      {addr.is_default && (
                        <span className="inline-flex mt-1 text-xs bg-primary-800/40 text-primary-400 px-2 py-0.5 rounded">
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
                className="mt-4 bg-surface-700 rounded-lg p-4 space-y-3"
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

          {/* 2. Shipping Method */}
          <div className="bg-surface-800 rounded-xl border border-surface-600 p-6">
            <div className="flex items-center gap-2 mb-4">
              <Truck className="w-5 h-5 text-primary-600" />
              <h2 className="text-lg font-semibold text-white">2. Método de envío</h2>
            </div>
            <div className="space-y-3">
              {shippingMethods && shippingMethods.length > 0 ? (
                shippingMethods.map((method: ShippingMethodResponse) => (
                  <label
                    key={method.id}
                    className={`flex items-center justify-between p-4 border rounded-lg cursor-pointer transition ${
                      selectedShipping === method.id
                        ? "border-primary-600 bg-primary-900/30"
                        : "border-surface-500 hover:border-gray-500"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="shipping"
                        checked={selectedShipping === method.id}
                        onChange={() => handleSelectShipping(method.id)}
                        className="accent-primary-600"
                      />
                      <div>
                        <p className="font-medium text-gray-200">{method.name}</p>
                        <p className="text-sm text-gray-500">
                          {method.estimated_days_min}-{method.estimated_days_max} días hábiles
                          {method.description && ` · ${method.description}`}
                        </p>
                        {method.free_shipping_threshold && (
                          <p className="text-xs text-green-500 mt-0.5">
                            Gratis en compras mayores a ${Number(method.free_shipping_threshold).toLocaleString("es-AR")}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="font-medium text-gray-200">
                      {Number(method.base_cost) === 0
                        ? "Gratis"
                        : `$${Number(method.base_cost).toLocaleString("es-AR")}`}
                    </span>
                  </label>
                ))
              ) : (
                <p className="text-sm text-gray-500">Cargando métodos de envío...</p>
              )}
            </div>
          </div>

          {/* 3. Payment Method */}
          <div id="payment-methods" className="bg-surface-800 rounded-xl border border-surface-600 p-6">
            <div className="flex items-center gap-2 mb-4">
              <Wallet className="w-5 h-5 text-primary-600" />
              <h2 className="text-lg font-semibold text-white">3. Medio de pago</h2>
            </div>
            <div className="space-y-3">
              {paymentMethods && paymentMethods.length > 0 ? (
                paymentMethods.map((method: PaymentMethodResponse) => (
                  <label
                    key={method.id}
                    className={`flex items-center justify-between p-4 border rounded-lg cursor-pointer transition ${
                      selectedPayment === method.id
                        ? "border-primary-600 bg-primary-900/30"
                        : "border-surface-500 hover:border-gray-500"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="payment"
                        checked={selectedPayment === method.id}
                        onChange={() => handleSelectPayment(method.id)}
                        className="accent-primary-600"
                      />
                      {method.provider === "stripe" ? (
                        <svg className="w-6 h-6 text-[#635BFF] shrink-0" viewBox="0 0 28 28" fill="currentColor">
                          <path d="M13.98 22.5c-2.3 0-4.1-.6-5.2-1.5-.9-.7-1.3-1.6-1.3-2.8V4.5c0-.6.4-1 1-1h10.8c.6 0 1 .4 1 1v6.6c0 .6-.4 1-1 1h-8.5v6c0 .8.6 1.4 1.4 1.4h4.8c.3 0 .5-.2.5-.5v-.6c0-.3-.2-.5-.5-.5h-3.7c-.3 0-.5-.2-.5-.5v-1.8c0-.3.2-.5.5-.5h4.7c.6 0 1 .4 1 1v2.9c0 1.2-.4 2.1-1.3 2.8-1.1.9-2.9 1.5-5.2 1.5zm-.9-12.9h7.2v-4.2h-8.6v4.2c.7 0 1 .4 1.4 0z"/>
                        </svg>
                      ) : method.provider === "mercadopago" ? (
                        <svg className="w-6 h-6 text-[#00BCF2] shrink-0" viewBox="0 0 28 28" fill="currentColor">
                          <path d="M14 4C8.48 4 4 8.48 4 14s4.48 10 10 10 10-4.48 10-10S19.52 4 14 4zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/>
                        </svg>
                      ) : (
                        <Wallet className="w-5 h-5 text-gray-400 shrink-0" />
                      )}
                      <div>
                        <p className="font-medium text-gray-200">{method.name}</p>
                        {method.description && (
                          <p className="text-sm text-gray-500">{method.description}</p>
                        )}
                        {method.installments_available && method.installments_available.length > 1 && (
                          <p className="text-xs text-primary-600 mt-0.5">
                            Hasta {method.installments_available[method.installments_available.length - 1]} cuotas
                          </p>
                        )}
                      </div>
                    </div>
                    {Number(method.surcharge_percent) > 0 && (
                      <span className="text-xs text-gray-500">
                        +{method.surcharge_percent}% recargo
                      </span>
                    )}
                  </label>
                ))
              ) : (
                <p className="text-sm text-gray-500">Cargando medios de pago...</p>
              )}
            </div>
            {selectedPaymentProvider === "stripe" && (
              <div className="mt-3 p-3 bg-[#635BFF]/10 border border-[#635BFF]/30 rounded-lg text-sm text-[#a8a0ff]">
                Al confirmar serás redirigido a Stripe para completar el pago de forma segura.
              </div>
            )}
          </div>

          {/* 4. Notes & Coupon */}
          <div className="bg-surface-800 rounded-xl border border-surface-600 p-6">
            <div className="flex items-center gap-2 mb-4">
              <CreditCard className="w-5 h-5 text-primary-600" />
              <h2 className="text-lg font-semibold text-white">4. Información adicional</h2>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  Notas del pedido (opcional)
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  placeholder="Instrucciones especiales de entrega..."
                  className="w-full border border-surface-500 bg-surface-700 text-gray-200 placeholder:text-gray-500 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  Cupón de descuento
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={coupon}
                    onChange={(e) => setCoupon(e.target.value.toUpperCase())}
                    placeholder="CÓDIGO"
                    className="flex-1 border border-surface-500 bg-surface-700 text-gray-200 placeholder:text-gray-500 rounded-lg px-3 py-2 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                  <Button variant="outline" size="sm" onClick={handleApplyCoupon}>
                    Aplicar
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Order Summary */}
        <div className="space-y-6">
          <div className="bg-surface-800 rounded-xl border border-surface-600 p-6 sticky top-20">
            <h3 className="font-semibold text-white mb-4">Resumen del pedido</h3>

            <div className="space-y-3 mb-4 max-h-60 overflow-y-auto">
              {cart?.items?.map((item) => (
                <div key={item.id} className="flex justify-between text-sm">
                  <div className="flex-1 min-w-0">
                    <p className="text-gray-200 truncate">{item.product_name}</p>
                    <p className="text-gray-500 text-xs">{item.variant_name} x{item.quantity}</p>
                  </div>
                  <span className="font-medium text-gray-200 ml-2">
                    ${item.subtotal.toLocaleString("es-AR")}
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-surface-600 pt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Subtotal</span>
                <span>${subtotal.toLocaleString("es-AR")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Envío</span>
                <span>{shippingCost === 0 ? "Gratis" : `$${shippingCost.toLocaleString("es-AR")}`}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">IVA (21%)</span>
                <span>${Math.round(tax).toLocaleString("es-AR")}</span>
              </div>
              {surcharge > 0 && (
                <div className="flex justify-between text-orange-600">
                  <span>Recargo financiero</span>
                  <span>+${Math.round(surcharge).toLocaleString("es-AR")}</span>
                </div>
              )}
              {discount > 0 && (
                <div className="flex justify-between text-green-600">
                  <span>Descuento</span>
                  <span>-${Math.round(discount).toLocaleString("es-AR")}</span>
                </div>
              )}
            </div>

            <div className="border-t border-surface-600 mt-4 pt-4 flex justify-between font-bold text-lg">
              <span className="text-white">Total</span>
              <span className="text-primary-600">${Math.round(total).toLocaleString("es-AR")}</span>
            </div>

            <Button
              className="w-full mt-6"
              size="lg"
              disabled={!canConfirm || completeMutation.isPending || isRedirectingToStripe}
              isLoading={completeMutation.isPending || isRedirectingToStripe}
              onClick={handleConfirm}
            >
              {selectedPaymentProvider === "stripe"
                ? "Pagar con Stripe →"
                : selectedPaymentProvider === "mercadopago"
                ? "Pagar con Mercado Pago →"
                : "Confirmar pedido"}
            </Button>

            {checkoutError && (
              <div className="mt-3 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
                <p className="text-sm text-red-400 font-medium">{checkoutError}</p>
                <div className="flex gap-2 mt-2">
                  <button
                    onClick={() => {
                      setCheckoutError(null);
                      if (orderId && selectedPaymentProvider === "stripe") {
                        // Retry payment directly without re-completing checkout
                        setIsRedirectingToStripe(true);
                        const returnUrl = `${window.location.origin}/payment-result`;
                        paymentsApi
                          .create({ order_id: orderId, provider: "stripe", return_url: returnUrl })
                          .then((paymentRes) => {
                            if (paymentRes.data.redirect_url) {
                              window.location.href = paymentRes.data.redirect_url;
                            } else {
                              setIsRedirectingToStripe(false);
                              setCheckoutError("El proveedor de pago no devolvió una URL de redirección.");
                            }
                          })
                          .catch((err: unknown) => {
                            setIsRedirectingToStripe(false);
                            const axiosErr = err as { response?: { data?: { message?: string } } };
                            const msg = axiosErr?.response?.data?.message || "Error al iniciar el pago con Stripe";
                            setCheckoutError(msg);
                          });
                      } else {
                        handleConfirm();
                      }
                    }}
                    className="text-xs bg-red-500/20 hover:bg-red-500/30 text-red-300 px-2 py-1 rounded transition"
                  >
                    Reintentar
                  </button>
                  <button
                    onClick={() => {
                      setCheckoutError(null);
                      // Scroll to payment methods
                      document.getElementById("payment-methods")?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="text-xs bg-surface-600 hover:bg-surface-500 text-gray-300 px-2 py-1 rounded transition"
                  >
                    Cambiar medio de pago
                  </button>
                </div>
              </div>
            )}

            {!canConfirm && (
              <p className="mt-2 text-xs text-red-500 text-center">
                Seleccioná dirección, envío y medio de pago
              </p>
            )}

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
