import { useState } from 'react';
import { api } from '../api/client.js';
import { useCarga } from '../hooks.js';
import { confirmar } from '../util.js';
import { Aviso, Campo, Cargando, Etiqueta, Tabla } from '../components/ui.jsx';

export default function Matriculas() {
  const [grupoId, setGrupoId] = useState('');
  const [estudianteId, setEstudianteId] = useState('');
  const [error, setError] = useState(null);
  const [mensaje, setMensaje] = useState(null);
  const grupos = useCarga(() => api('/grupos'), []);
  const estudiantes = useCarga(() => api('/estudiantes'), []);
  const matriculas = useCarga(() => (grupoId ? api(`/matriculas?grupoId=${grupoId}`) : Promise.resolve({ matriculas: [] })), [grupoId]);

  const grupo = grupos.datos?.grupos.find((g) => String(g.id) === String(grupoId));

  async function matricular(e) {
    e.preventDefault();
    setError(null);
    setMensaje(null);
    try {
      await api('/matriculas', { method: 'POST', body: { estudianteId: Number(estudianteId), grupoId: Number(grupoId) } });
      setMensaje('Matrícula registrada.');
      setEstudianteId('');
      matriculas.recargar();
      grupos.recargar();
    } catch (err) {
      setError(err.message);
    }
  }
  async function retirar(m) {
    if (!confirmar(`¿Retirar a ${m.estudianteNombre} de este grupo? El cupo quedará libre y otra persona podría ocuparlo.`)) return;
    setError(null);
    setMensaje(null);
    try {
      await api(`/matriculas/${m.id}`, { method: 'DELETE' });
      setMensaje(`Se retiró la matrícula de ${m.estudianteNombre}.`);
      matriculas.recargar();
      grupos.recargar();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <h1>Matrículas</h1>
      <div className="tarjeta">
        <Campo id="m-grupo" etiqueta="Grupo">
          <select id="m-grupo" value={grupoId} onChange={(e) => { setGrupoId(e.target.value); setError(null); setMensaje(null); }}>
            <option value="">Selecciona un grupo…</option>
            {grupos.datos?.grupos.filter((g) => g.activo).map((g) => (
              <option key={g.id} value={g.id}>{g.programaNombre} · {g.nombre}</option>
            ))}
          </select>
        </Campo>
        {grupo && (
          <p className="ayuda">
            Cupo ocupado: <strong className="cupo">{grupo.cupoOcupado} de {grupo.cupo}</strong>{' '}
            {grupo.cupoOcupado >= grupo.cupo && <Etiqueta tipo="mal">Grupo lleno</Etiqueta>}
          </p>
        )}
        {grupoId && (
          <form className="barra" onSubmit={matricular} aria-label="Matricular estudiante">
            <Campo id="m-est" etiqueta="Estudiante">
              <select id="m-est" required value={estudianteId} onChange={(e) => setEstudianteId(e.target.value)}>
                <option value="">Selecciona…</option>
                {estudiantes.datos?.estudiantes.map((e) => <option key={e.id} value={e.id}>{e.nombre} — {e.documento}</option>)}
              </select>
            </Campo>
            <button className="boton" type="submit">Matricular</button>
          </form>
        )}
      </div>

      {error && <Aviso tipo="error">{error}</Aviso>}
      {mensaje && <Aviso tipo="exito">{mensaje}</Aviso>}

      {grupoId && (
        <Cargando cargando={matriculas.cargando} error={matriculas.error}>
          <Tabla
            titulo="Estudiantes matriculados"
            filas={matriculas.datos?.matriculas ?? []}
            columnas={[
              { titulo: 'Estudiante', render: (m) => m.estudianteNombre },
              { titulo: 'Fecha', render: (m) => m.fecha },
              { titulo: 'Estado', render: (m) => <Etiqueta tipo={m.estado === 'Activa' ? 'ok' : 'mal'}>{m.estado}</Etiqueta> },
              {
                titulo: 'Acciones',
                render: (m) => (m.estado === 'Activa' ? <button className="boton boton-secundario boton-chico" onClick={() => retirar(m)}>Retirar</button> : '—'),
              },
            ]}
          />
        </Cargando>
      )}
    </>
  );
}
