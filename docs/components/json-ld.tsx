import type { JsonLdGraph } from "@/lib/structured-data";

/** A schema.org JSON-LD script, rendered on the server so it is part of the first HTML response. */
export function JsonLd({ data }: { data: JsonLdGraph }) {
	return (
		<script
			type="application/ld+json"
			// "<" is escaped so that no string in the data can close the script element.
			dangerouslySetInnerHTML={{
				__html: JSON.stringify(data).replace(/</g, "\\u003c"),
			}}
		/>
	);
}
