# Masjid Cyberjaya 10 - Admin Dashboard Demo

A mobile-first React web application for mosque administrators to scan QR codes and track jemaah attendance for campaigns.

## 🎯 Purpose

This demo streamlines the attendance recording process at mosques, replacing the tedious manual stamping system with an efficient QR code scanning solution.

### Problem Solved

**Before:**
- People queue to get their attendance stamped
- Admin must manually find names in the system
- Time-consuming process during prayer times
- Lost cards and manual errors

**After:**
- Quick QR code scanning (2-3 seconds per person)
- Automatic attendance recording
- Real-time tracking and streaks
- No queues, no errors

## 🚀 Features

### Core Functionality
- ✅ QR code scanning (JWT tokens and physical card codes)
- ✅ Campaign selection and management
- ✅ Real-time attendance tracking
- ✅ Streak calculation (current and longest)
- ✅ Error handling (already scanned, not joined, invalid QR)
- ✅ Daily attendance counter
- ✅ Mobile-first responsive design
- ✅ Built-in QR code generator for testing

### Campaign Types Supported
- 🌅 Fajr (Subuh) campaigns
- ☀️ Dhuhr (Zohor) campaigns  
- 🌤️ Asr campaigns
- 🌅 Maghrib campaigns
- 🌙 Isha (Isyak) campaigns
- 📅 Any prayer campaigns

### Participant Types
- 📱 Mobile app users (QR token)
- 👶 Digital dependents (parent's QR)
- 💳 Physical card holders (card codes like JM-A1B2C3)

## 🛠️ Tech Stack

- **Frontend:** React 19 with TypeScript
- **Build Tool:** Vite
- **Styling:** Tailwind CSS
- **Icons:** Lucide React
- **QR Scanning:** html5-qrcode
- **Utilities:** clsx, tailwind-merge

## 📦 Installation

```bash
# Install dependencies
pnpm install

# Start development server
pnpm dev

# Build for production
pnpm build

# Run linter
pnpm lint

# Preview production build
pnpm preview
```

## 🎮 Testing

### Quick Test (No Camera Required)

1. Open the app: `http://localhost:5173/`
2. Select a campaign (e.g., "30-Hari Cabaran Subuh")
3. Click "Tunjuk QR Codes untuk Ujian" button
4. Copy a test QR code from the modal
5. Click "Mula Mengimbas"
6. Scan the displayed QR code

### Camera Testing (Mobile Device)

1. Open app on mobile device at: `http://YOUR_LOCAL_IP:5173/`
2. Find your local IP:
   - Windows: `ipconfig`
   - Mac/Linux: `ifconfig`
3. Allow camera permissions
4. Scan real QR codes generated from test tokens

### Test Scenarios

**✅ Success Scan:**
```
QR Code: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTMiLCJwcm9maWxlSWQiOiJwcm9maWxlLTMiLCJ0eXBlIjoicGFzc3BvcnQiLCJpYXQiOjE3MTA2NTYwMDAsImV4cCI6MTcxMDY1OTAwMH0.example3
Campaign: 30-Hari Cabaran Subuh
Result: Success - attendance recorded with streak info
```

**❌ Duplicate Scan:**
```
QR Code: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTEiLCJwcm9maWxlSWQiOiJwcm9maWxlLTEiLCJ0eXBlIjoicGFzc3BvcnQiLCJpYXQiOjE3MTA2NTYwMDAsImV4cCI6MTcxMDY1OTAwMH0.example
Result: Error - already scanned today
```

**❌ Not Joined:**
```
QR Code: JM-D4E5F6
Result: Error - participant not in campaign
```

**❌ Invalid QR:**
```
QR Code: any-random-string
Result: Error - invalid QR code
```

See `TESTING.md` for complete test scenarios and QR codes.

## 📁 Project Structure

```
src/
├── components/           # React components
│   ├── MasjidHeader.tsx
│   ├── CampaignSelector.tsx
│   ├── QRScanner.tsx
│   ├── ScanSuccess.tsx
│   ├── ScanError.tsx
│   └── QRCodeGenerator.tsx
├── lib/                 # Utilities and mock data
│   ├── mockData.ts
│   ├── scanHandler.ts
│   └── utils.ts
├── types/              # TypeScript interfaces
│   └── index.ts
├── App.tsx             # Main application
├── App.css
└── index.css
```

## 🔐 Mock Data

The demo uses mock data to simulate a real backend:

- **5 mock users** with QR tokens
- **4 mock dependents** (2 digital, 2 physical cards)
- **3 active campaigns** with different prayer types
- **3 existing attendance records** for testing duplicate scans

## 🔌 Backend Integration

To connect to real backend API:

1. Replace `mockData.ts` with real API calls
2. Update `scanHandler.ts`:
   ```typescript
   // Replace mock logic with:
   const response = await fetch('/api/admin/passport/scan', {
     method: 'POST',
     headers: { 'Content-Type': 'application/json' },
     body: JSON.stringify({ code, campaignId }),
     credentials: 'include', // For cookies
   });
   const result = await response.json();
   ```
3. Add Better Auth authentication
4. Implement real-time updates (WebSocket/SSE)

## 📱 Mobile Optimization

- Large touch targets (44px minimum)
- Full-screen camera on mobile
- Clear visual feedback (colors and icons)
- Works in landscape and portrait
- Outdoor readable (high contrast)
- Battery-efficient camera handling

## 🎨 Design System

### Colors
- **Primary:** Emerald Green (#10B981) - Islamic theme
- **Success:** Green (#10B981)
- **Error:** Red (#EF4444)
- **Warning:** Amber (#F59E0B)
- **Info:** Blue (#3B82F6)

### Typography
- System fonts for performance
- Large headings for readability
- Clear error messages

### Components
- Card-based layout
- Rounded corners (xl)
- Subtle shadows
- Smooth transitions

## 🚧 Known Limitations

1. **Demo Only:** Uses mock data, not real backend
2. **No Persistence:** Attendance data resets on page refresh
3. **Single Device:** Cannot share attendance between admins
4. **No Offline Mode:** Requires internet for QR scanning

## 🎯 Future Enhancements

1. Real backend API integration
2. WebSocket for real-time attendance sync
3. Offline support with service workers
4. Multi-admin coordination
5. Attendance reports and export
6. Push notifications for new campaigns
7. Photo capture for verification
8. Multiple camera support (front/back)

## 📋 API Spec Reference

This demo follows the backend specification in `BACKEND_PASSPORT_SPEC.md`:
- JWT token format
- Physical card code format (JM-XXXXXX)
- Campaign participation structure
- Attendance tracking with streaks
- Error response format

## 🔒 Security Considerations

For production deployment:
- HTTPS required for camera access
- CSRF protection for API calls
- Rate limiting on scan endpoint
- Audit logging for attendance changes
- Secure JWT handling

## 📄 License

This is a demo project for educational purposes.

## 🙏 Acknowledgments

- **html5-qrcode** for QR scanning
- **Tailwind CSS** for styling
- **Lucide Icons** for iconography
- **Vite** for build tooling

---

**Built with ❤️ for Masjid Cyberjaya 10**

Questions or feedback? Please refer to the `TESTING.md` file for detailed test scenarios.