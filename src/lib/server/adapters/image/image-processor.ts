// Puerto del saneado de imágenes (spec 011, ADR 0017). Lo que sale es siempre una imagen nueva, sin ningún dato del original.

/** Motivos de rechazo de una imagen. `region`: el recorte pedido no cabe. */
export type ImageRejection = 'type' | 'dimensions' | 'damaged' | 'region';

export interface ImageRegion {
	readonly left: number;
	readonly top: number;
	readonly size: number;
}

/** Cuadrado a recortar sobre la imagen ya orientada, o `null` si no cabe. */
export type RegionOf = (width: number, height: number) => ImageRegion | null;

export type ProcessedImage =
	| { readonly ok: true; readonly image: Buffer }
	| { readonly ok: false; readonly reason: ImageRejection };

export interface ImageProcessor {
	/** WebP cuadrado de 256 px a partir de un JPEG, PNG o WebP. */
	toAvatar(input: Buffer, regionOf: RegionOf): Promise<ProcessedImage>;
}
