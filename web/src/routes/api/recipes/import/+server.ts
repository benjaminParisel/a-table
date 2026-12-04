import { json } from '@sveltejs/kit';
import {
	extractTextFromDocument,
	extractRecipeFromText,
	ACCEPTED_MIME_TYPES
} from '$lib/server/parsers';
import type { RequestHandler } from './$types';

const MAX_FILE_SIZE = 10 * 1024 * 1024;

// Import de recette depuis un document (PDF/DOC/DOCX) : extraction du texte
// puis appel LLM (Groq) pour en déduire les champs du formulaire. Porté à
// l'identique depuis app/api/recipes/import/route.ts (app Next.js).
export const POST: RequestHandler = async ({ request, platform }) => {
	try {
		const formData = await request.formData();
		const file = formData.get('file');

		if (!(file instanceof File)) {
			return json({ error: 'Aucun fichier fourni' }, { status: 400 });
		}

		if (file.size > MAX_FILE_SIZE) {
			return json({ error: 'Fichier trop volumineux (max 10 Mo)' }, { status: 400 });
		}

		if (!ACCEPTED_MIME_TYPES.includes(file.type as (typeof ACCEPTED_MIME_TYPES)[number])) {
			return json(
				{ error: 'Format non supporté. Formats acceptés: PDF, DOC, DOCX' },
				{ status: 400 }
			);
		}

		const arrayBuffer = await file.arrayBuffer();
		const buffer = Buffer.from(arrayBuffer);

		const text = await extractTextFromDocument(buffer, file.type);

		if (!text || text.trim().length === 0) {
			return json({ error: "Impossible d'extraire le texte du document" }, { status: 400 });
		}

		const extractedRecipe = await extractRecipeFromText(text, platform?.env.GROQ_API_KEY);

		return json({ success: true, data: extractedRecipe });
	} catch (error) {
		console.error('Import error:', error);
		return json(
			{
				error: error instanceof Error ? error.message : "Erreur lors de l'import du document"
			},
			{ status: 500 }
		);
	}
};
