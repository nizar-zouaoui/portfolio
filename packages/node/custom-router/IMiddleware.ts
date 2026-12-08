import { NextFunction, Request, Response } from "express";

export type IMiddleware<T = Request, R = Response, B = unknown> = (
  req: T,
  res: R,
  next: NextFunction
) => Promise<B> | void;
