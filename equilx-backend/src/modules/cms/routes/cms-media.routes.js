
const express = require("express");
const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { z } = require("zod");

const {
  uploadCmsAudio
} = require("../middleware/audio-upload.middleware");

const {
  MAX_FILE_SIZE,
  ALLOWED_AUDIO_TYPES,
  normalizeMimeType
} = require("../storage/audio.storage");

const {
  uploadAudioToTestPart,
  getAudioFromTestPart
} = require("../services/cms-audio.service");

const router = express.Router();

const root = path.join(
  path.resolve(
    process.env.CMS_AUDIO_STORAGE_DIR ||
    path.join(process.cwd(), "private-storage")
  ),
  "cms-media-library"
);

const validId = z.string().uuid();

const fail = (status, message) =>
  Object.assign(new Error(message), {
    mediaStatus: status
  });

const handle = fn => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (error) {
    if (error.mediaStatus) {
      return res.status(error.mediaStatus).json({
        success: false,
        message: error.message
      });
    }

    if (error.code === "ENOENT") {
      return res.status(404).json({
        success: false,
        message: "Media file not found."
      });
    }

    next(error);
  }
};

function directory(id) {
  if (!validId.safeParse(id).success) {
    throw fail(400, "Invalid media ID.");
  }

  return path.join(root, id);
}

function ok(res, data, status = 200) {
  return res.status(status).json({
    success: true,
    data
  });
}

async function metadata(id) {
  return JSON.parse(
    await fs.readFile(
      path.join(directory(id), "meta.json"),
      "utf8"
    )
  );
}

async function save(type, name, mime, bytes) {

  if (
    !Buffer.isBuffer(bytes) ||
    !bytes.length ||
    bytes.length > MAX_FILE_SIZE
  ) {
    throw fail(400, "Invalid media size.");
  }

  const id = randomUUID();

  const meta = {
    id,
    type,
    name:
      String(name || "Untitled")
        .trim()
        .slice(0, 180) || "Untitled",
    mime,
    size: bytes.length,
    createdAt: new Date().toISOString()
  };

  await fs.mkdir(root, {
    recursive: true,
    mode: 0o700
  });

  const temp = await fs.mkdtemp(
    path.join(root, ".upload-")
  );

  try {

    await fs.writeFile(
      path.join(temp, "content"),
      bytes,
      { mode: 0o600 }
    );

    await fs.writeFile(
      path.join(temp, "meta.json"),
      JSON.stringify(meta),
      { mode: 0o600 }
    );

    await fs.rename(temp, directory(id));

  } catch (error) {

    await fs.rm(temp, {
      recursive: true,
      force: true
    }).catch(() => {});

    throw error;
  }

  return meta;
}

// ==========================================
// LIST AND SEARCH MEDIA
// ==========================================

router.get("/media-library", handle(async (req, res) => {

  const query = z.object({
    type: z.enum(["audio", "image"]).optional(),
    search: z.string().max(180).optional(),
    page: z.coerce.number().int().min(1).max(100000).default(1)
  }).safeParse(req.query);

  if (!query.success) {
    throw fail(400, "Invalid media query.");
  }

  const {
    type,
    search = "",
    page
  } = query.data;

  const ids = await fs.readdir(root).catch(error => {
    if (error.code === "ENOENT") return [];
    throw error;
  });

  const rows = [];

  for (const id of ids) {

    if (!validId.safeParse(id).success) continue;

    const item = await metadata(id).catch(error => {
      if (error.code === "ENOENT") return null;
      throw error;
    });

    if (
      item &&
      (!type || item.type === type) &&
      item.name.toLowerCase().includes(search.toLowerCase())
    ) {
      rows.push(item);
    }
  }

  rows.sort(
    (a, b) =>
      b.createdAt.localeCompare(a.createdAt) ||
      a.id.localeCompare(b.id)
  );

  res.setHeader("Cache-Control", "private, no-store");

  ok(res, {
    items: rows.slice((page - 1) * 20, page * 20),
    total: rows.length,
    page,
    pageSize: 20
  });
}));

// ==========================================
// UPLOAD AUDIO
// ==========================================

