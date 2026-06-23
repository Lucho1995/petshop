import { Routes, Route, Navigate } from "react-router-dom";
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

export default function App() {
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

        <Route element={<ProtectedRoute />}>
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/orders/:id" element={<OrderDetailPage />} />
          <Route path="/payment-result" element={<PaymentResultPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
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
      </Route>
    </Routes>
  );
}
