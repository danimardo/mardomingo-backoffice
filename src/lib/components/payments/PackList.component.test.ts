// Lista de paquetes (W20): mientras la factura completa esté oculta (`$lib/shared/full-invoice`), las ventajas no la anuncian.
import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import PackList from './PackList.svelte';

describe('PackList', () => {
	it('anuncia solo la factura simplificada', () => {
		render(PackList, { props: { packs: [], formatTag: 'es-ES' } });

		expect(screen.getByText('Factura simplificada')).toBeTruthy();
		expect(screen.queryByText(/completa/)).toBeNull();
	});
});
