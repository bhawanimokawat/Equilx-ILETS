
import api from "../../api/axiosInstance";

const BASE_URL = "/cms";

// ==========================================
// BOOKS
// ==========================================

const createBook = async (data) => {
  const response = await api.post(`${BASE_URL}/books`, data);
  return response.data;
};

const getBooks = async (params = {}) => {
  const response = await api.get(`${BASE_URL}/books`, { params });
  return response.data;
};

const getBookById = async (bookId) => {
  const response = await api.get(`${BASE_URL}/books/${bookId}`);
  return response.data;
};

const updateBook = async (bookId, data) => {
  const response = await api.patch(`${BASE_URL}/books/${bookId}`, data);
  return response.data;
};

// ==========================================
// TESTS
// ==========================================

const createTest = async (bookId, data) => {
  const response = await api.post(`${BASE_URL}/books/${bookId}/tests`, data);
  return response.data;
};

const getTests = async (bookId, params = {}) => {
  const response = await api.get(`${BASE_URL}/books/${bookId}/tests`, {
    params,
  });
  return response.data;
};

const getTestById = async (testId) => {
  const response = await api.get(`${BASE_URL}/tests/${testId}`);
  return response.data;
};

const updateTest = async (testId, data) => {
  const response = await api.patch(`${BASE_URL}/tests/${testId}`, data);
  return response.data;
};

const archiveTest = async (testId) => {
  const response = await api.patch(`${BASE_URL}/tests/${testId}/archive`);
  return response.data;
};

// ==========================================
// TEST VERSIONS
// ==========================================


const duplicateTestVersion = async (versionId, data) => {

  const response = await api.post(
    BASE_URL + "/test-versions/" +
    versionId + "/duplicate",

    data,

    { timeout: 75000 }
  );

  return response.data;
};

const createTestVersion = async (testId) => {

  const response = await api.post(`${BASE_URL}/tests/${testId}/versions`);
  return response.data;
};

const getTestVersionById = async (versionId) => {
  const response = await api.get(`${BASE_URL}/test-versions/${versionId}`);
  return response.data;
};

const updateTestVersion = async (versionId, data) => {
  const response = await api.patch(
    `${BASE_URL}/test-versions/${versionId}`,
    data
  );
  return response.data;
};

const deleteTestVersion = async (versionId) => {
  const response = await api.delete(`${BASE_URL}/test-versions/${versionId}`);
  return response.data;
};

const getModulesByVersion = async (versionId) => {
  const response = await api.get(
    `${BASE_URL}/test-versions/${versionId}/modules`
  );
  return response.data;
};

const validateTestVersion = async (versionId) => {
  const response = await api.post(
    `${BASE_URL}/test-versions/${versionId}/validate`
  );
  return response.data;
};

const publishTestVersion = async (versionId) => {
  const response = await api.post(
    `${BASE_URL}/test-versions/${versionId}/publish`
  );
  return response.data;
};

// ==========================================
// TEST MODULES
// ==========================================

const createTestModule = async (data) => {
  const response = await api.post(`${BASE_URL}/test-modules`, data);
  return response.data;
};

const getTestModuleById = async (moduleId) => {
  const response = await api.get(`${BASE_URL}/test-modules/${moduleId}`);
  return response.data;
};

const updateTestModule = async (moduleId, data) => {
  const response = await api.patch(
    `${BASE_URL}/test-modules/${moduleId}`,
    data
  );
  return response.data;
};

const getPartsByModule = async (moduleId) => {
  const response = await api.get(
    `${BASE_URL}/test-modules/${moduleId}/parts`
  );
  return response.data;
};

const deleteTestModule = async (moduleId) => {
  const response = await api.delete(`${BASE_URL}/test-modules/${moduleId}`);
  return response.data;
};

// ==========================================
// TEST PARTS
// ==========================================

const createTestPart = async (data) => {
  const response = await api.post(`${BASE_URL}/test-parts`, data);
  return response.data;
};

const getTestPartById = async (partId) => {
  const response = await api.get(`${BASE_URL}/test-parts/${partId}`);
  return response.data;
};

const updateTestPart = async (partId, data) => {
  const response = await api.patch(`${BASE_URL}/test-parts/${partId}`, data);
  return response.data;
};

const getGroupsByPart = async (partId) => {
  const response = await api.get(
    `${BASE_URL}/test-parts/${partId}/groups`
  );
  return response.data;
};

