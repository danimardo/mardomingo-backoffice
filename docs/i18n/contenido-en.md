# Inglés del contenido de administración (spec 007, T055)

El propietario (o quien él autorice) lo introduce en los campos «Otros idiomas» del panel. Lo que quede sin rellenar se ve en
español. Sale de los datos sembrados en el repositorio: **lo que se haya cambiado o añadido en producción (anuncios, textos
tras verificar, mensajes de mantenimiento, otras apps como LexVox, nombres de paquetes) no se ha podido leer** y hay que
revisarlo en el panel.

## App `secretario` (`/admin/apps/secretario`)

| Campo       | Español       | English                                |
| ----------- | ------------- | -------------------------------------- |
| Nombre      | Secretario AI | Secretario AI                          |
| Descripción | (vacía)       | (si se escribe en español, traducirla) |

## Operaciones (`/admin/apps/secretario/operaciones/<clave>`)

| Clave                 | Nombre (es)             | Name (en)           | Grupo (es)         | Group (en)       |
| --------------------- | ----------------------- | ------------------- | ------------------ | ---------------- |
| `improve`             | Procesar                | Process             | Corrector          | Proofreader      |
| `enhance`             | Mejorar                 | Improve             | Corrector          | Proofreader      |
| `fix`                 | Corregir                | Correct             | Corrector          | Proofreader      |
| `beautify`            | Embellecer Markdown     | Tidy up Markdown    | Corrector          | Proofreader      |
| `translate`           | Traducir                | Translate           | Corrector          | Proofreader      |
| `image-transcription` | Transcripción de imagen | Image transcription | Corrector          | Proofreader      |
| `direct-prompt`       | Prompt directo          | Direct prompt       | PRO                | PRO              |
| `custom-prompt`       | Prompts personalizados  | Custom prompts      | PRO                | PRO              |
| `adhoc-prompt`        | Prompt ad hoc           | Ad hoc prompt       | PRO                | PRO              |
| `transcription`       | Transcripción de audio  | Audio transcription | Voxtral + respaldo | Voxtral + backup |
| `image-generation`    | Generación de imagen    | Image generation    | (ver panel)        |                  |

## Paquetes (`/admin/economia`)

| Español   | English  |
| --------- | -------- |
| Pack 5 €  | €5 pack  |
| Pack 10 € | €10 pack |
| Pack 25 € | €25 pack |

## App LexVox (si está dada de alta)

| Campo       | Español                                              | English                                                |
| ----------- | ---------------------------------------------------- | ------------------------------------------------------ |
| Descripción | App de escritorio que traduce libros y crea podcasts | Desktop app that translates books and creates podcasts |
