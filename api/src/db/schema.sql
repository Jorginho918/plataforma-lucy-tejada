-- Esquema SQLite de la Plataforma Lucy Tejada (spec §7).
-- Fechas/horas: texto local 'YYYY-MM-DDTHH:mm'. Marcas de tiempo: datetime local.

CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  correo TEXT NOT NULL UNIQUE COLLATE NOCASE,
  clave_hash TEXT NOT NULL,
  rol TEXT NOT NULL CHECK (rol IN ('admin','administrativo','educador','estudiante',
    'solicitante_escenario','resp_escenarios','solicitante_mantenimiento','resp_mantenimiento')),
  telefono TEXT,
  debe_cambiar_clave INTEGER NOT NULL DEFAULT 0,
  activo INTEGER NOT NULL DEFAULT 1,
  creado_en TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  modificado_en TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS estudiantes (
  usuario_id INTEGER PRIMARY KEY REFERENCES usuarios(id),
  documento TEXT NOT NULL UNIQUE,
  fecha_nacimiento TEXT,
  genero TEXT,
  telefono TEXT,
  direccion TEXT,
  barrio TEXT,
  ciudad_origen TEXT
);

CREATE TABLE IF NOT EXISTS educadores (
  usuario_id INTEGER PRIMARY KEY REFERENCES usuarios(id),
  especialidad TEXT,
  telefono TEXT
);

CREATE TABLE IF NOT EXISTS programas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL UNIQUE,
  descripcion TEXT,
  activo INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS grupos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  programa_id INTEGER NOT NULL REFERENCES programas(id),
  nombre TEXT NOT NULL,
  educador_id INTEGER NOT NULL REFERENCES educadores(usuario_id),
  cupo INTEGER NOT NULL CHECK (cupo > 0),
  horario TEXT,
  salon TEXT,
  periodo TEXT,
  activo INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS matriculas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  estudiante_id INTEGER NOT NULL REFERENCES estudiantes(usuario_id),
  grupo_id INTEGER NOT NULL REFERENCES grupos(id),
  fecha TEXT NOT NULL DEFAULT (date('now','localtime')),
  estado TEXT NOT NULL DEFAULT 'Activa' CHECK (estado IN ('Activa','Retirada')),
  UNIQUE (estudiante_id, grupo_id)
);

CREATE TABLE IF NOT EXISTS asistencias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  grupo_id INTEGER NOT NULL REFERENCES grupos(id),
  estudiante_id INTEGER NOT NULL REFERENCES estudiantes(usuario_id),
  fecha TEXT NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('presente','ausente','excusa')),
  UNIQUE (grupo_id, estudiante_id, fecha)
);

CREATE TABLE IF NOT EXISTS indicadores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS evaluaciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  matricula_id INTEGER NOT NULL REFERENCES matriculas(id),
  indicador_id INTEGER NOT NULL REFERENCES indicadores(id),
  valoracion TEXT NOT NULL CHECK (valoracion IN ('Inicial','En proceso','Logrado','Destacado')),
  comentario TEXT,
  fecha TEXT NOT NULL DEFAULT (date('now','localtime')),
  educador_id INTEGER NOT NULL REFERENCES educadores(usuario_id)
);

CREATE TABLE IF NOT EXISTS escenarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  tipo TEXT NOT NULL,
  capacidad INTEGER NOT NULL CHECK (capacidad > 0),
  descripcion TEXT,
  tarifa_referencia TEXT,
  activo INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS solicitudes_escenario (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  escenario_id INTEGER NOT NULL REFERENCES escenarios(id),
  solicitante_id INTEGER NOT NULL REFERENCES usuarios(id),
  inicio TEXT NOT NULL,
  fin TEXT NOT NULL,
  motivo TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'Pendiente'
    CHECK (estado IN ('Pendiente','En revisión','Aprobada','Rechazada','Finalizada')),
  referencia_soporte TEXT,
  observacion_revision TEXT,
  revisado_por INTEGER REFERENCES usuarios(id),
  encuesta_satisfaccion TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS reservas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  solicitud_id INTEGER NOT NULL UNIQUE REFERENCES solicitudes_escenario(id),
  escenario_id INTEGER NOT NULL REFERENCES escenarios(id),
  inicio TEXT NOT NULL,
  fin TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'Aprobada' CHECK (estado IN ('Aprobada','Finalizada','Cancelada'))
);

