export type RetryCondition = (
	response: Response | null,
) => boolean | Promise<boolean>;

export type LinearRetry = {
	type: "linear";
	attempts: number;
	delay: number;
	shouldRetry?: RetryCondition;
};

export type ExponentialRetry = {
	type: "exponential";
	attempts: number;
	baseDelay: number;
	maxDelay: number;
	shouldRetry?: RetryCondition;
};

export type RetryOptions = LinearRetry | ExponentialRetry | number;

export interface RetryStrategy {
	shouldAttemptRetry(
		attempt: number,
		response: Response | null,
	): Promise<boolean>;
	getDelay(attempt: number): number;
}

function shouldAttemptRetry(
	options: LinearRetry | ExponentialRetry,
	attempt: number,
	response: Response | null,
): Promise<boolean> {
	if (options.shouldRetry) {
		return Promise.resolve(
			attempt < options.attempts && options.shouldRetry(response),
		);
	}
	return Promise.resolve(attempt < options.attempts);
}

function createLinearRetryStrategy(options: LinearRetry): RetryStrategy {
	return {
		shouldAttemptRetry: (attempt, response) =>
			shouldAttemptRetry(options, attempt, response),
		getDelay: () => options.delay,
	};
}

function createExponentialRetryStrategy(
	options: ExponentialRetry,
): RetryStrategy {
	return {
		shouldAttemptRetry: (attempt, response) =>
			shouldAttemptRetry(options, attempt, response),
		getDelay: (attempt) =>
			Math.min(options.maxDelay, options.baseDelay * 2 ** attempt),
	};
}

export function createRetryStrategy(options: RetryOptions): RetryStrategy {
	if (typeof options === "number") {
		return createLinearRetryStrategy({
			type: "linear",
			attempts: options,
			delay: 1000,
		});
	}

	switch (options.type) {
		case "linear":
			return createLinearRetryStrategy(options);
		case "exponential":
			return createExponentialRetryStrategy(options);
		default:
			throw new Error("Invalid retry strategy");
	}
}
