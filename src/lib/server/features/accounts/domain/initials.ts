// Iniciales del avatar sin foto (spec 011, D6): salen de la parte local del email, el único dato que siempre hay.

/** Primera letra de las dos primeras partes (separadas por `.`, `_`, `-` o `+`), en mayúsculas. */
export function initialsOf(email: string): string {
	const letters = email
		.replace(/@.*$/, '')
		.split(/[._+-]+/)
		.filter((part) => part !== '')
		.slice(0, 2)
		// `join` trata como vacío un hueco, así que no hace falta otro valor por defecto.
		.map((part) => Array.from(part)[0]);
	return letters.join('').toUpperCase() || '?';
}
