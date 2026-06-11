import { Link } from "react-router-dom";
import Button from "@/components/ui/Button";

export default function NotFoundPage() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
      <h1 className="text-6xl font-bold text-primary-600">404</h1>
      <h2 className="text-xl font-semibold text-white mt-4">Página no encontrada</h2>
      <p className="text-gray-400 mt-2">La página que buscás no existe o fue movida.</p>
      <Link to="/">
        <Button className="mt-6">Volver al inicio</Button>
      </Link>
    </div>
  );
}
