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
      <PageIllustration />
      <div className="dropzone-body">
        <p className="dropzone-title">{dragging ? t('upload.dropActive') : t('upload.drop')}</p>
        <button
          type="button"
          className="button button--primary button--large"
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
    </div>
  );
}

/** A page of text resolving into the report's labelled sections. Decorative only. */
function PageIllustration() {
  const { t } = useI18n();
  return (
    <svg className="page-illustration" viewBox="0 0 260 170" aria-hidden="true" focusable="false">
      <g className="ill-page">
        <path className="ill-sheet" d="M6 6h78l18 18v140H6z" />
        <path className="ill-fold" d="M84 6v18h18" />
        <path
          className="ill-text"
          d="M20 40h56M20 54h68M20 68h62M20 82h68M20 96h44M20 110h68M20 124h58M20 138h40"
        />
      </g>
      <path className="ill-arrow" d="M114 85h22m-7-6 7 6-7 6" />
      <g transform="translate(150 22)">
        <path className="ill-rule" d="M0 0h104M0 58h104M0 116h104" />
        <text className="ill-label" x="0" y="17">
          {t('section.summary')}
        </text>
        <path className="ill-text ill-text--thin" d="M0 28h104M0 40h80" />
        <text className="ill-label" x="0" y="75">
          {t('section.amounts')}
        </text>
        <path className="ill-grid" d="M0 86h104M0 98h104M66 86v12" />
        <text className="ill-label" x="0" y="133">
          {t('section.dates')}
        </text>
      </g>
    </svg>
  );
}
