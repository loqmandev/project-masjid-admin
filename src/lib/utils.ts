import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function detectCurrentPrayer(): string {
  const now = new Date();
  const myt = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  const hours = myt.getUTCHours();
  const minutes = myt.getUTCMinutes();
  const time = hours * 60 + minutes;

  if (time >= 300 && time < 420) return 'fajr';
  if (time >= 750 && time < 930) return 'dhuhr';
  if (time >= 930 && time < 1080) return 'asr';
  if (time >= 1080 && time < 1170) return 'maghrib';
  if (time >= 1170 && time < 1380) return 'isha';

  return 'isha';
}

export function isWithinCampaignDates(startDate: string, endDate: string): boolean {
  const now = new Date();
  const start = new Date(startDate);
  const end = new Date(endDate);
  return now >= start && now <= end;
}

export function getPrayerNameMalay(prayer: string): string {
  const names: Record<string, string> = {
    fajr: 'Subuh',
    dhuhr: 'Zohor',
    asr: 'Asar',
    maghrib: 'Maghrib',
    isha: 'Isyak',
  };
  return names[prayer] || prayer;
}