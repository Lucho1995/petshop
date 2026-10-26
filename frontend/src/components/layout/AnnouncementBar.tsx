import { Link } from "react-router-dom";
import { Stethoscope, Truck, User } from "lucide-react";
import { useAppSelector } from "@/store/hooks";

export default function AnnouncementBar() {
  const { isAuthenticated, user } = useAppSelector((s) => s.auth);

  return (
    <div className="print:hidden bg-surface-900 border-b border-surface-600 text-xs sm:text-sm text-gray-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-10 flex items-center justify-between gap-4">
        <p className="hidden md:flex items-center gap-2">
          <Truck className="w-4 h-4 text-primary-600" aria-hidden="true" />
          Envíos a todo el país
        </p>
        <Link to="/turnos" className="flex items-center gap-2 font-medium hover:text-primary-600 transition mx-auto md:mx-0">
          <Stethoscope className="w-4 h-4 text-primary-600" aria-hidden="true" />
          Nuevo: reservá turnos veterinarios online
        </Link>
        <div className="hidden md:flex items-center gap-2">
          <User className="w-4 h-4" aria-hidden="true" />
          {isAuthenticated ? (
            <Link to="/profile" className="hover:text-primary-600 transition">
              Hola, {user?.first_name}
            </Link>
          ) : (
            <span>
              <Link to="/login" className="hover:text-primary-600 transition">Ingresar</Link>
              {" / "}
              <Link to="/register" className="hover:text-primary-600 transition">Crear cuenta</Link>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
