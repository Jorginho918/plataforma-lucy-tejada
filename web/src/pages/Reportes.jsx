import { useState } from 'react';
import { api, descargar } from '../api/client.js';
import { useCarga } from '../hooks.js';
import { consulta } from '../util.js';
import { Aviso, Campo, Cargando, Tabla } from '../components/ui.jsx';
import FiltrosEstudiantes, { FILTROS_VACIOS } from '../components/FiltrosEstudiantes.jsx';

export default function Reportes() {
  const [filtros, setFiltros] = useState(FILTROS_VACIOS);
  const [aplicados, setAplicados] = useState(FILTROS_VACIOS);
  const [grupoId, setGrupoId] = useState('');
  const [error, setError] = useState(null);
  const programas = useCarga(() => api('/programas'), []);
  const grupos = useCarga(() => api('/grupos'), []);
  const lista = useCarga(() => api(`/estudiantes${consulta(aplicados)}`), [JSON.stringify(aplicados)]);

  async function bajar(ruta) {
    setError(null);
    try {
      await descargar(ruta);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <h1>Reportes</h1>
      <p className="ayuda">Filtra la información y descárgala en formato CSV (se abre en Excel).</p>
      {error && <Aviso tipo="error">{error}</Aviso>}

      <h2>Estudiantes matriculados</h2>
      <FiltrosEstudiantes
        valor={filtros}
        onCambiar={setFiltros}
        onAplicar={() => setAplicados(filtros)}
        onLimpiar={() => { setFiltros(FILTROS_VACIOS); setAplicados(FILTROS_VACIOS); }}
        programas={programas.datos?.programas}
        grupos={grupos.datos?.grupos}
      />
      <p>
        <button className="boton" onClick={() => bajar(`/reportes/estudiantes.csv${consulta(aplicados)}`)}>
          Descargar CSV de estudiantes ({lista.datos?.estudiantes.length ?? 0})
        </button>
      </p>
      <Cargando cargando={lista.cargando} error={lista.error}>
        <Tabla
          titulo="Vista previa (primeros 15)"
          filas={(lista.datos?.estudiantes ?? []).slice(0, 15)}
          columnas={[
            { titulo: 'Nombre', render: (e) => e.nombre },
            { titulo: 'Documento', render: (e) => e.documento },
            { titulo: 'Género', render: (e) => e.genero },
            { titulo: 'Barrio', render: (e) => e.barrio ?? '—' },
            { titulo: 'Ciudad de origen', render: (e) => e.ciudadOrigen ?? '—' },
          ]}
        />
      </Cargando>

      <h2>Asistencia por grupo</h2>
      <div className="barra">
        <Campo id="r-grupo" etiqueta="Grupo">
          <select id="r-grupo" value={grupoId} onChange={(e) => setGrupoId(e.target.value)}>
            <option value="">Selecciona un grupo…</option>
            {grupos.datos?.grupos.map((g) => <option key={g.id} value={g.id}>{g.programaNombre} · {g.nombre}</option>)}
          </select>
        </Campo>
        <button className="boton" disabled={!grupoId} onClick={() => bajar(`/reportes/asistencia.csv?grupoId=${grupoId}`)}>
          Descargar CSV de asistencia
        </button>
      </div>
    </>
  );
}
