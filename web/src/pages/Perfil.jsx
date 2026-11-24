import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useCarga } from '../hooks.js';
import { ETIQUETA_ROL } from '../menu.js';
import { Aviso, Campo, Cargando } from '../components/ui.jsx';

export default function Perfil() {
  const { refrescar } = useAuth();
  const perfil = useCarga(() => api('/perfil'), []);
  const esEstudiante = perfil.datos?.perfil.rol === 'estudiante';
  const academico = useCarga(() => (esEstudiante ? api(`/estudiantes/${perfil.datos.perfil.id}`).catch(() => null) : Promise.resolve(null)), [esEstudiante]);
  const [datos, setDatos] = useState({ nombre: '', telefono: '', direccion: '', barrio: '', ciudadOrigen: '' });
  const [error, setError] = useState(null);
  const [guardado, setGuardado] = useState(false);

  useEffect(() => {
    if (perfil.datos) setDatos((d) => ({ ...d, nombre: perfil.datos.perfil.nombre, telefono: perfil.datos.perfil.telefono ?? '' }));
  }, [perfil.datos]);
  useEffect(() => {
    const e = academico.datos?.estudiante;
    if (e) setDatos((d) => ({ ...d, direccion: e.direccion ?? '', barrio: e.barrio ?? '', ciudadOrigen: e.ciudadOrigen ?? '' }));
  }, [academico.datos]);

  const cambiar = (c) => (e) => setDatos({ ...datos, [c]: e.target.value });

  async function guardar(e) {
    e.preventDefault();
    setError(null);
    setGuardado(false);
    try {
      await api('/perfil', { method: 'PATCH', body: { nombre: datos.nombre, telefono: datos.telefono } });
      if (esEstudiante) {
        await api('/mi/perfil', { method: 'PATCH', body: { telefono: datos.telefono, direccion: datos.direccion, barrio: datos.barrio, ciudadOrigen: datos.ciudadOrigen } });
      }
      await refrescar();
      setGuardado(true);
    } catch (err) {
      setError(err.message);
    }
  }

  const p = perfil.datos?.perfil;
  return (
    <>
      <h1>Mi perfil</h1>
      <Cargando cargando={perfil.cargando} error={perfil.error}>
        {p && (
          <form className="tarjeta" onSubmit={guardar} noValidate>
            <p className="ayuda">{p.correo} · {ETIQUETA_ROL[p.rol]}</p>
            {error && <Aviso tipo="error">{error}</Aviso>}
            {guardado && <Aviso tipo="exito">Perfil actualizado.</Aviso>}
            <div className="rejilla">
              <Campo id="pf-nombre" etiqueta="Nombre"><input id="pf-nombre" required value={datos.nombre} onChange={cambiar('nombre')} /></Campo>
              <Campo id="pf-tel" etiqueta="Teléfono"><input id="pf-tel" value={datos.telefono} onChange={cambiar('telefono')} /></Campo>
              {esEstudiante && (
                <>
                  <Campo id="pf-dir" etiqueta="Dirección"><input id="pf-dir" value={datos.direccion} onChange={cambiar('direccion')} /></Campo>
                  <Campo id="pf-barrio" etiqueta="Barrio"><input id="pf-barrio" value={datos.barrio} onChange={cambiar('barrio')} /></Campo>
                  <Campo id="pf-ciudad" etiqueta="Ciudad de origen"><input id="pf-ciudad" value={datos.ciudadOrigen} onChange={cambiar('ciudadOrigen')} /></Campo>
                </>
              )}
            </div>
            <p>
              <button className="boton" type="submit">Guardar cambios</button>{' '}
              <Link className="boton boton-secundario" to="/cambiar-clave">Cambiar contraseña</Link>
            </p>
          </form>
        )}
      </Cargando>
    </>
  );
}
