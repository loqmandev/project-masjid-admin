import { ChevronDown } from 'lucide-react';
import type { Campaign } from '../types';

interface CampaignSelectorProps {
  campaigns: Campaign[];
  selectedCampaign: Campaign | null;
  onSelectCampaign: (campaign: Campaign) => void;
}

export default function CampaignSelector({
  campaigns,
  selectedCampaign,
  onSelectCampaign,
}: CampaignSelectorProps) {
  return (
    <div className="max-w-4xl mx-auto px-4 -mt-4">
      <div className="bg-white rounded-xl shadow-lg p-4">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Pilih Kempen Aktif
        </label>
        <div className="relative">
          <select
            value={selectedCampaign?.id || ''}
            onChange={(e) => {
              const campaign = campaigns.find((c) => c.id === e.target.value);
              if (campaign) onSelectCampaign(campaign);
            }}
            className="w-full appearance-none bg-gray-50 border border-gray-300 text-gray-900 rounded-lg p-3 pr-10 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
          >
            <option value="">-- Pilih Kempen --</option>
            {campaigns.map((campaign) => (
              <option key={campaign.id} value={campaign.id}>
                {campaign.name} ({campaign.participantCount} peserta)
              </option>
            ))}
          </select>
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500 pointer-events-none" />
        </div>
        {selectedCampaign && (
          <div className="mt-3 p-3 bg-emerald-50 rounded-lg border border-emerald-200">
            <p className="text-sm text-gray-700">
              <strong>{selectedCampaign.name}</strong>
            </p>
            <p className="text-xs text-gray-600 mt-1">
              Sasaran: {selectedCampaign.targetDays} hari | Hingga:{' '}
              {new Date(selectedCampaign.endDate).toLocaleDateString('ms-MY', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}