/** Error con código HTTP y código de negocio, serializable por el manejador global. */
export class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** Envuelve un handler async para que sus errores lleguen al manejador global (Express 4). */
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
