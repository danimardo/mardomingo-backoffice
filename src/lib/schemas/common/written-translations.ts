// Lo escrito en un formulario «Otros idiomas» que ha fallado: la página lo vuelve a pintar (UXEF FORM-005).
import { z } from 'zod';

const Response = z.object({
	scope: z.string(),
	written: z.record(z.string(), z.record(z.string(), z.string()))
});

/** Lo escrito si la respuesta es de este formulario; `null` si no. */
export function writtenTranslationsOf(
	form: unknown,
	scope: string
): Record<string, Record<string, string>> | null {
	const parsed = Response.safeParse(form);
	return parsed.success && parsed.data.scope === scope ? parsed.data.written : null;
}
