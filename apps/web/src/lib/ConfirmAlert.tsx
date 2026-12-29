import {Sheet} from '@ex-operato/design-kit';

export function ConfirmAlert(p: {open: boolean; message: string; action: string; onConfirm: () => void; onClose: () => void}) {
  return (
    <div className="confirm-alert">
      <Sheet open={p.open} onClose={p.onClose} title={p.message} closeButton={false}>
        <button
          type="button"
          className="danger"
          onClick={() => {
            p.onClose();
            p.onConfirm();
          }}
        >
          {p.action}
        </button>
        <button type="button" data-autofocus onClick={p.onClose}>
          Cancel
        </button>
      </Sheet>
    </div>
  );
}
