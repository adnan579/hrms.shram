import {
  handleHrmsVerifyPayslipQr,
  wrapHrmsHandler,
} from '../../../../../../server/hrms/handlers';
import { apiNotFound, nativeRoute } from '../../../../../../server/next/native';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = nativeRoute(
  wrapHrmsHandler(async (req, res, ctx) => {
    await handleHrmsVerifyPayslipQr(req, res, ctx, req.params?.qrCode || '');
  }),
  { skipAuth: true },
);
export const POST = apiNotFound;
export const PUT = apiNotFound;
export const PATCH = apiNotFound;
export const DELETE = apiNotFound;
