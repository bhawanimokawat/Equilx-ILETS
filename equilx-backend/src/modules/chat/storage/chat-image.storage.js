const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const MAX_CHAT_IMAGE_BYTES = 5 * 1024 * 1024;
const CHAT_IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};
const PNG_SIGNATURE = Buffer.from("89504e470d0a1a0a", "hex");
const PNG_END = Buffer.from("0000000049454e44ae426082", "hex");

function createImageError(message, statusCode, code) {
  return Object.assign(new Error(message), { statusCode, code });
}

function detectMimeType(bytes) {
  if (
    bytes.length >= 4 &&
    bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff &&
    bytes[bytes.length - 2] === 0xff && bytes[bytes.length - 1] === 0xd9
  ) {
    return "image/jpeg";
  }

  if (
    bytes.length >= 45 &&
    bytes.subarray(0, 8).equals(PNG_SIGNATURE) &&
    bytes.readUInt32BE(8) === 13 &&
    bytes.toString("latin1", 12, 16) === "IHDR" &&
    bytes.subarray(-12).equals(PNG_END)
  ) {
    return "image/png";
  }

  if (
    bytes.length >= 20 &&
    bytes.toString("latin1", 0, 4) === "RIFF" &&
    bytes.readUInt32LE(4) + 8 === bytes.length &&
    bytes.toString("latin1", 8, 12) === "WEBP" &&
    ["VP8 ", "VP8L", "VP8X"].includes(bytes.toString("latin1", 12, 16))
  ) {
    return "image/webp";
  }

  if (
    bytes.length >= 14 &&
    ["GIF87a", "GIF89a"].includes(bytes.toString("latin1", 0, 6)) &&
    bytes.at(-1) === 0x3b
  ) {
    return "image/gif";
  }

  return null;
}

function validateChatImage(file) {
  if (!Buffer.isBuffer(file?.buffer) || file.buffer.length === 0) {
    throw createImageError("Choose an image to send.", 400, "CHAT_IMAGE_REQUIRED");
  }

  if (file.buffer.length > MAX_CHAT_IMAGE_BYTES) {
    throw createImageError("Chat images must be 5 MB or smaller.", 413, "CHAT_IMAGE_TOO_LARGE");
  }

  const mimeType = detectMimeType(file.buffer);
  const declaredMimeType = String(file.mimetype ?? "").toLowerCase();
  const isUnspecifiedType = !declaredMimeType || declaredMimeType === "application/octet-stream";
  if (!mimeType || (!isUnspecifiedType && declaredMimeType !== mimeType)) {
    throw createImageError(
      "Use a valid JPEG, PNG, WebP or GIF image.",
      415,
      "CHAT_IMAGE_TYPE_UNSUPPORTED"
    );
  }

  return mimeType;
}

function resolveChatImagePath(storageKey) {
  if (typeof storageKey !== "string" || !/^[a-f0-9-]{36}\.(jpg|png|webp|gif)$/i.test(storageKey)) {
    throw createImageError("Chat image not found.", 404, "CHAT_IMAGE_NOT_FOUND");
  }

  return path.resolve(
    process.env.CHAT_IMAGE_STORAGE_DIR || path.join(process.cwd(), "private-storage", "chat-images"),
    storageKey
  );
}

async function saveChatImage(file) {
  const mimeType = validateChatImage(file);
  const extension = CHAT_IMAGE_TYPES[mimeType];
  const storageKey = `${randomUUID()}.${extension}`;
  const filePath = resolveChatImagePath(storageKey);
  const originalName = String(file.originalname ?? "")
    .split(/[/\\]/).pop().replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 200) || `image.${extension}`;

  await fs.mkdir(path.dirname(filePath), { recursive: true, mode: 0o700 });
  const handle = await fs.open(filePath, "wx", 0o600);
  try {
    try {
      await handle.writeFile(file.buffer);
    } finally {
      await handle.close();
    }
  } catch (error) {
    await removeChatImage(storageKey).catch(() => {});
    throw error;
  }

  return { storageKey, originalName, mimeType, sizeBytes: BigInt(file.buffer.length) };
}

async function removeChatImage(storageKey) {
  try {
    await fs.unlink(resolveChatImagePath(storageKey));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

module.exports = {
  MAX_CHAT_IMAGE_BYTES,
  CHAT_IMAGE_TYPES,
  validateChatImage,
  resolveChatImagePath,
  saveChatImage,
  removeChatImage,
};
