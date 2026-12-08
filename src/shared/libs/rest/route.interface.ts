import type { RequestHandler } from 'express';
import type { Middleware } from './middleware.interface.js';

export interface Route {
  method: 'get' | 'post' | 'patch' | 'put' | 'delete';
  path: string;
  middleware?: Middleware[];
  handler: RequestHandler;
}
