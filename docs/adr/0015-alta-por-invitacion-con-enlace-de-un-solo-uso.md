# 0015. Alta por invitación con enlace de un solo uso

## Estado

Aceptado (2026-12-23, spec 009; autorizado por el propietario).

## Contexto

El administrador quiere dar de alta personas por su correo y regalarles saldo. La cuenta, las aceptaciones y el saldo deben crearse todo o
nada, y el enlace no puede recuperarse desde la base de datos. Better Auth no ofrece invitaciones para este caso y su alta (`signUpEmail`) es
asíncrona y crea la cuenta sin verificar.

## Decisión

1. Enlace con un token aleatorio de 32 bytes propio de la invitación; en la base solo su `sha256`. Vale 7 días y un uso.
2. Al aceptar, la contraseña se resume con `hashPassword` de Better Auth fuera de la transacción y `accounts` inserta `user` (verificada) y
   `account` junto con las aceptaciones y el saldo en una sola transacción.

## Alternativas consideradas

- `signUpEmail` y marcar verificada después: no es atómico.
- Plugin `magicLink` u `organization` de Better Auth: inician sesión o modelan organizaciones; no llevan saldo, estados ni reenvío.
- Enlace firmado sin estado: no se puede anular ni hacer de un solo uso.

## Consecuencias

- `accounts` escribe en las tablas de Better Auth con su formato de credencial; al actualizar Better Auth, el test de integración que inicia
  sesión con una cuenta invitada debe pasar.
- No hay hashing de contraseñas ni sesiones propios.
- El principio III prohíbe «tokens propios». Aquí se entiende, como en el ADR 0013, referido a los tokens de autenticación y de sesión: el
  de invitación solo permite crear una cuenta una vez. Si el propietario lo lee en sentido estricto, hay que enmendar la constitución antes
  de implementar.
