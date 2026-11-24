import type { Auth } from "@entro314labs/entro-auth";
import { InferServerPlugin } from "../../client/plugins";
import type { EntroAuthOptions } from "../../types";

export const customSessionClient = <
	A extends
		| Auth
		| {
				options: EntroAuthOptions;
		  },
>() => {
	return InferServerPlugin<A, "custom-session">();
};
