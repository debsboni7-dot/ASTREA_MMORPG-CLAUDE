import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Small single-process development persistence adapter.
 * For production clusters, replace this adapter with a transactional database.
 */
export function createJsonCharacterProfilePersistence({ filePath } = {}) {
  if (typeof filePath !== "string" || !filePath.trim()) {
    throw new TypeError("An absolute character profile filePath is required");
  }
  if (!path.isAbsolute(filePath)) {
    throw new TypeError("Character profile filePath must be absolute");
  }
  const target = path.resolve(filePath);

  return Object.freeze({
    async load() {
      try {
        const raw = await readFile(target, "utf8");
        return JSON.parse(raw);
      } catch (error) {
        if (error && error.code === "ENOENT") return null;
        if (error instanceof SyntaxError) {
          throw new Error("Character profile persistence file contains invalid JSON", { cause: error });
        }
        throw error;
      }
    },

    async save(snapshot) {
      const directory = path.dirname(target);
      const temporary = path.join(directory, `.${path.basename(target)}.${randomUUID()}.tmp`);
      await mkdir(directory, { recursive: true, mode: 0o700 });
      try {
        await writeFile(temporary, JSON.stringify(snapshot), { encoding: "utf8", mode: 0o600, flag: "wx" });
        await rename(temporary, target);
      } catch (error) {
        await unlink(temporary).catch(() => {});
        throw error;
      }
    }
  });
}