const getQuestionsByPart = async (partId) => {
  const response = await api.get(
    `${BASE_URL}/test-parts/${partId}/questions`
  );
  return response.data;
};

const deleteTestPart = async (partId) => {
  const response = await api.delete(`${BASE_URL}/test-parts/${partId}`);
  return response.data;
};

// ==========================================
// QUESTION GROUPS
// ==========================================

const createQuestionGroup = async (data) => {
  const response = await api.post(`${BASE_URL}/question-groups`, data);
  return response.data;
};

const getQuestionGroupById = async (groupId) => {
  const response = await api.get(`${BASE_URL}/question-groups/${groupId}`);
  return response.data;
};

const updateQuestionGroup = async (groupId, data) => {
  const response = await api.patch(
    `${BASE_URL}/question-groups/${groupId}`,
    data
  );
  return response.data;
};

const deleteQuestionGroup = async (groupId) => {
  const response = await api.delete(
    `${BASE_URL}/question-groups/${groupId}`
  );
  return response.data;
};

// ==========================================
// QUESTIONS
// ==========================================

const createQuestion = async (data) => {
  const response = await api.post(`${BASE_URL}/questions`, data);
  return response.data;
};

const getQuestionById = async (questionId) => {
  const response = await api.get(`${BASE_URL}/questions/${questionId}`);
  return response.data;
};

const updateQuestion = async (questionId, data) => {
  const response = await api.patch(
    `${BASE_URL}/questions/${questionId}`,
    data
  );
  return response.data;
};

const deleteQuestion = async (questionId) => {
  const response = await api.delete(`${BASE_URL}/questions/${questionId}`);
  return response.data;
};

// ==========================================
// ANSWER KEYS
// ==========================================

const createAnswerKey = async (data) => {
  const response = await api.post(`${BASE_URL}/answer-keys`, data);
  return response.data;
};

const getAnswerKeyById = async (answerKeyId) => {
  const response = await api.get(`${BASE_URL}/answer-keys/${answerKeyId}`);
  return response.data;
};

const getAnswerKeyByQuestion = async (questionId) => {
  const response = await api.get(
    `${BASE_URL}/questions/${questionId}/answer-key`
  );
  return response.data;
};

const updateAnswerKey = async (answerKeyId, data) => {
  const response = await api.patch(
    `${BASE_URL}/answer-keys/${answerKeyId}`,
    data
  );
  return response.data;
};

const deleteAnswerKeyByQuestion = async (questionId) => {
  const response = await api.delete(
    `${BASE_URL}/questions/${questionId}/answer-key`
  );
  return response.data;
};

// ==========================================
// BAND CONVERSIONS
// ==========================================

const createBandConversion = async (data) => {
  const response = await api.post(`${BASE_URL}/band-conversions`, data);
  return response.data;
};

const getBandConversionById = async (conversionId) => {
  const response = await api.get(
    `${BASE_URL}/band-conversions/${conversionId}`
  );
  return response.data;
};

const getBandConversionsByVersion = async (versionId) => {
  const response = await api.get(
    `${BASE_URL}/test-versions/${versionId}/band-conversions`
  );
  return response.data;
};

const deleteBandConversion = async (conversionId) => {
  const response = await api.delete(
    `${BASE_URL}/band-conversions/${conversionId}`
  );
  return response.data;
};

// ==========================================
// BULK IMPORT
// ==========================================

const bulkImportTest = async (data) => {
  const response = await api.post(`${BASE_URL}/bulk-import`, data);
  return response.data;
};

// ==========================================
// LISTENING AUDIO
// ==========================================


const listMedia = async params =>
  (await api.get(
    BASE_URL + "/media-library",
    { params }
  )).data.data;

const getMediaFile = async id =>
  (await api.get(
    BASE_URL + "/media-library/" + id + "/file",
    {
      responseType: "blob",
      timeout: 60000
    }
  )).data;

const uploadLibraryAudio = async file => {

  const data = new FormData();

  data.append("file", file);

  return (await api.post(
    BASE_URL + "/media-library/audio",
    data,
    {
      headers: { "Content-Type": false },
      timeout: 60000
    }
  )).data.data;
};

const uploadLibraryImage = async (name, dataUrl) =>
  (await api.post(
    BASE_URL + "/media-library/image",
    { name, dataUrl }
  )).data.data;

const deleteMedia = async id =>
  (await api.delete(
    BASE_URL + "/media-library/" + id
  )).data.data;

