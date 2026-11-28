import {
  handleHrmsContractorsReconcile,
  wrapHrmsHandler,
} from '../../../../../server/hrms/handlers';
import { apiNotFound, nativeRoute } from '../../../../../server/next/native';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const handler = nativeRoute(wrapHrmsHandler(handleHrmsContractorsReconcile), {
  skipAuth: true,
});

export const GET = handler;
export const POST = handler;
export const PUT = apiNotFound;
export const PATCH = apiNotFound;
export const DELETE = apiNotFound;
