import { mkdir, open, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import mimeTypes from 'mime-types';
import multer from 'multer';
import { nanoid } from 'nanoid';
import { HttpError } from '../../libs/rest/http-error.js';
import type { Middleware } from '../../libs/rest/middleware.interface.js';

export const AVATAR_ROUTE = '/avatars';

const MAX_AVATAR_SIZE = 2 * 1024 * 1024;
const PNG_SIGNATURE = Buffer.from('89504e470d0a1a0a', 'hex');
const JPEG_SIGNATURE = Buffer.from('ffd8ff', 'hex');

const parseAvatar = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_SIZE, files: 1, fields: 4, fieldSize: 4096 },
}).single('avatar');

export class ReadAvatarMiddleware implements Middleware {
  public async execute(request: Request, response: Response, next: NextFunction): Promise<void> {
    if (!request.is('multipart/form-data')) {
      throw new HttpError(StatusCodes.UNSUPPORTED_MEDIA_TYPE, 'Ожидается multipart/form-data');
    }

    await new Promise<void>((resolve, reject) => {
      parseAvatar(request, response, (error?: unknown) => {
        if (!error) {
          resolve();
        } else if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
          reject(new HttpError(StatusCodes.REQUEST_TOO_LONG, 'Размер аватара не должен превышать 2 МБ'));
        } else {
          reject(new HttpError(StatusCodes.BAD_REQUEST, 'Не удалось прочитать форму с аватаром'));
        }
      });
    });

    next();
  }
}

export class SaveAvatarMiddleware implements Middleware {
  constructor(
    private readonly directory: string,
    private readonly required = false,
  ) {}

  public async execute(request: Request, response: Response, next: NextFunction): Promise<void> {
    const file = request.file;
    if (!file) {
      if (this.required) {
        throw new HttpError(StatusCodes.BAD_REQUEST, 'Передайте изображение в поле avatar');
      }

      return next();
    }

    const type = getAvatarMimeType(file);
    const extension = type && mimeTypes.extension(type);
    if (!extension) {
      throw new HttpError(StatusCodes.UNSUPPORTED_MEDIA_TYPE, 'Аватар должен быть изображением JPG или PNG');
    }

    const filename = `${nanoid()}.${extension === 'jpeg' ? 'jpg' : extension}`;
    await saveAvatar(this.directory, filename, file.buffer);
    response.locals.avatarFilename = filename;
    next();
  }
}

function getAvatarMimeType(file: Express.Multer.File): string | undefined {
  if (file.mimetype === 'image/png' && file.buffer.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) {
    return 'image/png';
  }

  if (file.mimetype === 'image/jpeg' && file.buffer.subarray(0, JPEG_SIGNATURE.length).equals(JPEG_SIGNATURE)) {
    return 'image/jpeg';
  }

  return undefined;
}

async function saveAvatar(directory: string, filename: string, content: Buffer): Promise<void> {
  await mkdir(directory, { recursive: true });
  const output = await open(join(directory, filename), 'wx');

  try {
    try {
      await output.writeFile(content);
    } finally {
      await output.close();
    }
  } catch (error) {
    await removeAvatar(directory, filename);
    throw error;
  }
}

export async function removeAvatar(directory: string, filename: string): Promise<void> {
  await rm(join(directory, filename), { force: true });
}
