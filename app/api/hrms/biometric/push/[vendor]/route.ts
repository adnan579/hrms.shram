import {
  handleHrmsBiometricPush,
  wrapHrmsHandler,
} from '../../../../../../server/hrms/handlers';
import { apiNotFound, nativeRoute } from '../../../../../../server/next/native';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiNotFound;
export const POST = nativeRoute(
  wrapHrmsHandler(async (req, res, ctx) => {
    await handleHrmsBiometricPush(req, res, ctx, req.params?.vendor || 'ESSL');
  }),
  { skipAuth: true },
);
export const PUT = apiNotFound;
export const PATCH = apiNotFound;
export const DELETE = apiNotFound;
