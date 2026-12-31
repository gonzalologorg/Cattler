# Cattler

Visor de partituras de piano con React, TypeScript, Tauri y Rust.

## Desarrollo

```powershell
npm install
npm run tauri dev
```

Para comprobar la compilación y las pruebas nativas

```powershell
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
```

## Importación

- MXL y MusicXML se interpretan directamente en la interfaz. El lector admite partituras partwise y timewise con alturas temperadas.
- Para PDF, JPG y PNG, Cattler ofrece el asistente de Audiveris si falta el motor. También puedes abrir **Motor OMR**.
- En Windows x64 y macOS, lee y acepta la licencia, descarga el instalador oficial dentro de Cattler y pulsa **Instalar Audiveris**. Completa el asistente del sistema y pulsa **Usar Audiveris** cuando se detecte la instalación.
- En otros sistemas se abre la página de publicaciones. La configuración manual permite localizar un ejecutable existente.
- Audiveris se instala por separado. Consulta [los avisos y condiciones de distribución](THIRD_PARTY_NOTICES.md).
- Rust ejecuta Audiveris por lotes en una carpeta temporal y devuelve la exportación MusicXML. La carpeta se elimina al terminar el proceso. Se rechazan exportaciones con varios movimientos para evitar perderlos silenciosamente.
- El selector de compases controla el teclado y los datos laterales. Los colores se asignan por instante de inicio dentro del pentagrama elegido. Si una altura se repite, el teclado utiliza el color de su primera aparición.

## Estado del prototipo

Los botones están en una barra de compases. Cuando Audiveris entrega un proyecto OMR compatible, la vista analizada muestra su imagen binaria con regiones seleccionables y resalta el compás activo. Se puede alternar con el documento original. Si no se pueden asociar las regiones con los compases MusicXML, se conserva la barra de selección. Los MXL independientes muestran una vista esquemática del compás, sin reproducir la maquetación original.

Los números indican el orden temporal dentro del pentagrama seleccionado. Las notas simultáneas comparten número. Si una tecla aparece varias veces, muestra todos sus números y conserva el color de la primera aparición.

## Audio y atajos

- Espacio selecciona y toca el siguiente grupo de notas. Mantenerlo pulsado sostiene el sonido hasta soltarlo.
- Las teclas físicas A W S E D F T G Y H U J K O L P ; corresponden a semitonos consecutivos desde Do4. Mantenerlas pulsadas sostiene las notas.
- También se pueden pulsar las teclas del piano y las cabezas de nota o filas de la vista esquemática.
- El audio utiliza muestras locales de Salamander Grand Piano de Alexander Holm bajo CC BY 3.0. Véase `public/piano/ATTRIBUTION.txt`.

## Recientes y caché

El menú **Abrir archivo** muestra hasta 20 rutas recientes. Al cargar la lista o intentar abrir una ruta desaparecida, se eliminan las entradas correspondientes.

En escritorio, Rust guarda la exportación MusicXML y el proyecto OMR en el directorio de datos de la aplicación. La clave SHA-256 combina el nombre del archivo y su tamaño. Una segunda huella del contenido evita reutilizar resultados cuando dos archivos tienen igual nombre y tamaño pero contenido diferente.

El arpegio Do4, Mi4, Sol4, Do5 se reproduce tras una transcripción nueva exitosa. Abrir un resultado de caché o importar MusicXML directamente no lo reproduce.

La conexión CLI está implementada y requiere una instalación local de Audiveris. Aún debe probarse con una instalación real y documentos representativos. El indicador de procesamiento es indeterminado. La visualización PDF depende del soporte del WebView. La distribución portable de Audiveris y Java sigue pendiente.

## Referencias

- [CLI de Audiveris](https://audiveris.github.io/audiveris/_pages/guides/advanced/cli/)
- [Estructura de archivos OMR](https://audiveris.github.io/audiveris/_pages/reference/outputs/omr/)
- [Formato MXL](https://www.w3.org/2021/06/musicxml40/tutorial/compressed-mxl-files/)
