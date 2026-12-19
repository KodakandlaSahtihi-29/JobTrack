import { useRef } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { useModalAccessibility } from '../hooks/useModalAccessibility.js';

export function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = 'Delete',
  isBusy = false,
  onCancel,
  onConfirm,
}) {
  const dialogRef = useRef(null);
  const cancelButtonRef = useRef(null);

  useModalAccessibility({
    isOpen,
    onClose: onCancel,
    containerRef: dialogRef,
    initialFocusRef: cancelButtonRef,
    canClose: !isBusy,
  });

  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isBusy) onCancel();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="modal-panel modal-panel-sm"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-desc"
      >
        <div className="confirm-body">
          <div className="confirm-icon" aria-hidden="true">
            <AlertTriangle size={24} />
          </div>
          <h3 id="confirm-title">{title}</h3>
          <p id="confirm-desc">{message}</p>
        </div>
        <div className="modal-footer">
          <button
            ref={cancelButtonRef}
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={isBusy}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={onConfirm}
            disabled={isBusy}
          >
            {isBusy && <Loader2 size={16} className="spin" />}
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
