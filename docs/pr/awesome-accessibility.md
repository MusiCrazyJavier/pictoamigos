# PR para `lukeslp/awesome-accessibility`

- **Repositorio:** <https://github.com/lukeslp/awesome-accessibility>
- **Archivo a editar:** `README.md`
- **Sección:** `Assistive technology` → `### Speech and AAC`
- **Dónde va la línea:** en orden alfabético, **entre** `Personal Voice` y `Proloquo4Text`.
- **Necesitas:** tu cuenta de GitHub (el fork y el PR salen de ella).

## Línea exacta que hay que añadir

```markdown
- [PictoAmigos](https://github.com/MusiCrazyJavier/pictoamigos) - Free AAC app for autistic children using ARASAAC pictograms with on-device speech, sentence building, visual schedules and offline use; Android, Windows, Linux, macOS and PWA. Open source (GPL-3.0-or-later); interface and voice are in Spanish (Mexico) only.
```

Contexto (así queda en la lista):

```markdown
- [Personal Voice](https://support.apple.com/en-us/104993) - Built-in iPhone, iPad and Mac feature that creates a synthesized voice that sounds like you, from recorded phrases, for use with Live Speech and AAC apps. Generated on the device.
- [PictoAmigos](https://github.com/MusiCrazyJavier/pictoamigos) - Free AAC app for autistic children using ARASAAC pictograms with on-device speech, sentence building, visual schedules and offline use; Android, Windows, Linux, macOS and PWA. Open source (GPL-3.0-or-later); interface and voice are in Spanish (Mexico) only.
- [Proloquo4Text](https://www.assistiveware.com/products/proloquo4text) - Text-based AAC app for iOS from AssistiveWare, with word prediction and natural voices. One-time purchase.
```

## Pasos en GitHub (sin instalar nada)

1. Abre <https://github.com/lukeslp/awesome-accessibility> y pulsa **Fork** → **Create fork**.
2. En tu fork, abre `README.md` y pulsa el lápiz (**Edit this file**).
3. Busca `Personal Voice` (Ctrl+F / Cmd+F) y añade la línea de arriba justo después.
4. Pulsa **Commit changes…**, escribe `Add PictoAmigos to Speech and AAC` y confirma.
5. Pulsa **Contribute** → **Open pull request**, copia el título y la descripción de abajo y
   pulsa **Create pull request**.

## Texto del PR

**Título:**

```
Add PictoAmigos to Speech and AAC
```

**Descripción:**

```markdown
### What I am adding

PictoAmigos, a free and open-source AAC app for autistic children (Spanish, Mexico) that uses
ARASAAC pictograms with on-device speech and works offline.

### Where

`Assistive technology → Speech and AAC`, in alphabetical order between *Personal Voice* and
*Proloquo4Text*.

### Why it is useful

- Free and open source (GPL-3.0-or-later); no ads, accounts, analytics or tracking.
- Uses ARASAAC pictograms (CC BY-NC-SA, attribution included in the app) and on-device neural
  speech (Kitten TTS 2), so no cloud service is required.
- Includes sentence building, visual schedules, printable sheets, a pronunciation-practice
  section and games; runs on Android, Windows, Linux, macOS and as an installable PWA.
- Honest limits: the interface and voice are in Spanish (Mexico) only; it is a beta (0.3.x).

Self-submission: I am the author and maintainer of PictoAmigos.

Links:
- Source and downloads: https://github.com/MusiCrazyJavier/pictoamigos
- Try it in the browser: https://musicrazyjavier.github.io/pictoamigos/
```

## Notas

- El PR dispara dos comprobaciones automáticas: enlaces ([lychee](https://lychee.cli.rs/)) y
  formato ([awesome-lint](https://github.com/sindresorhus/awesome-lint)). La línea ya sigue el
  formato `- [Nombre](url) - Descripción en 1–2 frases. Open source (licencia).` y menciona el
  límite de idioma, como pide su `CONTRIBUTING.md`.
- El enlace apunta al repositorio (código y descargas), igual que otras entradas abiertas de la
  lista (p. ej. *AAC Board AI*).
