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

// Release 1.2 · escenarios culturales
const escenarios = { ruta: '/escenarios', etiqueta: 'Escenarios' };
const bandeja = { ruta: '/solicitudes', etiqueta: 'Solicitudes de escenarios' };
const mantenimientos = { ruta: '/mantenimientos', etiqueta: 'Mantenimiento' };
const bienes = { ruta: '/bienes', etiqueta: 'Bienes' };
const historial = { ruta: '/historial', etiqueta: 'Historial de mantenimiento' };

export const menuPorRol = {
  admin: [inicio, { ruta: '/usuarios', etiqueta: 'Usuarios' }, ...academico, ...informes, escenarios, bandeja, mantenimientos, bienes, historial, { ruta: '/auditoria', etiqueta: 'Auditoría' }, perfil],
  administrativo: [inicio, ...academico, ...informes, perfil],
  educador: [inicio, { ruta: '/mis-grupos', etiqueta: 'Mis grupos' }, perfil],
  estudiante: [inicio, { ruta: '/mi-informacion', etiqueta: 'Mi información' }, perfil],
  solicitante_escenario: [inicio, escenarios, { ruta: '/solicitar', etiqueta: 'Solicitar escenario' }, { ruta: '/mis-solicitudes', etiqueta: 'Mis solicitudes' }, perfil],
  resp_escenarios: [inicio, escenarios, bandeja, bienes, historial, perfil],
  solicitante_mantenimiento: [inicio, mantenimientos, perfil],
  resp_mantenimiento: [inicio, mantenimientos, bienes, historial, perfil],
};
