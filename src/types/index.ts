export interface Campaign {
  id: string;
  masjidId: string;
  masjidName: string;
  name: string;
  description: string;
  imageUrl: string | null;
  status: 'draft' | 'active' | 'completed' | 'cancelled';
  startDate: string;
  endDate: string;
  targetDays: number;
  prayerType: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'any';
  participantCount: number;
  createdAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  image: string | null;
  qrToken: string;
}

export interface Dependent {
  id: string;
  name: string | null;
  guardianPhone: string | null;
  dateOfBirth: string | null;
  address: string | null;
  type: 'digital' | 'physical_card';
  status: 'active' | 'inactive';
  cardCode: string | null;
  registeredAt: string | null;
  createdAt: string;
}

export interface AttendanceRecord {
  id: string;
  campaignId: string;
  userId: string | null;
  dependentId: string | null;
  scannedAt: string;
  prayerName: string;
  day: number;
  participantName: string;
  participantType: 'user' | 'dependent';
}

export interface ScanResult {
  success: boolean;
  message: string;
  participantName: string;
  participantType: 'user' | 'dependent';
  attendance: AttendanceRecord;
  participation?: {
    attendanceCount: number;
    currentStreak: number;
    longestStreak: number;
    isCompleted: boolean;
  };
  error?: string;
  errorCode?: string;
}

export interface ScanIdentity {
  type: 'user' | 'dependent';
  userId?: string;
  dependentId?: string;
  participantName: string;
}