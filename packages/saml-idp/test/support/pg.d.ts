/**
 * The part of `pg` the upgrade test uses. The package ships no types, and
 * this one is a test's only use of it.
 */
declare module "pg" {
	export class Pool {
		constructor(options: { connectionString: string });
		query(sql: string): Promise<unknown>;
		on(event: "error", listener: (error: Error) => void): this;
		end(): Promise<void>;
	}
}
