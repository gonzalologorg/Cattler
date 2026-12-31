# Cattler — Plan de proyecto

## Objetivo

Visualizar una partitura de piano importada como imagen o PDF. Al seleccionar un compás y un pentagrama, Cattler resalta las notas detectadas y muestra las teclas correspondientes. Pulsar una tecla permite escuchar su altura. El modelo interno representa eventos compatibles con MIDI. La exportación a archivo MIDI queda por definir. Quedan fuera del alcance inicial la edición de notación y la reproducción continua.

## Experiencia propuesta

1. Arrastrar un PDF, JPG o PNG, o elegirlo desde el selector. Mostrar páginas y progreso del reconocimiento.
2. Presentar la imagen original con una capa seleccionable sobre cada compás. El usuario elige un compás y puede navegar con el teclado.
3. Mostrar los dos pentagramas y controles de mano derecha e izquierda. Inicialmente corresponden al superior e inferior. La asignación puede cambiar en música con cruces de manos.
4. Mostrar la armadura y el compás detectados. Indicar incertidumbre y permitir corregir la interpretación local sin editar la partitura original.
5. Colorear las notas seleccionadas y sus teclas con la misma paleta. Ordenar por instante musical y asignar H = (360 × índice / N) módulo 360, con índices desde cero y N igual al número de grupos de notas simultáneas del pentagrama seleccionado. Saturación y luminosidad constantes. Para ocho grupos, el incremento es de 45°. El último grupo queda en 315° y el siguiente ciclo vuelve a rojo. Si se desea rojo en ambos extremos, definir una variante con 360/(N−1). Evitar división por cero y compartir color entre notas de un acorde.
6. Mostrar un teclado de 88 teclas con ampliación o desplazamiento en pantallas pequeñas. Una tecla pulsada emite un sonido breve mediante síntesis local. Añadir nombres de notas y marcas para que el color no sea la única señal.

## Investigación y representación

Un pentagrama tiene cinco líneas y cuatro espacios. La posición vertical de la cabeza determina el nombre diatónico y la octava según la clave. En piano son habituales sol y fa. Incorporar do como clave configurable por línea. Las líneas adicionales extienden el registro. La armadura modifica las alturas por defecto y las alteraciones accidentales modifican su ámbito dentro del compás. La tonalidad no se deduce de forma única de la armadura. Reconocer también cambios de clave y armadura, silencios, figuras, puntillos, ligaduras y acordes. La interpretación de voces y pentagramas puede diferir de la mano real.

MusicXML ofrece claves, armaduras, voces, pentagramas y duraciones. Su altura incluye nombre, alteración y octava. MIDI representa alturas y eventos de inicio y fin. Para alturas temperadas, número MIDI = 12 × (octava + 1) + clase diatónica en semitonos + alteración. C4 corresponde a 60. Conservar también la escritura original para distinguir sostenidos y bemoles equivalentes.

## Flujo técnico

1. Validar formato, tamaño y páginas. Rasterizar PDF por página con resolución suficiente y conservar la transformación de coordenadas. Normalizar orientación y contraste cuando haga falta.
2. Detectar sistemas, pentagramas y barras de compás. Estimar inclinación y distancia entre líneas. Asociar símbolos a cada pentagrama.
3. Reconocer claves, armaduras, métricas, cabezas, plicas, barras de unión, silencios y alteraciones. Interpretar posición y contexto musical. Resolver simultaneidad y duración por voz.
4. Crear eventos con página, sistema, pentagrama, compás, rectángulo de origen, nombre, alteración, octava, altura MIDI, inicio y duración racionales en pulsos de negra, voz y confianza cuando esté disponible.
5. Mostrar superposiciones usando la transformación de la imagen. Filtrar por compás y pentagrama. Mantener separadas la geometría y la interpretación para permitir ajustes.

## Arquitectura propuesta

El repositorio actual contiene una plantilla Tauri 2, React y TypeScript con backend Rust. React gestionará la vista de páginas, selección, capas y teclado. Web Audio puede producir las notas individuales tras una interacción del usuario. Rust coordinará archivos y trabajos cancelables. Mantener el motor OMR detrás de una interfaz intercambiable.

Evaluar Audiveris como referencia inicial. Produce MusicXML y datos OMR con geometría, combina técnicas de reconocimiento y admite corrección en su propia interfaz. Su licencia AGPL y las condiciones de distribución requieren evaluación antes de integrarlo. Un proceso externo añade requisitos de Java y empaquetado. Comparar con un prototipo propio de detección de líneas y símbolos sobre partituras impresas limpias. MusicXML por sí solo no garantiza coordenadas originales. Verificar la extracción de geometría y correspondencia de símbolos durante el prototipo.

## Fases y criterios de aceptación

1. **Prototipo visual.** Documento de ejemplo con eventos manuales, selección de compás y mano, colores compartidos y sonido al pulsar. Verificar navegación por teclado y escalado.
2. **Importación.** Abrir imágenes y PDF multipágina, mostrar progreso, cancelar y comunicar errores. Mantener alineación al ampliar y desplazar.
3. **Reconocimiento experimental.** Evaluar Audiveris y un conjunto pequeño de partituras impresas autorizadas. Medir detección de compases, correspondencia espacial, precisión y exhaustividad de alturas y exactitud de inicio y duración. Separar resultados por clave, calidad y complejidad.
4. **Interpretación y revisión.** Incorporar alteraciones, acordes y ligaduras. Señalar resultados dudosos y permitir seleccionar una altura alternativa o marcar un símbolo omitido. Conservar el original.
5. **Validación con usuarios.** Observar a pianistas principiantes y de distintos niveles al localizar notas. Medir tiempo hasta identificar una tecla, errores y comprensión de colores. Ajustar controles y accesibilidad.

## Alcance y decisiones pendientes

El primer reconocimiento se limita a partituras impresas claras de piano con dos pentagramas. Fotografías inclinadas, manuscritos, polifonía compleja, adornos y cruces de pentagrama requieren evaluación específica. No prometer precisión universal. Definir si se necesita exportar MIDI, cómo representar manos cruzadas, si el color sigue el orden temporal o cada cabeza individual y qué nivel de corrección desea el usuario. Los símbolos no reconocidos deben quedar visibles como inciertos.

## Fuentes

- [Audiveris y su motor OMR](https://github.com/Audiveris/audiveris)
- [Audiveris: geometría y límites de MusicXML](https://github.com/Audiveris/audiveris/wiki/Perspective)
- [W3C MusicXML: representación compatible con MIDI](https://www.w3.org/2021/06/musicxml40/tutorial/midi-compatible-part/)
- [W3C MusicXML: fundamentos de notación](https://www.w3.org/2021/06/musicxml40/tutorial/notation-basics/)
