// Salva arquivos de texto/JSON/binários no computador do usuário de forma confiável.
// Estratégia: 1) diálogo "Salvar como" nativo (quando disponível);
//             2) link de download clássico como reserva.

export type SaveOutcome = 'saved' | 'triggered' | 'cancelled';

interface SaveOptions {
  filename: string;
  content: string;
  mime: string;
  description?: string;
  extension?: string;
}

interface SaveBlobOptions {
  filename: string;
  blob: Blob;
  mime: string;
  description?: string;
  extension?: string;
}

interface FileSystemWritable {
  write: (data: Blob) => Promise<void>;
  close: () => Promise<void>;
}

interface FileSystemHandleLike {
  createWritable: () => Promise<FileSystemWritable>;
}

type PickerWindow = Window & {
  showSaveFilePicker?: (options: {
    suggestedName?: string;
    types?: { description?: string; accept: Record<string, string[]> }[];
  }) => Promise<FileSystemHandleLike>;
};

function isInsideIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

async function saveBlob(
  blob: Blob,
  { filename, mime, description, extension }: SaveBlobOptions,
): Promise<SaveOutcome> {
  const picker = (window as PickerWindow).showSaveFilePicker;

  if (typeof picker === 'function' && !isInsideIframe()) {
    try {
      const handle = await picker.call(window, {
        suggestedName: filename,
        types: [
          {
            description: description || 'Arquivo',
            accept: { [mime]: [extension || '.json'] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return 'saved';
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return 'cancelled';
      // Qualquer outro erro: cai para o download clássico.
    }
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  // Revogar cedo demais cancela o download no Chrome: damos tempo de sobra.
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);

  return 'triggered';
}

/** Abre o diálogo de salvar do sistema quando possível; senão dispara o download. */
export async function saveTextFile({
  filename,
  content,
  mime,
  description,
  extension,
}: SaveOptions): Promise<SaveOutcome> {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  return saveBlob(blob, { filename, blob, mime, description, extension });
}

/** Igual a saveTextFile, mas para conteúdo binário (ex.: .zip). */
export async function saveBlobFile({
  filename,
  blob,
  mime,
  description,
  extension,
}: SaveBlobOptions): Promise<SaveOutcome> {
  return saveBlob(blob, { filename, blob, mime, description, extension });
}
