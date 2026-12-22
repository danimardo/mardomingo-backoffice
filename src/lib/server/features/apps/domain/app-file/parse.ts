// Lectura del texto de un fichero de aplicación (spec 005, IM-FR-05 a IM-FR-08). Puro. Nunca copia el texto del fichero en los
// errores: solo códigos y rutas.
import { AppFile, fileIssuesOf, type FileIssue } from './format';

/** Motivo de rechazo del fichero, el que registra `apps.import.rejected` (el más específico de las incidencias). */
export type RejectReason =
	| 'invalid_json'
	| 'unknown_field'
	| 'format_version'
	| 'duplicate_key'
	| 'mode_unsupported'
	| 'invalid';

export type ParsedFile =
	| { readonly ok: true; readonly file: AppFile }
	| { readonly ok: false; readonly reason: RejectReason; readonly issues: readonly FileIssue[] };

// De más a menos específico: si hay varias incidencias, el motivo registrado es el primero que aparezca en esta lista.
const SPECIFIC: readonly RejectReason[] = Object.freeze([
	'format_version',
	'mode_unsupported',
	'duplicate_key',
	'unknown_field'
] as const);

function reasonOf(issues: readonly FileIssue[]): RejectReason {
	for (const reason of SPECIFIC) {
		if (issues.some((issue) => issue.code === reason)) return reason;
	}
	return 'invalid';
}

export function parseAppFileText(text: string): ParsedFile {
	let json: unknown;
	try {
		json = JSON.parse(text.replace(/^\uFEFF/, ''));
	} catch {
		return { ok: false, reason: 'invalid_json', issues: [{ path: '', code: 'invalid_json' }] };
	}
	const result = AppFile.safeParse(json);
	if (result.success) return { ok: true, file: result.data };
	const issues = fileIssuesOf(result.error);
	return { ok: false, reason: reasonOf(issues), issues };
}
