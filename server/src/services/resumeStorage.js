import { randomUUID } from 'node:crypto';
import { chmod, mkdir, open, unlink } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { env } from '../config/env.js';

function getResumePath(storageKey) {
  if (typeof storageKey !== 'string' || !/^[0-9a-f-]{36}\.pdf$/.test(storageKey)) {
    throw new Error('Resume storage key is invalid.');
  }

  const filePath = resolve(env.resumeStorageDir, storageKey);
  const relPath = relative(env.resumeStorageDir, filePath);
  if (
    isAbsolute(relPath)
    || relPath === '..'
    || relPath.startsWith(`..${sep}`)
  ) {
    throw new Error('Resume storage key is outside the private storage directory.');
  }
  return filePath;
}

export async function saveResume(buffer) {
  const storageKey = `${randomUUID()}.pdf`;
  const filePath = getResumePath(storageKey);
  await mkdir(env.resumeStorageDir, { recursive: true, mode: 0o700 });
  await chmod(env.resumeStorageDir, 0o700);
  const file = await open(filePath, 'wx', 0o600);
  try {
    await file.writeFile(buffer);
    await file.close();
  } catch (error) {
    await file.close().catch(() => {});
    await unlink(filePath).catch((cleanupError) => {
      if (cleanupError.code !== 'ENOENT') throw cleanupError;
    });
    throw error;
  }
  return storageKey;
}

export async function removeResume(storageKey) {
  const filePath = getResumePath(storageKey);
  try {
    await unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

export function resolveResumePath(storageKey) {
  return getResumePath(storageKey);
}
