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
export const menuPorRol = {
  admin: [inicio],
  administrativo: [inicio],
  educador: [inicio],
  estudiante: [inicio],
  solicitante_escenario: [inicio],
  resp_escenarios: [inicio],
  solicitante_mantenimiento: [inicio],
  resp_mantenimiento: [inicio],
};
