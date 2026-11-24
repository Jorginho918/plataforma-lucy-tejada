import { Link } from 'react-router-dom';

export default function Privacidad() {
  return (
    <main className="pagina-centrada" id="contenido">
      <article className="tarjeta texto-largo">
        <h1>Aviso de privacidad y términos de uso</h1>
        <p>
          Este es un <strong>prototipo académico</strong> de la plataforma del Centro Cultural Lucy Tejada. Los datos que
          contiene son ficticios y no corresponden a personas reales.
        </p>
        <h2>Tratamiento de datos personales</h2>
        <p>
          En un uso real, la plataforma trataría datos personales de estudiantes, educadores y solicitantes únicamente para la
          gestión académica y de escenarios, conforme a la Ley 1581 de 2012 y el Decreto 1377 de 2013. Los titulares podrían
          conocer, actualizar y rectificar sus datos desde su perfil.
        </p>
        <h2>Términos de uso</h2>
        <p>
          Cada usuario es responsable de la confidencialidad de su contraseña. Las acciones relevantes quedan registradas para
          trazabilidad y seguridad.
        </p>
        <p><Link to="/">Volver al inicio</Link></p>
      </article>
    </main>
  );
}
