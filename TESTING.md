# Testing Guide - Masjid Cyberjaya 10 Admin Dashboard

## Demo QR Codes for Testing

You can scan these QR codes using the demo:

### Valid User QR Codes (Mobile App Users)

1. **Ahmad bin Ali**
   - QR Code: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTEiLCJwcm9maWxlSWQiOiJwcm9maWxlLTEiLCJ0eXBlIjoicGFzc3BvcnQiLCJpYXQiOjE3MTA2NTYwMDAsImV4cCI6MTcxMDY1OTAwMH0.example`
   - Joined Campaign 1 (30-Hari Cabaran Subuh)
   - Already scanned today (will show duplicate error)

2. **Siti Aminah binti Omar**
   - QR Code: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTIiLCJwcm9maWxlTWQiOiJwcm9maWxlLTIiLCJ0eXBlIjoicGFzc3BvcnQiLCJpYXQiOjE3MTA2NTYwMDAsImV4cCI6MTcxMDY1OTAwMH0.example2`
   - Joined Campaign 1
   - Already scanned today (will show duplicate error)

3. **Muhammad bin Ibrahim**
   - QR Code: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTMiLCJwcm9maWxlSWQiOiJwcm9maWxlLTMiLCJ0eXBlIjoicGFzc3BvcnQiLCJpYXQiOjE3MTA2NTYwMDAsImV4cCI6MTcxMDY1OTAwMH0.example3`
   - Joined Campaign 1
   - **Not scanned today** - should work!

### Physical Card Codes

1. **Ali bin Ahmad** (Physical Card)
   - Card Code: `JM-A1B2C3`
   - Joined Campaign 1
   - Already scanned today

2. **Zainab binti Omar** (Physical Card)
   - Card Code: `JM-D4E5F6`
   - **Not joined any campaign** - will show "not joined" error

### Invalid QR Codes

- Any random string (will show "invalid QR code" error)
- Empty string (will show "invalid QR code" error)

## Testing Scenarios

### ✅ Success Scenario
1. Select "30-Hari Cabaran Subuh" campaign
2. Click "Mula Mengimbas"
3. Scan: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTMiLCJwcm9maWxlSWQiOiJwcm9maWxlLTMiLCJ0eXBlIjoicGFzc3BvcnQiLCJpYXQiOjE3MTA2NTYwMDAsImV4cCI6MTcxMDY1OTAwMH0.example3`
4. See success screen with attendance stats

### ❌ Already Scanned Scenario
1. Select "30-Hari Cabaran Subuh" campaign
2. Click "Mula Mengimbas"
3. Scan: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTEiLCJwcm9maWxlSWQiOiJwcm9maWxlLTEiLCJ0eXBlIjoicGFzc3BvcnQiLCJpYXQiOjE3MTA2NTYwMDAsImV4cCI6MTcxMDY1OTAwMH0.example`
4. See "already recorded today" error

### ❌ Not Joined Scenario
1. Select "30-Hari Cabaran Subuh" campaign
2. Click "Mula Mengimbas"
3. Scan: `JM-D4E5F6`
4. See "not joined campaign" error

### ❌ Invalid QR Scenario
1. Scan any random QR code
2. See "invalid QR code" error

## Testing on Mobile

1. Open browser on mobile device
2. Navigate to: `http://YOUR_LOCAL_IP:5173/`
   - Find your local IP: `ipconfig` (Windows) or `ifconfig` (Mac/Linux)
3. Allow camera permissions when prompted
4. Test scanning using a real QR code generator

## Key Features to Test

1. **Campaign Selection**
   - Dropdown shows all 3 campaigns
   - Campaign details appear after selection
   - "Mula Mengimbas" button disabled when no campaign selected

2. **QR Scanner**
   - Camera activates properly
   - Viewfinder is visible
   - QR codes are detected and decoded

3. **Success Screen**
   - Shows participant name
   - Displays attendance count and streaks
   - "Scan Another" button works

4. **Error Screens**
   - Appropriate error messages
   - Clear reason for failure
   - "Try Again" button works

5. **Daily Count**
   - Counter increments after successful scan
   - Persists while app is open
   - Shows today's total attendance

## Camera Troubleshooting

If camera doesn't work:
- Ensure using HTTPS or localhost
- Check browser permissions
- Try different browser (Chrome/Edge/Safari)
- On mobile, ensure app is not in background

## Integration Notes

This demo uses mock data. To connect to real backend:

1. Replace `mockData.ts` with real API calls
2. Update `scanHandler.ts` to call `/api/admin/passport/scan`
3. Add authentication with Better Auth
4. Implement real-time updates

## Generated QR Codes for Testing

You can generate QR codes from the test tokens using any online QR code generator:
- https://www.qr-code-generator.com/
- https://www.qrcode-monkey.com/

Copy the token strings above and generate QR codes to scan with the demo app.