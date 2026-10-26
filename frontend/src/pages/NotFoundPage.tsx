import { Link } from "react-router-dom";
import { PawPrint } from "lucide-react";

interface Props {
  homePath?: string;
}

export default function NotFoundPage({ homePath = "/home" }: Props) {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
      <PawPrint className="w-14 h-14 text-primary-600 mb-4" aria-hidden="true" />
      <h1 className="text-6xl font-bold text-primary-600">404</h1>
      <h2 className="text-xl font-semibold text-white mt-4">Página no encontrada</h2>
      <p className="text-gray-400 mt-2">
        Parece que esta página se escapó. Puede que no exista o que haya sido movida.
      </p>
      <div className="mt-6 flex flex-wrap gap-3 justify-center">
        <Link
          to={homePath}
          className="inline-flex items-center justify-center px-4 py-2 text-sm font-semibold rounded-lg bg-primary-600 text-on-primary hover:bg-primary-700 transition"
        >
          Volver al inicio
        </Link>
        {homePath === "/home" && (
          <Link
            to="/products"
            className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-lg border border-surface-500 text-gray-300 hover:bg-surface-700 transition"
          >
            Ver productos
          </Link>
        )}
      </div>
    </div>
  );
}