-- Regla central: un escenario no puede tener dos reservas aprobadas solapadas.
-- Periodos [inicio, fin): tocar el borde no es solapamiento.
CREATE TRIGGER IF NOT EXISTS reservas_no_solapadas
BEFORE INSERT ON reservas
WHEN NEW.estado = 'Aprobada' AND EXISTS (
  SELECT 1 FROM reservas r
  WHERE r.escenario_id = NEW.escenario_id AND r.estado = 'Aprobada'
    AND r.inicio < NEW.fin AND r.fin > NEW.inicio
)
BEGIN
  SELECT RAISE(ABORT, 'solapamiento');
END;

CREATE TRIGGER IF NOT EXISTS reservas_no_solapadas_upd
BEFORE UPDATE OF estado, inicio, fin, escenario_id ON reservas
WHEN NEW.estado = 'Aprobada' AND EXISTS (
  SELECT 1 FROM reservas r
  WHERE r.id <> NEW.id AND r.escenario_id = NEW.escenario_id AND r.estado = 'Aprobada'
    AND r.inicio < NEW.fin AND r.fin > NEW.inicio
)
BEGIN
  SELECT RAISE(ABORT, 'solapamiento');
END;

CREATE TABLE IF NOT EXISTS bienes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  escenario_id INTEGER REFERENCES escenarios(id)
);

CREATE TABLE IF NOT EXISTS mantenimientos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  escenario_id INTEGER REFERENCES escenarios(id),
  bien_id INTEGER REFERENCES bienes(id),
  solicitante_id INTEGER NOT NULL REFERENCES usuarios(id),
  tipo TEXT CHECK (tipo IN ('preventivo','correctivo')),
  descripcion TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'Pendiente'
    CHECK (estado IN ('Pendiente','En revisión','Asignada/Remitida','En proceso','Finalizada')),
  responsable_id INTEGER REFERENCES usuarios(id),
  remitido_a TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  modificado_en TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  CHECK (escenario_id IS NOT NULL OR bien_id IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS mantenimiento_eventos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mantenimiento_id INTEGER NOT NULL REFERENCES mantenimientos(id),
  fecha TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  estado TEXT NOT NULL,
  descripcion TEXT,
  evidencia TEXT,
  usuario_id INTEGER REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS auditoria (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_id INTEGER,
  accion TEXT NOT NULL,
  entidad TEXT,
  entidad_id INTEGER,
  fecha TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  detalle TEXT
);

CREATE INDEX IF NOT EXISTS idx_grupos_programa ON grupos(programa_id);
CREATE INDEX IF NOT EXISTS idx_grupos_educador ON grupos(educador_id);
CREATE INDEX IF NOT EXISTS idx_matriculas_grupo ON matriculas(grupo_id);
CREATE INDEX IF NOT EXISTS idx_asistencias_grupo_fecha ON asistencias(grupo_id, fecha);
CREATE INDEX IF NOT EXISTS idx_evaluaciones_matricula ON evaluaciones(matricula_id);
CREATE INDEX IF NOT EXISTS idx_solicitudes_escenario ON solicitudes_escenario(escenario_id, inicio);
CREATE INDEX IF NOT EXISTS idx_solicitudes_solicitante ON solicitudes_escenario(solicitante_id);
CREATE INDEX IF NOT EXISTS idx_reservas_escenario ON reservas(escenario_id, inicio, fin);
CREATE INDEX IF NOT EXISTS idx_mantenimientos_escenario ON mantenimientos(escenario_id);
CREATE INDEX IF NOT EXISTS idx_mantenimientos_bien ON mantenimientos(bien_id);
CREATE INDEX IF NOT EXISTS idx_eventos_mant ON mantenimiento_eventos(mantenimiento_id);
CREATE INDEX IF NOT EXISTS idx_auditoria_fecha ON auditoria(fecha);
