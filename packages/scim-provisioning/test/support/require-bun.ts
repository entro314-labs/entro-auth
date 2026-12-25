// Vitest starts under Node as readily as under Bun, and the suite passes on both, so a `test:bun`
// that fell back to Node would look like a passing Bun run.
if (!process.versions.bun)
	throw new Error(
		`test:bun runs under Bun, but this test process is Node.js ${process.version}`,
	);
