const CLAVE = 'lt_token';

// localStorage puede no estar disponible (modo privado, sitio bloqueado): nunca debe romper la app.
export function leerToken() {
  try {
    return localStorage.getItem(CLAVE);
  } catch {
    return null;
  }
}
export function guardarToken(token) {
  try {
    if (token) localStorage.setItem(CLAVE, token);
    else localStorage.removeItem(CLAVE);
  } catch {
    /* sin almacenamiento: la sesión dura lo que dure la pestaña */
  }
}

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** Descarga un archivo protegido (CSV) usando la sesión actual. */
export async function descargar(ruta, nombreSugerido = 'reporte.csv') {
  const token = leerToken();
  let res;
  try {
    res = await fetch(`/api${ruta}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  } catch {
    throw new ApiError('No se pudo conectar con el servidor', 0, 'SIN_CONEXION');
  }
  if (!res.ok) {
    let datos = null;
    try { datos = await res.json(); } catch { /* sin cuerpo JSON */ }
    throw new ApiError(datos?.error?.message ?? 'No se pudo generar el reporte', res.status, datos?.error?.code);
  }
  const nombre = res.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] ?? nombreSugerido;
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Llama a la API. `body` se envía como JSON; `formData` como multipart.
 * Lanza ApiError con el mensaje en español del servidor.
 */
export async function api(ruta, { method = 'GET', body, formData } = {}) {
  const headers = {};
  const token = leerToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let cuerpo;
  if (formData) cuerpo = formData;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    cuerpo = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(`/api${ruta}`, { method, headers, body: cuerpo });
  } catch {
    throw new ApiError('No se pudo conectar con el servidor', 0, 'SIN_CONEXION');
  }
  const texto = await res.text();
  let datos = null;
  try {
    datos = texto ? JSON.parse(texto) : null;
  } catch {
    /* respuesta no JSON */
  }
  if (!res.ok) {
    if (res.status === 401 && token) window.dispatchEvent(new Event('lt:sesion-expirada'));
    throw new ApiError(datos?.error?.message ?? 'Ocurrió un error inesperado', res.status, datos?.error?.code);
  }
  return datos;
}
