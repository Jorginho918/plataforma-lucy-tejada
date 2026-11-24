import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';

export default function CambiarClave() {
  const { usuario, cargando, refrescar, logout } = useAuth();
  const navegar = useNavigate();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);

  if (cargando) return <p role="status" className="cargando">Cargando…</p>;
  if (!usuario) return <Navigate to="/login" replace />;

  async function enviar(e) {
    e.preventDefault();
    setError(null);
    if (nueva !== confirmar) return setError('La confirmación no coincide con la clave nueva');
    setEnviando(true);
    try {
      await api('/auth/cambiar-clave', { method: 'POST', body: { claveActual: actual, claveNueva: nueva } });
      await refrescar();
      navegar('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="pagina-centrada" id="contenido">
      <form className="tarjeta formulario" onSubmit={enviar} noValidate>
        <h1>{usuario.debeCambiarClave ? 'Cambia tu clave temporal' : 'Cambiar contraseña'}</h1>
        <p className="ayuda">
          La nueva contraseña debe tener al menos 8 caracteres, una mayúscula, un número y un carácter especial.
        </p>
        {error && <p role="alert" className="aviso aviso-error">{error}</p>}
        <label htmlFor="actual">Clave actual</label>
        <input id="actual" type="password" autoComplete="current-password" required value={actual} onChange={(e) => setActual(e.target.value)} />
        <label htmlFor="nueva">Clave nueva</label>
        <input id="nueva" type="password" autoComplete="new-password" required value={nueva} onChange={(e) => setNueva(e.target.value)} />
        <label htmlFor="confirmar">Confirmar clave nueva</label>
        <input id="confirmar" type="password" autoComplete="new-password" required value={confirmar} onChange={(e) => setConfirmar(e.target.value)} />
        <button className="boton" type="submit" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar clave'}</button>
        <button className="boton boton-secundario" type="button" onClick={logout}>Cerrar sesión</button>
      </form>
    </main>
  );
}
