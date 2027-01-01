import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";

export type Language = "es" | "en" | "fr" | "pt";
export const languages: { code: Language; label: string }[] = [
  { code: "es", label: "Español" }, { code: "en", label: "English" },
  { code: "fr", label: "Français" }, { code: "pt", label: "Português" }
];
// Spanish is the fallback. Entries are English, French and Portuguese.
const translations: Record<string, [string, string, string]> = {
  "Acerca de": ["About", "À propos", "Sobre"],
  "Teclas pulsadas": ["Pressed keys", "Touches enfoncées", "Teclas pressionadas"],
  "Mantener para seguir el ritmo": ["Hold to follow the rhythm", "Maintenir pour suivre le rythme", "Manter para seguir o ritmo"],
  "Seleccionar mano": ["Select hand", "Sélectionner la main", "Selecionar mão"],
  "Azul para la mano derecha y rojo para la izquierda.": ["Blue for the right hand and red for the left.", "Bleu pour la main droite et rouge pour la gauche.", "Azul para a mão direita e vermelho para a esquerda."],
  "Music Learning Companion": ["Music Learning Companion", "Compagnon d’apprentissage musical", "Companheiro de aprendizado musical"],
  "Lectura musical": ["Music readout", "Lecture musicale", "Leitura musical"],
  "Idioma": ["Language", "Langue", "Idioma"],
  "Visor de partituras": ["Sheet music viewer", "Lecteur de partitions", "Visualizador de partituras"],
  "Motor OMR": ["OMR engine", "Moteur OMR", "Motor OMR"],
  "Abrir archivo": ["Open file", "Ouvrir un fichier", "Abrir arquivo"],
  "Abrir partitura": ["Open score", "Ouvrir une partition", "Abrir partitura"],
  "Selecciona un documento para continuar": ["Select a document to continue", "Sélectionnez un document pour continuer", "Selecione um documento para continuar"],
  "Cerrar menú": ["Close menu", "Fermer le menu", "Fechar menu"],
  "Examinar archivos": ["Browse files", "Parcourir les fichiers", "Procurar arquivos"],
  "PDF, JPG, PNG, MXL o MusicXML": ["PDF, JPG, PNG, MXL or MusicXML", "PDF, JPG, PNG, MXL ou MusicXML", "PDF, JPG, PNG, MXL ou MusicXML"],
  "Recientes": ["Recent", "Récents", "Recentes"],
  "Todavía no hay partituras recientes.": ["No recent scores yet.", "Aucune partition récente pour le moment.", "Ainda não há partituras recentes."],
  "Partitura": ["Score", "Partition", "Partitura"],
  "Área de visualización": ["Viewing area", "Zone d’affichage", "Área de visualização"],
  "Desde caché": ["From cache", "Depuis le cache", "Do cache"],
  "Ver documento": ["View document", "Voir le document", "Ver documento"],
  "Vista esquemática": ["Schematic view", "Vue schématique", "Vista esquemática"],
  "Vista analizada": ["Analyzed view", "Vue analysée", "Vista analisada"],
  "Ver original": ["View original", "Voir l’original", "Ver original"],
  "Cerrar partitura": ["Close score", "Fermer la partition", "Fechar partitura"],
  "Sin archivo": ["No file", "Aucun fichier", "Sem arquivo"],
  "Seleccionar compás": ["Select measure", "Sélectionner une mesure", "Selecionar compasso"],
  "Compases": ["Measures", "Mesures", "Compassos"],
  "Procesando partitura": ["Processing score", "Traitement de la partition", "Processando partitura"],
  "Interpretando el documento…": ["Interpreting document…", "Interprétation du document…", "Interpretando o documento…"],
  "La vista previa PDF no está disponible en este entorno.": ["PDF preview is unavailable in this environment.", "L’aperçu PDF est indisponible dans cet environnement.", "A prévia PDF não está disponível neste ambiente."],
  "Partitura importada": ["Imported score", "Partition importée", "Partitura importada"],
  "Tu partitura comienza aquí": ["Your score starts here", "Votre partition commence ici", "Sua partitura começa aqui"],
  "Arrastra una partitura a esta área": ["Drag a score into this area", "Glissez une partition dans cette zone", "Arraste uma partitura para esta área"],
  "o selecciona un archivo de tu equipo.": ["or select a file from your device.", "ou sélectionnez un fichier de votre appareil.", "ou selecione um arquivo do seu dispositivo."],
  "Seleccionar archivo": ["Select file", "Sélectionner un fichier", "Selecionar arquivo"],
  "Información": ["Information", "Informations", "Informações"],
  "Datos de la partitura": ["Score details", "Détails de la partition", "Dados da partitura"],
  "Tonalidad": ["Key signature", "Tonalité", "Tonalidade"],
  "Sin detectar": ["Not detected", "Non détecté", "Não detectado"],
  "Compás seleccionado": ["Selected measure", "Mesure sélectionnée", "Compasso selecionado"],
  "Sin seleccionar": ["None selected", "Aucune sélection", "Nenhum selecionado"],
  "Notas en el compás": ["Notes in measure", "Notes dans la mesure", "Notas no compasso"],
  "Mano para previsualizar": ["Hand to preview", "Main à prévisualiser", "Mão para visualizar"],
  "Selecciona el pentagrama que quieres visualizar.": ["Select the staff to display.", "Sélectionnez la portée à afficher.", "Selecione a pauta que deseja visualizar."],
  "Mano derecha": ["Right hand", "Main droite", "Mão direita"],
  "Mano izquierda": ["Left hand", "Main gauche", "Mão esquerda"],
  "Los colores siguen el orden de las notas del pentagrama seleccionado.": ["Colors follow the note order on the selected staff.", "Les couleurs suivent l’ordre des notes de la portée sélectionnée.", "As cores seguem a ordem das notas da pauta selecionada."],
  "Importa una partitura para consultar sus compases.": ["Import a score to explore its measures.", "Importez une partition pour consulter ses mesures.", "Importe uma partitura para consultar seus compassos."],
  "Teclado de piano": ["Piano keyboard", "Clavier de piano", "Teclado de piano"],
  "Piano interactivo": ["Interactive piano", "Piano interactif", "Piano interativo"],
  "Explora las notas del teclado": ["Explore the keyboard notes", "Explorez les notes du clavier", "Explore as notas do teclado"],
  "Pulsa una tecla para escuchar": ["Press a key to listen", "Appuyez sur une touche pour écouter", "Pressione uma tecla para ouvir"],
  "Atajos de teclado": ["Keyboard shortcuts", "Raccourcis clavier", "Atalhos de teclado"],
  "Cambiar compás": ["Change measure", "Changer de mesure", "Mudar compasso"],
  "Siguiente nota": ["Next note", "Note suivante", "Próxima nota"],
  "Espacio": ["Space", "Espace", "Espaço"],
  "Tocar piano": ["Play piano", "Jouer du piano", "Tocar piano"],
  "Compás": ["Measure", "Mesure", "Compasso"],
  "Activo": ["Active", "Active", "Ativo"],
  "Nota actual": ["Current note", "Note actuelle", "Nota atual"],
  "Orden": ["Order", "Ordre", "Ordem"],
  "Sin notas": ["No notes", "Aucune note", "Sem notas"],
  "pulsos de negra": ["quarter-note beats", "temps de noire", "tempos de semínima"],
  "con puntillo": ["dotted", "pointée", "pontuada"],
  "Vista esquemática · Cada compás aparece una vez": ["Schematic view · Each measure appears once", "Vue schématique · Chaque mesure apparaît une fois", "Vista esquemática · Cada compasso aparece uma vez"],
  "Página": ["Page", "Page", "Página"],
  "Compases detectados en la hoja": ["Measures detected on the page", "Mesures détectées sur la page", "Compassos detectados na folha"],
  "Tocar": ["Play", "Jouer", "Tocar"],
  "Máxima": ["Maxima", "Maxima", "Máxima"],
  "Longa": ["Longa", "Longue", "Longa"],
  "Breve": ["Breve", "Brève", "Breve"],
  "Redonda": ["Whole note", "Ronde", "Semibreve"],
  "Blanca": ["Half note", "Blanche", "Mínima"],
  "Negra": ["Quarter note", "Noire", "Semínima"],
  "Corchea": ["Eighth note", "Croche", "Colcheia"],
  "Semicorchea": ["Sixteenth note", "Double croche", "Semicolcheia"],
  "Fusa": ["Thirty-second note", "Triple croche", "Fusa"],
  "Semifusa": ["Sixty-fourth note", "Quadruple croche", "Semifusa"],
  "Semifusa de 128": ["128th note", "Croche de 128", "Nota de 128"],
  "Sin determinar": ["Undetermined", "Indéterminé", "Indeterminado"],
  "mayor": ["major", "majeur", "maior"],
  "menor": ["minor", "mineur", "menor"],
  "Motor de reconocimiento": ["Recognition engine", "Moteur de reconnaissance", "Motor de reconhecimento"],
  "Asistente de Audiveris": ["Audiveris setup", "Assistant Audiveris", "Assistente do Audiveris"],
  "Cerrar configuración": ["Close settings", "Fermer les paramètres", "Fechar configuração"],
  "Instalación localizada": ["Installation found", "Installation trouvée", "Instalação localizada"],
  "Instalador descargado": ["Installer downloaded", "Programme d’installation téléchargé", "Instalador baixado"],
  "Audiveris está disponible para reconocer partituras.": ["Audiveris is ready to recognize scores.", "Audiveris est prêt à reconnaître les partitions.", "O Audiveris está disponível para reconhecer partituras."],
  "Instalar Audiveris": ["Install Audiveris", "Installer Audiveris", "Instalar Audiveris"],
  "Detectar instalación": ["Detect installation", "Détecter l’installation", "Detectar instalação"],
  "Kaivo descargará el instalador oficial. Después podrás completar la instalación con el asistente del sistema.": ["Kaivo will download the official installer. Then complete installation with the system setup wizard.", "Kaivo téléchargera le programme officiel. Vous pourrez ensuite terminer l’installation avec l’assistant du système.", "O Kaivo baixará o instalador oficial. Depois, conclua a instalação com o assistente do sistema."],
  "Licencia GNU AGPLv3": ["GNU AGPLv3 license", "Licence GNU AGPLv3", "Licença GNU AGPLv3"],
  "Audiveris es software libre de sus autores. Puedes usarlo y redistribuirlo bajo las condiciones de su licencia.": ["Audiveris is free software owned by its authors. You may use and redistribute it under its license terms.", "Audiveris est un logiciel libre appartenant à ses auteurs. Vous pouvez l’utiliser et le redistribuer selon les conditions de sa licence.", "O Audiveris é software livre de seus autores. Você pode usá-lo e redistribuí-lo conforme os termos da licença."],
  "Leer la licencia completa": ["Read the full license", "Lire la licence complète", "Ler a licença completa"],
  "He leído y acepto la licencia de Audiveris": ["I have read and accept the Audiveris license", "J’ai lu et j’accepte la licence d’Audiveris", "Li e aceito a licença do Audiveris"],
  "Descargando…": ["Downloading…", "Téléchargement…", "Baixando…"],
  "Aceptar y descargar": ["Accept and download", "Accepter et télécharger", "Aceitar e baixar"],
  "Abrir descargas oficiales": ["Open official downloads", "Ouvrir les téléchargements officiels", "Abrir downloads oficiais"],
  "Configuración manual": ["Manual setup", "Configuration manuelle", "Configuração manual"],
  "Ruta del ejecutable": ["Executable path", "Chemin de l’exécutable", "Caminho do executável"],
  "Ruta a Audiveris": ["Path to Audiveris", "Chemin vers Audiveris", "Caminho do Audiveris"],
  "Examinar": ["Browse", "Parcourir", "Procurar"],
  "Licencia oficial": ["Official license", "Licence officielle", "Licença oficial"],
  "Publicaciones": ["Releases", "Versions", "Versões"],
  "Usar Audiveris": ["Use Audiveris", "Utiliser Audiveris", "Usar Audiveris"],
  "La detección está disponible en la aplicación de escritorio.": ["Detection is available in the desktop app.", "La détection est disponible dans l’application de bureau.", "A detecção está disponível no aplicativo de desktop."],
  "Audiveris está localizado. Guarda la ruta para usarlo.": ["Audiveris was found. Save the path to use it.", "Audiveris a été trouvé. Enregistrez le chemin pour l’utiliser.", "O Audiveris foi localizado. Salve o caminho para usá-lo."],
  "Aún no se encontró una instalación.": ["No installation found yet.", "Aucune installation trouvée pour le moment.", "Nenhuma instalação encontrada ainda."],
  "Ruta seleccionada. Guarda para utilizarla.": ["Path selected. Save it to use it.", "Chemin sélectionné. Enregistrez-le pour l’utiliser.", "Caminho selecionado. Salve para usá-lo."],
  "Descargando desde la publicación oficial…": ["Downloading from the official release…", "Téléchargement depuis la version officielle…", "Baixando da versão oficial…"],
  "Descarga terminada. Abre el instalador para continuar.": ["Download complete. Open the installer to continue.", "Téléchargement terminé. Ouvrez le programme d’installation pour continuer.", "Download concluído. Abra o instalador para continuar."],
  "Completa el asistente del sistema. Kaivo buscará Audiveris al volver a esta ventana.": ["Complete the system setup wizard. Kaivo will look for Audiveris when you return.", "Terminez l’assistant du système. Kaivo recherchera Audiveris à votre retour.", "Conclua o assistente do sistema. O Kaivo procurará o Audiveris ao voltar."],
  "No se pudo abrir el archivo.": ["Could not open the file.", "Impossible d’ouvrir le fichier.", "Não foi possível abrir o arquivo."],
  "Selecciona PDF, JPG, PNG, MXL o MusicXML.": ["Select PDF, JPG, PNG, MXL or MusicXML.", "Sélectionnez PDF, JPG, PNG, MXL ou MusicXML.", "Selecione PDF, JPG, PNG, MXL ou MusicXML."],
  "El archivo original ya no existe. Se eliminó de recientes.": ["The original file no longer exists. It was removed from recent files.", "Le fichier original n’existe plus. Il a été retiré des récents.", "O arquivo original não existe mais. Ele foi removido dos recentes."]
  ,"Vista de notas del compás": ["Measure notes view", "Vue des notes de la mesure", "Visualização das notas do compasso"]
  ,"El archivo no tiene un formato PDF, JPG o PNG reconocido.": ["The file is not a recognized PDF, JPG or PNG.", "Le fichier n’est pas un PDF, JPG ou PNG reconnu.", "O arquivo não é um PDF, JPG ou PNG reconhecido."]
  ,"MusicXML no válido.": ["Invalid MusicXML.", "MusicXML invalide.", "MusicXML inválido."]
  ,"Se esperaba una partitura MusicXML.": ["Expected a MusicXML score.", "Une partition MusicXML était attendue.", "Era esperada uma partitura MusicXML."]
  ,"La partitura no contiene compases.": ["The score contains no measures.", "La partition ne contient aucune mesure.", "A partitura não contém compassos."]
  ,"No se encontró el documento MusicXML dentro del MXL.": ["No MusicXML document found in the MXL.", "Aucun document MusicXML trouvé dans le MXL.", "Nenhum documento MusicXML encontrado no MXL."]
  ,"El archivo MXL no contiene un ZIP válido.": ["The MXL file is not a valid ZIP.", "Le fichier MXL n’est pas une archive ZIP valide.", "O arquivo MXL não contém um ZIP válido."]
  ,"No se pudo iniciar Audiveris": ["Could not start Audiveris", "Impossible de démarrer Audiveris", "Não foi possível iniciar o Audiveris"]
  ,"Audiveris no produjo una exportación válida.": ["Audiveris did not produce a valid export.", "Audiveris n’a pas produit d’export valide.", "O Audiveris não produziu uma exportação válida."]
  ,"Audiveris produjo varios movimientos. Importa cada exportación MXL por separado.": ["Audiveris produced multiple movements. Import each MXL separately.", "Audiveris a produit plusieurs mouvements. Importez chaque MXL séparément.", "O Audiveris produziu vários movimentos. Importe cada MXL separadamente."]
};

