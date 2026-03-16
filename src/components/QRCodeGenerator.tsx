import { QrCode } from 'lucide-react';

interface QRCodeGeneratorProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function QRCodeGenerator({ isOpen, onClose }: QRCodeGeneratorProps) {
  if (!isOpen) return null;

  const testQRs = [
    { name: 'Ahmad bin Ali', code: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTEiLCJwcm9maWxlSWQiOiJwcm9maWxlLTEiLCJ0eXBlIjoicGFzc3BvcnQiLCJpYXQiOjE3MTA2NTYwMDAsImV4cCI6MTcxMDY1OTAwMH0.example' },
    { name: 'Siti Aminah', code: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTIiLCJwcm9maWxlTWQiOiJwcm9maWxlLTIiLCJ0eXBlIjoicGFzc3BvcnQiLCJpYXQiOjE3MTA2NTYwMDAsImV4cCI6MTcxMDY1OTAwMH0.example2' },
    { name: 'Muhammad Ibrahim', code: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTMiLCJwcm9maWxlSWQiOiJwcm9maWxlLTMiLCJ0eXBlIjoicGFzc3BvcnQiLCJpYXQiOjE3MTA2NTYwMDAsImV4cCI6MTcxMDY1OTAwMH0.example3' },
    { name: 'Fatimah Hassan', code: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTQiLCJwcm9maWxlSWQiOiJwcm9maWxlLTQiLCJ0eXBlIjoicGFzc3BvcnQiLCJpYXQiOjE3MTA2NTYwMDAsImV4cCI6MTcxMDY1OTAwMH0.example4' },
    { name: 'Rashid Ahmad', code: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTUiLCJwcm9maWxlSWQiOiJwcm9maWxlLTUiLCJ0eXBlIjoicGFzc3BvcnQiLCJpYXQiOjE3MTA2NTYwMDAsImV4cCI6MTcxMDY1OTAwMH0.example5' },
    { name: 'Card: Ali (JM-A1B2C3)', code: 'JM-A1B2C3', type: 'card' },
    { name: 'Card: Zainab (JM-D4E5F6)', code: 'JM-D4E5F6', type: 'card' },
  ];

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="bg-emerald-600 text-white px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-bold flex items-center">
            <QrCode className="w-6 h-6 mr-2" />
            QR Codes untuk Ujian
          </h2>
          <button
            onClick={onClose}
            className="text-white hover:bg-emerald-700 rounded p-1 transition-colors"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        
        <div className="p-6 overflow-y-auto flex-1">
          <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-sm text-blue-800">
              <strong>Petunjuk:</strong> Buka ini di telefon lain atau tab lain, kemudian imbas QR code di bawah menggunakan aplikasi utama.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {testQRs.map((qr, index) => (
              <div key={index} className="border rounded-lg p-4 bg-gray-50">
                <p className="font-medium text-gray-900 mb-2">{qr.name}</p>
                <div className="bg-white border-2 border-dashed border-gray-300 rounded p-4 mb-2">
                  <p className="font-mono text-xs text-gray-600 break-all">
                    {qr.code}
                  </p>
                </div>
                <p className="text-xs text-gray-500">
                  {qr.type === 'card' ? 'Kad Fizikal' : 'QR Token'}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-gray-50 px-6 py-4 border-t">
          <button
            onClick={onClose}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-medium py-3 px-4 rounded-lg transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}