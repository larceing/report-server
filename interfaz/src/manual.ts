import type { Idioma } from "./i18n";

export type Capitulo = { titulo: string; parrafos: string[] };

export const MANUAL: Record<Idioma, Capitulo[]> = {
  es: [
    { titulo: "Qué es Report Server", parrafos: ["Aquí se diseñan los informes en PDF de todas las aplicaciones. Cada aplicación manda sus datos con el nombre de una plantilla y recibe el PDF."] },
    { titulo: "Diseñar una plantilla", parrafos: ["En Diseño, a la izquierda están las piezas: texto, tabla, imagen, línea, QR… Arrástralas a la página y cambia a la derecha su tamaño, su letra y sus colores.", "«Vista previa» enseña el PDF con los datos de ejemplo, aunque no hayas guardado. Ctrl + S guarda."] },
    { titulo: "Poner datos en un texto", parrafos: ["Escribe el nombre del dato entre llaves: Cliente: {cliente.nombre}. Con un punto se entra en un objeto. Si un dato no llega, la marca sale tal cual.", "También valen cuentas y condiciones: {horas * 40}, {lineas.length}, {pagado ? 'Pagado' : 'Pendiente'}."] },
    { titulo: "Tablas", parrafos: ["Ponle de nombre el de la lista de los datos, por ejemplo lineas. En su primera fila escribe la marca de cada columna: {concepto}, {enEuros(importe)}. Se repite por cada elemento y, si no cabe, sigue en otra página."] },
    { titulo: "Imágenes y QR", parrafos: ["Un logo fijo se sube en la propia pieza. Si lo manda la aplicación, marca «Editable» y ponle de nombre el del dato."] },
    { titulo: "Dar formato", parrafos: ["{enEuros(total)} da 1.234,50 €. {conDecimales(horas, 1)} da 6,8.", "{comoFecha(fecha)} da 12/10/2026, {comoFecha(fecha, 'larga')} da 12 de octubre de 2026 y {comoFecha(creada, 'hora')} añade la hora. {hoy()} es la fecha del día.", "{siVacio(notas, 'Sin notas')} pone otro texto si el dato viene vacío."] },
    { titulo: "Leer de una base de datos", parrafos: ["Da de alta la base en Conexiones. Después, en Datos, elígela y escribe los parámetros que mandará la aplicación y las consultas.", "Una consulta «pedido» de una sola fila se usa como {pedido.cliente}. Una consulta «lineas» rellena la tabla lineas. «Probar consultas» enseña lo que sale."] },
    { titulo: "Llamarlo desde otra aplicación", parrafos: ["Cada aplicación usa su llave, que se ve una sola vez. Las que ya tienes siguen valiendo.", "En una plantilla, «Copiar la llamada» da la petición exacta. Cada llave puede hacer 60 por minuto."] },
    { titulo: "Llevarlas a otro entorno", parrafos: ["«Descargar todas» da un fichero con todas las plantillas; «Importar .json» lo lee. Las conexiones no viajan, porque llevan contraseña: crea una con el mismo nombre."] },
    { titulo: "Si algo no sale", parrafos: ["Mira el motivo en Registro. Se guarda qué se generó y cuándo, nunca el documento."] },
    { titulo: "Atajos", parrafos: ["Ctrl + K abre el buscador desde cualquier pantalla. Escape sale de la pantalla completa del diseñador."] },
  ],
  en: [
    { titulo: "What Report Server is", parrafos: ["This is where the PDF reports of every application are designed. Each application sends its data with the name of a template and gets the PDF back."] },
    { titulo: "Design a template", parrafos: ["In Design, the pieces are on the left: text, table, image, line, QR… Drag them to the page and change their size, font and colours on the right.", "“Preview” shows the PDF with the sample data, even if you have not saved. Ctrl + S saves."] },
    { titulo: "Put data in a text", parrafos: ["Write the name of the value in braces: Customer: {cliente.nombre}. A dot goes inside an object. If a value does not arrive, the mark is printed as it is.", "Sums and conditions work too: {horas * 40}, {lineas.length}, {pagado ? 'Paid' : 'Pending'}."] },
    { titulo: "Tables", parrafos: ["Name it like the list in the data, for example lineas. In its first row write the mark of each column: {concepto}, {enEuros(importe)}. It repeats for each item and, if it does not fit, continues on another page."] },
    { titulo: "Images and QR", parrafos: ["A fixed logo is uploaded in the piece itself. If the application sends it, tick “Editable” and name it like the value."] },
    { titulo: "Format values", parrafos: ["{enEuros(total)} gives 1.234,50 €. {conDecimales(horas, 1)} gives 6,8.", "{comoFecha(fecha)} gives 12/10/2026, {comoFecha(fecha, 'larga')} gives the long date and {comoFecha(creada, 'hora')} adds the time. {hoy()} is today's date.", "{siVacio(notas, 'No notes')} prints another text if the value is empty."] },
    { titulo: "Read from a database", parrafos: ["Add the database in Connections. Then, in Data, choose it and write the parameters the application will send and the queries.", "A single-row query “pedido” is used as {pedido.cliente}. A query “lineas” fills the table lineas. “Test queries” shows the result."] },
    { titulo: "Call it from another application", parrafos: ["Each application uses its key, which is shown only once. The ones you already have still work.", "In a template, “Copy the call” gives the exact request. Each key can make 60 per minute."] },
    { titulo: "Take them to another environment", parrafos: ["“Download all” gives one file with every template; “Import .json” reads it. Connections do not travel, because they carry a password: create one with the same name."] },
    { titulo: "If something does not come out", parrafos: ["Look at the reason in Log. It keeps what was generated and when, never the document."] },
    { titulo: "Shortcuts", parrafos: ["Ctrl + K opens search from any page. Escape leaves the designer's full screen."] },
  ],
};
