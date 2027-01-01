<div align="center">
  <img src="public/brand/kaivo-mark.svg" width="96" height="96" alt="Logo de Kaivo">
  <h1>Kaivo</h1>
  <p><strong>Music Learning Companion</strong></p>
  <p>Visor de partituras de piano para explorar la relación entre las notas y el teclado.</p>
</div>

![Kaivo con la vista esquemática, información musical y teclado](docs/images/kaivo-workspace.png)

## Qué es Kaivo

Kaivo es una aplicación de escritorio gratuita para estudiar partituras de piano. Importa una partitura, selecciona un compás y observa dónde se encuentran sus notas en el teclado. La mano derecha se muestra en azul y la izquierda en rojo. La intensidad indica la proximidad temporal a la nota seleccionada.

La vista esquemática muestra notas y duraciones. Kaivo está pensado como apoyo visual para el aprendizaje y no como editor de notación.

## Descargar

Consulta los instaladores disponibles en [Releases](https://github.com/gonzalologorg/Cattler/releases). La primera publicación incluye un instalador para Windows x64. Para reconocer PDF e imágenes se necesita Audiveris, que se instala por separado mediante el asistente **Motor OMR**.

## Cómo usarlo

1. Abre Kaivo y selecciona **Abrir archivo**, o arrastra un PDF, JPG, PNG, MXL o MusicXML.
2. Para PDF e imágenes, configura Audiveris desde **Motor OMR** si aún no está instalado. Los archivos MXL y MusicXML se leen directamente.
3. Elige un compás o pulsa una nota del esquema para seleccionar su instante. El panel derecho muestra las teclas correspondientes y el piano indica ambas manos.
4. Usa las flechas izquierda y derecha para cambiar de compás. Las flechas arriba y abajo seleccionan la mano. Mantén **Espacio** para seguir el ritmo y suéltalo para detenerlo.
5. Pulsa las teclas del piano para escucharlas. También puedes utilizar A W S E D F T G Y H U J K O L P ; en el teclado físico.

Los documentos recientes y la caché ayudan a evitar procesamientos repetidos. Si el archivo original desaparece, se elimina de recientes. El tempo inicial de MusicXML guía la reproducción; si falta se usan 100 BPM. Los cambios de tempo internos todavía no se aplican.

## Cómo funciona

La interfaz utiliza React y TypeScript. Tauri conecta la aplicación con Rust, que gestiona archivos, recientes, caché y la ejecución de Audiveris. Audiveris exporta MusicXML para que Kaivo lea las alturas, pentagramas, compases y duraciones. El sonido utiliza muestras locales de Salamander Grand Piano.

Audiveris es un proyecto independiente y no se incluye en el instalador de Kaivo. El reconocimiento depende de la calidad del documento y puede contener errores. Consulta [los avisos de componentes externos](THIRD_PARTY_NOTICES.md).

## Desarrollo

Requisitos para Windows

- Node.js 22.12 o posterior y npm
- Rust con la cadena de herramientas de Windows y los requisitos de [Tauri](https://v2.tauri.app/start/prerequisites/)

```powershell
npm ci
npm run tauri dev
```

Para compilar y comprobar

```powershell
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
node --experimental-strip-types --test tests/scoreTimeline.test.mjs
npm run tauri build -- --bundles nsis
```

Los instaladores de Windows se generan en `src-tauri/target/release/bundle/nsis/`.

## Licencia

Kaivo se distribuye bajo [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0-only). El código previamente publicado bajo Apache 2.0 conserva sus avisos y su licencia en [licenses/Apache-2.0.txt](licenses/Apache-2.0.txt). Las muestras de piano y otros componentes mantienen sus propias condiciones. Consulta [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).