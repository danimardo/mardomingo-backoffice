import { fireEvent, render } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';

type Nav = (navigation: { cancel: () => void; type: string }) => void;
let navigate: Nav = () => {};
vi.mock('$app/navigation', () => ({ beforeNavigate: (callback: Nav) => (navigate = callback) }));

import UnsavedChangesGuard from './UnsavedChangesGuard.svelte';

function formWith(method: string): HTMLInputElement {
	const form = document.createElement('form');
	form.setAttribute('method', method);
	const input = document.createElement('input');
	form.append(input);
	document.body.append(form);
	return input;
}

afterEach(() => {
	document.body.innerHTML = '';
	vi.restoreAllMocks();
});

describe('UnsavedChangesGuard', () => {
	it('sin cambios no avisa al cerrar ni al navegar', () => {
		render(UnsavedChangesGuard);
		const unload = new Event('beforeunload', { cancelable: true });
		window.dispatchEvent(unload);
		expect(unload.defaultPrevented).toBe(false);

		const cancel = vi.fn();
		navigate({ cancel, type: 'link' });
		expect(cancel).not.toHaveBeenCalled();
	});

	it('[UXEF INT-002] con cambios en un formulario POST avisa al cerrar y pregunta al navegar', async () => {
		render(UnsavedChangesGuard);
		await fireEvent.input(formWith('post'));

		const unload = new Event('beforeunload', { cancelable: true });
		window.dispatchEvent(unload);
		expect(unload.defaultPrevented).toBe(true);

		vi.spyOn(window, 'confirm').mockReturnValue(false);
		const cancel = vi.fn();
		navigate({ cancel, type: 'link' });
		expect(cancel).toHaveBeenCalledOnce();

		vi.spyOn(window, 'confirm').mockReturnValue(true);
		const keep = vi.fn();
		navigate({ cancel: keep, type: 'link' });
		expect(keep).not.toHaveBeenCalled();
	});

	it('un formulario GET (filtro) no cuenta como cambio', async () => {
		render(UnsavedChangesGuard);
		await fireEvent.input(formWith('get'));

		const unload = new Event('beforeunload', { cancelable: true });
		window.dispatchEvent(unload);
		expect(unload.defaultPrevented).toBe(false);
	});

	it('al enviar el formulario los cambios dejan de avisar', async () => {
		render(UnsavedChangesGuard);
		const input = formWith('post');
		await fireEvent.input(input);
		await fireEvent.submit(input.form ?? input);

		const unload = new Event('beforeunload', { cancelable: true });
		window.dispatchEvent(unload);
		expect(unload.defaultPrevented).toBe(false);
		const cancel = vi.fn();
		navigate({ cancel, type: 'link' });
		expect(cancel).not.toHaveBeenCalled();
	});
});
