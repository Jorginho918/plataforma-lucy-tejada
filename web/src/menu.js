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

const informes = [
  { ruta: '/dashboard', etiqueta: 'Dashboard' },
  { ruta: '/reportes', etiqueta: 'Reportes' },
];
const perfil = { ruta: '/perfil', etiqueta: 'Mi perfil' };

export const menuPorRol = {
  admin: [inicio, { ruta: '/usuarios', etiqueta: 'Usuarios' }, ...academico, ...informes, { ruta: '/auditoria', etiqueta: 'Auditoría' }, perfil],
  administrativo: [inicio, ...academico, ...informes, perfil],
  educador: [inicio, { ruta: '/mis-grupos', etiqueta: 'Mis grupos' }, perfil],
  estudiante: [inicio, { ruta: '/mi-informacion', etiqueta: 'Mi información' }, perfil],
  solicitante_escenario: [inicio, perfil],
  resp_escenarios: [inicio, perfil],
  solicitante_mantenimiento: [inicio, perfil],
  resp_mantenimiento: [inicio, perfil],
};
