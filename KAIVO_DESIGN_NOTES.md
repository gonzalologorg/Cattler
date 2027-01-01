# Diseño de Kaivo

La primera versión aplica la dirección Warm Digital a la aplicación React y Tauri existente.

## Recursos

- `src/kaivo-tokens.css` concentra la paleta, tipografías de respaldo, bordes y sombras.
- `src/App.css` define las superficies, el panel LCD, el visor, los controles y el teclado adaptable.
- `src/App.tsx` conserva la selección musical y presenta los datos disponibles en el LCD.
- `public/brand/` contiene las variantes SVG del símbolo. Los iconos de escritorio se generan desde el SVG principal con la CLI de Tauri.
- `src/i18n.tsx` reúne las traducciones de la interfaz.

## Decisiones de esta versión

La K vectorial es una aproximación a la imagen proporcionada y queda pendiente de aprobación visual. El símbolo y el nombre forman la marca en la barra superior. Se mantienen las tipografías del sistema como respaldo cuando las familias preferidas no están instaladas. No se descargan fuentes.

El amarillo identifica la selección y el verde la acción principal. Se conservan los colores musicales asociados al orden de las notas. El LCD muestra tonalidad, compás y notas disponibles, sin sugerir digitaciones inexistentes. Se mantiene un único tema oscuro.

El identificador interno de Tauri y las claves antiguas de almacenamiento se conservan para mantener la compatibilidad con los datos existentes.