import { Home, Clock } from 'lucide-react';
import { getPrayerNameMalay, detectCurrentPrayer } from '../lib/utils';

interface MasjidHeaderProps {
  masjidName?: string;
  campaignName?: string;
}

export default function MasjidHeader({
  masjidName = 'Masjid Cyberjaya 10',
  campaignName,
}: MasjidHeaderProps) {
  const currentPrayer = detectCurrentPrayer();
  const prayerName = getPrayerNameMalay(currentPrayer);

  return (
    <div className="bg-gradient-to-r from-emerald-600 to-emerald-700 text-white px-4 py-6 shadow-lg">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-center mb-2">
          <Home className="w-8 h-8 mr-2" />
          <h1 className="text-2xl font-bold">{masjidName}</h1>
        </div>
        
        {campaignName && (
          <div className="bg-white/10 backdrop-blur-sm rounded-lg px-4 py-2 mt-3">
            <div className="flex items-center justify-center">
              <Clock className="w-4 h-4 mr-2" />
              <p className="text-sm font-medium">
                {campaignName} - Solat {prayerName}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}