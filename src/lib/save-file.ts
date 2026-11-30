/**
 * Entregar un archivo a la persona. En el navegador es una descarga; la app del teléfono no puede "descargar" así y
 * cambia la forma al arrancar (`setFileSaver`).
 */
export type FileSaver = (filename: string, data: Blob) => void | Promise<void>;

const download: FileSaver = (filename, data) => {
  const url = URL.createObjectURL(data);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};

let saver: FileSaver = download;

export function setFileSaver(next: FileSaver) {
  saver = next;
}

export const saveFile = async (filename: string, data: Blob) => saver(filename, data);
