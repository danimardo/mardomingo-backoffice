// Menú de cuenta (DS-06, T362; T361): sin sesión, enlaces de entrada y registro; con sesión, un `<details>` nativo con el
// panel, «Salir» y «Administración» solo para administradores.
import { fireEvent, render } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import AccountMenu from './AccountMenu.svelte';

function found<T extends Element>(root: ParentNode, selector: string, type: new () => T): T {
	const element = root.querySelector(selector);
	if (!(element instanceof type)) throw new Error(`falta ${selector}`);
	return element;
}

describe('AccountMenu', () => {
	it('sin sesión muestra la entrada y el registro, sin menú', () => {
		const { container } = render(AccountMenu, { props: { signedIn: false, isAdmin: false } });

		expect(container.querySelector('details')).toBeNull();
		expect(container.querySelector('a[href="/login"]')).not.toBeNull();
		expect(container.querySelector('a[href="/registro"]')).not.toBeNull();
	});

	it('con sesión usa un details nativo con el panel y la salida', () => {
		const { container } = render(AccountMenu, { props: { signedIn: true, isAdmin: false } });

		expect(container.querySelector('details.menu summary')).not.toBeNull();
		expect(container.querySelector('a[href="/panel"]')).not.toBeNull();
		expect(container.querySelector('a[href="/logout"]')).not.toBeNull();
	});

	const openMenu = () => {
		const { container } = render(AccountMenu, { props: { signedIn: true, isAdmin: true } });
		const details = found(container, 'details', HTMLDetailsElement);
		details.open = true;
		return { container, details };
	};

	it('se cierra al elegir una opción', async () => {
		for (const href of ['/panel', '/admin', '/logout']) {
			const { container, details } = openMenu();
			const link = found(container, `a[href="${href}"]`, HTMLAnchorElement);
			link.addEventListener('click', (event) => {
				event.preventDefault();
			});
			await fireEvent.click(link);
			expect(details.open).toBe(false);
		}
	});

	it('se cierra al pulsar fuera, no al pulsar dentro', async () => {
		const { details } = openMenu();
		await fireEvent.click(found(details, 'ul', HTMLUListElement));
		expect(details.open).toBe(true);
		await fireEvent.click(document.body);
		expect(details.open).toBe(false);
	});

	it('Escape lo cierra y devuelve el foco al botón del menú', async () => {
		const { details } = openMenu();
		await fireEvent.keyDown(window, { key: 'Escape' });
		expect(details.open).toBe(false);
		expect(document.activeElement).toBe(details.querySelector('summary'));
	});

	it('el enlace de administración solo aparece para administradores', () => {
		const user = render(AccountMenu, { props: { signedIn: true, isAdmin: false } });
		expect(user.container.querySelector('a[href="/admin"]')).toBeNull();
		user.unmount();

		const admin = render(AccountMenu, { props: { signedIn: true, isAdmin: true } });
		expect(admin.container.querySelector('a[href="/admin"]')).not.toBeNull();
	});
});
