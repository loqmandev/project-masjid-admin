import { useEffect, useRef, useState, useCallback } from 'react';
import { Camera, X } from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';

interface QRScannerProps {
  isActive: boolean;
  onScan: (code: string) => void;
  onError?: (error: string) => void;
}

export default function QRScanner({ isActive, onScan, onError }: QRScannerProps) {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const containerId = 'qr-scanner-container';
  const [isScanning, setIsScanning] = useState(false);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);

  const initScanner = useCallback(async () => {
    try {
      const scanner = new Html5Qrcode(containerId);
      scannerRef.current = scanner;

      const config = {
        fps: 10,
        qrbox: { width: 300, height: 300 },
        aspectRatio: 1.0,
      };

      await scanner.start(
        { facingMode: 'environment' },
        config,
        (decodedText) => {
          if (isScanning) return;
          
          setIsScanning(true);
          try {
            onScan(decodedText);
          } catch (error) {
            console.error('Scan error:', error);
            if (onError) {
              onError('Failed to process scan');
            }
          }
        },
        () => {
          // Ignore scanning errors - they're normal
        }
      );
    } catch (error) {
      console.error('Camera error:', error);
      if (onError) {
        onError('Unable to access camera. Please check permissions.');
      }
    }
  }, [onScan, onError, isScanning]);

  useEffect(() => {
    if (isActive && !scannerRef.current) {
      initScanner().then(() => {
        setHasPermission(true);
      }).catch(() => {
        setHasPermission(false);
      });
    }

    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
        scannerRef.current = null;
      }
    };
  }, [isActive, initScanner]);

  useEffect(() => {
    if (isActive && !scannerRef.current) {
      initScanner();
    }

    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
        scannerRef.current = null;
      }
    };
  }, [isActive, initScanner]);

  if (!isActive) {
    return (
      <div className="flex flex-col items-center justify-center h-96 bg-gray-100 rounded-xl">
        <div className="bg-emerald-100 rounded-full p-6 mb-4">
          <Camera className="w-16 h-16 text-emerald-600" />
        </div>
        <p className="text-gray-600 text-center px-4">
          Tekan butang untuk mula mengimbas QR code
        </p>
      </div>
    );
  }

  if (hasPermission === false) {
    return (
      <div className="flex flex-col items-center justify-center h-96 bg-red-50 rounded-xl">
        <X className="w-16 h-16 text-red-500 mb-4" />
        <p className="text-red-600 text-center px-4 font-medium">
          Tidak dapat mengakses kamera
        </p>
        <p className="text-red-500 text-sm text-center px-4 mt-2">
          Sila benarkan akses kamera dalam tetapan pelayar.
        </p>
      </div>
    );
  }

  return (
    <div className="relative bg-black rounded-xl overflow-hidden">
      <div
        id={containerId}
        className="w-full h-96"
        style={{ minHeight: '400px' }}
      />
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="border-4 border-white/50 rounded-lg w-64 h-64 flex items-center justify-center">
            <div className="absolute top-2 left-2 w-8 h-8 border-t-4 border-l-4 border-emerald-400" />
            <div className="absolute top-2 right-2 w-8 h-8 border-t-4 border-r-4 border-emerald-400" />
            <div className="absolute bottom-2 left-2 w-8 h-8 border-b-4 border-l-4 border-emerald-400" />
            <div className="absolute bottom-2 right-2 w-8 h-8 border-b-4 border-r-4 border-emerald-400" />
          </div>
        </div>
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/60 text-white px-4 py-2 rounded-lg text-sm backdrop-blur-sm">
          Letak QR code dalam kotak
        </div>
      </div>
    </div>
  );
}