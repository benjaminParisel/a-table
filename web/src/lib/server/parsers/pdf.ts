export async function parsePdf(buffer: Buffer): Promise<string> {
	try {
		// Import dynamique pour éviter que pdf-parse ne tente de lire un fichier de
		// test à l'initialisation du module (voir index.js du package : mode debug
		// si `!module.parent`). Même pattern que côté app Next.js (lib/parsers/pdf.ts).
		const pdf = (await import('pdf-parse/lib/pdf-parse')).default;
		const data = await pdf(buffer);
		return data.text;
	} catch (error) {
		throw new Error(
			`Erreur lors de la lecture du PDF: ${error instanceof Error ? error.message : 'Erreur inconnue'}`,
			{ cause: error }
		);
	}
}
