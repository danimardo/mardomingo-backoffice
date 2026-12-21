// JSON Schema del fichero de aplicación (spec 005, IM-FR-28). Se genera con `z.toJSONSchema` del mismo `AppFile` que valida el
// importador, así que el esquema descargable y la validación real no pueden desfasarse. Las reglas referenciales (modelos
// conocidos, topes, claves repetidas) las aplica el importador y el JSON Schema no puede expresarlas.
import { z } from 'zod';
import { AppFile, FORMAT_VERSION, FileMode, FormatVersionField } from './format';

/** Sustituye el contenido de un nodo del JSON Schema por otro (el hook `override` de Zod solo permite mutarlo). */
function replaceNode(node: Record<string, unknown>, next: Record<string, unknown>): void {
	for (const key of Object.keys(node)) Reflect.deleteProperty(node, key);
	Object.assign(node, next);
}

/**
 * JSON Schema (borrador 2020-12) de la entrada: los campos con valor por defecto no se exigen. Las refinaciones de Zod no se
 * pueden expresar en JSON Schema, así que la versión del formato y el modo se estrechan aquí a lo que admite el importador
 * (la versión 1 y el modo libre) para que el esquema descargable diga lo mismo que la validación.
 */
export function appFileJsonSchema(): Record<string, unknown> {
	const schema = z.toJSONSchema(AppFile, {
		target: 'draft-2020-12',
		io: 'input',
		unrepresentable: 'any',
		override(context) {
			if (context.zodSchema === FormatVersionField)
				replaceNode(context.jsonSchema, { type: 'integer', const: FORMAT_VERSION });
			else if (context.zodSchema === FileMode)
				replaceNode(context.jsonSchema, { type: 'string', const: 'libre', default: 'libre' });
		}
	});
	return {
		...schema,
		title: `Fichero de aplicación de Cuenta Mardomingo, versión ${String(FORMAT_VERSION)}`,
		description:
			'Describe una app, sus operaciones de IA y su esquema de sincronización. El fichero propone; el administrador aprueba en la vista previa.'
	};
}
