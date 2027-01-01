// Documento OpenAPI 3.1 de la API `/api/v1` (contracts/api-v1.md E13–E14, 1.4). Se genera a partir de los
// mismos esquemas Zod que validan las peticiones. En L01 solo describe el healthcheck y el formato de error.
import * as z from 'zod';
import { createDocument } from 'zod-openapi';
import {
	AppLoginBody,
	TokenRequestBody,
	AppLoginResponse,
	ResendVerificationBody
} from '$lib/server/features/accounts';
import { ChatRequestBody, ImageRequestBody, SpeechRequestBody } from '$lib/server/features/ai';
import { AcceptTermsBody } from '$lib/server/features/legal';
import {
	DefaultsResponse,
	GetSyncResponse,
	PutSyncBody,
	PutSyncResponse
} from '$lib/server/features/sync';

export const apiErrorSchema = z
	.object({
		error: z.object({
			code: z.string().meta({ description: 'Código de la tabla 2 de api-v1.md' }),
			message: z.string(),
			details: z.record(z.string(), z.unknown())
		})
	})
	.meta({ id: 'ApiError' });

/** Estado público de la app (E01; BE-FR-48 CA2, BE-FR-77 CA4): la forma de `AppStatusDto`. */
export const AppStatusSchema = z
	.object({
		schemaVersion: z.number().int().meta({
			description: 'Versión del esquema; sube cuando se añaden campos (los existentes no cambian)'
		}),
		app: z.object({ id: z.string(), name: z.string() }),
		supportsMaxChargeMicro: z.boolean().optional().meta({
			description:
				'El servidor admite maxChargeMicro en /ai/*. Si falta, no envíes el campo ni prometas un máximo'
		}),
		minAppVersion: z.string().nullable(),
		recommendedAppVersion: z.string().nullable(),
		maintenance: z.object({ active: z.boolean(), message: z.string() }),
		limits: z.object({
			maxAudioSeconds: z.number().int(),
			requestsPerMinute: z.number().int(),
			maxConcurrent: z
				.number()
				.int()
				.nullable()
				.meta({ description: 'null: sin límite de peticiones en vuelo por cuenta' }),
			maxTextChars: z.number().int(),
			maxImageMb: z.number().int()
		}),
		operations: z.record(
			z.string(),
			z.object({
				timeoutMs: z.number().int(),
				kind: z.enum(['chat', 'transcription', 'image', 'speech']),
				supportsImageInput: z.boolean(),
				supportsMaxOutputTokens: z.boolean(),
				maxOutputTokens: z.number().int().nullable(),
				maxCostMicro: z
					.number()
					.int()
					.meta({ description: 'Coste máximo por petición, en micro-créditos' }),
				maxTextChars: z.number().int().optional().meta({
					description:
						'Caracteres máximos por petición en esta operación (texto e imagen); sustituye a `limits.maxTextChars`'
				}),
				reasoning: z
					.enum(['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'])
					.optional()
					.meta({
						description:
							'Esfuerzo de razonamiento configurado en la operación de texto; ausente si no hay ajuste (decide el modelo)'
					}),
				speech: z
					.object({
						maxSpeakers: z.union([z.literal(1), z.literal(2)]),
						maxCharsPerRequest: z.number().int(),
						maxTurnsPerRequest: z.number().int(),
						supportsSpeed: z.boolean(),
						sampleRate: z.literal(24000),
						languages: z.array(z.string()),
						voices: z
							.array(z.object({ id: z.string(), name: z.string(), description: z.string() }))
							.meta({
								description: 'Voces que admite la operación; sin el identificador del proveedor'
							})
					})
					.optional()
					.meta({ description: 'Solo en las operaciones de voz' })
			})
		),
		pricing: z
			.object({
				version: z
					.string()
					.meta({ description: 'Cambia solo cuando cambia algún precio publicado' }),
				operations: z.record(
					z.string(),
					z.union([
						z.object({
							kind: z.literal('chat'),
							inputPerMTokMicro: z.number().int(),
							outputPerMTokMicro: z.number().int(),
							roundingMicro: z.number().int().meta({
								description: 'Máximo que puede sumar el redondeo de un cobro, en micro-créditos'
							})
						}),
						z.object({
							kind: z.literal('speech'),
							perThousandCharsMicro: z
								.number()
								.int()
								.meta({ description: 'Micro-créditos por cada 1.000 caracteres sintetizados' }),
							roundingMicro: z.number().int()
						})
					])
				)
			})
			.meta({ description: 'Tarifa derivada del catálogo y del margen; sin modelo ni proveedor' }),
		links: z.object({
			register: z.url(),
			login: z.url(),
			forgotPassword: z.url(),
			panel: z.url(),
			account: z.url(),
			movements: z.url(),
			usage: z.url(),
			buyCredits: z.url(),
			prices: z.url(),
			terms: z.url(),
			privacy: z.url(),
			acceptableUse: z.url()
		}),
		supportEmail: z.string(),
		announcements: z.array(
			z.object({
				id: z.string(),
				level: z.enum(['info', 'warning', 'critical']),
				message: z.string(),
				link: z.url().nullable(),
				endsAt: z.iso
					.datetime()
					.nullable()
					.meta({ description: 'Fin del anuncio; null: sin fecha de fin' })
			})
		)
	})
	.meta({ id: 'AppStatus' });

