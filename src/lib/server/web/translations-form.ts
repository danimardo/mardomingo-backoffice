// Acción «Otros idiomas» de las páginas de administración (spec 007, lote 5): confirmación y motivo, igual que el resto de cambios
// (C-55), y lo escrito de vuelta si algo falla, para no perderlo sin JavaScript (UXEF FORM-005). El servicio valida y audita.
import { fail } from '@sveltejs/kit';
import { isConfirmed } from '$lib/server/forms/confirmation';
import { reasonRejection } from '$lib/server/forms/reason';
import { AppError } from '$lib/server/shared/errors';
import { translationsFromForm } from '$lib/shared/translations';
import { failureOf } from './actions';

export interface TranslationsSubmit {
	/** Formulario de la página que se envió, para pintar su error y lo escrito. */
	readonly scope: string;
	readonly fields: readonly string[];
	/** Guarda y devuelve el id de la entrada de auditoría. */
	readonly save: (translations: Record<string, Record<string, string>>, reason: string) => string;
}

export function submitTranslations(form: FormData, input: TranslationsSubmit) {
	const written = translationsFromForm(form, input.fields);
	const { scope } = input;
	if (!isConfirmed(form)) {
		return {
			kind: 'failure' as const,
			failure: fail(400, { formError: 'VALIDATION_ERROR', scope, written })
		};
	}
	const reason = form.get('motivo');
	const reasonText = typeof reason === 'string' ? reason : '';
	const rejected = reasonRejection(reasonText, { scope, extra: { written } });
	if (rejected !== null) return { kind: 'failure' as const, failure: rejected };
	try {
		return { kind: 'saved' as const, entryId: input.save(written, reasonText) };
	} catch (cause) {
		if (!(cause instanceof AppError)) throw cause;
		const failure = failureOf(cause);
		return {
			kind: 'failure' as const,
			failure: fail(failure.status, { ...failure.data, scope, written })
		};
	}
}
