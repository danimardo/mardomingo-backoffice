/** Contenido de una ayuda «?» (spec 011, contracts/ayuda.md). Las partes que no se saben no se muestran (D2). */
export interface HelpContent {
	readonly purpose: string;
	readonly example?: string | undefined;
	readonly effects?: string | undefined;
	readonly recommended?: string | undefined;
}
