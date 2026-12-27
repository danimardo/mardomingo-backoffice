# Contrato del componente de ayuda

```ts
interface HelpContent {
	readonly purpose: string;
	readonly example?: string | undefined;
	readonly effects?: string | undefined;
	readonly recommended?: string | undefined;
}
```

- `ui/FieldHelp.svelte`: `{ id: string; subject: string; help: HelpContent }`. `id` es el del campo (único en la página); el panel es
  `${id}-help`. `subject` es la etiqueta visible: nombre accesible del botón «Ayuda sobre {subject}».
- Marcado: `<button type="button" popovertarget>` de 44 × 44 px **fuera** del `<label>`, y `<div popover="auto">` con encabezado, las
  partes presentes como lista de definiciones y un botón «Cerrar» (`popovertargetaction="hide"`). Superficie opaca, tokens, sin `style`.
- No entra en `aria-describedby` del campo (la línea visible `hint` sigue haciéndolo).
- Componentes de campo de `ui/` (`TextField`, `PasswordField`, `Select`, `Textarea`, `Checkbox`, `CheckboxGroup`, `OptionGroup`,
  `FileField`, `TranslationFields`): propiedad `help`. `Card`, `BalanceHero` y `PackCard`: propiedad `help`, botón abajo a la derecha.
- No cambian `name`, `value`, validaciones ni acciones.