export const healthSchema = z.object({ status: z.enum(['ok', 'unavailable']) }).meta({
	id: 'Health'
});

/** Cabecera opcional de toda la API: solo cambia el idioma de `error.message` (BE-FR-120). */
function acceptLanguageParameter() {
	return {
		name: 'Accept-Language',
		in: 'header',
		required: false,
		description:
			'Idioma preferido de error.message. Sin ella, el de la cuenta si hay sesión y, si no, español; un idioma no admitido, inglés. Los códigos no cambian.',
		schema: { type: 'string' }
	} as const;
}

export function buildOpenApiDocument(publicApiUrl: string) {
	const document = createDocument({
		openapi: '3.1.0',
		info: {
			title: 'Cuenta Mardomingo — API v1',
			version: '1.0.0',
			description: 'API de Cuenta Mardomingo para las apps cliente.'
		},
		servers: [{ url: `${publicApiUrl}/api/v1` }],
		paths: {
			'/health': {
				get: {
					summary: 'Estado de la aplicación',
					responses: {
						'200': {
							description: 'Aplicación operativa',
							content: { 'application/json': { schema: healthSchema } }
						},
						'503': {
							description: 'Base de datos no disponible',
							content: { 'application/json': { schema: healthSchema } }
						}
					}
				}
			},
			'/app/status': {
				get: {
					summary:
						'Estado público de la app: mantenimiento, versiones, enlaces y anuncios (X-App-Id obligatorio)',
					parameters: [
						{ name: 'X-App-Id', in: 'header', required: true, schema: { type: 'string' } },
						{ name: 'X-App-Version', in: 'header', required: false, schema: { type: 'string' } }
					],
					responses: {
						'200': {
							description: 'Estado de la app',
							content: { 'application/json': { schema: AppStatusSchema } }
						},
						'400': { description: 'VALIDATION_ERROR (query desconocida)' },
						'404': { description: 'UNKNOWN_APP' },
						'403': { description: 'APP_DISABLED' }
					}
				}
			},
			'/auth/login': {
				post: {
					summary: 'Inicio de sesión de una app (X-App-Id obligatorio)',
					requestBody: { content: { 'application/json': { schema: AppLoginBody } } },
					responses: {
						'200': {
							description: 'Sesión abierta, ligada a la app, el equipo y la versión',
							content: { 'application/json': { schema: AppLoginResponse } }
						},
						'400': { description: 'Validación o cabecera X-App-Id' },
						'401': { description: 'Credenciales erróneas o cuenta sin verificar' },
						'503': { description: 'App desactivada' }
					}
				}
			},
			'/auth/token': {
				post: {
					summary:
						'Canje del código de autorización por el token de sesión (X-App-Id obligatorio; cliente público con PKCE)',
					requestBody: { content: { 'application/json': { schema: TokenRequestBody } } },
					responses: {
						'200': {
							description: 'Sesión abierta; idéntica a la de /auth/login',
							content: { 'application/json': { schema: AppLoginResponse } }
						},
						'400': {
							description:
								'VALIDATION_ERROR, UNKNOWN_APP o INVALID_GRANT (código desconocido, caducado, usado, de otra app, otro retorno o verificador incorrecto: siempre el mismo mensaje)'
						},
						'403': { description: 'ACCOUNT_BLOCKED (bloqueada tras aprobar)' },
						'429': { description: 'RATE_LIMITED, con Retry-After' },
						'503': { description: 'APP_DISABLED' }
					}
				}
			},
			'/ai/transcribe': {
				post: {
					summary: 'Transcripción de un audio (multipart; Bearer; Idempotency-Key opcional)',
					requestBody: {
						required: true,
						content: {
							'multipart/form-data': {
								schema: {
									type: 'object',
									required: ['operation', 'file'],
									properties: {
										operation: { type: 'string' },
										file: {
											type: 'string',
											format: 'binary',
											description: 'Audio, acotado por max_audio_mb de la app'
										},
										maxChargeMicro: {
											type: 'integer',
											minimum: 1,
											description: 'Máximo de cargo de la petición, en micro-créditos'
										}
									}
								}
							}
						}
					},
					responses: {
						'200': {
							description:
								'Texto, proveedor usado (primary o backup), segundos, saldo; nunca el modelo. En una repetición gratuita, chargedMicro 0 y originalChargedMicro'
						},
						'400': {
							description: 'Operación, fichero o Idempotency-Key no válidos, o audio ilegible'
						},
						'401': { description: 'Sin sesión válida para la app' },
						'402': { description: 'Saldo insuficiente' },
						'409': {
							description:
								'Petición en curso o ya entregada con esa clave (details.chargedMicro: lo cobrado)'
						},
						'413': {
							description:
								'Audio demasiado largo (AUDIO_TOO_LONG), fichero demasiado grande, operación demasiado cara o CHARGE_LIMIT_EXCEEDED (details.estimatedMicro, details.maxChargeMicro)'
						},
						'503': {
							description:
								'Mantenimiento, app desactivada o límite de gasto, o fallaron Voxtral y el respaldo (TRANSCRIPTION_FAILED, con motivos saneados)'
						}
					}
				}
			},
			'/ai/image': {
				post: {
					summary: 'Imagen generada por el modelo, como data URL (no se guarda)',
					requestBody: { content: { 'application/json': { schema: ImageRequestBody } } },
					responses: {
						'200': {
							description:
								'Imagen como data URL, saldo y créditos cobrados (originalChargedMicro en una repetición gratuita)'
						},
						'400': { description: 'Validación de la operación o de los campos' },
						'402': { description: 'Saldo insuficiente' },
						'409': {
							description:
								'Petición en curso o ya entregada con esa clave (details.chargedMicro: lo cobrado)'
						},
						'413': {
							description:
								'Contenido demasiado grande, operación demasiado cara o CHARGE_LIMIT_EXCEEDED (details.estimatedMicro, details.maxChargeMicro)'
						},
						'503': {
							description:
								'El modelo no devolvió imagen o falló (PROVIDER_ERROR), tiempo agotado (PROVIDER_TIMEOUT), mantenimiento, app desactivada o límite de gasto'
						}
					}
				}
			},
			'/ai/speech': {
				post: {
					summary:
						'Síntesis de voz de un diálogo de uno o dos hablantes (Bearer; Idempotency-Key opcional, UUID)',
					requestBody: { content: { 'application/json': { schema: SpeechRequestBody } } },
					responses: {
						'200': {
							description:
								'Audio PCM s16le mono a 24 kHz en base64, duración, caracteres, saldo y créditos cobrados (originalChargedMicro en una repetición gratuita); nunca modelo ni proveedor'
						},
						'400': {
							description:
								'Validación de la operación, el idioma, los turnos, las voces, la velocidad o la cabecera Idempotency-Key'
						},
						'401': { description: 'Sin sesión válida para la app' },
						'402': { description: 'Saldo insuficiente' },
						'403': { description: 'Documentos legales pendientes' },
						'409': {
							description:
								'Petición en curso o ya entregada con esa clave (details.chargedMicro: lo cobrado)'
						},
						'413': {
							description:
								'Contenido por encima de las capacidades de la operación (details.maxChars, maxTurns o maxSpeakers), operación demasiado cara o CHARGE_LIMIT_EXCEEDED'
						},
						'422': { description: 'VOICE_UNAVAILABLE: voz inexistente o retirada' },
						'429': { description: 'Límite de frecuencia' },
						'503': {
							description:
								'Error del proveedor, audio vacío o silencioso, o moderación (PROVIDER_ERROR; details.retryable: false si es moderación), o tiempo agotado (PROVIDER_TIMEOUT), sin cobro; mantenimiento, app desactivada o límite de gasto'
						}
					}
				}
			},
			'/ai/chat': {
				post: {
					summary: 'Chat de una operación de IA (Bearer; Idempotency-Key opcional, UUID)',
					requestBody: { content: { 'application/json': { schema: ChatRequestBody } } },
					responses: {
						'200': {
							description:
								'Texto o JSON, saldo resumido y créditos cobrados (originalChargedMicro en una repetición gratuita); nunca modelo ni proveedor'
						},
						'400': {
							description: 'Validación de la operación, la forma o la cabecera Idempotency-Key'
						},
						'401': { description: 'Sin sesión válida para la app' },
						'402': { description: 'Saldo insuficiente' },
						'403': { description: 'Documentos legales pendientes' },
						'409': {
							description:
								'Petición en curso o ya entregada con esa clave (details.chargedMicro: lo cobrado)'
						},
						'413': {
							description:
								'Operación demasiado cara, contenido demasiado grande o CHARGE_LIMIT_EXCEEDED (details.estimatedMicro, details.maxChargeMicro)'
						},
						'429': { description: 'Límite de frecuencia' },
						'503': {
							description:
								'Error del proveedor o moderación (PROVIDER_ERROR), o tiempo agotado (PROVIDER_TIMEOUT), sin cobro; mantenimiento, app desactivada o límite de gasto'
						}
					}
				}
			},
			'/sync': {
				get: {
					summary: 'Documento sincronizado de la app (Bearer; siembra la primera vez)',
					responses: {
						'200': {
							description: 'Revisión y documento',
							content: { 'application/json': { schema: GetSyncResponse } }
						},
						'401': { description: 'Sin sesión válida para la app' },
						'403': { description: 'Documentos legales pendientes' },
						'426': { description: 'Versión de la app inferior a la mínima' },
						'503': { description: 'Mantenimiento' }
					}
				},
				put: {
					summary: 'Sustituye el documento; If-Match obligatorio con la revisión leída',
					requestBody: { content: { 'application/json': { schema: PutSyncBody } } },
					responses: {
						'200': {
							description: 'Nueva revisión',
							content: { 'application/json': { schema: PutSyncResponse } }
						},
						'400': {
							description: 'If-Match ausente o mal formado, o documento no válido para el esquema'
						},
						'401': { description: 'Sin sesión válida para la app' },
						'403': { description: 'Documentos legales pendientes' },
						'412': { description: 'SYNC_CONFLICT: la revisión no coincide; relee y reintenta' },
						'413': { description: 'El documento supera max_sync_doc_kb' },
						'426': { description: 'Versión de la app inferior a la mínima' },
						'503': { description: 'Mantenimiento' }
					}
				}
			},
			'/defaults': {
				get: {
					summary:
						'Predeterminados vigentes de la app (Bearer; exige versión pero no se bloquea por mantenimiento ni documentos)',
					responses: {
						'200': {
							description: 'Predeterminados',
							content: { 'application/json': { schema: DefaultsResponse } }
						},
						'401': { description: 'Sin sesión válida para la app' },
						'426': { description: 'Versión de la app inferior a la mínima' }
					}
				}
			},
			'/auth/logout': {
				post: {
					summary: 'Cierre de la sesión del token (sin cuerpo)',
					responses: {
						'204': { description: 'Sesión revocada' },
						'401': { description: 'Sin sesión válida' }
					}
				}
			},
			'/auth/resend-verification': {
				post: {
					summary: 'Reenvío del email de verificación (siempre 202)',
					requestBody: {
						content: { 'application/json': { schema: ResendVerificationBody } }
					},
					responses: {
						'202': { description: 'Recibido, exista o no la cuenta' },
						'400': { description: 'Validación' }
					}
				}
			},
			'/me': {
				get: {
					summary:
						'Datos de la cuenta: email, roles, saldo, umbral de saldo bajo y documentos pendientes',
					responses: {
						'200': { description: 'Cuenta de la sesión' },
						'401': { description: 'Sin sesión válida' },
						'426': { description: 'Versión de la app por debajo de la mínima' }
					}
				}
			},
			'/me/accept-terms': {
				post: {
					summary: 'Aceptación de documentos legales pendientes (idempotente)',
					requestBody: { content: { 'application/json': { schema: AcceptTermsBody } } },
					responses: {
						'204': { description: 'Aceptadas' },
						'401': { description: 'Sin sesión válida' },
						'400': { description: 'Validación o versión no vigente' }
					}
				}
			}
		},
		components: {
			schemas: { ApiError: apiErrorSchema }
		}
	});
	// En cada operación, no en la ruta: las claves de cada ruta siguen siendo solo sus métodos.
	for (const item of Object.values(document.paths ?? {})) {
		for (const operation of [item.get, item.put, item.post]) {
			if (operation === undefined) continue;
			operation.parameters = [...(operation.parameters ?? []), acceptLanguageParameter()];
		}
	}
	return document;
}