type I18n = { language: Language; setLanguage: (language: Language) => void; t: (text: string) => string };
const Context = createContext<I18n>({ language: "es", setLanguage: () => {}, t: text => text });
export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, update] = useState<Language>(() => {
    const saved = localStorage.getItem("cattler-language");
    return languages.some(l => l.code === saved) ? saved as Language : "es";
  });
  function setLanguage(next: Language) { update(next); localStorage.setItem("cattler-language", next); }
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  function t(text: string) {
    if (language === "es") return text;
    const index = language === "en" ? 0 : language === "fr" ? 1 : 2;
    return translations[text]?.[index] ?? text;
  }
  return <Context.Provider value={{ language, setLanguage, t }}>{children}</Context.Provider>;
}
export const useI18n = () => useContext(Context);

export function localizedNote(name: string, language: Language): string {
  const names: Record<Language, string[]> = {
    es: ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"],
    en: ["C", "D", "E", "F", "G", "A", "B"],
    fr: ["Do", "Ré", "Mi", "Fa", "Sol", "La", "Si"],
    pt: ["Dó", "Ré", "Mi", "Fá", "Sol", "Lá", "Si"]
  };
  return name.replace(/^(Do|Re|Mi|Fa|Sol|La|Si)/, match => names[language][names.es.indexOf(match)]);
}

export function localizedKey(key: string, language: Language, t: (text: string) => string) {
  if (t(key) !== key) return t(key);
  return key.split(" ").map((part, index) => index === 0 ? localizedNote(part, language) : t(part)).join(" ");
}
