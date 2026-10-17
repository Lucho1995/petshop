import { useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setCredentials } from "@/store/authSlice";
import { usersApi } from "@/api/users";
import Layout from "@/components/layout/Layout";
import AdminLayout from "@/components/layout/AdminLayout";
import ProtectedRoute from "@/components/layout/ProtectedRoute";
import HomePage from "@/pages/HomePage";
import LoginPage from "@/pages/LoginPage";
import RegisterPage from "@/pages/RegisterPage";
import ProductsPage from "@/pages/ProductsPage";
import ProductDetailPage from "@/pages/ProductDetailPage";
import CartPage from "@/pages/CartPage";
import CheckoutPage from "@/pages/CheckoutPage";
import OrdersPage from "@/pages/OrdersPage";
import OrderDetailPage from "@/pages/OrderDetailPage";
import PaymentResultPage from "@/pages/PaymentResultPage";
import NotificationsPage from "@/pages/NotificationsPage";
import ProfilePage from "@/pages/ProfilePage";
import NotFoundPage from "@/pages/NotFoundPage";
import AdminDashboard from "@/pages/admin/DashboardPage";
import AdminUsers from "@/pages/admin/UsersPage";
import AdminUserEdit from "@/pages/admin/UserEditPage";
import AdminProducts from "@/pages/admin/ProductsPage";
import AdminProductEdit from "@/pages/admin/ProductEditPage";
import AdminOrders from "@/pages/admin/OrdersPage";
import AdminStores from "@/pages/admin/StoresPage";
import AdminStoreEdit from "@/pages/admin/StoreEditPage";
import AdminSellers from "@/pages/admin/SellersPage";
import AdminPaymentMethods from "@/pages/admin/PaymentMethodsPage";
import AdminShippingMethods from "@/pages/admin/ShippingMethodsPage";
import AdminShippingZones from "@/pages/admin/ShippingZonesPage";
import AdminCountries from "@/pages/admin/CountriesPage";
import AdminVeterinarians from "@/pages/admin/VeterinariansPage";
import AdminVeterinarianEdit from "@/pages/admin/VeterinarianEditPage";
import AdminAppointments from "@/pages/admin/AppointmentsPage";
import VetListPage from "@/pages/appointments/VetListPage";
import BookAppointmentPage from "@/pages/appointments/BookAppointmentPage";
import MyAppointmentsPage from "@/pages/appointments/MyAppointmentsPage";
import AppointmentDetailPage from "@/pages/appointments/AppointmentDetailPage";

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
        <Route path="/turnos/:vetId" element={<BookAppointmentPage />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/orders/:id" element={<OrderDetailPage />} />
          <Route path="/payment-result" element={<PaymentResultPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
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
        <Route path="veterinarians" element={<AdminVeterinarians />} />
        <Route path="veterinarians/:id" element={<AdminVeterinarianEdit />} />
        <Route path="*" element={<NotFoundPage homePath="/admin" />} />
      </Route>
    </Routes>
  );
}
