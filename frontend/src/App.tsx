import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider } from './context/ToastContext';
import { AdminFoodsPage } from './pages/AdminFoodsPage';
import { CartPage } from './pages/CartPage';
import { CustomerOrdersPage } from './pages/CustomerOrdersPage';
import { LoginPage } from './pages/LoginPage';
import { MenuPage } from './pages/MenuPage';
import { RegisterPage } from './pages/RegisterPage';
import { StaffOrdersPage } from './pages/StaffOrdersPage';

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <Layout>
              <Routes>
                <Route path="/" element={<MenuPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                <Route
                  path="/cart"
                  element={
                    <ProtectedRoute allowedRoles={['CUSTOMER']}>
                      <CartPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/orders"
                  element={
                    <ProtectedRoute allowedRoles={['CUSTOMER']}>
                      <CustomerOrdersPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/staff/orders"
                  element={
                    <ProtectedRoute allowedRoles={['EMPLOYEE']}>
                      <StaffOrdersPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin/foods"
                  element={
                    <ProtectedRoute allowedRoles={['ADMIN']}>
                      <AdminFoodsPage />
                    </ProtectedRoute>
                  }
                />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Layout>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
