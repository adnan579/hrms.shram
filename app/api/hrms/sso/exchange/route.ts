import {
  handleExchangeHrmsSso,
  wrapHrmsHandler,
} from '../../../../../server/hrms/handlers';
import { apiNotFound, nativeRoute } from '../../../../../server/next/native';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = nativeRoute(wrapHrmsHandler(handleExchangeHrmsSso), {
  skipAuth: true,
});
export const POST = nativeRoute(wrapHrmsHandler(handleExchangeHrmsSso), {
  skipAuth: true,
});
export const PUT = apiNotFound;
export const PATCH = apiNotFound;
export const DELETE = apiNotFound;
