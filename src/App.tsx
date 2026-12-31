import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { AccountProvider } from './store/AccountProvider';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';
import { Catalog } from './pages/Catalog';
import { Product } from './pages/Product';
import { Cart } from './pages/Cart';
import { Search } from './pages/Search';
import './search.css';
import { Checkout } from './pages/Checkout';
import { Login, Recovery } from './pages/Access';
import { Account } from './pages/Account';
import { EmptyState } from './components/EmptyState';
import './index.css';
import './components/Header/Navigation.css';
import './design.css';
import '@fontsource/roboto/latin-500.css';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-700.css';
import './figma-refinements.css';
import './ux-alignment.css';
import './hito3.css';
import './pages/Home.css';
import './pages/Catalog.css';
import './pages/Purchase.css';
import './pages/Product.css';
import { OurProducers } from './pages/OurProducers';
import './pages/OurProducers.css';
import { Favorites } from './pages/Favorites';
import { ProducerLayout, ProducerPlaceholder } from './components/producer/ProducerLayout';
import { ProductEditor } from './pages/producer/ProductEditor';
import { ProductList } from './pages/producer/ProductList';
import { Admin } from './pages/Admin';

function LegacyRedirect({ to }: { to: string }) {

  const location = useLocation();

  return <Navigate replace to={to + location.search + location.hash} />;
}

function ProductRoute() {

  const location = useLocation();

  return <Product key={location.search} />;
}

function LegacyProducerRoute() {

  const { pathname, search, hash } = useLocation();

  return (
    <Navigate
      replace
      to={'/productores' + pathname.slice('/productor'.length) + search + hash}
    />
  );
}

function EditProductRoute() {

  const { productId } = useParams();

  return <ProductEditor key={productId} />;
}

function CatalogRoute() {

  const location = useLocation();

  return <Catalog key={location.pathname} />;
}

export function App() {

  const [layer, setLayer] = useState('');

  return (
    <BrowserRouter>
      <AccountProvider>
        <Routes>
          <Route path="/admin/*" element={<Admin />} />
          <Route path="/productor/*" element={<LegacyProducerRoute />} />
          <Route path="/productores" element={<ProducerLayout />}>
            <Route index element={<ProducerPlaceholder title="Inicio" />} />
            <Route path="productos" element={<ProductList />} />
            <Route path="productos/nuevo" element={<ProductEditor />} />
            <Route
              path="productos/:productId/editar"
              element={<EditProductRoute />}
            />
            <Route
              path="ventas/:orderId?"
              element={<ProducerPlaceholder title="Ventas" />}
            />
            <Route
              path="marketing"
              element={<ProducerPlaceholder title="Marketing" />}
            />
            <Route
              path="perfil"
              element={<ProducerPlaceholder title="Mi perfil" />}
            />
            <Route path="*" element={<ProducerPlaceholder title="Ayuda" />} />
          </Route>
          <Route element={<Layout layer={layer} setLayer={setLayer} />}>
            <Route path="/" element={<Home />} />
            <Route
              path="/nuestros-productores/:producerId?"
              element={<OurProducers />}
            />
            <Route path="/buscar" element={<Search />} />
            <Route path="/favoritos" element={<Favorites />} />
            <Route path="/productos" element={<CatalogRoute />} />
            <Route path="/productos/:category" element={<CatalogRoute />} />
            <Route
              path="/productos/:category/producto"
              element={<ProductRoute />}
            />
            <Route
              path="/carrito"
              element={<Cart openAuth={() => setLayer('auth')} />}
            />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/acceso" element={<Login />} />
            <Route path="/recuperar-cuenta" element={<Recovery />} />
            <Route
              path="/mi-cuenta"
              element={<Navigate to="/mi-cuenta/compras" replace />}
            />
            <Route path="/mi-cuenta/:section" element={<Account />} />
            <Route path="/mi-cuenta/compras/:orderId" element={<Account />} />
            {[
              ['/index.html', '/'],
              ['/productos/moda-natural', '/productos/ropa-y-accesorios'],
              [
                '/productos/moda-natural/producto',
                '/productos/ropa-y-accesorios/producto',
              ],
              [
                '/productos/moda-natural/index.html',
                '/productos/ropa-y-accesorios',
              ],
              [
                '/productos/moda-natural/producto/index.html',
                '/productos/ropa-y-accesorios/producto',
              ],
              ['/carrito/index.html', '/carrito'],
              ['/checkout/index.html', '/checkout'],
            ].map(([from, to]) => (
              <Route
                key={from}
                path={from}
                element={<LegacyRedirect to={to} />}
              />
            ))}
            <Route
              path="*"
              element={
                <EmptyState
                  title="Página no encontrada"
                  description="La página que buscas no está disponible."
                  to="/"
                  action="Volver al inicio"
                />
              }
            />
          </Route>
        </Routes>
      </AccountProvider>
    </BrowserRouter>
  );
}
