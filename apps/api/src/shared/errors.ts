import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';

// Telugu text needs review by a native speaker.
const MESSAGES = {
  VALIDATION_FAILED: { status: 400, en: 'Check the highlighted fields.', te: 'గుర్తించిన వివరాలను సరిచూడండి.' },
  OTP_INVALID: { status: 401, en: 'The code is wrong or has expired.', te: 'కోడ్ తప్పు లేదా గడువు ముగిసింది.' },
  TOO_MANY_REQUESTS: { status: 429, en: 'Too many requests. Wait a minute and try again.', te: 'చాలా అభ్యర్థనలు వచ్చాయి. ఒక నిమిషం ఆగి మళ్లీ ప్రయత్నించండి.' },
  OTP_TOO_MANY: { status: 429, en: 'Too many code requests. Try again later.', te: 'చాలాసార్లు కోడ్ కోరారు. కొంతసేపటి తర్వాత ప్రయత్నించండి.' },
  UNAUTHENTICATED: { status: 401, en: 'Please sign in again.', te: 'దయచేసి మళ్లీ లాగిన్ అవ్వండి.' },
  FORBIDDEN: { status: 403, en: 'You do not have access to this.', te: 'దీనికి మీకు అనుమతి లేదు.' },
  TENANT_REQUIRED: { status: 403, en: 'Choose a company first.', te: 'ముందుగా సంస్థను ఎంచుకోండి.' },
  PACK_OFF: { status: 403, en: 'This feature is switched off for your company.', te: 'ఈ సౌకర్యం మీ సంస్థకు ఆపివేయబడింది.' },
  COMPANY_SUSPENDED: { status: 403, en: 'This company is paused. Contact AquaFlow support.', te: 'ఈ సంస్థ నిలిపివేయబడింది. AquaFlow సహాయాన్ని సంప్రదించండి.' },
  PACK_UNAVAILABLE: { status: 409, en: 'This feature is coming soon.', te: 'ఈ సౌకర్యం త్వరలో వస్తుంది.' },
  PACK_LOCKED: { status: 409, en: 'This setting is fixed by your plan.', te: 'ఈ సెట్టింగ్ మీ ప్లాన్ ప్రకారం స్థిరంగా ఉంది.' },
  CONFLICT: { status: 409, en: 'This request was already used.', te: 'ఈ అభ్యర్థన ఇప్పటికే వాడబడింది.' },
  NOT_FOUND: { status: 404, en: 'Not found.', te: 'కనబడలేదు.' },
  BAD_REQUEST: { status: 400, en: 'The request could not be read.', te: 'అభ్యర్థనను చదవలేకపోయాము.' },
  UNAVAILABLE: { status: 503, en: 'The service is not ready. Try again shortly.', te: 'సేవ సిద్ధంగా లేదు. కొద్దిసేపటి తర్వాత ప్రయత్నించండి.' },
  INTERNAL: { status: 500, en: 'Something went wrong. Try again.', te: 'ఏదో పొరపాటు జరిగింది. మళ్లీ ప్రయత్నించండి.' },
} as const;

export type ErrorCode = keyof typeof MESSAGES;

/** The JSON body and status every error leaves with; also used outside the exception filter. */
export function errorBody(code: ErrorCode, fields: string[] = []) {
  const m = MESSAGES[code];
  return { status: m.status, body: { code, message: { te: m.te, en: m.en }, fields } };
}

export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly fields: string[] = [],
  ) {
    super(code);
  }
}

/** body-parser marks client mistakes with a 4xx status and expose = true. */
function isRequestError(error: unknown): error is { status: number } {
  const e = error as { status?: unknown; expose?: unknown } | null;
  return e?.expose === true && typeof e.status === 'number' && e.status >= 400 && e.status < 500;
}

/** Every error leaves as { code, message: { te, en }, fields }. Internal details are only logged. */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('Error');

  catch(error: unknown, host: ArgumentsHost) {
    const request = host.switchToHttp().getRequest<Request>();
    let requestId: string | undefined;
    let code: ErrorCode = 'INTERNAL';
    let fields: string[] = [];
    let status: number | undefined;

    if (error instanceof AppError) {
      ({ code, fields } = error);
    } else if (error instanceof HttpException) {
      status = error.getStatus();
      code = status === 404 ? 'NOT_FOUND' : status < 500 ? 'BAD_REQUEST' : 'INTERNAL';
    } else if (isRequestError(error)) {
      // Raised while reading the body, for example when it is too large.
      status = error.status;
      code = 'BAD_REQUEST';
    } else {
      // The message may contain values from the request, so only the error type and stack frames are logged.
      // The id is returned to the caller, so that a report from a farmer can be matched to this line. The route is the
      // pattern, not the address, which could hold an id.
      const e = error as Error & { code?: unknown };
      requestId = randomUUID();
      const stack = e?.stack?.split('\n').filter((l) => l.startsWith('    at ')).join('\n');
      this.logger.error(`${requestId} ${request.method} ${request.route?.path ?? ''} ${e?.name} ${typeof e?.code === 'string' ? e.code : ''}\n${stack}`);
    }

    const m = MESSAGES[code];
    const response = host.switchToHttp().getResponse<Response>();
    if (requestId) response.setHeader('x-request-id', requestId);
    response
      .status(status ?? m.status)
      .json({ code, message: { te: m.te, en: m.en }, fields });
  }
}
