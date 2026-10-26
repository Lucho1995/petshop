import { useEffect } from "react";
import { matchPath, useLocation } from "react-router-dom";

const SITE_NAME = "PetShop Marketplace";

// Order matters: first match wins, so specific paths go before their parents.
const titles: [pattern: string, title: string][] = [
  ["/home", "Inicio"],
  ["/login", "Ingresar"],
  ["/register", "Crear cuenta"],
  ["/products/:id", "Producto"],
  ["/products", "Productos"],
  ["/cart", "Mi carrito"],
  ["/checkout", "Checkout"],
  ["/orders/:id", "Detalle del pedido"],
  ["/orders", "Mis pedidos"],
  ["/payment-result", "Resultado del pago"],
  ["/pedido-confirmado/:orderId", "¡Gracias por tu compra!"],
  ["/notifications", "Notificaciones"],
  ["/profile", "Mi perfil"],
  ["/turnos/:vetId", "Reservar turno"],
  ["/turnos", "Turnos veterinarios"],
  ["/mis-turnos/:id", "Comprobante de turno"],
  ["/mis-turnos", "Mis turnos"],
  ["/mis-cupones", "Mis cupones"],
  ["/mis-mascotas/nueva", "Agregar mascota"],
  ["/mis-mascotas/:id/editar", "Editar mascota"],
  ["/mis-mascotas/:id", "Ficha de mascota"],
  ["/mis-mascotas", "Mis mascotas"],
  ["/veterinario/pacientes/:id", "Ficha del paciente"],
  ["/veterinario", "Panel veterinario"],
  ["/admin/promotions/:id", "Admin · Promoción"],
  ["/admin/promotions", "Admin · Promociones y cupones"],
  ["/admin/users/:id", "Admin · Editar cliente"],
  ["/admin/users", "Admin · Usuarios"],
  ["/admin/products/:id", "Admin · Editar producto"],
  ["/admin/products", "Admin · Productos"],
  ["/admin/orders", "Admin · Pedidos"],
  ["/admin/stores/:id", "Admin · Editar tienda"],
  ["/admin/stores", "Admin · Tiendas"],
  ["/admin/sellers", "Admin · Vendedores"],
  ["/admin/carriers", "Admin · Empresas de envío"],
  ["/admin/payment-gateways", "Admin · Pasarelas de pago"],
  ["/admin/payment-methods", "Admin · Medios de pago"],
  ["/admin/shipping-methods", "Admin · Métodos de envío"],
  ["/admin/shipping-zones", "Admin · Zonas de envío"],
  ["/admin/countries", "Admin · Países"],
  ["/admin/appointments", "Admin · Turnos"],
  ["/admin/veterinarians/:id", "Admin · Editar veterinario"],
  ["/admin/veterinarians", "Admin · Veterinarios"],
  ["/admin", "Admin · Dashboard"],
];

export default function PageTitle() {
  const { pathname } = useLocation();

  useEffect(() => {
    const match = titles.find(([pattern]) => matchPath(pattern, pathname));
    document.title = `${match ? match[1] : "Página no encontrada"} | ${SITE_NAME}`;
  }, [pathname]);

  return null;
}
