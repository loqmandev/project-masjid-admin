import { XCircle, AlertCircle, RefreshCw } from 'lucide-react';
import type { ScanResult } from '../types';

interface ScanErrorProps {
  result: ScanResult;
  onRetry: () => void;
}

const ERROR_MESSAGES: Record<string, { title: string; description: string }> = {
  NOT_JOINED: {
    title: 'Peserta Belum Menyertai',
    description: 'Peserta ini belum menyertai kempen ini. Sila minta peserta menyertai kempen dahulu.',
  },
  ALREADY_SCANNED_TODAY: {
    title: 'Kehadiran Sudah Direkod',
    description: 'Kehadiran peserta ini sudah direkodkan hari ini.',
  },
  INVALID_TOKEN: {
    title: 'QR Tidak Sah',
    description: 'QR code yang diimbas tidak sah atau telah tamat tempoh.',
  },
  CARD_NOT_FOUND: {
    title: 'Kad Tidak Dijumpai',
    description: 'Kad ini tidak dijumpai dalam sistem. Sila semak kod kad.',
  },
  CARD_INACTIVE: {
    title: 'Kad Tidak Aktif',
    description: 'Kad ini telah dinyahaktifkan. Sila hubungi pentadbir.',
  },
  CARD_UNREGISTERED: {
    title: 'Kad Belum Didaftarkan',
    description: 'Kad ini belum didaftarkan dengan nama peserta. Sila daftarkan kad dahulu.',
  },
};

export default function ScanError({ result, onRetry }: ScanErrorProps) {
  const errorInfo = ERROR_MESSAGES[result.errorCode || 'INVALID_TOKEN'];

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden animate-in slide-in-from-bottom-4">
        <div className="bg-red-500 px-6 py-6 flex flex-col items-center">
          {result.errorCode === 'ALREADY_SCANNED_TODAY' ? (
            <AlertCircle className="w-16 h-16 text-white mb-3" />
          ) : (
            <XCircle className="w-16 h-16 text-white mb-3" />
          )}
          <h2 className="text-xl font-bold text-white">
            {errorInfo.title}
          </h2>
        </div>
        
        <div className="p-6">
          <p className="text-gray-700 text-center mb-6">
            {errorInfo.description}
          </p>
          
          {result.participantName && (
            <div className="bg-gray-50 rounded-lg p-4 mb-6">
              <p className="text-xs text-gray-500 uppercase font-medium">Peserta</p>
              <p className="text-lg font-semibold text-gray-900">
                {result.participantName}
              </p>
            </div>
          )}
          
          <button
            onClick={onRetry}
            className="w-full flex items-center justify-center bg-gray-900 hover:bg-gray-800 text-white font-medium py-3 px-4 rounded-lg transition-colors"
          >
            <RefreshCw className="w-5 h-5 mr-2" />
            Cuba Lagi
          </button>
        </div>
      </div>
    </div>
  );
}