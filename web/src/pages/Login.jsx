import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';

export default function Login() {
  const { usuario, login } = useAuth();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to={usuario.debeCambiarClave ? '/cambiar-clave' : '/'} replace />;

  async function enviar(e) {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      const u = await login(correo, clave);
      navegar(u.debeCambiarClave ? '/cambiar-clave' : ubicacion.state?.desde ?? '/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="pagina-centrada" id="contenido">
      <form className="tarjeta formulario" onSubmit={enviar} noValidate>
        <h1>Iniciar sesión</h1>
        <p className="ayuda">Plataforma de gestión académica y cultural del Centro Cultural Lucy Tejada.</p>
        {error && <p role="alert" className="aviso aviso-error">{error}</p>}
        <label htmlFor="correo">Correo electrónico</label>
        <input id="correo" type="email" autoComplete="username" required value={correo} onChange={(e) => setCorreo(e.target.value)} />
        <label htmlFor="clave">Contraseña</label>
        <input id="clave" type="password" autoComplete="current-password" required value={clave} onChange={(e) => setClave(e.target.value)} />
        <button className="boton" type="submit" disabled={enviando}>{enviando ? 'Ingresando…' : 'Ingresar'}</button>
        <p className="ayuda centrado"><Link to="/olvide-clave">¿Olvidaste tu contraseña?</Link></p>
        <p className="ayuda centrado">¿Quieres solicitar un escenario? <Link to="/registro">Crea tu cuenta</Link></p>
        <p className="ayuda centrado"><Link to="/privacidad">Aviso de privacidad y términos de uso</Link></p>
      </form>
    </main>
  );
}
