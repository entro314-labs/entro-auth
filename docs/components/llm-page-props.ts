import { APIMethod } from "@/components/api-method";

/**
 * Page props for `getPage(slugs, { props: llmPageProps })`. `getText("processed")` renders a page's Markdown with
 * them, so the components listed here give their Markdown form (`asMarkdown()`) instead of staying JSX.
 */
export const llmPageProps = { components: { APIMethod } };
