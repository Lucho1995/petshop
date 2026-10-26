import { carriersApi } from "@/api/carriers";
import ConnectionsManager from "@/components/admin/ConnectionsManager";
import { PageHeader } from "@/components/admin/ui";

/** Shipping companies: platform contracts and stores' own contracts. */
export default function CarriersPage() {
  return (
    <>
      <PageHeader
        title="Empresas de envío"
        description="Contratos con Andreani, Correo Argentino, OCA… Las credenciales se guardan cifradas. Sin conexión, los métodos usan su precio estimado."
      />
      <ConnectionsManager
        queryKey={["admin", "carriers"]}
        catalog={() => carriersApi.catalog().then((r) => r.data)}
        list={() => carriersApi.accounts().then((r) => r.data)}
        create={(carrier, input) => carriersApi.create({ ...input, carrier })}
        update={(id, input) => carriersApi.update(id, input)}
        remove={(id) => carriersApi.remove(id)}
        test={(id) => carriersApi.test(id).then((r) => r.data)}
        providerOf={(a) => a.carrier}
        storeScoped
        newLabel="Nueva conexión de envío"
        providerLabel="Empresa de envío"
        emptyText="Sin conexiones: los métodos de envío cobran su precio estimado."
        inUseText="La usan métodos de envío o tiendas: desactivala en lugar de eliminarla"
      />
    </>
  );
}
