import { createRandomStringGenerator } from "@entro314labs/entro-auth-core/utils/random";
export const generateRandomString = createRandomStringGenerator(
	"a-z",
	"0-9",
	"A-Z",
	"-_",
);
