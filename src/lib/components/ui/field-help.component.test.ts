import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import type { HelpContent } from '$lib/shared/help';
import Checkbox from './Checkbox.svelte';
import CheckboxGroup from './CheckboxGroup.svelte';
import FileField from './FileField.svelte';
import OptionGroup from './OptionGroup.svelte';
import PasswordField from './PasswordField.svelte';
import Select from './Select.svelte';
import Textarea from './Textarea.svelte';
import TextField from './TextField.svelte';
import TranslationFields from './TranslationFields.svelte';

const options = [{ value: 'a', label: 'A' }];
const base = { id: 'c', name: 'c', label: 'Campo' };
const children = createRawSnippet(() => ({ render: () => '<span>Campo</span>' }));

const FIELDS: readonly (readonly [string, (help?: HelpContent) => unknown])[] = [
	['TextField', (help) => render(TextField, { props: { ...base, help } })],
	[
		'PasswordField',
		(help) => render(PasswordField, { props: { ...base, autocomplete: 'new-password', help } })
	],
	['Select', (help) => render(Select, { props: { ...base, options, help } })],
	['Textarea', (help) => render(Textarea, { props: { ...base, help } })],
	['FileField', (help) => render(FileField, { props: { ...base, help } })],
	[
		'Checkbox',
		(help) =>
			render(Checkbox, { props: { id: 'c', name: 'c', children, helpSubject: 'Campo', help } })
	],
	[
		'CheckboxGroup',
		(help) => render(CheckboxGroup, { props: { ...base, legend: 'Campo', options, help } })
	],
	[
		'OptionGroup',
		(help) => render(OptionGroup, { props: { name: 'c', legend: 'Campo', options, help } })
	]
];

describe('componentes de campo con ayuda (spec 011)', () => {
	it.each(FIELDS)('%s pone el «?» fuera de la etiqueta', (_name, mount) => {
		mount({ purpose: 'Sirve para probar.' });

		const button = screen.getByRole('button', { name: 'Ayuda sobre Campo' });
		expect(button.closest('label, legend')).toBeNull();
		expect(button.getAttribute('popovertarget')).toBe('c-help');
		expect(document.getElementById('c-help')?.textContent).toContain('Sirve para probar.');
	});

	it.each(FIELDS)('%s sin ayuda no pinta el botón', (_name, mount) => {
		mount();

		expect(screen.queryByRole('button', { name: /^Ayuda sobre/ })).toBeNull();
	});

	it('TranslationFields da a cada campo de cada idioma su propia ayuda', () => {
		render(TranslationFields, {
			props: {
				idPrefix: 't',
				fields: [{ key: 'name', label: 'Nombre', maxlength: 50, help: { purpose: 'Probar.' } }],
				values: {}
			}
		});

		const targets = [...document.querySelectorAll('[popover="auto"]')].map((panel) => panel.id);
		expect(targets.length).toBeGreaterThan(1);
		expect(new Set(targets).size).toBe(targets.length);
	});
});