router.post(
  "/media-library/audio",
  uploadCmsAudio.single("file"),
  handle(async (req, res) => {

    const file = req.file;

    const mime = normalizeMimeType(file?.mimetype);

    if (!file || !ALLOWED_AUDIO_TYPES[mime]) {
      throw fail(400, "Select a supported audio file.");
    }

    ok(
      res,
      await save(
        "audio",
        file.originalname,
        mime,
        file.buffer
      ),
      201
    );
  })
);

// ==========================================
// UPLOAD IMAGE
// ==========================================

router.post("/media-library/image", handle(async (req, res) => {

  const body = z.object({
    name: z.string().trim().min(1).max(180),
    dataUrl: z.string().max(75000)
  }).strict().safeParse(req.body);

  if (!body.success) {
    throw fail(400, "Invalid image.");
  }

  const match =
    /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/
      .exec(body.data.dataUrl);

  if (!match) {
    throw fail(400, "Use PNG, JPEG or WebP.");
  }

  const mime = match[1];
  const bytes = Buffer.from(match[2], "base64");

  const valid =
    mime === "image/png"
      ? bytes.subarray(0, 8).equals(
          Buffer.from("89504e470d0a1a0a", "hex")
        )
      : mime === "image/jpeg"
        ? bytes.subarray(0, 3).equals(
            Buffer.from("ffd8ff", "hex")
          )
        : bytes.toString("ascii", 0, 4) === "RIFF" &&
          bytes.toString("ascii", 8, 12) === "WEBP";

  if (!valid) {
    throw fail(400, "Invalid image format.");
  }

  ok(
    res,
    await save(
      "image",
      body.data.name,
      mime,
      bytes
    ),
    201
  );
}));

// ==========================================
// PREVIEW MEDIA
// ==========================================

router.get("/media-library/:id/file", handle(async (req, res) => {

  const meta = await metadata(req.params.id);

  const bytes = await fs.readFile(
    path.join(directory(meta.id), "content")
  );

  res.set({
    "Content-Type": meta.mime,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": "inline"
  });

  res.send(bytes);
}));

// ==========================================
// ATTACH AUDIO TO DRAFT TEST PART
// ==========================================

router.post(
  "/media-library/:id/attach-audio/:partId",
  handle(async (req, res) => {

    if (!validId.safeParse(req.params.partId).success) {
      throw fail(400, "Invalid test part.");
    }

    const meta = await metadata(req.params.id);

    if (meta.type !== "audio") {
      throw fail(400, "Select an audio recording.");
    }

    const buffer = await fs.readFile(
      path.join(directory(meta.id), "content")
    );

    const result = await uploadAudioToTestPart({
      partId: req.params.partId,
      file: {
        buffer,
        mimetype: meta.mime
      }
    });

    ok(res, result, 201);
  })
);

// ==========================================
// SAVE EXISTING PART AUDIO TO LIBRARY
// ==========================================

router.post(
  "/media-library/from-part/:partId",
  handle(async (req, res) => {

    if (!validId.safeParse(req.params.partId).success) {
      throw fail(400, "Invalid test part.");
    }

    const name = z.string()
      .trim()
      .min(1)
      .max(180)
      .safeParse(req.body?.name);

    if (!name.success) {
      throw fail(400, "Enter a valid recording name.");
    }

    const result = await getAudioFromTestPart(
      req.params.partId
    );

    const chunks = [];
    let count = 0;

    for await (const chunk of result.stream) {

      count += chunk.length;

      if (count > MAX_FILE_SIZE) {
        throw fail(400, "Audio too large.");
      }

      chunks.push(chunk);
    }

    const ext = result.storageKey.split(".").pop();

    const mime = Object.keys(ALLOWED_AUDIO_TYPES)
      .find(key => ALLOWED_AUDIO_TYPES[key] === ext);

    if (!mime) {
      throw fail(400, "Unsupported audio.");
    }

    ok(
      res,
      await save(
        "audio",
        name.data,
        mime,
        Buffer.concat(chunks)
      ),
      201
    );
  })
);

// ==========================================
// DELETE LIBRARY COPY
// ==========================================

router.delete(
  "/media-library/:id",
  handle(async (req, res) => {

    const dir = directory(req.params.id);

    const tomb = path.join(
      root,
      ".deleted-" + randomUUID()
    );

    await fs.rename(dir, tomb);

    await fs.rm(tomb, {
      recursive: true,
      force: true
    });

    ok(res, {
      deleted: true
    });
  })
);

module.exports = router;
