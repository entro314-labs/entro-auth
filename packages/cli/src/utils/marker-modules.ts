/**
 * `server-only` and `client-only` are marker packages: a bundler that knows
 * them lets the right one through and fails the build on the wrong one.
 * Outside such a bundler `server-only` resolves to a module that throws when
 * it is imported, so a config that carries the marker, or imports a module of
 * the application that does, could not be loaded.
 *
 * The CLI reads the config on a server, where neither marker has anything to
 * say, so both are aliased to an empty module.
 */
const createModule = () => {
	const moduleSource = `
export {};
// jiti dirty hack: .unknown
`;

	return `data:text/javascript;charset=utf-8,${encodeURIComponent(moduleSource)}`;
};

const EMPTY_MODULE = createModule();

export function addMarkerModules(aliases: Record<string, string>) {
	for (const marker of ["server-only", "client-only"]) {
		aliases[marker] ??= EMPTY_MODULE;
	}
}
