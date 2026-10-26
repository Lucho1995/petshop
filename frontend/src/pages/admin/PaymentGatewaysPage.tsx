import { paymentGatewaysApi } from "@/api/paymentGateways";
import ConnectionsManager from "@/components/admin/ConnectionsManager";
import { PageHeader } from "@/components/admin/ui";

/** Payment gateways: merchant accounts (Stripe, Mercado Pago...). */
export default function PaymentGatewaysPage() {
  return (
    <>
      <PageHeader
        title="Pasarelas de pago"
        description="Cuentas de Mercado Pago, Stripe… Las credenciales se guardan cifradas. Cada medio de pago elige con qué cuenta cobra."
      />
      <ConnectionsManager
        queryKey={["admin", "payment-gateways"]}
        catalog={() => paymentGatewaysApi.catalog().then((r) => r.data)}
        list={() => paymentGatewaysApi.accounts().then((r) => r.data)}
        create={(gateway, input) => paymentGatewaysApi.create({ ...input, gateway })}
        update={(id, input) => paymentGatewaysApi.update(id, input)}
        remove={(id) => paymentGatewaysApi.remove(id)}
        test={(id) => paymentGatewaysApi.test(id).then((r) => r.data)}
        providerOf={(a) => a.gateway}
        newLabel="Nueva cuenta de pago"
        providerLabel="Pasarela"
        emptyText="Sin cuentas: Stripe usa las claves de las variables de entorno, si las hay."
        inUseText="La usan medios de pago: desactivala en lugar de eliminarla"
      />
    </>
  );
}
