export class EntroFetchError extends Error {
	constructor(
		public status: number,
		public statusText: string,
		public error: unknown,
	) {
		super(statusText || status.toString(), {
			cause: error,
		});
		Error.captureStackTrace(this, this.constructor);
	}
}
