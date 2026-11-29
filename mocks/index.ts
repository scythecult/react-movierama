import { Config } from '../src/common/env';
import { mockServerOptions } from './helpers/unhandled';

export const enableMocks = async () => {
  // import.meta.env.PROD follows Vite's build mode. NODE_ENV itself stays out of the client Config.
  if (import.meta.env.PROD || Config.appMode === 'watch' || Config.appMode === 'prod') {
    return;
  }

  const { worker } = await import('./browser');

  return worker.start(mockServerOptions);
};
