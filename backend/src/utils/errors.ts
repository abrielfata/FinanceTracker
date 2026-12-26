export interface AppErrorOptions {
  code?: string;
  fields?: string[];
  fieldErrors?: Record<string, string>;
}

export class AppError extends Error {
  statusCode: number;
  code?: string;
  fields?: string[];
  fieldErrors?: Record<string, string>;

  constructor(message: string, statusCode: number, options: AppErrorOptions = {}) {
    super(message);
    this.statusCode = statusCode;
    this.code = options.code;
    this.fields = options.fields;
    this.fieldErrors = options.fieldErrors;
    Object.setPrototypeOf(this, new.target.prototype); // Restore prototype chain
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = 'Data tidak ditemukan', options?: AppErrorOptions) {
    super(message, 404, options);
  }
}

export class ValidationError extends AppError {
  constructor(message: string = 'Data tidak valid', options?: AppErrorOptions) {
    super(message, 400, options);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = 'Akses ditolak', options?: AppErrorOptions) {
    super(message, 401, options);
  }
}

export class ConflictError extends AppError {
  constructor(message: string = 'Data sudah ada', options?: AppErrorOptions) {
    super(message, 409, options);
  }
}
