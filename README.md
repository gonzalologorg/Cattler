<div align="center">
  <img src="public/brand/kaivo-mark.svg" width="96" height="96" alt="Kaivo logo">
  <h1>Kaivo</h1>
  <p><strong>Music Learning Companion</strong></p>
  <p>A piano score viewer that connects written notes with piano keys.</p>
  <p><a href="#english">English</a> · <a href="#español">Español</a></p>
</div>

![Kaivo showing the schematic score, musical information and piano keyboard](docs/images/kaivo-workspace.png)

## English

### What is Kaivo?

Kaivo is a free desktop application for studying piano scores. Import a score, select a measure and see where its notes appear on the piano keyboard. The right hand is shown in blue and the left hand in red. Color intensity reflects temporal distance from the selected note.

The schematic view displays notes and durations. Kaivo is designed as a visual learning companion.

### Download

Get the Windows x64 installer from [Releases](https://github.com/gonzalologorg/Cattler/releases). PDF and image recognition requires Audiveris, which is installed separately through the **OMR engine** assistant.

### How to use Kaivo

1. Select **Open file** or drag in a PDF, JPG, PNG, MXL or MusicXML file.
2. For PDFs and images, configure Audiveris in **OMR engine** if needed. MXL and MusicXML files are read directly.
3. Select a measure or click a note in the schematic view. The right panel shows the corresponding keys for both hands.
4. Use the left and right arrow keys to change measures. The up and down arrows select the hand. Hold **Space** to follow the rhythm and release it to stop.
5. Click piano keys to hear them, or use A W S E D F T G Y H U J K O L P ; on your computer keyboard.

Recent files and caching help avoid repeated processing. Missing original files are removed from the recent list. Playback uses the initial MusicXML tempo, or 100 BPM when none is specified. Tempo changes within the score are not yet applied.

### How it works

The interface uses React and TypeScript. Tauri connects it to Rust, which handles files, recent documents, caching and Audiveris execution. Audiveris exports MusicXML so Kaivo can read pitches, staves, measures and durations. Audio uses local Salamander Grand Piano samples.

Audiveris is an independent project and is not included in the Kaivo installer. Recognition depends on document quality and may contain errors. See [third-party notices](THIRD_PARTY_NOTICES.md).

### Development

Windows requirements include Node.js 22.12 or newer, npm, Rust and the Windows toolchain described in the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

```powershell
npm ci
npm run tauri dev
```

Build and test

```powershell
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
node --experimental-strip-types --test tests/scoreTimeline.test.mjs
npm run tauri build -- --bundles nsis
```

Windows installers are generated in `src-tauri/target/release/bundle/nsis/`.

### License

Kaivo is distributed under [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0-only). Code previously published under Apache 2.0 retains its notices and [Apache license](licenses/Apache-2.0.txt). Piano samples and other components retain their respective licenses. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

## Español

### ¿Qué es Kaivo?

Kaivo es una aplicación de escritorio gratuita para estudiar partituras de piano. Importa una partitura, selecciona un compás y observa dónde aparecen sus notas en el teclado. La mano derecha se muestra en azul y la izquierda en rojo. La intensidad indica la distancia temporal respecto a la nota seleccionada.

La vista esquemática muestra notas y duraciones. Kaivo está pensado como apoyo visual para el aprendizaje.

### Descargar

Descarga el instalador para Windows x64 desde [Releases](https://github.com/gonzalologorg/Cattler/releases). Para reconocer PDF e imágenes se necesita Audiveris, que se instala por separado mediante el asistente **Motor OMR**.

### Cómo usarlo

1. Selecciona **Abrir archivo** o arrastra un PDF, JPG, PNG, MXL o MusicXML.
2. Para PDF e imágenes, configura Audiveris desde **Motor OMR** si hace falta. Los archivos MXL y MusicXML se leen directamente.
3. Elige un compás o pulsa una nota del esquema. El panel derecho muestra las teclas correspondientes a ambas manos.
4. Usa las flechas izquierda y derecha para cambiar de compás. Las flechas arriba y abajo seleccionan la mano. Mantén **Espacio** para seguir el ritmo y suéltalo para detenerlo.
5. Pulsa las teclas del piano para escucharlas o utiliza A W S E D F T G Y H U J K O L P ; en el teclado físico.

Los documentos recientes y la caché ayudan a evitar procesamientos repetidos. Los archivos originales que desaparecen se eliminan de recientes. La reproducción utiliza el tempo inicial de MusicXML o 100 BPM si falta. Los cambios de tempo internos todavía no se aplican.

### Cómo funciona

La interfaz utiliza React y TypeScript. Tauri la conecta con Rust, que gestiona archivos, recientes, caché y ejecución de Audiveris. Audiveris exporta MusicXML para que Kaivo lea alturas, pentagramas, compases y duraciones. El audio utiliza muestras locales de Salamander Grand Piano.

Audiveris es un proyecto independiente y no se incluye en el instalador de Kaivo. El reconocimiento depende de la calidad del documento y puede contener errores. Consulta los [avisos de componentes externos](THIRD_PARTY_NOTICES.md).

### Desarrollo

Los requisitos para Windows incluyen Node.js 22.12 o posterior, npm, Rust y las herramientas de Windows indicadas en los [requisitos de Tauri](https://v2.tauri.app/start/prerequisites/).

```powershell
npm ci
npm run tauri dev
```

Compilar y comprobar

```powershell
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
node --experimental-strip-types --test tests/scoreTimeline.test.mjs
npm run tauri build -- --bundles nsis
```

Los instaladores de Windows se generan en `src-tauri/target/release/bundle/nsis/`.

### Licencia

Kaivo se distribuye bajo [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0-only). El código previamente publicado bajo Apache 2.0 conserva sus avisos y su [licencia Apache](licenses/Apache-2.0.txt). Las muestras de piano y otros componentes mantienen sus propias licencias. Consulta [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).