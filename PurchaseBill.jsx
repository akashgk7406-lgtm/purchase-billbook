import React, { useState } from 'react';
import { Modal } from './ui.jsx';
import { buildBillHtml, downloadBillPdf, errMsg, printBill } from './utils.js';

export default function PurchaseBill({ purchase, settings, onClose, notify }) {
  const [busy, setBusy] = useState(false);

  const pdf = async () => {
    setBusy(true);
    try {
      await downloadBillPdf(purchase, settings);
    } catch (e) {
      notify('error', 'Could not create the PDF: ' + errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Purchase Bill — ${purchase.bill_no}`} onClose={onClose} size="lg">
      <div className="overflow-x-auto rounded-lg bg-gray-100 p-3">
        <div dangerouslySetInnerHTML={{ __html: buildBillHtml(purchase, settings) }} />
      </div>
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>
        <button type="button" className="btn btn-secondary" onClick={pdf} disabled={busy}>
          {busy ? 'Creating PDF…' : '⬇ Download PDF'}
        </button>
        <button type="button" className="btn btn-primary" onClick={() => printBill(purchase, settings)}>🖨 Print Bill</button>
      </div>
    </Modal>
  );
}