const attachLibraryAudio = async (id, partId) =>
  (await api.post(
    BASE_URL + "/media-library/" + id + "/attach-audio/" + partId,
    {},
    { timeout: 60000 }
  )).data.data;

const savePartAudioToLibrary = async (partId, name) =>
  (await api.post(
    BASE_URL + "/media-library/from-part/" + partId,
    { name },
    { timeout: 60000 }
  )).data.data;

const uploadPartAudio = async (partId, file) => {
  const formData = new FormData();
  formData.append("file", file);

  const response = await api.post(
    `${BASE_URL}/test-parts/${partId}/audio`,
    formData,
    {
      headers: {
        "Content-Type": false,
      },
    }
  );

  return response.data;
};

const getPartAudio = async (partId) => {
  const response = await api.get(
    `${BASE_URL}/test-parts/${partId}/audio`,
    {
      responseType: "blob",
    }
  );

  return response.data;
};

const deletePartAudio = async (partId) => {
  const response = await api.delete(
    `${BASE_URL}/test-parts/${partId}/audio`
  );

  return response.data;
};

// ==========================================
// CAMBRIDGE CONTENT DASHBOARD
// ==========================================

const CMS_PAGE_LIMIT = 100;

// Validate successful backend responses.

const readOverviewData = (response, label) => {
  if (
    response?.success !== true ||
    !response?.data
  ) {
    throw new Error(
      response?.message ||
      `Unable to load ${label}.`
    );
  }

  return response.data;
};

// Fetch all records using backend pagination.

const fetchAllOverviewPages = async (
  fetchPage,
  label
) => {
  const records = new Map();

  let page = 1;
  let expectedTotal = null;
  let totalPages = 1;

  do {
    const response = await fetchPage({
      page,
      limit: CMS_PAGE_LIMIT,
    });

    const data = readOverviewData(
      response,
      label
    );

    const pagination = data.pagination;

    if (
      !Array.isArray(data.items) ||
      !pagination ||
      pagination.page !== page ||
      !Number.isSafeInteger(
        pagination.total
      ) ||
      pagination.total < 0 ||
      !Number.isSafeInteger(
        pagination.totalPages
      ) ||
      pagination.totalPages < 0
    ) {
      throw new Error(
        `Invalid ${label} pagination response.`
      );
    }

    if (expectedTotal === null) {
      expectedTotal = pagination.total;
      totalPages = pagination.totalPages;
    } else if (
      expectedTotal !== pagination.total ||
      totalPages !== pagination.totalPages
    ) {
      throw new Error(
        `${label} changed while loading. Please refresh the dashboard.`
      );
    }

    for (const item of data.items) {
      if (
        typeof item?.id !== "string" ||
        !item.id
      ) {
        throw new Error(
          `Invalid record received for ${label}.`
        );
      }

      records.set(item.id, item);
    }

    page += 1;
  } while (page <= totalPages);

  if (records.size !== expectedTotal) {
    throw new Error(
      `Incomplete ${label} data received. Please refresh.`
    );
  }

  return Array.from(records.values());
};

// Process requests in small batches.
// Avoid sending hundreds of requests together.

const processOverviewBatches = async (
  items,
  callback,
  batchSize = 4
) => {
  for (
    let index = 0;
    index < items.length;
    index += batchSize
  ) {
    const batch = items.slice(
      index,
      index + batchSize
    );

    await Promise.all(
      batch.map(callback)
    );
  }
};

// Collect unique questions from direct
// questions and question groups.

const collectOverviewQuestionIds = (
  version,
  questionIds
) => {
  if (!Array.isArray(version?.modules)) {
    throw new Error(
      "Invalid test version modules."
    );
  }

  const addQuestions = (questions) => {
    if (!Array.isArray(questions)) {
      throw new Error(
        "Invalid question collection."
      );
    }

    for (const question of questions) {
      if (
        typeof question?.id !== "string" ||
        !question.id
      ) {
        throw new Error(
          "Invalid question ID received."
        );
      }

      questionIds.add(question.id);
    }
  };

  for (const module of version.modules) {
    if (!Array.isArray(module.parts)) {
      throw new Error(
        "Invalid test module parts."
      );
    }

    for (const part of module.parts) {
      addQuestions(part.questions);

      if (!Array.isArray(part.groups)) {
        throw new Error(
          "Invalid question groups."
        );
      }

      for (const group of part.groups) {
        addQuestions(group.questions);
      }
    }
  }
};

// ==========================================
// GET REAL CONTENT OVERVIEW
// ==========================================

