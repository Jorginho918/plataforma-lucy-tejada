export const ETIQUETA_ROL = {
  admin: 'Administrador del sistema',
  administrativo: 'Personal administrativo',
  educador: 'Educador',
  estudiante: 'Estudiante',
  solicitante_escenario: 'Solicitante de escenario',
  resp_escenarios: 'Responsable de escenarios',
  solicitante_mantenimiento: 'Solicitante de mantenimiento',
  resp_mantenimiento: 'Responsable de mantenimiento',
};

const inicio = { ruta: '/', etiqueta: 'Inicio' };

/** Opciones de navegación por rol. Cada release agrega aquí las pantallas que construye. */
const academico = [
  { ruta: '/estudiantes', etiqueta: 'Estudiantes' },
  { ruta: '/educadores', etiqueta: 'Educadores' },
  { ruta: '/programas', etiqueta: 'Programas' },
  { ruta: '/grupos', etiqueta: 'Grupos' },
  { ruta: '/matriculas', etiqueta: 'Matrículas' },
];

export const menuPorRol = {
  admin: [inicio, { ruta: '/usuarios', etiqueta: 'Usuarios' }, ...academico],
  administrativo: [inicio, ...academico],
  educador: [inicio, { ruta: '/mis-grupos', etiqueta: 'Mis grupos' }],
  estudiante: [inicio, { ruta: '/mi-informacion', etiqueta: 'Mi información' }],
  solicitante_escenario: [inicio],
  resp_escenarios: [inicio],
  solicitante_mantenimiento: [inicio],
  resp_mantenimiento: [inicio],
};
