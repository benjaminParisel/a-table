import { extractText, getDocumentProxy } from 'unpdf';

// pdf-parse (utilisé côté Next.js) bloque indéfiniment sous le runtime
// Cloudflare Workers (pdf.js bundlé par pdf-parse boucle sous workerd, même
// avec nodejs_compat — timeout CPU). unpdf embarque un build serverless de
// PDF.js conçu pour ces runtimes (pas de dépendance native), c'est le
// remplacement officiellement recommandé pour pdf-parse en edge/Workers.
export async function parsePdf(buffer: Buffer): Promise<string> {
	try {
		const pdf = await getDocumentProxy(new Uint8Array(buffer));
		const { text } = await extractText(pdf, { mergePages: true });
		return text;
	} catch (error) {
		throw new Error(
			`Erreur lors de la lecture du PDF: ${error instanceof Error ? error.message : 'Erreur inconnue'}`,
			{ cause: error }
		);
	}
}
