import type { NextRequest } from 'next/server';
import { api, route, text, visitorAddress } from '../../../../lib/server/api';

export const POST = (request: NextRequest) =>
  route(request, async () => {
    const { mobile } = await text(request, 'mobile');
    return api('/auth/otp/send', { method: 'POST', body: { mobile }, forwardedFor: visitorAddress(request) });
  });
