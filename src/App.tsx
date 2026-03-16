import { useState } from 'react';
import MasjidHeader from './components/MasjidHeader';
import CampaignSelector from './components/CampaignSelector';
import QRScanner from './components/QRScanner';
import ScanSuccess from './components/ScanSuccess';
import ScanError from './components/ScanError';
import QRCodeGenerator from './components/QRCodeGenerator';
import { Camera, ScanFace, QrCode } from 'lucide-react';
import { mockCampaigns, MASJID_NAME } from './lib/mockData';
import { handleAdminScan } from './lib/scanHandler';
import type { ScanResult, Campaign } from './types';

function App() {
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);
  const [isScannerActive, setIsScannerActive] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [todayCount, setTodayCount] = useState(0);
  const [showQRGenerator, setShowQRGenerator] = useState(false);

  const handleScan = async (code: string) => {
    if (!selectedCampaign) {
      alert('Sila pilih kempen dahulu');
      return;
    }

    setIsLoading(true);

    try {
      const result = await handleAdminScan(code, selectedCampaign.id);
      setScanResult(result);

      if (result.success) {
        setTodayCount((prev) => prev + 1);
      }
    } catch (error) {
      console.error('Scan error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleScanAnother = () => {
    setScanResult(null);
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <MasjidHeader 
        masjidName={MASJID_NAME}
        campaignName={selectedCampaign?.name}
      />

      <main className="max-w-4xl mx-auto px-4 py-6">
        {todayCount > 0 && (
          <div className="bg-white rounded-xl shadow-md p-4 mb-4 flex items-center justify-between">
            <div className="flex items-center">
              <div className="bg-emerald-100 rounded-full p-3 mr-4">
                <ScanFace className="w-6 h-6 text-emerald-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Kehadiran Hari Ini</p>
                <p className="text-2xl font-bold text-gray-900">{todayCount}</p>
              </div>
            </div>
          </div>
        )}

        <CampaignSelector
          campaigns={mockCampaigns}
          selectedCampaign={selectedCampaign}
          onSelectCampaign={setSelectedCampaign}
        />

        <div className="mt-6">
          {!isScannerActive ? (
            <button
              onClick={() => {
                if (selectedCampaign !== null) {
                  setIsScannerActive(true);
                } else {
                  alert('Sila pilih kempen dahulu');
                }
              }}
              disabled={!selectedCampaign}
              className={`w-full flex items-center justify-center ${
                selectedCampaign !== null
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-gray-400 cursor-not-allowed'
              } text-white font-medium py-4 px-6 rounded-xl transition-colors`}
            >
              <Camera className="w-6 h-6 mr-2" />
              Mula Mengimbas
            </button>
          ) : (
            <div className="space-y-4">
              <QRScanner
                isActive={isScannerActive}
                onScan={handleScan}
                onError={(error) => alert(error)}
              />

              <button
                onClick={() => setIsScannerActive(false)}
                className="w-full bg-gray-200 hover:bg-gray-300 text-gray-700 font-medium py-3 px-6 rounded-lg transition-colors"
              >
                Hentikan Scanner
              </button>
            </div>
          )}
        </div>

        <div className="mt-8 text-center text-gray-500 text-sm">
          <p>Demonstrasi untuk Masjid Cyberjaya 10</p>
          <p className="mt-1">Gunakan QR code atau kad fizikal untuk mengimbas</p>
        </div>

        <div className="mt-4">
          <button
            onClick={() => setShowQRGenerator(true)}
            className="w-full flex items-center justify-center bg-white hover:bg-gray-50 text-emerald-600 border border-emerald-200 font-medium py-3 px-6 rounded-lg transition-colors"
          >
            <QrCode className="w-5 h-5 mr-2" />
            Tunjuk QR Codes untuk Ujian
          </button>
        </div>
      </main>

      {scanResult && (
        <>
          {scanResult.success ? (
            <ScanSuccess
              result={scanResult}
              onScanAnother={handleScanAnother}
            />
          ) : (
            <ScanError
              result={scanResult}
              onRetry={handleScanAnother}
            />
          )}
        </>
      )}

      {isLoading && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 flex items-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600 mr-3" />
            <span className="text-gray-700">Memproses...</span>
          </div>
        </div>
      )}

      <QRCodeGenerator
        isOpen={showQRGenerator}
        onClose={() => setShowQRGenerator(false)}
      />
    </div>
  );
}

export default App;