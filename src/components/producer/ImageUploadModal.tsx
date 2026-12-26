import { useCallback, useEffect, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { Modal } from '../Modal';
import { Icon } from './Icon';
import { acceptedImageTypes } from '../../api/producer';
import { acceptImageFiles, maxProductImages } from './productImages';
import type { EditorImage } from './productImages';

/** Modal para arrastrar, elegir, ordenar y quitar las imágenes del producto. */
export function ImageUploadModal({ images, onCancel, onSave, }: { images: EditorImage[]; onCancel: () => void; onSave: (images: EditorImage[]) => void; }) {

  const [draft, setDraft] = useState(images);
  const [errors, setErrors] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const draftRef = useRef(draft);

  useEffect(() => {

    draftRef.current = draft;
  }, [draft]);

  const available = maxProductImages - draft.length;

  // Libera las vistas previas locales que no se conservarán.
  const release = (items: EditorImage[], keep: EditorImage[]) => items
      .filter(
        (item) => item.url.startsWith('blob:') &&
          !keep.some((kept) => kept.key === item.key),
      )
      .forEach((item) => URL.revokeObjectURL(item.url));

  const cancel = useCallback(() => {

    release(draftRef.current, images);

    onCancel();
  }, [images, onCancel]);

  function add(files: File[]) {

    const { accepted, errors: rejected } = acceptImageFiles(files, available);

    setErrors(rejected);

    if (accepted.length) {
      setDraft((current) => [
        ...current,
        ...accepted.map((file) => ({
          key: crypto.randomUUID(),
          url: URL.createObjectURL(file),
          file,
        })),
      ]);
    }
  }

  function drop(event: DragEvent) {

    event.preventDefault();

    setDragging(false);

    add(Array.from(event.dataTransfer.files));
  }

  function makePrimary(key: string) {

    setDraft((current) => [
      ...current.filter((item) => item.key === key),
      ...current.filter((item) => item.key !== key),
    ]);
  }

  function remove(key: string) {

    setErrors([]);

    setDraft((current) => {

      const removed = current.find((item) => item.key === key);

      if (removed?.url.startsWith('blob:') && !images.some((item) => item.key === key)) {
        URL.revokeObjectURL(removed.url);
      }

      return current.filter((item) => item.key !== key);
    });
  }

  function save() {

    release(images, draft);

    onSave(draft);
  }

  return (
    <Modal
      title="Imágenes del producto"
      onClose={cancel}
      className="producer-dialog image-upload-dialog"
    >
      <div
        className={
          'image-dropzone' +
          (dragging ? ' dragging' : '') +
          (available <= 0 ? ' full' : '')
        }
        onDragOver={(event) => {

          event.preventDefault();

          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={drop}
      >
        <Icon name="download" size={44} />
        <h3>Arrastra y suelta tus imágenes aquí</h3>
        <p>o selecciona archivos desde tu dispositivo</p>
        <button
          type="button"
          className="producer-btn soft small"
          onClick={() => input.current?.click()}
          disabled={available <= 0}
        >
          Seleccionar Imágenes <Icon name="camera" size={16} />
        </button>
        <p className="image-dropzone-hint">
          Formatos: JPG o PNG · Máx. 5 MB por imagen
        </p>
        <input
          ref={input}
          type="file"
          accept={acceptedImageTypes.join(',')}
          multiple
          hidden
          onChange={(event) => {

            add(Array.from(event.target.files ?? []));

            event.target.value = '';
          }}
        />
      </div>
      {errors.length > 0 && (
        <ul className="image-errors" role="alert">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
      <div className="image-selection-head">
        <h3>Imágenes seleccionadas</h3>
        <span>
          {draft.length} de {maxProductImages} imágenes
        </span>
      </div>
      <ul className="image-selection">
        {draft.map((image, index) => (
          <li key={image.key} className="image-tile">
            <img
              src={image.url}
              alt={
                index === 0 ? 'Imagen principal' : `Imagen secundaria ${index}`
              }
            />
            <div className="image-tile-actions">
              {index === 0 ? (
                <span className="image-primary-label">
                  <Icon name="star" size={16} filled /> Imagen principal
                </span>
              ) : (
                <button
                  type="button"
                  aria-label={`Usar imagen ${index + 1} como principal`}
                  title="Usar como principal"
                  onClick={() => makePrimary(image.key)}
                >
                  <Icon name="star" size={16} />
                </button>
              )}
              <button
                type="button"
                aria-label={`Quitar imagen ${index + 1}`}
                title="Quitar imagen"
                onClick={() => remove(image.key)}
              >
                <Icon name="trash" size={16} />
              </button>
            </div>
          </li>
        ))}
        {available > 0 && (
          <li>
            <button
              type="button"
              className="image-add-tile"
              onClick={() => input.current?.click()}
            >
              <Icon name="plus" size={26} />
              Agregar Imagen
            </button>
          </li>
        )}
      </ul>
      <p className="image-note">
        <Icon name="info" /> La imagen principal será la primera que verán los
        clientes en la tienda.
      </p>
      <div className="producer-dialog-actions">
        <button type="button" className="producer-btn ghost" onClick={cancel}>
          Cancelar <Icon name="close" />
        </button>
        <button type="button" className="producer-btn primary" onClick={save}>
          Guardar imágenes <Icon name="save" />
        </button>
      </div>
    </Modal>
  );
}
