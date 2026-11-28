import {
  handleHrmsRevealPii,
  wrapHrmsHandler,
} from '../../../../../../server/hrms/handlers';
import { apiNotFound, nativeRoute } from '../../../../../../server/next/native';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const handler = nativeRoute(
  wrapHrmsHandler(async (req, res, ctx) => {
    await handleHrmsRevealPii(req, res, ctx, req.params?.id || '');
  }),
  { skipAuth: true },
);

export const GET = handler;
export const POST = handler;
export const PUT = apiNotFound;
export const PATCH = apiNotFound;
export const DELETE = apiNotFound;
