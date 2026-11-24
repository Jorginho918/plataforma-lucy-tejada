import { api } from '../api/client.js';
import { useCarga } from '../hooks.js';
import { Cargando, Etiqueta, Tabla } from '../components/ui.jsx';

export default function MiAcademico() {
  const { datos, cargando, error } = useCarga(() => api('/mi/academico'), []);
  return (
    <>
      <h1>Mi información académica</h1>
      <Cargando cargando={cargando} error={error}>
        {datos?.matriculas.length === 0 && <p>Todavía no tienes matrículas activas.</p>}
        {datos?.matriculas.map((m) => (
          <section className="tarjeta" key={m.id} aria-labelledby={`m-${m.id}`} style={{ marginBottom: '1rem' }}>
            <h2 id={`m-${m.id}`}>{m.programa} <Etiqueta tipo="ok">{m.estado}</Etiqueta></h2>
            <dl className="rejilla">
              <div><dt>Grupo</dt><dd>{m.grupo}</dd></div>
              <div><dt>Educador</dt><dd>{m.educador}</dd></div>
              <div><dt>Horario</dt><dd>{m.horario ?? '—'}</dd></div>
              <div><dt>Salón</dt><dd>{m.salon ?? '—'}</dd></div>
              <div><dt>Periodo</dt><dd>{m.periodo ?? '—'}</dd></div>
            </dl>
            <h3>Progreso académico (valoración cualitativa)</h3>
            <Tabla
              titulo={`Evaluaciones de ${m.programa}`}
              vacio="Aún no hay evaluaciones registradas."
              filas={m.evaluaciones}
              columnas={[
                { titulo: 'Fecha', render: (e) => e.fecha },
                { titulo: 'Indicador', render: (e) => e.indicador },
                { titulo: 'Valoración', render: (e) => <Etiqueta tipo={e.valoracion === 'Inicial' ? 'aviso' : 'ok'}>{e.valoracion}</Etiqueta> },
                { titulo: 'Comentario', render: (e) => e.comentario ?? '—' },
              ]}
            />
          </section>
        ))}
      </Cargando>
    </>
  );
}
