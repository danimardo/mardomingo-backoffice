// Iniciales del avatar sin foto (spec 011, D6): salen de la parte local del email, el único dato que siempre hay.

/** Primera letra de las dos primeras partes (separadas por `.`, `_`, `-` o `+`), en mayúsculas. */
export function initialsOf(email: string): string {
	const local = email.split('@')[0] ?? '';
	const letters = local
		.split(/[._+-]+/)
		.filter((part) => part !== '')
		.slice(0, 2)
		.map((part) => Array.from(part)[0] ?? '');
	return letters.join('').toUpperCase() || '?';
}
