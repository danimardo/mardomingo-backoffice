// Datos de `accounts` para la tarjeta de primeros pasos y su cierre (spec 011, BE-FR-129). Solo `accounts` escribe
// `user.onboarding_dismissed_at`.
import { and, eq, isNull } from 'drizzle-orm';
import type { Db } from '$lib/server/db/client';
import type { Clock } from '$lib/server/adapters/clock/clock';
import type { Logger } from '$lib/server/logging/logger';
import { user, userAppActivity } from './schema';

export interface OnboardingAccountFacts {
	readonly dismissed: boolean;
	/** Ha iniciado sesión desde alguna app: el acceso a la web no deja fila en `user_app_activity`. */
	readonly appLogin: boolean;
}

export function onboardingFactsOf(db: Db, userId: string): OnboardingAccountFacts {
	const row = db
		.select({ dismissedAt: user.onboardingDismissedAt })
		.from(user)
		.where(eq(user.id, userId))
		.get();
	const login = db
		.select({ appId: userAppActivity.appId })
		.from(userAppActivity)
		.where(eq(userAppActivity.userId, userId))
		.limit(1)
		.get();
	return { dismissed: (row?.dismissedAt ?? null) !== null, appLogin: login !== undefined };
}

/** Cierre definitivo (D5). Repetirlo no cambia la fecha ni vuelve a registrar el evento. */
export function dismissOnboarding(
	deps: { readonly db: Db; readonly clock: Clock; readonly logger: Logger },
	userId: string
): void {
	const { changes } = deps.db
		.update(user)
		.set({ onboardingDismissedAt: deps.clock.now() })
		.where(and(eq(user.id, userId), isNull(user.onboardingDismissedAt)))
		.run();
	if (changes > 0) deps.logger.child({ userId }).emit('accounts.onboarding.dismissed', {});
}
