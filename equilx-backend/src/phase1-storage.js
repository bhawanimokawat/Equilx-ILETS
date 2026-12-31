const fs = require("node:fs/promises");
const path = require("node:path");
const { prisma: db } = require("./config/database");

const root = (env, def) =>
  path.resolve(
    process.env[env] ||
    path.join(process.cwd(), "private-storage", def)
  );

const specs = {
  speaking: {
    root: root(
      "RECORDING_STORAGE_DIR",
      "speaking-recordings"
    ),
    dir: "speaking",
    ext: "webm|mp3|m4a|wav|ogg|aac|flac"
  },

  cms: {
    root: root("CMS_AUDIO_STORAGE_DIR", ""),
    dir: "cms-audio",
    ext: "webm|mp3|m4a|wav|ogg|aac|flac"
  },

  material: {
    root: root(
      "STUDY_MATERIAL_STORAGE_DIR",
      "study-material-pdfs"
    ),
    dir: "materials",
    ext: "pdf"
  },

  logo: {
    root: root(
      "INSTITUTE_LOGO_STORAGE_DIR",
      "institute-logos"
    ),
    dir: "logos",
    ext: "jpg|png|webp"
  }
};

function valid(s, key) {
  return (
    typeof key === "string" &&
    new RegExp(
      "^" +
      s.dir +
      "/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\\.(" +
      s.ext +
      ")$",
      "i"
    ).test(key)
  );
}

async function holds(tx) {
  await tx.$executeRaw`
    LOCK TABLE "RetentionHold" IN SHARE MODE
  `;

  if (
    await tx.retentionHold.count({
      where: {
        isActive: true,
        OR: [
          { expiresAt: null },
          { expiresAt: { gt: new Date() } }
        ]
      }
    })
  ) {
    throw Error("RETENTION_HOLD");
  }
}

async function referenced(tx, key) {
  return (
    await tx.speakingRecording.count({
      where: {
        storageKey: key,
        deletedAt: null
      }
    })
  ) + (
    await tx.retentionAudioFile.count({
      where: { storageKey: key }
    })
  ) + (
    await tx.testPart.count({
      where: { audioAssetKey: key }
    })
  ) + (
    await tx.studyMaterial.count({
      where: { fileKey: key }
    })
  ) + (
    await tx.institute.count({
      where: { logoUrl: key }
    })
  ) + (
    await tx.messageAttachment.count({
      where: { storageKey: key }
    })
  );
}

async function safeDir(s) {
  const dir = path.join(s.root, s.dir);

  try {
    const rootStat = await fs.lstat(s.root);
    const dirStat = await fs.lstat(dir);

    if (
      !rootStat.isDirectory() ||
      rootStat.isSymbolicLink() ||
      !dirStat.isDirectory() ||
      dirStat.isSymbolicLink()
    ) {
      throw Error("UNSAFE_STORAGE_DIRECTORY");
    }

    const norm = x =>
      process.platform === "win32"
        ? path.resolve(x).toLowerCase()
        : path.resolve(x);

    if (norm(await fs.realpath(dir)) !== norm(dir)) {
      throw Error("UNSAFE_STORAGE_DIRECTORY");
    }

    return dir;

  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

async function remove(kind, key, { oldOnly = false } = {}) {
  const s = specs[kind];

  if (!s || !valid(s, key)) {
    throw Error("UNMANAGED_STORAGE_KEY");
  }

  return db.$transaction(async tx => {

    await holds(tx);

    if (await referenced(tx, key)) {
      return "REFERENCED";
    }

    const dir = await safeDir(s);

    if (!dir) return "MISSING";

    const f = path.join(dir, path.basename(key));

    let stat;

    try {
      stat = await fs.lstat(f);
    } catch (error) {
      if (error.code === "ENOENT") return "MISSING";
      throw error;
    }

    if (!stat.isFile() || stat.isSymbolicLink()) {
      throw Error("UNSAFE_STORAGE_FILE");
    }

    if (
      oldOnly &&
      stat.mtimeMs > Date.now() - 90 * 86400000
    ) {
      return "RECENT";
    }

    await fs.unlink(f);

    return "DELETED";

  }, {
    timeout: 30000
  });
}

async function orphans() {
  const result = {
    scanned: 0,
    deleted: 0,
    skipped: 0,
    errors: 0
  };

  for (const [kind, s] of Object.entries(specs)) {
    const dir = await safeDir(s);

    if (!dir) continue;

    for (const name of await fs.readdir(dir)) {
      const key = s.dir + "/" + name;

      if (!valid(s, key)) continue;

      result.scanned++;

      try {
        const status = await remove(
          kind,
          key,
          { oldOnly: true }
        );

        if (status === "DELETED") {
          result.deleted++;
        } else {
          result.skipped++;
        }

      } catch (error) {
        result.errors++;

        console.error(
          "[ORPHAN]",
          kind,
          error.code || error.message
        );
      }
    }
  }

  return result;
}

module.exports = {
  remove,
  orphans,
  holds
};
