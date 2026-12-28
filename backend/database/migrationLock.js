import { open, unlink } from 'node:fs/promises';

export async function acquireFileLock(lockPath) {
  let handle;
  try {
    handle = await open(lockPath, 'wx', 0o600);
  } catch (error) {
    if (error.code === 'EEXIST') {
      throw new Error(`Migration lock already exists at ${lockPath}; verify no migration is running before removing a stale lock.`);
    }
    throw error;
  }

  try {
    await handle.writeFile(`${process.pid}\n`);
  } catch (error) {
    await handle.close();
    await unlink(lockPath);
    throw error;
  }

  return async () => {
    await handle.close();
    await unlink(lockPath);
  };
}
