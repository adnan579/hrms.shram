import {
  handleHrmsAuthAction,
  wrapHrmsHandler,
} from '../../../../../server/hrms/handlers';
import { apiNotFound, nativeRoute } from '../../../../../server/next/native';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const handler = nativeRoute(
  wrapHrmsHandler(async (req, res, ctx) => {
    const action = req.params?.action || 'me';
    await handleHrmsAuthAction(req, res, ctx, action);
  }),
  { skipAuth: true },
);

export const GET = handler;
export const POST = handler;
export const PUT = apiNotFound;
export const PATCH = apiNotFound;
export const DELETE = apiNotFound;
