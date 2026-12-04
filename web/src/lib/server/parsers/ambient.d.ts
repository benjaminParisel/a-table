// Déclarations ambiantes pour des packages sans types officiels (comme dans le
// projet Next.js racine, voir `types/word-extractor.d.ts`). unpdf (PDF) a ses
// propres types, pas besoin de déclaration ici.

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
