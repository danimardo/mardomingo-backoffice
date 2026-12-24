// Cambio del idioma de la cuenta en el perfil (spec 007). Que el idioma esté activo lo comprueba `accounts`.
import * as z from 'zod';
import { LOCALES } from '$lib/shared/locale';

export const AccountLocaleSchema = z.strictObject({ locale: z.enum(LOCALES) });
