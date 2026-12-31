const multer = require("multer");
const { MAX_CHAT_IMAGE_BYTES } = require("../storage/chat-image.storage");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    // The multipart parser reports a limit error when a file reaches its limit.
    fileSize: MAX_CHAT_IMAGE_BYTES + 1,
    files: 1,
    fields: 2,
    parts: 4,
    fieldSize: 20000,
  },
}).single("image");

function uploadChatImage(req, res, next) {
  if (!req.is("multipart/form-data")) {
    return next(Object.assign(new Error('Upload an image in the "image" form field.'), {
      statusCode: 415,
      code: "CHAT_IMAGE_MULTIPART_REQUIRED",
    }));
  }

  upload(req, res, (error) => {
    if (!error) return next();

    if (error.code === "LIMIT_FILE_SIZE") {
      return next(Object.assign(new Error("Chat images must be 5 MB or smaller."), {
        statusCode: 413,
        code: "CHAT_IMAGE_TOO_LARGE",
      }));
    }

    return next(Object.assign(new Error('Send one image in the "image" form field with a message ID and optional caption.'), {
      statusCode: 400,
      code: "CHAT_IMAGE_UPLOAD_INVALID",
    }));
  });
}

module.exports = uploadChatImage;
