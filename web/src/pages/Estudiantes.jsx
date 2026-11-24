import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useCarga } from '../hooks.js';
import { consulta } from '../util.js';
import { Campo, Cargando, Tabla } from '../components/ui.jsx';

const VACIOS = { q: '', genero: '', barrio: '', ciudad: '', programaId: '', grupoId: '' };

export default function Estudiantes() {
  const [filtros, setFiltros] = useState(VACIOS);
  const [aplicados, setAplicados] = useState(VACIOS);
  const programas = useCarga(() => api('/programas'), []);
  const grupos = useCarga(() => api('/grupos'), []);
  const lista = useCarga(() => api(`/estudiantes${consulta(aplicados)}`), [JSON.stringify(aplicados)]);

  const cambiar = (campo) => (e) => setFiltros({ ...filtros, [campo]: e.target.value });
  const filtrar = (e) => {
    e.preventDefault();
    setAplicados(filtros);
  };

  return (
    <>
      <h1>Estudiantes</h1>
      <p><Link className="boton" to="/estudiantes/nuevo">Registrar y matricular</Link></p>

      <form className="barra" onSubmit={filtrar} aria-label="Filtros de estudiantes">
        <Campo id="f-q" etiqueta="Nombre o documento"><input id="f-q" value={filtros.q} onChange={cambiar('q')} /></Campo>
        <Campo id="f-programa" etiqueta="Programa">
          <select id="f-programa" value={filtros.programaId} onChange={cambiar('programaId')}>
            <option value="">Todos</option>
            {programas.datos?.programas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </Campo>
        <Campo id="f-grupo" etiqueta="Grupo">
          <select id="f-grupo" value={filtros.grupoId} onChange={cambiar('grupoId')}>
            <option value="">Todos</option>
            {grupos.datos?.grupos.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}
          </select>
        </Campo>
        <Campo id="f-genero" etiqueta="Género">
          <select id="f-genero" value={filtros.genero} onChange={cambiar('genero')}>
            <option value="">Todos</option>
            <option>Femenino</option>
            <option>Masculino</option>
            <option>Otro</option>
          </select>
        </Campo>
        <Campo id="f-barrio" etiqueta="Barrio"><input id="f-barrio" value={filtros.barrio} onChange={cambiar('barrio')} /></Campo>
        <Campo id="f-ciudad" etiqueta="Ciudad de origen"><input id="f-ciudad" value={filtros.ciudad} onChange={cambiar('ciudad')} /></Campo>
        <button className="boton" type="submit">Filtrar</button>
        <button className="boton boton-secundario" type="button" onClick={() => { setFiltros(VACIOS); setAplicados(VACIOS); }}>Limpiar</button>
      </form>

      <Cargando cargando={lista.cargando} error={lista.error}>
        <Tabla
          titulo={`Estudiantes (${lista.datos?.estudiantes.length ?? 0})`}
          filas={lista.datos?.estudiantes ?? []}
          columnas={[
            { titulo: 'Nombre', render: (e) => e.nombre },
            { titulo: 'Documento', render: (e) => e.documento },
            { titulo: 'Género', render: (e) => e.genero },
            { titulo: 'Barrio', render: (e) => e.barrio ?? '—' },
            { titulo: 'Ciudad de origen', render: (e) => e.ciudadOrigen ?? '—' },
            { titulo: 'Acciones', render: (e) => <Link to={`/estudiantes/${e.id}`}>Ver / editar</Link> },
          ]}
        />
      </Cargando>
    </>
  );
}
