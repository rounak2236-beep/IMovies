import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export default function TicketQR({ value, size = 124, label = 'Ticket QR code' }) {
  const [src, setSrc] = useState('');

  useEffect(() => {
    let active = true;
    if (!value) {
      setSrc('');
      return;
    }
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#15050d', light: '#fff9eb' },
    })
      .then((url) => { if (active) setSrc(url); })
      .catch(() => { if (active) setSrc(''); });
    return () => { active = false; };
  }, [value, size]);

  if (!src) {
    return (
      <div className="qr-box" style={{ width: size, height: size }} aria-label={label}>
        <span style={{ fontSize: '.72rem', color: '#240d14' }}>Loading…</span>
      </div>
    );
  }

  return (
    <div className="qr-box" style={{ width: size, height: size }}>
      <img src={src} alt={label} width={size - 10} height={size - 10} />
    </div>
  );
}
