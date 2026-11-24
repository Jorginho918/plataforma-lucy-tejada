/** Error con código HTTP y código de negocio, serializable por el manejador global. */
export class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
