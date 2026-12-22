export interface FieldViolation {
  field: string;
  message: string;
}

export interface ProblemDetail {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  code?: string;
  errors?: FieldViolation[] | Record<string, string>;
  message?: string;
  error?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly title: string;
  readonly code?: string;
  readonly instance?: string;
  readonly fieldErrors: Record<string, string>;
  readonly raw?: unknown;

  constructor(
    message: string,
    status: number,
    options?: {
      title?: string;
      code?: string;
      instance?: string;
      fieldErrors?: Record<string, string>;
      raw?: unknown;
    }
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.title = options?.title ?? 'Request Error';
    this.code = options?.code;
    this.instance = options?.instance;
    this.fieldErrors = options?.fieldErrors ?? {};
    this.raw = options?.raw;
  }
}

function normalizeFieldErrors(
  errors: ProblemDetail['errors']
): Record<string, string> {
  if (!errors) return {};
  if (Array.isArray(errors)) {
    return errors.reduce<Record<string, string>>((acc, item) => {
      if (item?.field && item?.message) acc[item.field] = item.message;
      return acc;
    }, {});
  }
  return { ...errors };
}

export function toApiError(status: number, payload: unknown): ApiError {
  if (payload && typeof payload === 'object') {
    const body = payload as ProblemDetail;
    const message =
      body.detail ||
      body.message ||
      body.error ||
      body.title ||
      `Request failed (${status})`;

    return new ApiError(message, body.status ?? status, {
      title: body.title,
      code: body.code,
      instance: body.instance,
      fieldErrors: normalizeFieldErrors(body.errors),
      raw: payload,
    });
  }

  const textMessage =
    typeof payload === 'string' && payload.trim()
      ? payload.trim()
      : `Request failed (${status})`;

  return new ApiError(textMessage, status, { raw: payload });
}