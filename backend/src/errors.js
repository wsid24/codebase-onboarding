// One error type for everything the user should see as a clear message.
// `code` is for the program, `message` is for the person.

const HTTP_STATUS = {
  BAD_REQUEST: 400,
  INVALID_URL: 400,
  REPO_NOT_FOUND_OR_PRIVATE: 404,
  JOB_NOT_FOUND: 404,
  ANALYSIS_NOT_FOUND: 404,
  REPO_TOO_LARGE: 413,
  TOO_MANY_FILES: 413,
  NO_SUPPORTED_FILES: 422,
  NETWORK_ERROR: 502,
  CLONE_FAILED: 502,
  ANALYSIS_FAILED: 500,
  INTERNAL_ERROR: 500,
  ANALYZER_UNAVAILABLE: 503,
  CLONE_TIMEOUT: 504,
};

export class AppError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.httpStatus = HTTP_STATUS[code] ?? 500;
  }
}
