import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, Link } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext.jsx';
import RequireRole from './auth/RequireRole.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import CambiarClave from './pages/CambiarClave.jsx';
import Inicio from './pages/Inicio.jsx';
import Privacidad from './pages/Privacidad.jsx';
import './styles.css';

/** Envuelve una página con la guarda de roles. */
export const proteger = (roles, elemento) => <RequireRole roles={roles}>{elemento}</RequireRole>;

function NoEncontrada() {
  return (
    <main className="pagina-centrada" id="contenido">
      <h1>Página no encontrada</h1>
      <p><Link to="/">Volver al inicio</Link></p>
    </main>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/cambiar-clave" element={<CambiarClave />} />
          <Route path="/privacidad" element={<Privacidad />} />
          <Route element={<RequireRole><Layout /></RequireRole>}>
            <Route index element={<Inicio />} />
            {/* Las pantallas de cada release se registran aquí con proteger([...roles], <Pagina />). */}
          </Route>
          <Route path="*" element={<NoEncontrada />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
