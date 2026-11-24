import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, Link } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext.jsx';
import RequireRole from './auth/RequireRole.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import CambiarClave from './pages/CambiarClave.jsx';
import Inicio from './pages/Inicio.jsx';
import Privacidad from './pages/Privacidad.jsx';
import Usuarios from './pages/Usuarios.jsx';
import Estudiantes from './pages/Estudiantes.jsx';
import EstudianteForm from './pages/EstudianteForm.jsx';
import Educadores from './pages/Educadores.jsx';
import Programas from './pages/Programas.jsx';
import Grupos from './pages/Grupos.jsx';
import Matriculas from './pages/Matriculas.jsx';
import MiAcademico from './pages/MiAcademico.jsx';
import MisGrupos from './pages/MisGrupos.jsx';
import GrupoDetalle from './pages/GrupoDetalle.jsx';
import Reportes from './pages/Reportes.jsx';
import Auditoria from './pages/Auditoria.jsx';
import Perfil from './pages/Perfil.jsx';
import './styles.css';

const GESTION = ['administrativo', 'admin'];
// Recharts pesa bastante: el dashboard se carga solo cuando se visita.
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));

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
            {/* Release 1.0 · gestión académica */}
            <Route path="usuarios" element={proteger(['admin'], <Usuarios />)} />
            <Route path="estudiantes" element={proteger(GESTION, <Estudiantes />)} />
            <Route path="estudiantes/nuevo" element={proteger(GESTION, <EstudianteForm />)} />
            <Route path="estudiantes/:id" element={proteger(GESTION, <EstudianteForm />)} />
            <Route path="educadores" element={proteger(GESTION, <Educadores />)} />
            <Route path="programas" element={proteger(GESTION, <Programas />)} />
            <Route path="grupos" element={proteger(GESTION, <Grupos />)} />
            <Route path="matriculas" element={proteger(GESTION, <Matriculas />)} />
            <Route path="mi-informacion" element={proteger(['estudiante'], <MiAcademico />)} />
            <Route path="mis-grupos" element={proteger(['educador'], <MisGrupos />)} />
            <Route path="mis-grupos/:id" element={proteger(['educador'], <GrupoDetalle />)} />
            {/* Release 1.1 · administración y consultas */}
            <Route path="dashboard" element={proteger(GESTION, <Suspense fallback={<p role="status" className="cargando">Cargando…</p>}><Dashboard /></Suspense>)} />
            <Route path="reportes" element={proteger(GESTION, <Reportes />)} />
            <Route path="auditoria" element={proteger(['admin'], <Auditoria />)} />
            <Route path="perfil" element={proteger(undefined, <Perfil />)} />
            {/* Las pantallas de los demás releases se registran aquí con proteger([...roles], <Pagina />). */}
          </Route>
          <Route path="*" element={<NoEncontrada />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
