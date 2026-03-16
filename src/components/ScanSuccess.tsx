import { CheckCircle2, ScanFace } from 'lucide-react';
import type { ScanResult } from '../types';

interface ScanSuccessProps {
  result: ScanResult;
  onScanAnother: () => void;
}

export default function ScanSuccess({ result, onScanAnother }: ScanSuccessProps) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden animate-in slide-in-from-bottom-4">
        <div className="bg-emerald-600 px-6 py-8 flex flex-col items-center">
          <CheckCircle2 className="w-20 h-20 text-white mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">
            Kehadiran Direkod!
          </h2>
          <p className="text-emerald-100 text-sm">
            {result.message}
          </p>
        </div>
        
        <div className="p-6">
          <div className="flex items-center mb-4">
            <div className="bg-emerald-100 rounded-full p-3 mr-4">
              <ScanFace className="w-8 h-8 text-emerald-600" />
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase font-medium">Peserta</p>
              <p className="text-lg font-semibold text-gray-900">
                {result.participantName}
              </p>
            </div>
          </div>
          
          {result.participation && (
            <div className="grid grid-cols-3 gap-3 mb-6">
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-emerald-600">
                  {result.participation.attendanceCount}
                </p>
                <p className="text-xs text-gray-600 mt-1">Kehadiran</p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-emerald-600">
                  {result.participation.currentStreak}
                </p>
                <p className="text-xs text-gray-600 mt-1">Sekarang</p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-emerald-600">
                  {result.participation.longestStreak}
                </p>
                <p className="text-xs text-gray-600 mt-1">Terpanjang</p>
              </div>
            </div>
          )}
          
          <button
            onClick={onScanAnother}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-medium py-3 px-4 rounded-lg transition-colors"
          >
            Scan Peserta Lain
          </button>
        </div>
      </div>
    </div>
  );
}