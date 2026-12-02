export class StorageError extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.name = 'StorageError';
  }
}
