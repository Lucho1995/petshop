import { lazy, useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setCredentials } from "@/store/authSlice";
import { usersApi } from "@/api/users";
import Layout from "@/components/layout/Layout";
import AdminLayout from "@/components/layout/AdminLayout";
import ProtectedRoute from "@/components/layout/ProtectedRoute";
import HomePage from "@/pages/HomePage";

// Route-level code splitting: only the home page ships in the first bundle
const LoginPage = lazy(() => import("@/pages/LoginPage"));
const RegisterPage = lazy(() => import("@/pages/RegisterPage"));
const ProductsPage = lazy(() => import("@/pages/ProductsPage"));
const ProductDetailPage = lazy(() => import("@/pages/ProductDetailPage"));
const CartPage = lazy(() => import("@/pages/CartPage"));
const CheckoutPage = lazy(() => import("@/pages/CheckoutPage"));
const OrdersPage = lazy(() => import("@/pages/OrdersPage"));
const OrderDetailPage = lazy(() => import("@/pages/OrderDetailPage"));
const PaymentResultPage = lazy(() => import("@/pages/PaymentResultPage"));
const OrderConfirmationPage = lazy(() => import("@/pages/OrderConfirmationPage"));
const MyCouponsPage = lazy(() => import("@/pages/MyCouponsPage"));
const MyPetsPage = lazy(() => import("@/pages/pets/MyPetsPage"));
const PetFormPage = lazy(() => import("@/pages/pets/PetFormPage"));
const PetDetailPage = lazy(() => import("@/pages/pets/PetDetailPage"));
const VetPanelPage = lazy(() => import("@/pages/vet/VetPanelPage"));
const VetPatientPage = lazy(() => import("@/pages/vet/VetPatientPage"));
const AdminPromotions = lazy(() => import("@/pages/admin/PromotionsPage"));
const AdminCarriers = lazy(() => import("@/pages/admin/CarriersPage"));
const AdminPaymentGateways = lazy(() => import("@/pages/admin/PaymentGatewaysPage"));
const AdminPromotionEdit = lazy(() => import("@/pages/admin/PromotionEditPage"));
const NotificationsPage = lazy(() => import("@/pages/NotificationsPage"));
const ProfilePage = lazy(() => import("@/pages/ProfilePage"));
const NotFoundPage = lazy(() => import("@/pages/NotFoundPage"));
const AdminDashboard = lazy(() => import("@/pages/admin/DashboardPage"));
const AdminUsers = lazy(() => import("@/pages/admin/UsersPage"));
const AdminUserEdit = lazy(() => import("@/pages/admin/UserEditPage"));
const AdminProducts = lazy(() => import("@/pages/admin/ProductsPage"));
const AdminProductEdit = lazy(() => import("@/pages/admin/ProductEditPage"));
const AdminOrders = lazy(() => import("@/pages/admin/OrdersPage"));
const AdminStores = lazy(() => import("@/pages/admin/StoresPage"));
const AdminStoreEdit = lazy(() => import("@/pages/admin/StoreEditPage"));
const AdminSellers = lazy(() => import("@/pages/admin/SellersPage"));
const AdminPaymentMethods = lazy(() => import("@/pages/admin/PaymentMethodsPage"));
const AdminShippingMethods = lazy(() => import("@/pages/admin/ShippingMethodsPage"));
const AdminShippingZones = lazy(() => import("@/pages/admin/ShippingZonesPage"));
const AdminCountries = lazy(() => import("@/pages/admin/CountriesPage"));
const AdminVeterinarians = lazy(() => import("@/pages/admin/VeterinariansPage"));
const AdminVeterinarianEdit = lazy(() => import("@/pages/admin/VeterinarianEditPage"));
const AdminAppointments = lazy(() => import("@/pages/admin/AppointmentsPage"));
const VetListPage = lazy(() => import("@/pages/appointments/VetListPage"));
const BookAppointmentPage = lazy(() => import("@/pages/appointments/BookAppointmentPage"));
const MyAppointmentsPage = lazy(() => import("@/pages/appointments/MyAppointmentsPage"));
const AppointmentDetailPage = lazy(() => import("@/pages/appointments/AppointmentDetailPage"));

export default function App() {
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated);

  // The cached user is only a UI hint: confirm the cookie session is still
  // valid (the client refreshes it or logs out on failure) and sync the profile.
  useEffect(() => {
    if (!isAuthenticated) return;
    usersApi
      .getProfile()
      .then((res) => dispatch(setCredentials({ user: res.data })))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Routes>
      {/* Storefront */}
      <Route element={<Layout />}>
        <Route path="/" element={<Navigate to="/home" replace />} />
        <Route path="/home" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/products" element={<ProductsPage />} />
        <Route path="/products/:id" element={<ProductDetailPage />} />

        {/* Vet appointments */}
        <Route path="/turnos" element={<VetListPage />} />

        <Route element={<ProtectedRoute allowedRoles={["vet"]} />}>
          <Route path="/veterinario" element={<VetPanelPage />} />
          <Route path="/veterinario/pacientes/:id" element={<VetPatientPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/orders/:id" element={<OrderDetailPage />} />
          <Route path="/payment-result" element={<PaymentResultPage />} />
          <Route path="/pedido-confirmado/:orderId" element={<OrderConfirmationPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          {/* Booking requires a session from the first step (picking a slot) */}
          <Route path="/turnos/:vetId" element={<BookAppointmentPage />} />
          <Route path="/mis-cupones" element={<MyCouponsPage />} />
          <Route path="/mis-mascotas" element={<MyPetsPage />} />
          <Route path="/mis-mascotas/nueva" element={<PetFormPage />} />
          <Route path="/mis-mascotas/:id" element={<PetDetailPage />} />
          <Route path="/mis-mascotas/:id/editar" element={<PetFormPage />} />
          <Route path="/mis-turnos" element={<MyAppointmentsPage />} />
          <Route path="/mis-turnos/:id" element={<AppointmentDetailPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Admin Backoffice */}
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<AdminDashboard />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="users/:id" element={<AdminUserEdit />} />
        <Route path="products" element={<AdminProducts />} />
        <Route path="products/:id" element={<AdminProductEdit />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="stores" element={<AdminStores />} />
        <Route path="stores/:id" element={<AdminStoreEdit />} />
        <Route path="sellers" element={<AdminSellers />} />
        <Route path="payment-methods" element={<AdminPaymentMethods />} />
        <Route path="shipping-methods" element={<AdminShippingMethods />} />
        <Route path="shipping-zones" element={<AdminShippingZones />} />
        <Route path="countries" element={<AdminCountries />} />
        <Route path="appointments" element={<AdminAppointments />} />
        <Route path="promotions" element={<AdminPromotions />} />
        <Route path="carriers" element={<AdminCarriers />} />
        <Route path="payment-gateways" element={<AdminPaymentGateways />} />
        <Route path="promotions/:id" element={<AdminPromotionEdit />} />
        <Route path="veterinarians" element={<AdminVeterinarians />} />
        <Route path="veterinarians/:id" element={<AdminVeterinarianEdit />} />
        <Route path="*" element={<NotFoundPage homePath="/admin" />} />
      </Route>
    </Routes>
  );
}
