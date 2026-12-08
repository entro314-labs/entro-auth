import pkg from "../package.json" with { type: "json" };

/** The published version, read from package.json so it follows every release. */
export const PACKAGE_VERSION = pkg.version;
