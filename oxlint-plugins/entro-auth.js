/**
 * Lint rules of this repository that oxlint has no built-in for, or none
 * with the same reach. They were Biome rules (`noDelete`, `noImplicitAnyLet`,
 * the `zod` entry of `noRestrictedImports`) and a Biome plugin; where each
 * applies is set in `.oxlintrc.json`.
 */

const API_ERROR = /^[\w.]*APIError$/;

/** `x instanceof APIError`, which misses an APIError from another copy of the call package. */
const noInstanceofApiError = {
	meta: {
		type: "problem",
		messages: {
			useIsAPIError:
				"Use isAPIError() from entro-auth/api or @entro314labs/entro-auth-core/utils/is-api-error. instanceof misses an APIError from another copy of @entro314labs/entro-auth-call.",
		},
		schema: [],
	},
	create(context) {
		return {
			BinaryExpression(node) {
				if (node.operator !== "instanceof") return;
				if (!API_ERROR.test(context.sourceCode.getText(node.right))) return;
				context.report({ node, messageId: "useIsAPIError" });
			},
		};
	},
};

/**
 * `delete object.key`, which makes the object slow to use afterwards. A
 * computed key (`delete map[key]`) is how an entry leaves a dictionary and is
 * allowed.
 */
const noDelete = {
	meta: {
		type: "suggestion",
		messages: {
			noDelete:
				"Avoid the delete operator, which can impact performance. Assign undefined, or build the object without the key.",
		},
		schema: [],
	},
	create(context) {
		return {
			UnaryExpression(node) {
				if (node.operator !== "delete") return;
				const target = node.argument;
				if (target.type !== "MemberExpression" || target.computed) return;
				context.report({ node, messageId: "noDelete" });
			},
		};
	},
};

/** `let x;` with neither a type nor a value, which is `any` wherever it is read. */
const noImplicitAnyLet = {
	meta: {
		type: "suggestion",
		messages: {
			implicitAny:
				"This variable implicitly has the any type. Give it a type annotation or a first value.",
		},
		schema: [],
	},
	create(context) {
		return {
			VariableDeclaration(node) {
				if (node.kind !== "let" || node.declare) return;
				const parent = node.parent?.type;
				if (parent === "ForInStatement" || parent === "ForOfStatement") return;
				for (const declarator of node.declarations) {
					if (declarator.init) continue;
					if (declarator.id.type !== "Identifier") continue;
					if (declarator.id.typeAnnotation) continue;
					context.report({ node: declarator, messageId: "implicitAny" });
				}
			},
		};
	},
};

/**
 * `import { z } from "zod"`. The namespace import is the one that tree-shakes;
 * `no-restricted-imports` cannot tell the two apart.
 */
const noNamedZodImport = {
	meta: {
		type: "problem",
		messages: {
			useNamespace: 'Use `import * as z from "zod"` instead of `import { z }`.',
		},
		schema: [],
	},
	create(context) {
		return {
			ImportDeclaration(node) {
				if (node.source.value !== "zod") return;
				for (const specifier of node.specifiers) {
					if (specifier.type !== "ImportSpecifier") continue;
					const imported = specifier.imported;
					const name =
						imported.type === "Identifier" ? imported.name : imported.value;
					if (name === "z") {
						context.report({ node: specifier, messageId: "useNamespace" });
					}
				}
			},
		};
	},
};

export default {
	meta: { name: "entro-auth" },
	rules: {
		"no-instanceof-api-error": noInstanceofApiError,
		"no-delete": noDelete,
		"no-implicit-any-let": noImplicitAnyLet,
		"no-named-zod-import": noNamedZodImport,
	},
};
