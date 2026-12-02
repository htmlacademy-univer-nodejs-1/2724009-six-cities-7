import { randomUUID } from 'node:crypto';
import { mkdir, open, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import multer from 'multer';

export const AVATAR_ROUTE = '/avatars';
export const AVATAR_DIRECTORY = resolve('generated/avatars');

const MAX_AVATAR_SIZE = 2 * 1024 * 1024;
const PNG_SIGNATURE = Buffer.from('89504e470d0a1a0a', 'hex');
const JPEG_SIGNATURE = Buffer.from('ffd8ff', 'hex');

export const uploadAvatar = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_SIZE, files: 1, fields: 4, fieldSize: 4096 },
}).single('avatar');

export function getAvatarExtension(file: Express.Multer.File): '.png' | '.jpg' | undefined {
  if (file.mimetype === 'image/png' && file.buffer.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) {
    return '.png';
  }

  if (file.mimetype === 'image/jpeg' && file.buffer.subarray(0, JPEG_SIGNATURE.length).equals(JPEG_SIGNATURE)) {
    return '.jpg';
  }

  return undefined;
}

export async function saveAvatar(file: Express.Multer.File, extension: '.png' | '.jpg'): Promise<string> {
  const filename = `${randomUUID()}${extension}`;
  await mkdir(AVATAR_DIRECTORY, { recursive: true });
  const output = await open(join(AVATAR_DIRECTORY, filename), 'wx');

  try {
    try {
      await output.writeFile(file.buffer);
    } finally {
      await output.close();
    }
  } catch (error) {
    await removeAvatar(filename);
    throw error;
  }

  return filename;
}

export async function removeAvatar(filename: string): Promise<void> {
  await rm(join(AVATAR_DIRECTORY, filename), { force: true });
}
