const DATABASE_NAME = "equilx-speaking-audio-drafts";
const STORE_NAME = "drafts";
const DATABASE_VERSION = 1;

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("Browser audio storage is unavailable."));
      return;
    }
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open audio storage."));
  });
}

const makeKey = (attemptId, questionId) => `${attemptId}:${questionId}`;

async function saveSpeakingAudioDraft(attemptId, questionId, files) {
  const database = await openDatabase();
  try {
    await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);
      if (!files.length) store.delete(makeKey(attemptId, questionId));
      else store.put({ id: makeKey(attemptId, questionId), files, updatedAt: Date.now() });
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error || new Error("Could not save audio draft."));
      transaction.onabort = () => reject(transaction.error || new Error("Audio draft save was cancelled."));
    });
  } finally {
    database.close();
  }
}

async function getSpeakingAudioDraft(attemptId, questionId) {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction(STORE_NAME, "readonly")
        .objectStore(STORE_NAME).get(makeKey(attemptId, questionId));
      request.onsuccess = () => resolve(Array.isArray(request.result?.files) ? request.result.files : []);
      request.onerror = () => reject(request.error || new Error("Could not load audio draft."));
    });
  } finally {
    database.close();
  }
}

export { saveSpeakingAudioDraft, getSpeakingAudioDraft };
