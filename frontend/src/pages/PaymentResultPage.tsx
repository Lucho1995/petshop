import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { CheckCircle, XCircle, Loader2 } from "lucide-react";
import Button from "@/components/ui/Button";

export default function PaymentResultPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [isVerifying, setIsVerifying] = useState(true);

  const success = searchParams.get("success") === "true";
  const cancel = searchParams.get("cancel") === "true";

  useEffect(() => {
    const timer = setTimeout(() => setIsVerifying(false), 1500);
    return () => clearTimeout(timer);
  }, []);

  if (isVerifying) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <Loader2 className="w-12 h-12 animate-spin text-primary-600 mx-auto mb-4" />
        <h2 className="text-xl font-semibold text-white">Verificando pago...</h2>
        <p className="text-gray-400 mt-2">Por favor esperá un momento.</p>
      </div>
    );
  }

  if (success) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-white mb-2">¡Pago confirmado!</h2>
        <p className="text-gray-400 mb-6">
          Tu pedido fue procesado correctamente. Recibirás un email con los detalles.
        </p>
        <div className="flex gap-3 justify-center">
          <Button onClick={() => navigate("/orders")}>Ver mis pedidos</Button>
          <Button variant="outline" onClick={() => navigate("/products")}>
            Seguir comprando
          </Button>
        </div>
      </div>
    );
  }

  if (cancel) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <XCircle className="w-16 h-16 text-orange-500 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-white mb-2">Pago cancelado</h2>
        <p className="text-gray-400 mb-6">
          Cancelaste el proceso de pago. Tu carrito sigue disponible si querés intentarlo de nuevo.
        </p>
        <div className="flex gap-3 justify-center">
          <Button onClick={() => navigate("/checkout")}>Volver al checkout</Button>
          <Button variant="outline" onClick={() => navigate("/cart")}>
            Ver carrito
          </Button>
        </div>
      </div>
    );
  }

  // Fallback: unknown state
  return (
    <div className="max-w-lg mx-auto px-4 py-20 text-center">
      <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
      <h2 className="text-2xl font-bold text-white mb-2">Estado desconocido</h2>
      <p className="text-gray-400 mb-6">
        No pudimos determinar el estado de tu pago. Revisá tu historial de pedidos.
      </p>
      <Button onClick={() => navigate("/orders")}>Ver mis pedidos</Button>
    </div>
  );
}
