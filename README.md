# Folio

Prototipo en español para organizar causas judiciales, adjuntar documentos y agendar audiencias y vencimientos. Incluye tres causas ficticias para explorar las funciones.

## Probarlo

Desde esta carpeta, ejecutá `python3 -m http.server 8000 --bind 127.0.0.1` y abrí http://localhost:8000 en tu navegador. La aplicación funciona con HTML, CSS y JavaScript y guarda los datos en IndexedDB.

Desde **Nueva causa** podés cargar una carátula, número, materia y juzgado. Abrí la causa para adjuntar archivos de hasta 10 MB o registrar un evento. En **Agenda** podés marcar eventos como cumplidos.

## Alcance

Usá datos ficticios. Los registros y adjuntos quedan en ese navegador y pueden perderse al borrar sus datos. La versión actual no incluye sincronización, copias de seguridad ni notificaciones.
