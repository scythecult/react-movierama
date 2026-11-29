import { validateBoolean } from '../../src/common/schemas/boolean';

const MOCK_CITY_NAME = 'Astrakhan';
const LOCAL_CITY_NAME = 'Moscow';

// Express always has a socket address. A mocked request does not, so a missing
// forwarding header stands in for localhost. An explicit empty header matches
// DetectCurrentLocationUseCase and skips geocoding.
export const resolveClientIp = (request: Request) => {
  const forwarded = request.headers.get('x-forwarded-for');

  if (forwarded === null) {
    return '127.0.0.1';
  }

  const ip = forwarded.split(',')[0]?.trim() ?? '';

  return ip || undefined;
};

// GeolocationMockApi always returns Astrakhan. GeolocationApi ignores the
// client IP locally and falls back to Moscow, so the mock does not call ip-api.
// Static access so Vite can inline the flag into the worker. Production drops this module with MSW.
const readMockGeolocation = () => {
  const raw = process.env.IS_MOCK_GEOLOCATION;

  if (raw === undefined) {
    return false;
  }

  const parsed = validateBoolean().safeParse(raw);

  if (!parsed.success) {
    throw new Error('IS_MOCK_GEOLOCATION must be "true" or "false"');
  }

  return parsed.data;
};

export const resolveCityName = () => (readMockGeolocation() ? MOCK_CITY_NAME : LOCAL_CITY_NAME);
