// [BE-FR-77] La ficha de una operación se abre con cualquier clave que admiten la API y la importación, guion bajo incluido.
import { describe, expect, it } from 'vitest';
import { match } from './operationKey';

describe('parámetro operationKey', () => {
	it.each(['improve', 'image-generation', 'translate_eco', 'describe_snippet'])(
		'admite %s',
		(key) => {
			expect(match(key)).toBe(true);
		}
	);

	it.each(['', '_eco', '1eco', 'Translate', 'a/b', 'a'.repeat(65)])('rechaza «%s»', (key) => {
		expect(match(key)).toBe(false);
	});
});
