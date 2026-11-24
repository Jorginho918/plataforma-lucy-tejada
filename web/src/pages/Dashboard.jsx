import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api/client.js';
import { useCarga } from '../hooks.js';
import { Cargando, Tabla } from '../components/ui.jsx';

const COLORES = ['#0f5c5c', '#b4531a', '#5b6c8f', '#8a6d1f'];

/** Gráfica de barras o línea con una tabla equivalente como alternativa accesible. */
function Grafica({ titulo, datos, x, series, tipo = 'barras', apilada = false, max }) {
  return (
    <section className="grafica" aria-label={titulo}>
      <h2>{titulo}</h2>
      <div style={{ width: '100%', height: 280 }} aria-hidden="true">
        <ResponsiveContainer>
          {tipo === 'linea' ? (
            <LineChart data={datos} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey={x} />
              <YAxis domain={[0, max ?? 'auto']} />
              <Tooltip />
              <Legend />
              {series.map((s, i) => <Line key={s.clave} type="monotone" dataKey={s.clave} name={s.nombre} stroke={COLORES[i]} strokeWidth={2} />)}
            </LineChart>
          ) : (
            <BarChart data={datos} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey={x} interval={0} tick={{ fontSize: 11 }} angle={datos.length > 5 ? -25 : 0} textAnchor={datos.length > 5 ? 'end' : 'middle'} height={datos.length > 5 ? 70 : 30} />
              <YAxis domain={[0, max ?? 'auto']} allowDecimals={false} />
              <Tooltip />
              {series.length > 1 && <Legend />}
              {series.map((s, i) => <Bar key={s.clave} dataKey={s.clave} name={s.nombre} fill={COLORES[i]} stackId={apilada ? 'a' : undefined} />)}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
      <details>
        <summary>Ver los datos en tabla</summary>
        <Tabla
          titulo={titulo}
          filas={datos}
          columnas={[{ titulo: 'Categoría', render: (f) => f[x] }, ...series.map((s) => ({ titulo: s.nombre, render: (f) => f[s.clave] }))]}
        />
      </details>
    </section>
  );
}

const Indicador = ({ valor, etiqueta }) => (
  <div className="tarjeta">
    <p style={{ fontSize: '2rem', fontWeight: 700, margin: 0 }}>{valor}</p>
    <p className="ayuda" style={{ margin: 0 }}>{etiqueta}</p>
  </div>
);

export default function Dashboard() {
  const { datos: d, cargando, error } = useCarga(() => api('/dashboard'), []);
  return (
    <>
      <h1>Dashboard</h1>
      <p className="ayuda">Indicadores generales de matrículas, programas, asistencia y evaluaciones.</p>
      <Cargando cargando={cargando} error={error}>
        {d && (
          <>
            <div className="accesos">
              <Indicador valor={d.programas.estudiantes} etiqueta="Estudiantes matriculados" />
              <Indicador valor={d.programas.gruposActivos} etiqueta="Grupos activos" />
              <Indicador valor={d.programas.educadores} etiqueta="Educadores" />
            </div>
            <div className="cuadricula">
              <Grafica titulo="Matrículas por programa" datos={d.matriculasPorPrograma} x="programa" series={[{ clave: 'total', nombre: 'Matriculados' }]} />
              <Grafica titulo="Estudiantes por género" datos={d.matriculasPorGenero} x="genero" series={[{ clave: 'total', nombre: 'Estudiantes' }]} />
              <Grafica titulo="Matrículas por grupo" datos={d.matriculasPorGrupo} x="grupo" series={[{ clave: 'total', nombre: 'Matriculados' }]} />
              <Grafica titulo="Asistencia promedio por grupo (%)" datos={d.asistenciaPromedioPorGrupo} x="grupo" series={[{ clave: 'porcentaje', nombre: '% asistencia' }]} max={100} />
              <Grafica titulo="Asistencia por mes (%)" datos={d.asistenciaPorMes} x="mes" series={[{ clave: 'porcentaje', nombre: '% asistencia' }]} tipo="linea" max={100} />
              <Grafica titulo="Asistencia por educador (%)" datos={d.asistenciaPorEducador} x="educador" series={[{ clave: 'porcentaje', nombre: '% asistencia' }]} max={100} />
              <Grafica titulo="Evaluaciones por nivel de valoración" datos={d.evaluacionesPorNivel} x="valoracion" series={[{ clave: 'total', nombre: 'Evaluaciones' }]} />
              <Grafica titulo="Desempeño promedio por programa (1 = Inicial, 4 = Destacado)" datos={d.evaluacionesPorPrograma} x="programa" series={[{ clave: 'promedio', nombre: 'Promedio' }]} max={4} />
              <Grafica titulo="Deserción por programa" datos={d.desercionPorPrograma} x="programa" apilada series={[{ clave: 'activos', nombre: 'Activos' }, { clave: 'retirados', nombre: 'Retirados' }]} />
            </div>
          </>
        )}
      </Cargando>
    </>
  );
}