const getContentOverview = async () => {
  // STEP 1 — Fetch all books.

  const books = await fetchAllOverviewPages(
    (params) => getBooks(params),
    "books"
  );

  // STEP 2 — Fetch all tests from every book.

  const testsById = new Map();

  await processOverviewBatches(
    books,
    async (book) => {
      const tests =
        await fetchAllOverviewPages(
          (params) =>
            getTests(book.id, params),
          `tests for ${book.title || book.id}`
        );

      for (const test of tests) {
        testsById.set(test.id, test);
      }
    }
  );

  const tests = Array.from(
    testsById.values()
  );

  // STEP 3 — Fetch all test versions.

  const versionsById = new Map();

  await processOverviewBatches(
    tests,
    async (test) => {
      const response =
        await getTestById(test.id);

      const data = readOverviewData(
        response,
        "test details"
      );

      const testDetails = data.test;

      if (
        testDetails?.id !== test.id ||
        !Array.isArray(
          testDetails.versions
        )
      ) {
        throw new Error(
          "Invalid test details response."
        );
      }

      if (
        Number.isSafeInteger(
          test._count?.versions
        ) &&
        testDetails.versions.length !==
          test._count.versions
      ) {
        throw new Error(
          "Test versions changed while loading. Please refresh."
        );
      }

      for (
        const version of testDetails.versions
      ) {
        if (
          typeof version?.id !== "string" ||
          !version.id
        ) {
          throw new Error(
            "Invalid test version ID."
          );
        }

        versionsById.set(
          version.id,
          version
        );
      }
    }
  );

  const versions = Array.from(
    versionsById.values()
  );

  // STEP 4 — Fetch and count unique questions.

  const questionIds = new Set();

  await processOverviewBatches(
    versions,
    async (version) => {
      const response =
        await getTestVersionById(
          version.id
        );

      const versionDetails =
        readOverviewData(
          response,
          "test version details"
        );

      if (
        versionDetails.id !== version.id
      ) {
        throw new Error(
          "Invalid test version response."
        );
      }

      collectOverviewQuestionIds(
        versionDetails,
        questionIds
      );
    }
  );

  // STEP 5 — Return actual dashboard counts.

  return {
    totalBooks: books.length,

    totalTests: tests.length,

    totalVersions: versions.length,

    totalQuestions: questionIds.size,

    fetchedAt: new Date().toISOString(),
  };
};

// ==========================================
// CMS SERVICE EXPORTS
// ==========================================

const cmsService = {
  // Dashboard
  getContentOverview,

  getRecentActivity: async (signal) => {
    const response = await api.get(
      BASE_URL + "/recent-activity",
      { signal }
    );

    return response.data.data;
  },

  // Books
  createBook,
  getBooks,
  getBookById,
  updateBook,

  // Tests
  createTest,
  getTests,
  getTestById,
  updateTest,
  archiveTest,

  // Versions
  createTestVersion,
  duplicateTestVersion,
  getTestVersionById,
  updateTestVersion,
  deleteTestVersion,
  getModulesByVersion,
  validateTestVersion,

  getValidationPreview: async (versionId) => {

    const response=await api.get(
      BASE_URL+"/test-versions/"+versionId+"/validation-preview"
    );

    return response.data;
  },
  publishTestVersion,

  // Modules
  createTestModule,
  getTestModuleById,
  updateTestModule,
  getPartsByModule,
  deleteTestModule,

  // Parts
  createTestPart,
  getTestPartById,
  updateTestPart,
  getGroupsByPart,
  getQuestionsByPart,
  deleteTestPart,

  // Groups
  createQuestionGroup,
  getQuestionGroupById,
  updateQuestionGroup,
  deleteQuestionGroup,

  // Questions
  createQuestion,
  getQuestionById,
  updateQuestion,
  deleteQuestion,

  // Answer keys
  createAnswerKey,
  getAnswerKeyById,
  getAnswerKeyByQuestion,
  updateAnswerKey,
  deleteAnswerKeyByQuestion,

  // Band conversions
  createBandConversion,
  getBandConversionById,
  getBandConversionsByVersion,
  deleteBandConversion,

  // Bulk import
  bulkImportTest,

  // Audio
  listMedia,
  getMediaFile,
  uploadLibraryAudio,
  uploadLibraryImage,
  deleteMedia,
  attachLibraryAudio,
  savePartAudioToLibrary,
  uploadPartAudio,
  getPartAudio,
  deletePartAudio,
};

export default cmsService;
