import { Link } from 'react-router-dom';

/** Sin envío de correos en el prototipo: la clave la restablece el personal autorizado. */
export default function OlvideClave() {
  return (
    <main className="pagina-centrada" id="contenido">
      <article className="tarjeta texto-largo">
        <h1>¿Olvidaste tu contraseña?</h1>
        <p>
          Por seguridad, la plataforma no envía contraseñas por correo. Una persona autorizada del Centro Cultural debe
          restablecerla por ti.
        </p>
        <h2>Qué hacer según tu rol</h2>
        <ul>
          <li><strong>Estudiantes y educadores:</strong> comunícate con el personal administrativo del Centro.</li>
          <li><strong>Solicitantes de escenarios, personal administrativo y responsables:</strong> comunícate con el administrador del sistema.</li>
        </ul>
        <p>
          Esa persona te entregará una <strong>clave temporal</strong>. Ingresa con ella y la plataforma te pedirá
          crear una contraseña nueva en tu primer ingreso.
        </p>
        <p><Link to="/login">Volver a iniciar sesión</Link></p>
      </article>
    </main>
  );
}
