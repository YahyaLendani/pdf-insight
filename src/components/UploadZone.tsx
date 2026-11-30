import { useRef, useState, type DragEvent } from 'react';
import { useI18n } from '../lib/i18n';

interface Props {
  disabled: boolean;
  onFile: (file: File) => void;
}

/** Drag-and-drop target plus a real, keyboard-reachable file input (via the button). */
export function UploadZone({ disabled, onFile }: Props) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (disabled) return;
    const file = event.dataTransfer.files.item(0);
    if (file) onFile(file);
  };

  return (
    <div
      className={`dropzone${dragging ? ' dropzone--active' : ''}`}
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      <p className="dropzone-title">{dragging ? t('upload.dropActive') : t('upload.drop')}</p>
      <button
        type="button"
        className="button button--primary"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        data-autofocus
      >
        {t('upload.button')}
      </button>
      <input
        ref={inputRef}
        id="pdf-input"
        className="visually-hidden"
        type="file"
        accept="application/pdf,.pdf"
        tabIndex={-1}
        aria-label={t('upload.title')}
        disabled={disabled}
        onChange={(event) => {
          const file = event.target.files?.item(0);
          event.target.value = ''; // allow selecting the same file again
          if (file) onFile(file);
        }}
      />
      <p className="hint">{t('upload.hint')}</p>
    </div>
  );
}
