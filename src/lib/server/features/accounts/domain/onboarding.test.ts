import { describe, expect, it } from 'vitest';
import { onboardingStateOf, type OnboardingFacts } from './onboarding';

const none: OnboardingFacts = {
	dismissed: false,
	appLogin: false,
	usage: false,
	purchase: false,
	downloadAvailable: true,
	purchaseAvailable: true
};
const all: OnboardingFacts = { ...none, appLogin: true, usage: true, purchase: true };

describe('[BE-FR-129/CA1] primeros pasos', () => {
	it('sin actividad, los cuatro pasos están pendientes', () => {
		expect(onboardingStateOf(none)).toEqual({
			download: 'pending',
			appLogin: 'pending',
			firstOperation: 'pending',
			purchase: 'pending',
			visible: true
		});
	});

	it('iniciar sesión desde una app marca la descarga y el inicio de sesión', () => {
		const state = onboardingStateOf({ ...none, appLogin: true });

		expect(state.download).toBe('done');
		expect(state.appLogin).toBe('done');
		expect(state.firstOperation).toBe('pending');
	});

	it('sin enlace de descarga o sin compra, el paso lo dice y la tarjeta sigue', () => {
		const state = onboardingStateOf({
			...none,
			downloadAvailable: false,
			purchaseAvailable: false
		});

		expect(state.download).toBe('unavailable');
		expect(state.purchase).toBe('unavailable');
		expect(state.visible).toBe(true);
	});

	it('lo ya hecho cuenta aunque hoy no esté disponible', () => {
		const state = onboardingStateOf({
			...all,
			downloadAvailable: false,
			purchaseAvailable: false
		});

		expect(state.download).toBe('done');
		expect(state.purchase).toBe('done');
		expect(state.visible).toBe(false);
	});

	it('no se muestra con todo hecho ni después de cerrarla', () => {
		expect(onboardingStateOf(all).visible).toBe(false);
		expect(onboardingStateOf({ ...none, dismissed: true }).visible).toBe(false);
	});
});
