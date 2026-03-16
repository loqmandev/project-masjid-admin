import type { Campaign, User, Dependent, AttendanceRecord } from '../types';

export const MASJID_NAME = 'Masjid Cyberjaya 10';
export const MASJID_ID = 'masjid-cyberjaya-10';

export const mockCampaigns: Campaign[] = [
  {
    id: 'campaign-1',
    masjidId: MASJID_ID,
    masjidName: MASJID_NAME,
    name: '30-Hari Cabaran Subuh',
    description: 'Hadir solat Subuh berjemaah selama 30 hari berturut-turut',
    imageUrl: null,
    status: 'active',
    startDate: '2026-03-01T00:00:00.000Z',
    endDate: '2026-03-30T23:59:59.000Z',
    targetDays: 30,
    prayerType: 'fajr',
    participantCount: 47,
    createdAt: '2026-02-15T00:00:00.000Z',
  },
  {
    id: 'campaign-2',
    masjidId: MASJID_ID,
    masjidName: MASJID_NAME,
    name: 'Cabaran Maghrib 15 Hari',
    description: 'Hadir solat Maghrib berjemaah selama 15 hari berturut-turut',
    imageUrl: null,
    status: 'active',
    startDate: '2026-03-10T00:00:00.000Z',
    endDate: '2026-03-24T23:59:59.000Z',
    targetDays: 15,
    prayerType: 'maghrib',
    participantCount: 23,
    createdAt: '2026-03-05T00:00:00.000Z',
  },
  {
    id: 'campaign-3',
    masjidId: MASJID_ID,
    masjidName: MASJID_NAME,
    name: 'Cabaran Seharian',
    description: 'Hadir mana-mana solat fardu berjemaah setiap hari',
    imageUrl: null,
    status: 'active',
    startDate: '2026-03-16T00:00:00.000Z',
    endDate: '2026-04-16T23:59:59.000Z',
    targetDays: 30,
    prayerType: 'any',
    participantCount: 89,
    createdAt: '2026-03-10T00:00:00.000Z',
  },
];

export const mockUsers: User[] = [
  {
    id: 'user-1',
    name: 'Ahmad bin Ali',
    email: 'ahmad@example.com',
    image: null,
    qrToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTEiLCJwcm9maWxlSWQiOiJwcm9maWxlLTEiLCJ0eXBlIjoicGFzc3BvcnQiLCJpYXQiOjE3MTA2NTYwMDAsImV4cCI6MTcxMDY1OTAwMH0.example',
  },
  {
    id: 'user-2',
    name: 'Siti Aminah binti Omar',
    email: 'siti@example.com',
    image: null,
    qrToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTIiLCJwcm9maWxlSWQiOiJwcm9maWxlLTIiLCJ0eXBlIjoicGFzc3BvcnQiLCJpYXQiOjE3MTA2NTYwMDAsImV4cCI6MTcxMDY1OTAwMH0.example2',
  },
  {
    id: 'user-3',
    name: 'Muhammad bin Ibrahim',
    email: 'muhammad@example.com',
    image: null,
    qrToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTMiLCJwcm9maWxlSWQiOiJwcm9maWxlLTMiLCJ0eXBlIjoicGFzc3BvcnQiLCJpYXQiOjE3MTA2NTYwMDAsImV4cCI6MTcxMDY1OTAwMH0.example3',
  },
  {
    id: 'user-4',
    name: 'Fatimah binti Hassan',
    email: 'fatimah@example.com',
    image: null,
    qrToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTQiLCJwcm9maWxlSWQiOiJwcm9maWxlLTQiLCJ0eXBlIjoicGFzc3BvcnQiLCJpYXQiOjE3MTA2NTYwMDAsImV4cCI6MTcxMDY1OTAwMH0.example4',
  },
  {
    id: 'user-5',
    name: 'Rashid bin Ahmad',
    email: 'rashid@example.com',
    image: null,
    qrToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTUiLCJwcm9maWxlSWQiOiJwcm9maWxlLTUiLCJ0eXBlIjoicGFzc3BvcnQiLCJpYXQiOjE3MTA2NTYwMDAsImV4cCI6MTcxMDY1OTAwMH0.example5',
  },
];

export const mockDependents: Dependent[] = [
  {
    id: 'dep-1',
    name: 'Ahmad Jr',
    guardianPhone: '+60123456789',
    dateOfBirth: '2018-05-15',
    address: null,
    type: 'digital',
    status: 'active',
    cardCode: null,
    registeredAt: null,
    createdAt: '2026-03-10T00:00:00.000Z',
  },
  {
    id: 'dep-2',
    name: 'Siti Jr',
    guardianPhone: '+60123456790',
    dateOfBirth: '2019-08-20',
    address: null,
    type: 'digital',
    status: 'active',
    cardCode: null,
    registeredAt: null,
    createdAt: '2026-03-10T00:00:00.000Z',
  },
  {
    id: 'dep-3',
    name: 'Ali bin Ahmad',
    guardianPhone: '+60123456791',
    dateOfBirth: '2017-03-10',
    address: '123 Jalan Masjid',
    type: 'physical_card',
    status: 'active',
    cardCode: 'JM-A1B2C3',
    registeredAt: '2026-03-15T00:00:00.000Z',
    createdAt: '2026-03-10T00:00:00.000Z',
  },
  {
    id: 'dep-4',
    name: 'Zainab binti Omar',
    guardianPhone: '+60123456792',
    dateOfBirth: '2016-11-05',
    address: null,
    type: 'physical_card',
    status: 'active',
    cardCode: 'JM-D4E5F6',
    registeredAt: '2026-03-15T00:00:00.000Z',
    createdAt: '2026-03-10T00:00:00.000Z',
  },
];

export const mockAttendance: AttendanceRecord[] = [
  {
    id: 'att-1',
    campaignId: 'campaign-1',
    userId: 'user-1',
    dependentId: null,
    scannedAt: '2026-03-16T05:30:00.000Z',
    prayerName: 'fajr',
    day: 16,
    participantName: 'Ahmad bin Ali',
    participantType: 'user',
  },
  {
    id: 'att-2',
    campaignId: 'campaign-1',
    userId: 'user-2',
    dependentId: null,
    scannedAt: '2026-03-16T05:31:00.000Z',
    prayerName: 'fajr',
    day: 16,
    participantName: 'Siti Aminah binti Omar',
    participantType: 'user',
  },
  {
    id: 'att-3',
    campaignId: 'campaign-1',
    userId: null,
    dependentId: 'dep-3',
    scannedAt: '2026-03-16T05:32:00.000Z',
    prayerName: 'fajr',
    day: 16,
    participantName: 'Ali bin Ahmad',
    participantType: 'dependent',
  },
];

export const mockCampaignParticipation: Record<string, {
  attendanceCount: number;
  currentStreak: number;
  longestStreak: number;
  isCompleted: boolean;
}> = {
  'user-1-campaign-1': {
    attendanceCount: 16,
    currentStreak: 5,
    longestStreak: 12,
    isCompleted: false,
  },
  'user-2-campaign-1': {
    attendanceCount: 18,
    currentStreak: 8,
    longestStreak: 15,
    isCompleted: false,
  },
  'user-3-campaign-1': {
    attendanceCount: 12,
    currentStreak: 3,
    longestStreak: 7,
    isCompleted: false,
  },
  'dep-3-campaign-1': {
    attendanceCount: 10,
    currentStreak: 2,
    longestStreak: 8,
    isCompleted: false,
  },
};