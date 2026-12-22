import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import './styles/global.css';
import { Layout } from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import Catalog from './pages/Catalog.jsx';
import ProductPage from './pages/ProductPage.jsx';
import Quote from './pages/Quote.jsx';
import NotFound from './pages/NotFound.jsx';
import Login from './pages/Login.jsx';
import Account from './pages/Account.jsx';
import PhotoCredits from './pages/PhotoCredits.jsx';
import { AuthProvider } from './lib/auth.jsx';

// El panel se carga aparte: la web pública no lo descarga
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout.jsx'));
const AdminInquiries = lazy(() => import('./pages/admin/AdminInquiries.jsx'));
const AdminCatalog = lazy(() => import('./pages/admin/AdminCatalog.jsx'));
const AdminQuote = lazy(() => import('./pages/admin/AdminQuote.jsx'));
const AdminSales = lazy(() => import('./pages/admin/AdminSales.jsx'));
const AdminPurchases = lazy(() => import('./pages/admin/AdminPurchases.jsx'));
const AdminStock = lazy(() => import('./pages/admin/AdminStock.jsx'));
const AdminExpenses = lazy(() => import('./pages/admin/AdminExpenses.jsx'));
const AdminStats = lazy(() => import('./pages/admin/AdminStats.jsx'));
const AdminPartners = lazy(() => import('./pages/admin/AdminPartners.jsx'));
const AdminCustomers = lazy(() => import('./pages/admin/AdminCustomers.jsx'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers.jsx'));
const AdminSuppliers = lazy(() => import('./pages/admin/AdminSuppliers.jsx'));
const AdminMoney = lazy(() => import('./pages/admin/AdminMoney.jsx'));
const AdminHome = lazy(() => import('./pages/admin/AdminHome.jsx'));
const AdminTransactions = lazy(() => import('./pages/admin/AdminTransactions.jsx'));

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/equipos', element: <Catalog /> },
      { path: '/equipos/:id', element: <ProductPage /> },
      { path: '/cotizar', element: <Quote /> },
      { path: '/ingresar', element: <Login /> },
      { path: '/registro', element: <Login mode="register" /> },
      { path: '/mi-cuenta', element: <Account /> },
      { path: '/creditos-fotos', element: <PhotoCredits /> },
      // Links viejos de entregas: al inicio
      { path: '/entregas', element: <Navigate to="/" replace /> },
      {
        path: '/admin',
        element: (
          <Suspense fallback={<p className="container loading">Cargando panel…</p>}>
            <AdminLayout />
          </Suspense>
        ),
        children: [
          { index: true, element: <AdminSales /> },
          { path: 'compras', element: <AdminPurchases /> },
          { path: 'stock', element: <AdminStock /> },
          { path: 'proveedores', element: <AdminSuppliers /> },
          { path: 'pagos', element: <AdminMoney /> },
          { path: 'resumen', element: <AdminHome /> },
          { path: 'transacciones', element: <AdminTransactions /> },
          { path: 'gastos', element: <AdminExpenses /> },
          { path: 'estadisticas', element: <AdminStats /> },
          { path: 'socios', element: <AdminPartners /> },
          { path: 'productos', element: <AdminCatalog /> },
          { path: 'categorias', element: <Navigate to="/admin/productos?vista=categorias" replace /> },
          { path: 'cotizador', element: <AdminQuote /> },
          { path: 'consultas', element: <AdminInquiries /> },
          { path: 'clientes', element: <AdminCustomers /> },
          { path: 'usuarios', element: <AdminUsers /> },
        ],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </StrictMode>,
);
