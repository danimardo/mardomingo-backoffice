# Pruebas reales de LexVox

Lista para comprobar la IA de LexVox en producción con los proveedores de verdad. Las ejecuta el propietario, en orden. Gasta unos
165 créditos de la cuenta de prueba y unos céntimos de OpenRouter y de Google. Precios y topes consultados el 2027-01-01 en
`GET /api/v1/app/status`; si cambian, cambian también los importes esperados.

Los comandos se probaron el 2027-01-01 contra una instancia local con proveedores simulados. Con los proveedores reales están
**sin verificar**: es lo que comprueba esta lista.

## 0. Topes: hecho el 2027-01-01

DeepSeek V4.1 Flash pasó a costar 0,13 USD de entrada y 0,59 USD de salida por millón de tokens, y el coste máximo estimado dejó de
caber en el tope de cuatro operaciones: se rechazaban con `413 OPERATION_TOO_EXPENSIVE`, sin cobrar, si la app no pedía una salida más
corta. Se subieron en el panel de producción y se comprobó en `GET /api/v1/app/status`:

| Operaciones                              | Tope anterior | Tope actual (`maxCostMicro`) | Máximo estimado con 100.000 caracteres |
| ---------------------------------------- | ------------: | ---------------------------: | -------------------------------------: |
| `translate_eco` y `layout_eco`           |    3 créditos |       15 créditos (15000000) |                                  13,86 |
| `translate_balanced` y `layout_balanced` |   11 créditos |       30 créditos (30000000) |                                  28,28 |

El tope solo limita lo que se reserva: se cobra el coste real. Los importes suponen 3 caracteres por token, el valor por defecto. Si el
precio del modelo vuelve a subir, hay que revisarlos.

Las otras once operaciones de texto e imagen funcionan con textos normales, pero con sus topes actuales rechazan los cercanos a
100.000 caracteres.

## 1. Preparar la cuenta

1. Usa una cuenta normal y verificada, no la de administración.
2. En `/admin/usuarios`, abre su ficha y súmale **300 créditos** con «Ajuste de saldo».
3. Abre PowerShell 7 (`pwsh`) y pega este bloque. Pide el correo y la contraseña de esa cuenta.

<!-- bloque: preparar -->

```powershell
$api = 'https://backend.mardomingo.com/api/v1'
$cab = @{ 'X-App-Id' = 'lexvox'; 'X-App-Version' = '1.0.0'; 'X-Device-Name' = 'Pruebas LexVox' }
$cuenta = Get-Credential -Message 'Cuenta de prueba'
$datos = @{ email = $cuenta.UserName; password = $cuenta.GetNetworkCredential().Password } | ConvertTo-Json
$sesion = Invoke-RestMethod "$api/auth/login" -Method Post -Headers $cab -ContentType 'application/json; charset=utf-8' -Body $datos
$cab.Authorization = "Bearer $($sesion.token)"

function Saldo { (Invoke-RestMethod "$api/me" -Headers $cab).balance.availableMicro / 1e6 }

function Probar($ruta, $cuerpo, $clave = [guid]::NewGuid().ToString()) {
	$antes = Saldo
	$reloj = [Diagnostics.Stopwatch]::StartNew()
	$r = Invoke-WebRequest "$api/ai/$ruta" -Method Post -Headers ($cab + @{ 'Idempotency-Key' = $clave }) `
		-ContentType 'application/json; charset=utf-8' -Body ($cuerpo | ConvertTo-Json -Depth 8) -SkipHttpErrorCheck -TimeoutSec 400
	$segundos = [math]::Round($reloj.Elapsed.TotalSeconds, 1)
	$j = $null
	try { $j = $r.Content | ConvertFrom-Json } catch { Write-Host 'La respuesta no es JSON: la ha cortado o sustituido el proxy.' }
	$script:ultima = $j
	[pscustomobject]@{
		HTTP       = [int]$r.StatusCode
		Error      = $j.error.code
		Cobrado    = $j.chargedMicro / 1e6
		BajaSaldo  = [math]::Round($antes - (Saldo), 6)
		Segundos   = $segundos
		MB         = [math]::Round($r.RawContentLength / 1e6, 1)
		Entrada    = $j.usage.inputTokens
		Salida     = $j.usage.outputTokens
		Caracteres = $j.characters
		AudioSeg   = $j.durationMs / 1000
		Texto      = $j.text
	} | Format-List
}

