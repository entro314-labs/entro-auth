import { APIError as BaseAPIError } from "@entro314labs/entro-auth-call";
import { APIError } from "../error";

export function isAPIError(error: unknown): error is APIError {
	return (
		error instanceof BaseAPIError ||
		error instanceof APIError ||
		(error as { name?: string })?.name === "APIError"
	);
}
