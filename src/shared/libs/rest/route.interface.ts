import type { RequestHandler } from 'express';

export interface Route {
  method: 'get' | 'post' | 'patch' | 'put' | 'delete';
  path: string;
  middleware?: RequestHandler[];
  handler: RequestHandler;
}
