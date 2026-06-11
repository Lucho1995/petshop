import { useQuery } from "@tanstack/react-query";
import { User, MapPin, Package, Store } from "lucide-react";
import { Link } from "react-router-dom";
import { usersApi } from "@/api/users";
import { useAppSelector } from "@/store/hooks";

export default function ProfilePage() {
  const { user } = useAppSelector((s) => s.auth);
  const { data: addresses } = useQuery({
    queryKey: ["addresses"],
    queryFn: () => usersApi.listAddresses(),
    select: (res) => res.data,
  });

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl font-bold text-white mb-6">Mi perfil</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* User info */}
        <div className="md:col-span-2 bg-surface-800 rounded-lg border border-surface-600 p-6">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-16 h-16 bg-primary-100 text-primary-600 rounded-full flex items-center justify-center">
              <User className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">
                {user?.first_name} {user?.last_name}
              </h2>
              <p className="text-sm text-gray-400">{user?.email}</p>
              <span className="inline-block mt-1 px-2 py-0.5 bg-primary-100 text-primary-600 rounded text-xs font-medium capitalize">
                {user?.role}
              </span>
            </div>
          </div>
        </div>

        {/* Quick links */}
        <div className="space-y-4">
          <Link
            to="/orders"
            className="flex items-center gap-3 bg-surface-800 rounded-lg border border-surface-600 p-4 hover:border-primary-600/30 transition"
          >
            <Package className="w-5 h-5 text-primary-600" />
            <span className="font-medium text-gray-200">Mis pedidos</span>
          </Link>
          <Link
            to="/seller/apply"
            className="flex items-center gap-3 bg-surface-800 rounded-lg border border-surface-600 p-4 hover:border-primary-600/30 transition"
          >
            <Store className="w-5 h-5 text-primary-600" />
            <span className="font-medium text-gray-200">Vender en PetShop</span>
          </Link>
        </div>
      </div>

      {/* Addresses */}
      <div className="mt-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white">Mis direcciones</h2>
          <button className="text-sm text-primary-600 hover:underline">Agregar dirección</button>
        </div>

        {addresses && addresses.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {addresses.map((addr) => (
              <div key={addr.id} className="bg-surface-800 rounded-lg border border-surface-600 p-4">
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-gray-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-white">{addr.label}</p>
                    <p className="text-sm text-gray-400">
                      {addr.street} {addr.number}
                      {addr.floor && `, Piso ${addr.floor}`}
                      {addr.apartment && ` Dto ${addr.apartment}`}
                    </p>
                    <p className="text-sm text-gray-400">
                      {addr.city}, {addr.state} - CP {addr.zip_code}
                    </p>
                    {addr.is_default && (
                      <span className="inline-block mt-1 text-xs text-primary-600 font-medium">
                        Dirección principal
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-500 text-sm">No tenés direcciones guardadas.</p>
        )}
      </div>
    </div>
  );
}
