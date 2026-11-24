import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useCarga } from '../hooks.js';
import { hoy } from '../util.js';
import { Aviso, Campo, Cargando, Etiqueta, Tabla } from '../components/ui.jsx';

function Asistencia({ grupoId, estudiantes }) {
  const [fecha, setFecha] = useState(hoy());
  const [estados, setEstados] = useState({});
  const [error, setError] = useState(null);
  const [mensaje, setMensaje] = useState(null);
  const previos = useCarga(() => api(`/grupos/${grupoId}/asistencia?desde=${fecha}&hasta=${fecha}`), [grupoId, fecha]);

  useEffect(() => {
    const inicial = Object.fromEntries(estudiantes.map((e) => [e.id, 'presente']));
    previos.datos?.registros.forEach((r) => { inicial[r.estudianteId] = r.estado; });
    setEstados(inicial);
  }, [previos.datos, estudiantes]);

  async function guardar(e) {
    e.preventDefault();
    setError(null);
    setMensaje(null);
    try {
      const registros = estudiantes.map((s) => ({ estudianteId: s.id, estado: estados[s.id] ?? 'presente' }));
      await api(`/grupos/${grupoId}/asistencia`, { method: 'PUT', body: { fecha, registros } });
      setMensaje('Asistencia guardada.');
      previos.recargar();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form onSubmit={guardar} aria-label="Registro de asistencia">
      <div className="barra">
        <Campo id="a-fecha" etiqueta="Fecha de la clase">
          <input id="a-fecha" type="date" max={hoy()} required value={fecha} onChange={(e) => { setFecha(e.target.value); setMensaje(null); }} />
        </Campo>
      </div>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {mensaje && <Aviso tipo="exito">{mensaje}</Aviso>}
      <Tabla
        titulo={`Asistencia del ${fecha}`}
        vacio="El grupo no tiene estudiantes matriculados."
        filas={estudiantes}
        columnas={[
          { titulo: 'Estudiante', render: (s) => s.nombre },
          {
            titulo: 'Asistencia',
            render: (s) => (
              <select aria-label={`Asistencia de ${s.nombre}`} value={estados[s.id] ?? 'presente'} onChange={(e) => setEstados({ ...estados, [s.id]: e.target.value })}>
                <option value="presente">Presente</option>
                <option value="ausente">Ausente</option>
                <option value="excusa">Excusa</option>
              </select>
            ),
          },
        ]}
      />
      {estudiantes.length > 0 && <p><button className="boton" type="submit">Guardar asistencia</button></p>}
    </form>
  );
}

function Evaluacion({ estudiantes }) {
  const indicadores = useCarga(() => api('/indicadores'), []);
  const [matriculaId, setMatriculaId] = useState('');
  const [form, setForm] = useState({ indicadorId: '', valoracion: 'En proceso', comentario: '' });
  const [error, setError] = useState(null);
  const [mensaje, setMensaje] = useState(null);
  const previas = useCarga(() => (matriculaId ? api(`/matriculas/${matriculaId}/evaluaciones`) : Promise.resolve({ evaluaciones: [] })), [matriculaId]);

  async function guardar(e) {
    e.preventDefault();
    setError(null);
    setMensaje(null);
    try {
      await api(`/matriculas/${matriculaId}/evaluaciones`, {
        method: 'POST',
        body: { indicadorId: Number(form.indicadorId), valoracion: form.valoracion, comentario: form.comentario || undefined },
      });
      setMensaje('Evaluación registrada.');
      setForm({ ...form, comentario: '' });
      previas.recargar();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <form className="tarjeta" onSubmit={guardar} aria-label="Nueva evaluación cualitativa">
        <div className="rejilla">
          <Campo id="e-est" etiqueta="Estudiante">
            <select id="e-est" required value={matriculaId} onChange={(e) => { setMatriculaId(e.target.value); setMensaje(null); }}>
              <option value="">Selecciona…</option>
              {estudiantes.map((s) => <option key={s.id} value={s.matriculaId}>{s.nombre}</option>)}
            </select>
          </Campo>
          <Campo id="e-ind" etiqueta="Indicador">
            <select id="e-ind" required value={form.indicadorId} onChange={(e) => setForm({ ...form, indicadorId: e.target.value })}>
              <option value="">Selecciona…</option>
              {indicadores.datos?.indicadores.map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}
            </select>
          </Campo>
          <Campo id="e-val" etiqueta="Valoración">
            <select id="e-val" value={form.valoracion} onChange={(e) => setForm({ ...form, valoracion: e.target.value })}>
              <option>Inicial</option>
              <option>En proceso</option>
              <option>Logrado</option>
              <option>Destacado</option>
            </select>
          </Campo>
        </div>
        <Campo id="e-com" etiqueta="Comentario (opcional)">
          <textarea id="e-com" value={form.comentario} onChange={(e) => setForm({ ...form, comentario: e.target.value })} />
        </Campo>
        <p><button className="boton" type="submit">Registrar evaluación</button></p>
      </form>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {mensaje && <Aviso tipo="exito">{mensaje}</Aviso>}
      {matriculaId && (
        <Cargando cargando={previas.cargando} error={previas.error}>
          <Tabla
            titulo="Evaluaciones del estudiante"
            vacio="Este estudiante aún no tiene evaluaciones."
            filas={previas.datos?.evaluaciones ?? []}
            columnas={[
              { titulo: 'Fecha', render: (x) => x.fecha },
              { titulo: 'Indicador', render: (x) => x.indicador },
              { titulo: 'Valoración', render: (x) => <Etiqueta tipo="ok">{x.valoracion}</Etiqueta> },
              { titulo: 'Comentario', render: (x) => x.comentario ?? '—' },
            ]}
          />
        </Cargando>
      )}
    </>
  );
}

export default function GrupoDetalle() {
  const { id } = useParams();
  const [vista, setVista] = useState('asistencia');
  const { datos, cargando, error } = useCarga(() => api(`/grupos/${id}/estudiantes`), [id]);
  return (
    <>
      <p><Link to="/mis-grupos">← Mis grupos</Link></p>
      <Cargando cargando={cargando} error={error}>
        {datos && (
          <>
            <h1>{datos.grupo.programaNombre} · {datos.grupo.nombre}</h1>
            <p className="ayuda">{datos.grupo.horario ?? ''} · {datos.grupo.salon ?? ''} · {datos.estudiantes.length} estudiantes</p>
            <div className="pestanas" role="group" aria-label="Secciones del grupo">
              <button className={`boton ${vista === 'asistencia' ? '' : 'boton-secundario'}`} aria-pressed={vista === 'asistencia'} onClick={() => setVista('asistencia')}>Asistencia</button>
              <button className={`boton ${vista === 'evaluacion' ? '' : 'boton-secundario'}`} aria-pressed={vista === 'evaluacion'} onClick={() => setVista('evaluacion')}>Evaluación cualitativa</button>
            </div>
            {vista === 'asistencia' ? <Asistencia grupoId={id} estudiantes={datos.estudiantes} /> : <Evaluacion estudiantes={datos.estudiantes} />}
          </>
        )}
      </Cargando>
    </>
  );
}
