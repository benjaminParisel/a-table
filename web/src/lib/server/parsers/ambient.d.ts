// Déclarations ambiantes pour des packages sans types officiels (comme dans le
// projet Next.js racine, voir `types/word-extractor.d.ts`).

declare module 'pdf-parse/lib/pdf-parse' {
	interface PdfParseResult {
		text: string;
		numpages: number;
		numrender: number;
		info: Record<string, unknown>;
		metadata: unknown;
		version: string;
	}

	function pdf(dataBuffer: Buffer, options?: Record<string, unknown>): Promise<PdfParseResult>;

	export default pdf;
}

declare module 'word-extractor' {
	interface Document {
		getBody(): string;
		getFootnotes(): string;
		getEndnotes(): string;
		getHeaders(): string[];
		getFooters(): string[];
		getAnnotations(): string[];
	}

	export default class WordExtractor {
		extract(input: string | Buffer): Promise<Document>;
	}
}
