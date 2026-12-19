import { describe, expect, it } from 'vitest';
import { CONTENT_REJECTION_MODE, contentRejectionOf } from './content-rejection';

describe('contentRejectionOf (LV-FR-07, D-02)', () => {
	it('por defecto no cambia el código de los clientes actuales: PROVIDER_ERROR con retryable false', () => {
		expect(CONTENT_REJECTION_MODE).toBe('retryable-false');
		expect(contentRejectionOf()).toEqual({ code: 'PROVIDER_ERROR', details: { retryable: false } });
	});

	it("con el modo 'new-code' emite CONTENT_REJECTED sin detalles", () => {
		expect(contentRejectionOf('new-code')).toEqual({ code: 'CONTENT_REJECTED', details: {} });
	});

	it('ningún modo nombra al proveedor ni al modelo', () => {
		for (const mode of ['retryable-false', 'new-code'] as const) {
			expect(JSON.stringify(contentRejectionOf(mode)).toLowerCase()).not.toMatch(
				/openrouter|mistral|openai|gemini|anthropic|model/
			);
		}
	});
});