function GuardarAudio($fichero) {
	$pcm = [Convert]::FromBase64String($ultima.audio)
	$w = [IO.BinaryWriter]::new([IO.File]::Create($fichero))
	$w.Write([Text.Encoding]::ASCII.GetBytes('RIFF')); $w.Write([int](36 + $pcm.Length))
	$w.Write([Text.Encoding]::ASCII.GetBytes('WAVEfmt ')); $w.Write([int]16); $w.Write([int16]1); $w.Write([int16]1)
	$w.Write([int]24000); $w.Write([int]48000); $w.Write([int16]2); $w.Write([int16]16)
	$w.Write([Text.Encoding]::ASCII.GetBytes('data')); $w.Write([int]$pcm.Length); $w.Write($pcm); $w.Close()
	Invoke-Item $fichero
}

"Saldo: $(Saldo) créditos"
```

Debe salir el saldo de la cuenta. En todas las pruebas, **`Cobrado` y `BajaSaldo` tienen que coincidir**.

## 2. Traducción económica

<!-- bloque: eco -->

```powershell
$texto = 'The old lighthouse keeper climbed the stairs every night. He never missed a single one in forty years.'
Probar chat @{ operation = 'translate_eco'; messages = @(@{ role = 'system'; content = 'Traduce al español. Devuelve solo la traducción.' }, @{ role = 'user'; content = $texto }) }
```

Esperado: `HTTP 200`, la traducción correcta y con tildes, y un cobro **muy inferior a 1 crédito**. Si sale `413
OPERATION_TOO_EXPENSIVE`, el precio del modelo ha vuelto a subir: revisa el paso 0.

## 3. Traducción equilibrada

<!-- bloque: balanced -->

```powershell
Probar chat @{ operation = 'translate_balanced'; messages = @(@{ role = 'system'; content = 'Traduce al español. Devuelve solo la traducción.' }, @{ role = 'user'; content = $texto }) }
```

Esperado: `HTTP 200`. Tarda más y `Salida` es mayor que en la económica, porque razona antes de responder y eso se cobra.
Debería costar menos de 5 créditos.

Comprobación del precio, en las pruebas 2 y 3: `Cobrado` no supera `Entrada × 0,000267 + Salida × 0,001212` créditos, salvo unas milésimas de redondeo.

## 4. Imagen

Cambia la ruta por una foto o una página escaneada de menos de 2 MB (JPG).

<!-- bloque: imagen -->

```powershell
$foto = 'C:\ruta\a\tu\foto.jpg'
$url = 'data:image/jpeg;base64,' + [Convert]::ToBase64String([IO.File]::ReadAllBytes($foto))
Probar chat @{ operation = 'vision_eco'; messages = @(@{ role = 'user'; content = @(@{ type = 'text'; text = 'Describe esta imagen en dos frases.' }, @{ type = 'image_url'; image_url = @{ url = $url } }) }) }
```

Esperado: `HTTP 200`, una descripción que corresponde a la foto y un cobro que normalmente no llega a 1 crédito.

## 5. Voz corta con dos voces

<!-- bloque: voz -->

```powershell
$dialogo = @(@{ speaker = 'A'; text = 'Hola, Lucía. ¿Has leído el último capítulo?' }, @{ speaker = 'B'; text = 'Sí, anoche. ¡Qué final tan inesperado!' })
Probar speech @{ operation = 'speech_eco'; language = 'es'; turns = $dialogo; voices = @{ A = 'v03'; B = 'v04' } }
GuardarAudio "$HOME\Downloads\lexvox-eco.wav"
Probar speech @{ operation = 'speech_balanced'; language = 'es'; turns = $dialogo; voices = @{ A = 'v03'; B = 'v04' } }
GuardarAudio "$HOME\Downloads\lexvox-balanced.wav"
```

Esperado: `HTTP 200` en las dos y dos voces distintas, sin cortes y con buena pronunciación. El cobro es exacto: **`Caracteres ×
0,0583845`**, unos 5 créditos cada una.

## 6. Voz larga: la prueba del proxy

Es la más importante: la respuesta ocupa unos 11 MB y nunca se ha comprobado que el proxy la deje pasar.

<!-- bloque: larga -->

```powershell
$clave = [guid]::NewGuid().ToString()
$largo = @{ operation = 'speech_eco'; language = 'es'; turns = @(@{ speaker = 'A'; text = ('El faro llevaba cuarenta años encendido y nadie recordaba una sola noche sin su luz. ' * 29).Trim() }); voices = @{ A = 'v03' } }
Probar speech $largo $clave
GuardarAudio "$HOME\Downloads\lexvox-largo.wav"
```

Esperado: `HTTP 200`, entre 8 y 13 MB, dos o tres minutos de audio que se oyen **hasta el final** y unos 144 créditos.

Si falla con `502`, `504` o «La respuesta no es JSON», apunta los segundos: viene del proxy y señala su límite de tiempo o de tamaño,
porque los fallos del proveedor de voz responden `503` con su código. Mira también en `/panel/movimientos` si se ha cobrado.

## 7. Que no se cobre dos veces ni de más

Ejecuta la primera línea antes de diez minutos desde la prueba 6, en la misma ventana.

<!-- bloque: seguridad -->

```powershell
Probar speech $largo $clave
Probar chat @{ operation = 'glossary_eco'; maxChargeMicro = 1; messages = @(@{ role = 'user'; content = $texto }) }
```

Esperado: la primera da `409 DUPLICATE_REQUEST` y la segunda `413 CHARGE_LIMIT_EXCEEDED`. En las dos, `BajaSaldo` es **0**.

## 8. Comprobar el dinero en los paneles

1. `/panel/consumo`, con la cuenta de prueba: salen las operaciones correctas con los mismos créditos que en PowerShell.
2. `/admin/estadisticas`: el coste real y el cobrado del día son coherentes. El margen ronda ×2 en texto e imagen y ×1,5 en voz.
3. Panel de OpenRouter: el coste de cada petición coincide con el coste real en dólares del punto anterior.
4. Facturación de Google: la voz se estima a 0,04 USD por 1.000 caracteres, así que el coste de Google debe quedar **por debajo** de
   unos 0,11 USD en total. Puede tardar un día en aparecer.

## 9. Al terminar

Cierra la sesión de prueba:

<!-- bloque: salir -->

```powershell
Invoke-RestMethod "$api/auth/logout" -Method Post -Headers $cab
```

## Resultado

| Prueba                   | Resultado | HTTP | Cobrado | Segundos | Observaciones |
| ------------------------ | --------- | ---- | ------- | -------- | ------------- |
| 2. Traducción eco        | pendiente |      |         |          |               |
| 3. Traducción balanced   | pendiente |      |         |          |               |
| 4. Imagen                | pendiente |      |         |          |               |
| 5. Voz corta eco         | pendiente |      |         |          |               |
| 5. Voz corta balanced    | pendiente |      |         |          |               |
| 6. Voz larga             | pendiente |      |         |          |               |
| 7. Repetida              | pendiente |      |         |          |               |
| 7. Límite por petición   | pendiente |      |         |          |               |
| 8. Dinero en los paneles | pendiente |      |         |          |               |
