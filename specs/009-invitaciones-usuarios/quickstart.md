# Validación (009)

Requisitos: build en `APP_ENV=test` (correo en `.outbox`). Las suites se ejecutan en serie y solo cuando no haya otra validación en curso.

1. Como administrador, invitar a una dirección nueva con 10.000 créditos: un correo en el _outbox_, estado «pendiente», sin cuenta ni saldo.
2. Abrir el enlace dos veces (no se consume), aceptar sin JavaScript: panel con 10.000 créditos, movimiento «saldo de regalo», sin factura.
3. Reabrir el enlace: aviso de «enlace no válido», sin datos.
4. Invitar otra, reenviarla (el enlace viejo no vale) y anularla (el nuevo tampoco).
5. Invitar a una dirección, registrarse por `/registro` y verificar: no se abona nada. Abrir el enlace y fijar otra contraseña: el regalo se abona una vez, la contraseña anterior no entra y la sesión anterior está cerrada.
6. Avanzar 37 días y ejecutar la tarea `retention`: sin correo, mensaje ni enlace.
7. Revisar `/admin/auditoria` (sin correos) y `/admin/estadisticas` (saldo regalado y altas por invitación).

Comandos: `pnpm test:related …`, `pnpm test`, `pnpm test:http`, `pnpm check`, `pnpm lint`, `pnpm build`, `pnpm test:e2e`.
Ver [contracts/web-routes.md](./contracts/web-routes.md) y [data-model.md](./data-model.md).
