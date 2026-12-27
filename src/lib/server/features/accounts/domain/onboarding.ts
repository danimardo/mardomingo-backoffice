// Tarjeta de primeros pasos (spec 011, BE-FR-129; PP-FR-002, PP-FR-003, PP-FR-005). Función pura: cada paso sale de un dato
// que ya existe. La descarga no se puede saber: se deduce del inicio de sesión desde una app (D3).

export type OnboardingStep = 'done' | 'pending' | 'unavailable';

export interface OnboardingFacts {
	/** La persona cerró la tarjeta: es definitivo (D5). */
	readonly dismissed: boolean;
	/** Ha iniciado sesión desde alguna app (el acceso a la web no cuenta). */
	readonly appLogin: boolean;
	readonly usage: boolean;
	readonly purchase: boolean;
	readonly downloadAvailable: boolean;
	readonly purchaseAvailable: boolean;
}

export interface OnboardingState {
	readonly download: OnboardingStep;
	readonly appLogin: OnboardingStep;
	readonly firstOperation: OnboardingStep;
	readonly purchase: OnboardingStep;
	readonly visible: boolean;
}

function stepOf(done: boolean, available: boolean): OnboardingStep {
	if (done) return 'done';
	return available ? 'pending' : 'unavailable';
}

export function onboardingStateOf(facts: OnboardingFacts): OnboardingState {
	const steps = {
		download: stepOf(facts.appLogin, facts.downloadAvailable),
		appLogin: stepOf(facts.appLogin, true),
		firstOperation: stepOf(facts.usage, true),
		purchase: stepOf(facts.purchase, facts.purchaseAvailable)
	};
	return {
		...steps,
		visible: !facts.dismissed && Object.values(steps).some((step) => step !== 'done')
	};
}
