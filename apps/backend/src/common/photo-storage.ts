import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { HttpStatus } from '@nestjs/common';
import { ApiException } from './api-exception';

export interface UploadedPhoto {
  buffer: Buffer;
  size: number;
}

const EXT_BY_KIND: Record<string, string> = {
  jpeg: 'jpg',
  png: 'png',
  webp: 'webp',
};

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/** Valida por magic bytes (nunca pela extensão declarada) e grava em disco. */
export async function saveValidatedPhoto(
  uploadsDir: string,
  ownerScope: string,
  file: UploadedPhoto | undefined,
): Promise<string> {
  if (!file || file.buffer.length === 0) {
    throw new ApiException('FILE_REQUIRED', HttpStatus.BAD_REQUEST, 'Envie um ficheiro de imagem (campo "file").');
  }
  if (file.size > MAX_PHOTO_BYTES) {
    throw new ApiException('FILE_TOO_LARGE', HttpStatus.BAD_REQUEST, 'A imagem excede 5 MB.');
  }
  const kind = detectImageKind(file.buffer);
  if (!kind) {
    throw new ApiException('INVALID_IMAGE', HttpStatus.BAD_REQUEST, 'Formato não suportado: use JPEG, PNG ou WebP.');
  }
  const relativeDir = join('photos', ownerScope);
  const fileName = `${randomUUID()}.${EXT_BY_KIND[kind]}`;
  const absoluteDir = resolve(uploadsDir, relativeDir);
  await mkdir(absoluteDir, { recursive: true });
  await writeFile(join(absoluteDir, fileName), file.buffer);
  return `${relativeDir}/${fileName}`;
}

export function detectImageKind(buffer: Buffer): string | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpeg';
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

export async function readPhotoFile(uploadsDir: string, relativePath: string): Promise<Buffer> {
  try {
    return await readFile(resolve(uploadsDir, relativePath));
  } catch {
    throw new ApiException('PHOTO_NOT_FOUND', HttpStatus.NOT_FOUND, 'Foto não encontrada.');
  }
}

export function contentTypeForPhoto(relativePath: string): string {
  if (relativePath.endsWith('.png')) return 'image/png';
  if (relativePath.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}
