import {
  mockUsers,
  mockDependents,
  mockAttendance,
  mockCampaignParticipation,
} from './mockData';
import type { ScanResult, ScanIdentity, AttendanceRecord } from '../types';

export function identifyScannedCode(code: string): ScanIdentity {
  if (code.startsWith('JM-')) {
    const dep = mockDependents.find((d) => d.cardCode === code);
    if (!dep) {
      throw new Error('CARD_NOT_FOUND');
    }
    if (dep.status === 'inactive') {
      throw new Error('CARD_INACTIVE');
    }
    if (!dep.name) {
      throw new Error('CARD_UNREGISTERED');
    }
    return {
      type: 'dependent',
      dependentId: dep.id,
      participantName: dep.name,
    };
  }

  const user = mockUsers.find((u) => u.qrToken === code);
  if (user) {
    return {
      type: 'user',
      userId: user.id,
      participantName: user.name,
    };
  }

  const dep = mockDependents.find(
    (d) => d.type === 'digital' && d.id === code
  );
  if (dep && dep.status === 'active') {
    return {
      type: 'dependent',
      dependentId: dep.id,
      participantName: dep.name || 'Unknown',
    };
  }

  throw new Error('INVALID_TOKEN');
}

export function handleAdminScan(
  code: string,
  campaignId: string
): Promise<ScanResult> {
  return new Promise((resolve) => {
    setTimeout(() => {
      try {
        const identity = identifyScannedCode(code);
        const today = new Date().toISOString().split('T')[0];

        let existingAttendance;
        if (identity.type === 'user') {
          existingAttendance = mockAttendance.find(
            (a) =>
              a.campaignId === campaignId &&
              a.userId === identity.userId &&
              a.scannedAt.startsWith(today)
          );
        } else {
          existingAttendance = mockAttendance.find(
            (a) =>
              a.campaignId === campaignId &&
              a.dependentId === identity.dependentId &&
              a.scannedAt.startsWith(today)
          );
        }

        if (existingAttendance) {
          resolve({
            success: false,
            message: 'Attendance already recorded for today',
            participantName: identity.participantName,
            participantType: identity.type,
            attendance: existingAttendance,
            error: 'ALREADY_SCANNED_TODAY',
            errorCode: 'ALREADY_SCANNED_TODAY',
          });
          return;
        }

        const participationKey = identity.type === 'user' 
          ? `${identity.userId}-${campaignId}`
          : `${identity.dependentId}-${campaignId}`;

        const participation = mockCampaignParticipation[participationKey];

        if (!participation) {
          resolve({
            success: false,
            message: 'Participant has not joined this campaign',
            participantName: identity.participantName,
            participantType: identity.type,
            attendance: {} as AttendanceRecord,
            error: 'NOT_JOINED',
            errorCode: 'NOT_JOINED',
          });
          return;
        }

        const newAttendance: AttendanceRecord = {
          id: `att-${Date.now()}`,
          campaignId,
          userId: identity.userId || null,
          dependentId: identity.dependentId || null,
          scannedAt: new Date().toISOString(),
          prayerName: 'fajr',
          day: Math.floor(Math.random() * 30) + 1,
          participantName: identity.participantName,
          participantType: identity.type,
        };

        mockAttendance.push(newAttendance);

        resolve({
          success: true,
          message: 'Attendance recorded successfully',
          participantName: identity.participantName,
          participantType: identity.type,
          attendance: newAttendance,
          participation: {
            attendanceCount: participation.attendanceCount + 1,
            currentStreak: participation.currentStreak + 1,
            longestStreak: participation.longestStreak,
            isCompleted: participation.isCompleted,
          },
        });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        const errorMessages: Record<string, string> = {
          CARD_NOT_FOUND: 'Card not found',
          CARD_INACTIVE: 'This card has been deactivated',
          CARD_UNREGISTERED: 'Card not yet registered',
          INVALID_TOKEN: 'Invalid QR code',
        };

        resolve({
          success: false,
          message: errorMessages[errorMessage] || errorMessage,
          participantName: '',
          participantType: 'user',
          attendance: {} as AttendanceRecord,
          error: errorMessage,
          errorCode: errorMessage,
        });
      }
    }, 300);
  });
}