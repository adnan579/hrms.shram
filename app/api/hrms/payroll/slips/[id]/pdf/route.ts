import {
  handleHrmsPayslipPdf,
  wrapHrmsHandler,
} from '../../../../../../../server/hrms/handlers';
import {
  apiNotFound,
  nativeRoute,
} from '../../../../../../../server/next/native';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = nativeRoute(
  wrapHrmsHandler(async (req, res, ctx) => {
    await handleHrmsPayslipPdf(req, res, ctx, req.params?.id || '');
  }),
  { skipAuth: true },
);
export const POST = apiNotFound;
export const PUT = apiNotFound;
export const PATCH = apiNotFound;
export const DELETE = apiNotFound;
