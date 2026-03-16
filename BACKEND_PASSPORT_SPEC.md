# Backend Implementation Guide: Passport & Campaign Feature

## Overview

This document provides complete context for implementing the **Passport & Campaign** feature on the backend server. The frontend mobile app (Expo/React Native) has already implemented the UI components with mock data and expects specific API responses.

The Passport feature allows users to:
1. Display a QR code (JWT token) on their phone
2. Join masjid campaigns (e.g., "30-day Subuh Challenge")
3. Get their QR scanned by a masjid admin to record daily attendance
4. Track streaks and progress toward campaign completion

---

## Table of Contents

1. [Architecture Context](#architecture-context)
2. [Database Schema](#database-schema)
3. [QR Token (JWT)](#qr-token-jwt)
4. [API Endpoints — User-facing](#api-endpoints--user-facing)
5. [API Endpoints — User-facing: Dependents](#api-endpoints--user-facing-dependents)
6. [API Endpoints — Admin-facing](#api-endpoints--admin-facing)
7. [API Endpoints — Admin-facing: Dependent Cards](#api-endpoints--admin-facing-dependent-cards)
8. [Core Business Logic](#core-business-logic)
9. [Scheduled Jobs](#scheduled-jobs)
10. [Example Seed Data](#example-seed-data)
11. [Testing Checklist](#testing-checklist)
12. [Files Reference](#files-reference)

---

## Architecture Context

### Tech Stack
- **Database**: PostgreSQL with Drizzle ORM (Neon serverless)
- **Auth**: Better Auth (Google OAuth) — session-based via cookies
- **API**: Hono on AWS Lambda
- **Infrastructure**: SST (secrets via `sst.Secret`, resources via `Resource`)
- **Mobile App**: Expo React Native (already implemented with mock data)

### Existing Tables
The backend already has these tables (in `src/db/schema.ts`):
- `user` — Better Auth user table (id is `text`, not UUID)
- `session` — Better Auth sessions
- `user_profile` — Gamification profile (UUID `id`, `text` userId referencing `user.id`)
- `check_in` — Check-in/check-out records
- `achievement_definition` — Achievement templates
- `user_achievement` — User achievement progress

### Existing Auth Pattern
```typescript
// In src/index.ts
async function requireAuth(c: Context) {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) {
    throw new HTTPException(401, { message: "Unauthorized" });
  }
  return session; // { user: { id, name, email, image }, session: { ... } }
}
```

### API Base URL
- Production: `https://api.jejakmasjid.my`
- All passport endpoints prefixed with `/api/passport/`
- All admin endpoints prefixed with `/api/admin/`

---

## Database Schema

### New Enums

Add to `src/db/schema.ts`:

```typescript
export const campaignStatusEnum = pgEnum("campaign_status", [
  "draft",
  "active",
  "completed",
  "cancelled",
]);

export const campaignPrayerTypeEnum = pgEnum("campaign_prayer_type", [
  "fajr",
  "dhuhr",
  "asr",
  "maghrib",
  "isha",
  "any",
]);

export const dependentTypeEnum = pgEnum("dependent_type", [
  "digital",
  "physical_card",
]);

export const dependentStatusEnum = pgEnum("dependent_status", [
  "active",
  "inactive",
]);
```

### New Tables

#### 1. `campaign` Table

```typescript
export const campaign = pgTable(
  "campaign",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    masjidId: text("masjid_id").notNull(),
    masjidName: text("masjid_name").notNull(),       // Denormalized from DynamoDB
    name: text("name").notNull(),
    description: text("description").notNull(),
    imageUrl: text("image_url"),
    status: campaignStatusEnum("status").notNull().default("draft"),
    startDate: timestamp("start_date", { withTimezone: true }).notNull(),
    endDate: timestamp("end_date", { withTimezone: true }).notNull(),
    targetDays: integer("target_days").notNull(),
    prayerType: campaignPrayerTypeEnum("prayer_type").notNull().default("any"),
    participantCount: integer("participant_count").notNull().default(0),
    createdBy: text("created_by"),                   // userId of admin who created it
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_campaign_masjid_id").on(table.masjidId),
    index("idx_campaign_status").on(table.status),
    index("idx_campaign_start_date").on(table.startDate),
  ]
);
```

#### 2. `campaign_participation` Table

```typescript
export const campaignParticipation = pgTable(
  "campaign_participation",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaign.id, { onDelete: "cascade" }),
    userProfileId: uuid("user_profile_id")
      .references(() => userProfile.id, { onDelete: "cascade" }),  // nullable — null for dependents
    dependentId: uuid("dependent_id")
      .references(() => dependent.id, { onDelete: "cascade" }),    // nullable — null for regular users
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
    attendanceCount: integer("attendance_count").notNull().default(0),
    currentStreak: integer("current_streak").notNull().default(0),
    longestStreak: integer("longest_streak").notNull().default(0),
    lastAttendanceDate: timestamp("last_attendance_date", { withTimezone: true }),
    isCompleted: boolean("is_completed").notNull().default(false),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Partial unique indexes: one for users, one for dependents
    uniqueIndex("idx_participation_user_unique")
      .on(table.campaignId, table.userProfileId)
      .where(sql`user_profile_id IS NOT NULL`),
    uniqueIndex("idx_participation_dependent_unique")
      .on(table.campaignId, table.dependentId)
      .where(sql`dependent_id IS NOT NULL`),
    index("idx_campaign_participation_user").on(table.userProfileId),
    index("idx_campaign_participation_dependent").on(table.dependentId),
    index("idx_campaign_participation_campaign").on(table.campaignId),
    // Exactly one of userProfileId / dependentId must be non-null
    check("chk_participant_xor",
      sql`(user_profile_id IS NOT NULL AND dependent_id IS NULL) OR (user_profile_id IS NULL AND dependent_id IS NOT NULL)`
    ),
  ]
);
```

#### 3. `campaign_attendance` Table

```typescript
export const campaignAttendance = pgTable(
  "campaign_attendance",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaign.id, { onDelete: "cascade" }),
    userProfileId: uuid("user_profile_id")
      .references(() => userProfile.id, { onDelete: "cascade" }),  // nullable — null for dependents
    dependentId: uuid("dependent_id")
      .references(() => dependent.id, { onDelete: "cascade" }),    // nullable — null for regular users
    participationId: uuid("participation_id")
      .notNull()
      .references(() => campaignParticipation.id, { onDelete: "cascade" }),
    scannedAt: timestamp("scanned_at", { withTimezone: true }).notNull().defaultNow(),
    prayerName: text("prayer_name").notNull(),
    day: integer("day").notNull(),                    // 1-indexed campaign day
    scannedByAdminId: text("scanned_by_admin_id"),   // userId of admin who scanned
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Partial unique indexes: one for users, one for dependents
    uniqueIndex("idx_attendance_user_daily_unique")
      .on(table.campaignId, table.userProfileId, table.day)
      .where(sql`user_profile_id IS NOT NULL`),
    uniqueIndex("idx_attendance_dependent_daily_unique")
      .on(table.campaignId, table.dependentId, table.day)
      .where(sql`dependent_id IS NOT NULL`),
    index("idx_attendance_participation").on(table.participationId),
    index("idx_attendance_campaign").on(table.campaignId),
    // Exactly one of userProfileId / dependentId must be non-null
    check("chk_attendance_xor",
      sql`(user_profile_id IS NOT NULL AND dependent_id IS NULL) OR (user_profile_id IS NULL AND dependent_id IS NOT NULL)`
    ),
  ]
);
```

#### 4. `dependent` Table

Children/dependents who participate in campaigns but may not have their own phone or Jejak Masjid account. Two types:
- **Digital**: Parent adds child in-app, child's QR is shown on parent's phone
- **Physical card**: Masjid issues a physical card with a printed code, admin scans the card directly

```typescript
export const dependent = pgTable(
  "dependent",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    parentUserId: text("parent_user_id").references(() => user.id, { onDelete: "set null" }),  // null for unassigned physical cards
    name: text("name"),                                // null until registered (physical cards)
    guardianPhone: text("guardian_phone"),
    dateOfBirth: date("date_of_birth"),
    address: text("address"),
    type: dependentTypeEnum("type").notNull(),
    status: dependentStatusEnum("status").notNull().default("active"),
    cardCode: text("card_code").unique(),              // e.g. "JM-A1B2C3", null for digital dependents
    registeredAt: timestamp("registered_at", { withTimezone: true }),
    registeredByAdminId: text("registered_by_admin_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_dependent_parent").on(table.parentUserId),
    index("idx_dependent_card_code").on(table.cardCode),
    index("idx_dependent_status").on(table.status),
    // Digital dependents MUST have a parent and name
    check("chk_digital_dependent",
      sql`type != 'digital' OR (parent_user_id IS NOT NULL AND name IS NOT NULL)`
    ),
  ]
);
```

**Physical card lifecycle:**
1. Admin batch-generates cards → rows created with `type: 'physical_card'`, `parentUserId: null`, `name: null`, `cardCode: 'JM-XXXXXX'`
2. Cards printed and distributed at masjid
3. Admin scans card at event → if unregistered, admin UI shows registration form → admin fills name/phone/etc → `registeredAt` set
4. Optionally, parent scans/enters card code in app → `parentUserId` set, parent can now see child's progress
5. If card lost → admin deactivates old card, issues new card linked to same dependent record

### Relations

```typescript
export const campaignRelations = relations(campaign, ({ many }) => ({
  participations: many(campaignParticipation),
  attendanceRecords: many(campaignAttendance),
}));

export const campaignParticipationRelations = relations(campaignParticipation, ({ one, many }) => ({
  campaign: one(campaign, {
    fields: [campaignParticipation.campaignId],
    references: [campaign.id],
  }),
  userProfile: one(userProfile, {
    fields: [campaignParticipation.userProfileId],
    references: [userProfile.id],
  }),
  dependent: one(dependent, {
    fields: [campaignParticipation.dependentId],
    references: [dependent.id],
  }),
  attendanceRecords: many(campaignAttendance),
}));

export const campaignAttendanceRelations = relations(campaignAttendance, ({ one }) => ({
  campaign: one(campaign, {
    fields: [campaignAttendance.campaignId],
    references: [campaign.id],
  }),
  participation: one(campaignParticipation, {
    fields: [campaignAttendance.participationId],
    references: [campaignParticipation.id],
  }),
  dependent: one(dependent, {
    fields: [campaignAttendance.dependentId],
    references: [dependent.id],
  }),
}));

export const dependentRelations = relations(dependent, ({ one, many }) => ({
  parent: one(user, {
    fields: [dependent.parentUserId],
    references: [user.id],
  }),
  campaignParticipations: many(campaignParticipation),
  attendanceRecords: many(campaignAttendance),
}));
```

### Type Exports

```typescript
export type Campaign = typeof campaign.$inferSelect;
export type NewCampaign = typeof campaign.$inferInsert;

export type CampaignParticipation = typeof campaignParticipation.$inferSelect;
export type NewCampaignParticipation = typeof campaignParticipation.$inferInsert;

export type CampaignAttendance = typeof campaignAttendance.$inferSelect;
export type NewCampaignAttendance = typeof campaignAttendance.$inferInsert;

export type Dependent = typeof dependent.$inferSelect;
export type NewDependent = typeof dependent.$inferInsert;
```

### Update Existing Relations

Add campaign participations to the existing `userProfileRelations`:

```typescript
export const userProfileRelations = relations(userProfile, ({ many }) => ({
  achievements: many(userAchievement),
  checkIns: many(checkIn),
  leaderboardSnapshots: many(monthlyLeaderboardSnapshot),
  campaignParticipations: many(campaignParticipation),  // ADD THIS
}));

// Add dependents to user relations
export const userRelationsUpdate = relations(user, ({ many }) => ({
  dependents: many(dependent),  // ADD THIS to existing user relations
}));
```

---

## QR Token (JWT)

### New SST Secret

Add to `sst.config.ts`:

```typescript
const passportJwtSecret = new sst.Secret("PassportJwtSecret");
```

Link it to the Lambda:

```typescript
api.route("$default", {
  handler: "src/index.handler",
  link: [api, masjidTable, databaseUrl, googleClientId, googleClientSecret, passportJwtSecret],
});
```

### JWT Utility

Create `src/utils/passport-jwt.ts`:

Hono has built-in JWT support via `hono/jwt` — use that instead of adding a new dependency.

```typescript
import { sign, verify } from "hono/jwt";
import { Resource } from "sst";

const JWT_SECRET = Resource.PassportJwtSecret.value;
const TOKEN_TTL_SECONDS = 300; // 5 minutes

// Token for regular users
interface PassportTokenPayload {
  sub: string;        // userId (from Better Auth user.id)
  profileId: string;  // userProfile.id (UUID)
  type: "passport";
  iat: number;
  exp: number;
}

// Token for digital dependents (shown on parent's phone)
interface DependentTokenPayload {
  sub: string;          // parent's userId
  dependentId: string;  // dependent.id (UUID)
  type: "dependent";
  iat: number;
  exp: number;
}

type TokenPayload = PassportTokenPayload | DependentTokenPayload;

export async function generatePassportToken(
  userId: string,
  profileId: string
): Promise<{ token: string; expiresAt: string }> {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + TOKEN_TTL_SECONDS;

  const payload: PassportTokenPayload = {
    sub: userId,
    profileId,
    type: "passport",
    iat: now,
    exp,
  };

  const token = await sign(payload, JWT_SECRET);
  const expiresAt = new Date(exp * 1000).toISOString();

  return { token, expiresAt };
}

export async function generateDependentToken(
  parentUserId: string,
  dependentId: string
): Promise<{ token: string; expiresAt: string }> {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + TOKEN_TTL_SECONDS;

  const payload: DependentTokenPayload = {
    sub: parentUserId,
    dependentId,
    type: "dependent",
    iat: now,
    exp,
  };

  const token = await sign(payload, JWT_SECRET);
  const expiresAt = new Date(exp * 1000).toISOString();

  return { token, expiresAt };
}

export async function validatePassportToken(
  token: string
): Promise<TokenPayload> {
  const payload = await verify(token, JWT_SECRET) as TokenPayload;

  if (payload.type !== "passport" && payload.type !== "dependent") {
    throw new Error("INVALID_TOKEN_TYPE");
  }

  return payload;
}
```

---

## API Endpoints — User-facing

### Response Format Reference

The frontend expects these exact response structures defined in `/types/passport.ts`:

```typescript
// Frontend type definitions (DO NOT MODIFY)
interface Campaign {
  id: string;
  masjidId: string;
  masjidName: string;
  name: string;
  description: string;
  imageUrl: string | null;
  status: "draft" | "active" | "completed" | "cancelled";
  startDate: string;    // ISO datetime
  endDate: string;      // ISO datetime
  targetDays: number;
  prayerType: "fajr" | "dhuhr" | "asr" | "maghrib" | "isha" | "any";
  participantCount: number;
  createdAt: string;
}

interface CampaignParticipation {
  id: string;
  campaignId: string;
  campaign: Campaign;    // Joined campaign object
  userId: string;
  dependentId: string | null;    // non-null if this is a dependent's participation
  dependentName: string | null;  // convenience field for display
  joinedAt: string;
  attendanceCount: number;
  currentStreak: number;
  longestStreak: number;
  isCompleted: boolean;
  completedAt: string | null;
}

interface AttendanceRecord {
  id: string;
  campaignId: string;
  userId: string;
  scannedAt: string;
  prayerName: string;
  day: number;
}

interface PassportData {
  userId: string;
  campaigns: CampaignParticipation[];
  qrToken: string;
  qrExpiresAt: string;
  dependents: DependentPassportInfo[];  // Each dependent's QR + campaigns
}

interface Dependent {
  id: string;
  name: string | null;
  guardianPhone: string | null;
  dateOfBirth: string | null;
  address: string | null;
  type: "digital" | "physical_card";
  status: "active" | "inactive";
  cardCode: string | null;
  registeredAt: string | null;
  createdAt: string;
}

interface DependentPassportInfo {
  dependent: Dependent;
  qrToken: string;
  qrExpiresAt: string;
  campaigns: CampaignParticipation[];
}
```

**IMPORTANT**: The frontend `CampaignParticipation` uses `userId` (string), not `userProfileId` (UUID). The backend must map `userProfileId` to the Better Auth `userId` when returning responses.

---

### 1. GET `/api/passport/token`

**Description:** Generate a QR code JWT token for the authenticated user, or for one of their dependents

**Auth:** Required

**Query Parameters:**
- `dependentId` (optional) — if provided, generates a dependent token instead of a user token

**Response:** `200 OK`
```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "expiresAt": "2026-03-16T10:05:00.000Z"
}
```

**Logic:**
1. `requireAuth(c)` → get `session.user.id`
2. If `dependentId` query param provided:
   a. Fetch dependent by ID → validate `parentUserId === session.user.id` and `status === 'active'`
   b. `generateDependentToken(session.user.id, dependentId)` → get `{ token, expiresAt }`
3. Else (regular user token):
   a. `getOrCreateUserProfile(session.user.id)` → get `profile.id`
   b. `generatePassportToken(session.user.id, profile.id)` → get `{ token, expiresAt }`
4. Return `{ token, expiresAt }`

**Error Responses:**
- `404` — Dependent not found or not owned by this user
- `400` — Dependent is inactive

---

### 2. GET `/api/passport/campaigns`

**Description:** List active campaigns, optionally filtered by masjid

**Auth:** Public (no auth required)

**Query Parameters:**
- `masjidId` (optional) — filter by masjid ID

**Response:** `200 OK`
```json
[
  {
    "id": "uuid-here",
    "masjidId": "masjid-1",
    "masjidName": "Masjid Al-Hidayah",
    "name": "Cabaran Subuh 30 Hari",
    "description": "Hadir solat Subuh berjemaah selama 30 hari berturut-turut",
    "imageUrl": null,
    "status": "active",
    "startDate": "2026-03-01T00:00:00.000Z",
    "endDate": "2026-03-30T23:59:59.000Z",
    "targetDays": 30,
    "prayerType": "fajr",
    "participantCount": 47,
    "createdAt": "2026-02-15T00:00:00.000Z"
  }
]
```

**Logic:**
1. Query `campaign` where `status = 'active'`
2. If `masjidId` param provided, add `AND masjid_id = :masjidId`
3. Order by `startDate` ascending
4. Map DB columns to camelCase response (Drizzle does this automatically)

---

### 3. POST `/api/passport/campaigns/:id/join`

**Description:** Join a campaign (for self or for a dependent)

**Auth:** Required

**Query Parameters:**
- `dependentId` (optional) — if provided, joins the campaign on behalf of a dependent

**Response:** `200 OK`
```json
{
  "id": "participation-uuid",
  "campaignId": "campaign-uuid",
  "campaign": { /* Campaign object */ },
  "userId": "better-auth-user-id",
  "dependentId": null,
  "dependentName": null,
  "joinedAt": "2026-03-16T10:00:00.000Z",
  "attendanceCount": 0,
  "currentStreak": 0,
  "longestStreak": 0,
  "isCompleted": false,
  "completedAt": null
}
```

**Error Responses:**
- `404` — Campaign not found
- `400` — Campaign is not active
- `404` — Dependent not found or not owned by this user (when `dependentId` provided)
- `409` — Already joined (`{ error: "ALREADY_JOINED", message: "You have already joined this campaign" }`)

**Logic:**
1. `requireAuth(c)` → get userId
2. If `dependentId` provided:
   a. Fetch dependent by ID → validate `parentUserId === userId` and `status === 'active'`
   b. Fetch campaign → validate exists and `status === 'active'`
   c. Insert `campaign_participation` with `dependentId`, `userProfileId: null`
3. Else (regular user):
   a. `getOrCreateUserProfile(userId)` → get profile
   b. Fetch campaign → validate exists and `status === 'active'`
   c. Insert `campaign_participation` with `userProfileId: profile.id`, `dependentId: null`
4. Catch unique constraint → 409
5. Increment `campaign.participantCount` by 1
6. Return participation joined with campaign data

---

### 4. GET `/api/passport/campaigns/:id/progress`

**Description:** Get participation and attendance for a specific campaign (self or dependent)

**Auth:** Required

**Query Parameters:**
- `dependentId` (optional) — if provided, returns the dependent's progress instead of the user's

**Response:** `200 OK`
```json
{
  "participation": {
    "id": "participation-uuid",
    "campaignId": "campaign-uuid",
    "campaign": { /* Campaign object */ },
    "userId": "better-auth-user-id",
    "dependentId": null,
    "dependentName": null,
    "joinedAt": "2026-03-01T00:00:00.000Z",
    "attendanceCount": 18,
    "currentStreak": 5,
    "longestStreak": 12,
    "isCompleted": false,
    "completedAt": null
  },
  "attendance": [
    {
      "id": "attendance-uuid",
      "campaignId": "campaign-uuid",
      "userId": "better-auth-user-id",
      "scannedAt": "2026-03-01T05:30:00.000Z",
      "prayerName": "Subuh",
      "day": 1
    }
  ]
}
```

**Error Responses:**
- `404` — Participation not found (user/dependent hasn't joined this campaign)
- `404` — Dependent not found or not owned by this user

**Logic:**
1. `requireAuth(c)` → get userId
2. If `dependentId` provided:
   a. Validate dependent belongs to user
   b. Fetch `campaign_participation` where `campaignId = :id AND dependentId = :dependentId`
3. Else:
   a. Get user profile
   b. Fetch `campaign_participation` where `campaignId = :id AND userProfileId = profile.id`
4. If not found → 404
5. Fetch all `campaign_attendance` for this participation, ordered by `day` ascending
6. Map fields in response

---

### 5. GET `/api/passport/my-campaigns`

**Description:** Get all campaigns the authenticated user (or their dependent) has joined

**Auth:** Required

**Query Parameters:**
- `dependentId` (optional) — if provided, returns the dependent's campaigns instead

**Response:** `200 OK`
```json
[
  {
    "id": "participation-uuid",
    "campaignId": "campaign-uuid",
    "campaign": {
      "id": "campaign-uuid",
      "masjidId": "masjid-1",
      "masjidName": "Masjid Al-Hidayah",
      "name": "Cabaran Subuh 30 Hari",
      "description": "...",
      "imageUrl": null,
      "status": "active",
      "startDate": "2026-03-01T00:00:00.000Z",
      "endDate": "2026-03-30T23:59:59.000Z",
      "targetDays": 30,
      "prayerType": "fajr",
      "participantCount": 47,
      "createdAt": "2026-02-15T00:00:00.000Z"
    },
    "userId": "better-auth-user-id",
    "dependentId": null,
    "dependentName": null,
    "joinedAt": "2026-03-01T00:00:00.000Z",
    "attendanceCount": 18,
    "currentStreak": 5,
    "longestStreak": 12,
    "isCompleted": false,
    "completedAt": null
  }
]
```

**Logic:**
1. `requireAuth(c)` → get userId
2. If `dependentId` provided:
   a. Validate dependent belongs to user
   b. Query `campaign_participation` where `dependentId = :dependentId`
3. Else:
   a. Get user profile
   b. Query `campaign_participation` where `userProfileId = profile.id`
4. Join with `campaign` table to get campaign details
5. Order by `joinedAt` descending
6. Map fields in each participation

---

### 6. GET `/api/passport`

**Description:** Get full passport data — composite endpoint that returns QR token + joined campaigns + all dependents with their QR tokens and campaigns

**Auth:** Required

**Response:** `200 OK`
```json
{
  "userId": "better-auth-user-id",
  "campaigns": [ /* Array of CampaignParticipation objects (same as my-campaigns) */ ],
  "qrToken": "eyJhbGciOiJIUzI1NiIs...",
  "qrExpiresAt": "2026-03-16T10:05:00.000Z",
  "dependents": [
    {
      "dependent": {
        "id": "dependent-uuid",
        "name": "Ahmad Jr",
        "guardianPhone": null,
        "dateOfBirth": null,
        "address": null,
        "type": "digital",
        "status": "active",
        "cardCode": null,
        "registeredAt": null,
        "createdAt": "2026-03-10T00:00:00.000Z"
      },
      "qrToken": "eyJhbGciOiJIUzI1NiIs...",
      "qrExpiresAt": "2026-03-16T10:05:00.000Z",
      "campaigns": [ /* Dependent's CampaignParticipation objects */ ]
    }
  ]
}
```

**Logic:**
1. `requireAuth(c)` → get userId
2. Get user profile
3. Generate passport token for user
4. Fetch user's campaign participations (same as my-campaigns logic)
5. Fetch all active dependents where `parentUserId = userId`
6. For each dependent:
   a. Generate dependent token
   b. Fetch dependent's campaign participations
7. Return combined response

---

## API Endpoints — User-facing: Dependents

### 7. GET `/api/passport/dependents`

**Description:** List all dependents belonging to the authenticated user

**Auth:** Required

**Response:** `200 OK`
```json
[
  {
    "id": "dependent-uuid",
    "name": "Ahmad Jr",
    "guardianPhone": "+60123456789",
    "dateOfBirth": "2018-05-15",
    "address": null,
    "type": "digital",
    "status": "active",
    "cardCode": null,
    "registeredAt": null,
    "createdAt": "2026-03-10T00:00:00.000Z"
  }
]
```

**Logic:**
1. `requireAuth(c)` → get userId
2. Query `dependent` where `parentUserId = userId` and `status = 'active'`
3. Order by `createdAt` ascending

---

### 8. POST `/api/passport/dependents`

**Description:** Add a new digital dependent (child)

**Auth:** Required

**Request Body:**
```json
{
  "name": "Ahmad Jr",
  "guardianPhone": "+60123456789",
  "dateOfBirth": "2018-05-15",
  "address": "123 Jalan Mawar"
}
```

Only `name` is required. All other fields are optional.

**Response:** `201 Created`
```json
{
  "id": "dependent-uuid",
  "name": "Ahmad Jr",
  "guardianPhone": "+60123456789",
  "dateOfBirth": "2018-05-15",
  "address": "123 Jalan Mawar",
  "type": "digital",
  "status": "active",
  "cardCode": null,
  "registeredAt": null,
  "createdAt": "2026-03-10T00:00:00.000Z"
}
```

**Logic:**
1. `requireAuth(c)` → get userId
2. Validate `name` is provided (required for digital dependents)
3. Insert `dependent` with `type: 'digital'`, `parentUserId: userId`, `status: 'active'`
4. Return created dependent

---

### 9. PUT `/api/passport/dependents/:id`

**Description:** Update a dependent's info

**Auth:** Required

**Request Body:** Partial — any of `name`, `guardianPhone`, `dateOfBirth`, `address`

**Response:** `200 OK` — updated dependent object

**Error Responses:**
- `404` — Dependent not found or not owned by this user

**Logic:**
1. `requireAuth(c)` → get userId
2. Fetch dependent by ID → validate `parentUserId === userId`
3. Update provided fields
4. Return updated dependent

---

### 10. DELETE `/api/passport/dependents/:id`

**Description:** Remove a dependent (soft delete — sets status to inactive)

**Auth:** Required

**Response:** `200 OK`
```json
{
  "success": true,
  "message": "Dependent removed"
}
```

**Error Responses:**
- `404` — Dependent not found or not owned by this user

**Logic:**
1. `requireAuth(c)` → get userId
2. Fetch dependent by ID → validate `parentUserId === userId`
3. Set `status: 'inactive'`, `updatedAt: now`
4. Return success (does NOT delete campaign participations — they remain for historical records)

---

### 11. POST `/api/passport/dependents/link-card`

**Description:** Link a physical card to the parent's account by entering the card code

**Auth:** Required

**Request Body:**
```json
{
  "cardCode": "JM-A1B2C3"
}
```

**Response:** `200 OK`
```json
{
  "success": true,
  "dependent": {
    "id": "dependent-uuid",
    "name": "Ahmad Jr",
    "type": "physical_card",
    "status": "active",
    "cardCode": "JM-A1B2C3"
  }
}
```

**Error Responses:**
- `404 CARD_NOT_FOUND` — No card with this code exists
- `400 CARD_INACTIVE` — Card has been deactivated
- `400 CARD_NOT_REGISTERED` — Card exists but hasn't been registered by admin yet (no name filled in)
- `409 CARD_ALREADY_LINKED` — Card is already linked to another parent account

**Logic:**
1. `requireAuth(c)` → get userId
2. Fetch dependent by `cardCode`
3. If not found → 404
4. If `status === 'inactive'` → 400 CARD_INACTIVE
5. If `name IS NULL` (not yet registered by admin) → 400 CARD_NOT_REGISTERED
6. If `parentUserId IS NOT NULL AND parentUserId !== userId` → 409 CARD_ALREADY_LINKED
7. Update `parentUserId = userId`, `updatedAt: now`
8. Return dependent info

---

## API Endpoints — Admin-facing

### Admin Auth

For now, admin authentication can use the same Better Auth session. You may want to add a role check, but the initial implementation can simply require authentication. The admin dashboard (web) will use cookie-based auth.

```typescript
// Simple admin auth (can be enhanced with role checks later)
async function requireAdmin(c: Context) {
  const session = await requireAuth(c);
  // TODO: Add role check when admin roles are implemented
  // For now, any authenticated user can act as admin
  return session;
}
```

---

### 12. POST `/api/admin/passport/scan`

**Description:** Admin scans a QR code (user JWT, dependent JWT, or physical card code) to record attendance for a campaign

**Auth:** Admin required

**Request Body:**
```json
{
  "code": "eyJhbGciOiJIUzI1NiIs...",
  "campaignId": "campaign-uuid"
}
```

The `code` field accepts three formats:
1. **JWT token** (regular user) — decoded, `type === "passport"`
2. **JWT token** (digital dependent) — decoded, `type === "dependent"`
3. **Physical card code** — starts with `JM-`, e.g. `"JM-A1B2C3"`

**Response:** `200 OK`
```json
{
  "success": true,
  "message": "Attendance recorded",
  "participantName": "Ahmad Jr",
  "participantType": "dependent",
  "attendance": {
    "id": "attendance-uuid",
    "campaignId": "campaign-uuid",
    "userId": null,
    "dependentId": "dependent-uuid",
    "scannedAt": "2026-03-16T05:30:00.000Z",
    "prayerName": "Subuh",
    "day": 16
  },
  "participation": {
    "attendanceCount": 16,
    "currentStreak": 5,
    "longestStreak": 12,
    "isCompleted": false
  }
}
```

**Error Responses:**
- `400 INVALID_TOKEN` — JWT invalid, expired, or wrong type
- `400 CARD_NOT_FOUND` — Physical card code not found
- `400 CARD_INACTIVE` — Physical card has been deactivated
- `400 CARD_UNREGISTERED` — Physical card not yet registered (returns `cardCode` so admin UI can navigate to registration form)
- `400 DEPENDENT_NOT_FOUND` — Digital dependent not found or inactive
- `400 CAMPAIGN_NOT_ACTIVE` — Campaign status is not `active`
- `400 OUTSIDE_DATE_RANGE` — Current date is before startDate or after endDate
- `400 WRONG_PRAYER_TYPE` — Campaign requires specific prayer but current prayer doesn't match
- `400 NOT_JOINED` — Participant has not joined this campaign
- `409 ALREADY_SCANNED_TODAY` — Attendance already recorded for this day

**Error Response Format:**
```json
{
  "success": false,
  "error": "CARD_UNREGISTERED",
  "message": "Card not yet registered",
  "cardCode": "JM-A1B2C3"
}
```

**Full Logic:** See [Admin Scan Flow](#admin-scan-flow) in Business Logic section.

---

### 13. POST `/api/admin/campaigns`

**Description:** Create a new campaign

**Auth:** Admin required

**Request Body:**
```json
{
  "masjidId": "masjid-1",
  "masjidName": "Masjid Al-Hidayah",
  "name": "Cabaran Subuh 30 Hari",
  "description": "Hadir solat Subuh berjemaah selama 30 hari berturut-turut",
  "imageUrl": null,
  "startDate": "2026-03-01T00:00:00.000Z",
  "endDate": "2026-03-30T23:59:59.000Z",
  "targetDays": 30,
  "prayerType": "fajr",
  "status": "draft"
}
```

**Response:** `201 Created` — returns the created campaign object

**Logic:**
1. `requireAdmin(c)` → get adminUserId
2. Validate required fields
3. Insert campaign with `createdBy = adminUserId`
4. Return created campaign

---

### 14. GET `/api/admin/campaigns`

**Description:** List campaigns (optionally filtered by masjid)

**Auth:** Admin required

**Query Parameters:**
- `masjidId` (optional) — filter by masjid
- `status` (optional) — filter by status

**Response:** `200 OK` — array of campaign objects

---

### 15. GET `/api/admin/campaigns/:id`

**Description:** Get campaign detail with participation stats

**Auth:** Admin required

**Response:** `200 OK`
```json
{
  "campaign": { /* Campaign object */ },
  "stats": {
    "totalParticipants": 47,
    "completedCount": 12,
    "averageAttendance": 15.3,
    "todayAttendanceCount": 35
  }
}
```

---

### 16. PUT `/api/admin/campaigns/:id`

**Description:** Update campaign details

**Auth:** Admin required

**Request Body:** Partial campaign fields (same as create, all optional)

**Constraints:**
- Cannot update `status` via this endpoint (use PATCH status endpoint)
- Cannot update campaign if status is `completed` or `cancelled`

**Response:** `200 OK` — updated campaign object

---

### 17. PATCH `/api/admin/campaigns/:id/status`

**Description:** Change campaign status

**Auth:** Admin required

**Request Body:**
```json
{
  "status": "active"
}
```

**Allowed Transitions:**
- `draft` → `active`
- `draft` → `cancelled`
- `active` → `completed`
- `active` → `cancelled`

**Error:** `400` if transition is not allowed

**Response:** `200 OK` — updated campaign object

---

### 18. GET `/api/admin/campaigns/:id/attendance`

**Description:** Get attendance report for a campaign

**Auth:** Admin required

**Query Parameters:**
- `day` (optional) — filter by specific day number
- `limit` (optional, default 50)
- `offset` (optional, default 0)

**Response:** `200 OK`
```json
{
  "campaign": { /* Campaign object */ },
  "attendance": [
    {
      "id": "attendance-uuid",
      "day": 16,
      "prayerName": "Subuh",
      "scannedAt": "2026-03-16T05:30:00.000Z",
      "participantName": "Ahmad bin Ali",
      "participantType": "user",
      "userImage": "https://..."
    },
    {
      "id": "attendance-uuid-2",
      "day": 16,
      "prayerName": "Subuh",
      "scannedAt": "2026-03-16T05:31:00.000Z",
      "participantName": "Ahmad Jr",
      "participantType": "dependent",
      "userImage": null
    }
  ],
  "totalCount": 450,
  "dailySummary": {
    "1": 35,
    "2": 38,
    "3": 42
  }
}
```

**Logic:**
1. Fetch attendance records LEFT JOINed with `user_profile` → `user` for user names, and LEFT JOINed with `dependent` for dependent names
2. Determine `participantName` and `participantType` from whichever join matched
3. Optionally filter by day
4. Also compute a daily summary: `GROUP BY day, COUNT(*)`

---

## API Endpoints — Admin-facing: Dependent Cards

### 19. POST `/api/admin/dependents/cards/batch`

**Description:** Generate a batch of unregistered physical cards

**Auth:** Admin required

**Request Body:**
```json
{
  "count": 50
}
```

**Response:** `201 Created`
```json
{
  "cards": [
    { "id": "uuid-1", "cardCode": "JM-A1B2C3", "status": "active", "type": "physical_card" },
    { "id": "uuid-2", "cardCode": "JM-D4E5F6", "status": "active", "type": "physical_card" }
  ],
  "totalGenerated": 50
}
```

**Logic:**
1. `requireAdmin(c)` → get adminUserId
2. Generate `count` unique card codes (format: `JM-` + 6 alphanumeric uppercase chars)
3. Batch insert into `dependent` with `type: 'physical_card'`, `status: 'active'`, `parentUserId: null`, `name: null`
4. Return created cards

**Card code generation:**
```typescript
function generateCardCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Excludes I/O/0/1 to avoid confusion
  let code = "JM-";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}
```
Retry on unique constraint violation (unlikely but possible).

---

### 20. POST `/api/admin/dependents/cards/:cardCode/register`

**Description:** Register a physical card — fill in the child's info after distributing the card

**Auth:** Admin required

**Request Body:**
```json
{
  "name": "Ahmad Jr",
  "guardianPhone": "+60123456789",
  "dateOfBirth": "2018-05-15",
  "address": "123 Jalan Mawar"
}
```

Only `name` is required.

**Response:** `200 OK` — updated dependent object with `registeredAt` set

**Error Responses:**
- `404` — Card code not found
- `400 CARD_INACTIVE` — Card has been deactivated
- `400 CARD_ALREADY_REGISTERED` — Card already has a name/registration

**Logic:**
1. `requireAdmin(c)` → get adminUserId
2. Fetch dependent by `cardCode`
3. If not found → 404
4. If `status === 'inactive'` → 400
5. If `name IS NOT NULL` → 400 already registered
6. Update `name`, `guardianPhone`, `dateOfBirth`, `address`, `registeredAt: now`, `registeredByAdminId: adminUserId`
7. Return updated dependent

---

### 21. GET `/api/admin/dependents/cards`

**Description:** List physical cards with optional status filter

**Auth:** Admin required

**Query Parameters:**
- `status` (optional) — `active` | `inactive`
- `registered` (optional) — `true` | `false` (filter by whether name is filled in)
- `limit` (optional, default 50)
- `offset` (optional, default 0)

**Response:** `200 OK`
```json
{
  "cards": [
    {
      "id": "uuid",
      "cardCode": "JM-A1B2C3",
      "name": "Ahmad Jr",
      "guardianPhone": "+60123456789",
      "type": "physical_card",
      "status": "active",
      "registeredAt": "2026-03-10T00:00:00.000Z",
      "parentUserId": null,
      "parentLinked": false
    }
  ],
  "totalCount": 150
}
```

**Logic:**
1. Query `dependent` where `type = 'physical_card'`
2. Apply optional filters
3. `parentLinked: parentUserId IS NOT NULL`
4. Return paginated results

---

### 22. PUT `/api/admin/dependents/cards/:cardCode/deactivate`

**Description:** Deactivate a lost or damaged card

**Auth:** Admin required

**Response:** `200 OK`
```json
{
  "success": true,
  "message": "Card deactivated",
  "cardCode": "JM-A1B2C3"
}
```

**Error Responses:**
- `404` — Card code not found
- `400` — Card already inactive

**Logic:**
1. Fetch dependent by `cardCode`
2. Set `status: 'inactive'`, `updatedAt: now`
3. Note: campaign participations remain intact for historical records

---

### 23. POST `/api/admin/dependents/:id/reissue-card`

**Description:** Issue a new card for an existing dependent (e.g., lost card replacement)

**Auth:** Admin required

**Response:** `200 OK`
```json
{
  "success": true,
  "oldCardCode": "JM-A1B2C3",
  "newCardCode": "JM-X7Y8Z9",
  "dependent": { /* Updated dependent object */ }
}
```

**Error Responses:**
- `404` — Dependent not found
- `400` — Dependent is not a physical card type

**Logic:**
1. Fetch dependent by ID → validate `type === 'physical_card'`
2. Store old card code
3. Deactivate the old card: set `status: 'inactive'`
4. Create a new `dependent` row with:
   - Same `name`, `guardianPhone`, `dateOfBirth`, `address`, `parentUserId`
   - New `cardCode`
   - `type: 'physical_card'`, `status: 'active'`
   - `registeredAt: now` (preserves registration)
5. **Migrate campaign participations**: Update all `campaign_participation` and `campaign_attendance` rows referencing the old `dependent.id` to point to the new `dependent.id`
6. Return old/new card codes and updated dependent

---

## Core Business Logic

### Admin Scan Flow (`POST /api/admin/passport/scan`)

This is the most critical endpoint. It now handles **three types of QR codes**:
1. **JWT with `type: "passport"`** → regular user
2. **JWT with `type: "dependent"`** → digital dependent (QR shown on parent's phone)
3. **Physical card code** (starts with `JM-`) → physical card dependent

#### Updated Request Body

```json
{
  "code": "eyJhbGciOiJIUzI1NiIs...",
  "campaignId": "campaign-uuid"
}
```

Note: The field is now `code` (not `token`) since it can be a JWT or a card code.

#### QR Code Detection Logic

```typescript
// Step 0: Detect QR type from the scanned code
interface ScanIdentity {
  type: "user" | "dependent";
  userProfileId?: string;   // set for type "user"
  dependentId?: string;     // set for type "dependent"
  userId?: string;          // Better Auth user ID (for users)
  participantName?: string; // display name for scan response
}

async function identifyScannedCode(code: string): Promise<ScanIdentity> {
  // Physical card: starts with "JM-"
  if (code.startsWith("JM-")) {
    const dep = await db
      .select()
      .from(dependent)
      .where(eq(dependent.cardCode, code))
      .limit(1);

    if (dep.length === 0) {
      throw { error: "CARD_NOT_FOUND", message: "Card not found" };
    }

    if (dep[0].status === "inactive") {
      throw { error: "CARD_INACTIVE", message: "This card has been deactivated" };
    }

    if (!dep[0].name) {
      // Card exists but not registered — return special error so admin UI
      // can navigate to the registration form
      throw {
        error: "CARD_UNREGISTERED",
        message: "Card not yet registered",
        cardCode: code,
      };
    }

    return {
      type: "dependent",
      dependentId: dep[0].id,
      participantName: dep[0].name,
    };
  }

  // JWT token: decode and check type field
  let payload: TokenPayload;
  try {
    payload = await validatePassportToken(code);
  } catch (error) {
    throw { error: "INVALID_TOKEN", message: "Token is invalid or expired" };
  }

  if (payload.type === "passport") {
    // Regular user
    const profile = await db
      .select()
      .from(userProfile)
      .where(eq(userProfile.id, payload.profileId))
      .limit(1);

    return {
      type: "user",
      userProfileId: payload.profileId,
      userId: payload.sub,
      participantName: profile[0]?.displayName ?? "Unknown",
    };
  }

  if (payload.type === "dependent") {
    // Digital dependent
    const dep = await db
      .select()
      .from(dependent)
      .where(eq(dependent.id, payload.dependentId))
      .limit(1);

    if (dep.length === 0 || dep[0].status === "inactive") {
      throw { error: "DEPENDENT_NOT_FOUND", message: "Dependent not found or inactive" };
    }

    return {
      type: "dependent",
      dependentId: payload.dependentId,
      participantName: dep[0].name ?? "Unknown",
    };
  }

  throw { error: "INVALID_TOKEN_TYPE", message: "Unknown token type" };
}
```

#### Complete Scan Handler

```typescript
async function handleAdminScan(
  adminUserId: string,
  code: string,
  campaignId: string
) {
  // Step 1: Identify who was scanned (user, digital dependent, or physical card)
  let identity: ScanIdentity;
  try {
    identity = await identifyScannedCode(code);
  } catch (err: any) {
    return { success: false, ...err };
  }

  // Step 2: Fetch campaign and validate
  const campaignRecord = await db
    .select()
    .from(campaign)
    .where(eq(campaign.id, campaignId))
    .limit(1);

  if (campaignRecord.length === 0) {
    return { success: false, error: "CAMPAIGN_NOT_FOUND", message: "Campaign not found" };
  }

  const camp = campaignRecord[0];

  if (camp.status !== "active") {
    return { success: false, error: "CAMPAIGN_NOT_ACTIVE", message: "Campaign is not active" };
  }

  // Step 3: Validate date range (Malaysia timezone UTC+8)
  const nowMYT = new Date(Date.now() + 8 * 60 * 60 * 1000); // UTC+8
  const startMYT = new Date(camp.startDate.getTime() + 8 * 60 * 60 * 1000);
  const endMYT = new Date(camp.endDate.getTime() + 8 * 60 * 60 * 1000);

  if (nowMYT < startMYT || nowMYT > endMYT) {
    return { success: false, error: "OUTSIDE_DATE_RANGE", message: "Campaign is not within active date range" };
  }

  // Step 4: Check participation (branched by identity type)
  let participation;
  if (identity.type === "user") {
    participation = await db
      .select()
      .from(campaignParticipation)
      .where(
        and(
          eq(campaignParticipation.campaignId, campaignId),
          eq(campaignParticipation.userProfileId, identity.userProfileId!)
        )
      )
      .limit(1);
  } else {
    participation = await db
      .select()
      .from(campaignParticipation)
      .where(
        and(
          eq(campaignParticipation.campaignId, campaignId),
          eq(campaignParticipation.dependentId, identity.dependentId!)
        )
      )
      .limit(1);
  }

  if (participation.length === 0) {
    return { success: false, error: "NOT_JOINED", message: "Participant has not joined this campaign" };
  }

  const part = participation[0];

  // Step 5: Calculate campaign day number (1-indexed)
  const startDayMYT = new Date(startMYT.getFullYear(), startMYT.getMonth(), startMYT.getDate());
  const todayMYT = new Date(nowMYT.getFullYear(), nowMYT.getMonth(), nowMYT.getDate());
  const dayNumber = Math.floor((todayMYT.getTime() - startDayMYT.getTime()) / 86400000) + 1;

  // Step 6: Detect current prayer name
  const currentPrayer = detectCurrentPrayer();

  // Step 7: Validate prayer type if campaign requires specific prayer
  if (camp.prayerType !== "any" && camp.prayerType !== currentPrayer) {
    return {
      success: false,
      error: "WRONG_PRAYER_TYPE",
      message: `Campaign requires ${camp.prayerType} but current prayer is ${currentPrayer}`,
    };
  }

  // Step 8: Insert attendance (unique constraint prevents duplicates)
  try {
    const attendanceValues: any = {
      campaignId,
      participationId: part.id,
      prayerName: currentPrayer,
      day: dayNumber,
      scannedByAdminId: adminUserId,
    };

    // Set the correct participant field
    if (identity.type === "user") {
      attendanceValues.userProfileId = identity.userProfileId;
    } else {
      attendanceValues.dependentId = identity.dependentId;
    }

    const newAttendance = await db
      .insert(campaignAttendance)
      .values(attendanceValues)
      .returning();

    // Step 9: Update participation stats
    const updatedPart = await updateParticipationAfterScan(part, camp);

    return {
      success: true,
      message: "Attendance recorded",
      participantName: identity.participantName,
      participantType: identity.type,  // "user" or "dependent"
      attendance: {
        id: newAttendance[0].id,
        campaignId,
        userId: identity.userId ?? null,
        dependentId: identity.dependentId ?? null,
        scannedAt: newAttendance[0].scannedAt,
        prayerName: currentPrayer,
        day: dayNumber,
      },
      participation: {
        attendanceCount: updatedPart.attendanceCount,
        currentStreak: updatedPart.currentStreak,
        longestStreak: updatedPart.longestStreak,
        isCompleted: updatedPart.isCompleted,
      },
    };
  } catch (error: any) {
    if (error.code === "23505") {
      return { success: false, error: "ALREADY_SCANNED_TODAY", message: "Attendance already recorded for today" };
    }
    throw error;
  }
}
```

---

### Streak Calculation

```typescript
async function updateParticipationAfterScan(
  participation: CampaignParticipation,
  campaign: Campaign
): Promise<CampaignParticipation> {
  const now = new Date();
  const newAttendanceCount = participation.attendanceCount + 1;

  // Calculate streak (all dates in MYT = UTC+8)
  let newStreak: number;

  if (!participation.lastAttendanceDate) {
    // First attendance ever
    newStreak = 1;
  } else {
    const lastMYT = new Date(participation.lastAttendanceDate.getTime() + 8 * 60 * 60 * 1000);
    const nowMYT = new Date(now.getTime() + 8 * 60 * 60 * 1000);

    const lastDay = new Date(lastMYT.getFullYear(), lastMYT.getMonth(), lastMYT.getDate());
    const today = new Date(nowMYT.getFullYear(), nowMYT.getMonth(), nowMYT.getDate());
    const diffDays = Math.floor((today.getTime() - lastDay.getTime()) / 86400000);

    if (diffDays === 1) {
      // Consecutive day → increment streak
      newStreak = participation.currentStreak + 1;
    } else if (diffDays === 0) {
      // Same day (shouldn't happen due to unique constraint, but handle gracefully)
      newStreak = participation.currentStreak;
    } else {
      // Streak broken → reset to 1
      newStreak = 1;
    }
  }

  const newLongestStreak = Math.max(participation.longestStreak, newStreak);

  // Check completion
  const isCompleted = newAttendanceCount >= campaign.targetDays;
  const completedAt = isCompleted && !participation.isCompleted ? now : participation.completedAt;

  // Update participation record
  const updated = await db
    .update(campaignParticipation)
    .set({
      attendanceCount: newAttendanceCount,
      currentStreak: newStreak,
      longestStreak: newLongestStreak,
      lastAttendanceDate: now,
      isCompleted,
      completedAt,
      updatedAt: now,
    })
    .where(eq(campaignParticipation.id, participation.id))
    .returning();

  return updated[0];
}
```

---

### Prayer Time Detection

For detecting the current prayer time in Malaysia, you have two options:

**Option A: Simple time-based approximation** (recommended for MVP)

```typescript
function detectCurrentPrayer(): string {
  // Get current time in Malaysia (UTC+8)
  const now = new Date();
  const myt = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  const hours = myt.getUTCHours();
  const minutes = myt.getUTCMinutes();
  const time = hours * 60 + minutes; // minutes since midnight

  // Approximate prayer windows for Malaysia (varies by location/season)
  // These are generous windows, not exact times
  if (time >= 300 && time < 420) return "fajr";       // 5:00 AM - 7:00 AM
  if (time >= 750 && time < 930) return "dhuhr";      // 12:30 PM - 3:30 PM
  if (time >= 930 && time < 1080) return "asr";       // 3:30 PM - 6:00 PM
  if (time >= 1080 && time < 1170) return "maghrib";  // 6:00 PM - 7:30 PM
  if (time >= 1170 && time < 1380) return "isha";     // 7:30 PM - 11:00 PM

  // Default: outside prayer windows
  return "isha"; // fallback
}
```

**Option B: Use JAKIM prayer times API** (future improvement)

Can integrate with `https://www.e-solat.gov.my/index.php?r=esolatApi/takwimsolat` for exact prayer times. This would require the masjid's zone code.

---

### Campaign Status Transitions

```typescript
const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  draft: ["active", "cancelled"],
  active: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

function validateStatusTransition(currentStatus: string, newStatus: string): boolean {
  return ALLOWED_TRANSITIONS[currentStatus]?.includes(newStatus) ?? false;
}
```

---

### Duplicate Prevention

1. **Same campaign, same user joining twice**: Partial `uniqueIndex` on `(campaign_id, user_profile_id)` WHERE `user_profile_id IS NOT NULL`
2. **Same campaign, same dependent joining twice**: Partial `uniqueIndex` on `(campaign_id, dependent_id)` WHERE `dependent_id IS NOT NULL`
3. **Same campaign, same user, same day attendance**: Partial `uniqueIndex` on `(campaign_id, user_profile_id, day)` WHERE `user_profile_id IS NOT NULL`
4. **Same campaign, same dependent, same day attendance**: Partial `uniqueIndex` on `(campaign_id, dependent_id, day)` WHERE `dependent_id IS NOT NULL`
5. **App-level**: Catch PostgreSQL error code `23505` (unique_violation) and return appropriate 409 response

---

## Scheduled Jobs

### Campaign Auto-Status (Optional Cron — every 15 minutes)

```typescript
async function updateCampaignStatuses() {
  const now = new Date();

  // Auto-activate drafts past start date
  await db
    .update(campaign)
    .set({ status: "active", updatedAt: now })
    .where(
      and(
        eq(campaign.status, "draft"),
        lte(campaign.startDate, now)
      )
    );

  // Auto-complete active campaigns past end date
  await db
    .update(campaign)
    .set({ status: "completed", updatedAt: now })
    .where(
      and(
        eq(campaign.status, "active"),
        lt(campaign.endDate, now)
      )
    );
}
```

This is optional — admins can manually change status. But it's nice to have for hands-off management.

---

## Example Seed Data

### Create Test Campaigns

```sql
-- Campaign 1: Fajr challenge
INSERT INTO campaign (
  masjid_id, masjid_name, name, description,
  status, start_date, end_date, target_days, prayer_type, participant_count
) VALUES (
  'masjid-1', 'Masjid Al-Hidayah', 'Cabaran Subuh 30 Hari',
  'Hadir solat Subuh berjemaah selama 30 hari berturut-turut',
  'active', '2026-03-01 00:00:00+08', '2026-03-30 23:59:59+08',
  30, 'fajr', 0
);

-- Campaign 2: Any prayer during Ramadan
INSERT INTO campaign (
  masjid_id, masjid_name, name, description,
  status, start_date, end_date, target_days, prayer_type, participant_count
) VALUES (
  'masjid-2', 'Masjid Ar-Rahman', 'Solat Berjemaah Ramadan',
  'Hadir solat berjemaah sepanjang Ramadan',
  'active', '2026-02-28 00:00:00+08', '2026-03-30 23:59:59+08',
  30, 'any', 0
);

-- Campaign 3: Isha challenge
INSERT INTO campaign (
  masjid_id, masjid_name, name, description,
  status, start_date, end_date, target_days, prayer_type, participant_count
) VALUES (
  'masjid-3', 'Masjid Taqwa', 'Isyak Challenge',
  'Hadir solat Isyak berjemaah 20 hari',
  'active', '2026-03-01 00:00:00+08', '2026-03-31 23:59:59+08',
  20, 'isha', 0
);
```

### Seed Script

Create `scripts/seed-campaigns.ts`:

```typescript
import "dotenv/config";
import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import { campaign } from "../src/db/schema";

const sql = neon(process.env.DATABASE_URL!);
const db = drizzle(sql);

async function seed() {
  console.log("Seeding campaigns...");

  await db.insert(campaign).values([
    {
      masjidId: "masjid-1",
      masjidName: "Masjid Al-Hidayah",
      name: "Cabaran Subuh 30 Hari",
      description: "Hadir solat Subuh berjemaah selama 30 hari berturut-turut",
      status: "active",
      startDate: new Date("2026-03-01T00:00:00+08:00"),
      endDate: new Date("2026-03-30T23:59:59+08:00"),
      targetDays: 30,
      prayerType: "fajr",
    },
    {
      masjidId: "masjid-2",
      masjidName: "Masjid Ar-Rahman",
      name: "Solat Berjemaah Ramadan",
      description: "Hadir solat berjemaah sepanjang Ramadan",
      status: "active",
      startDate: new Date("2026-02-28T00:00:00+08:00"),
      endDate: new Date("2026-03-30T23:59:59+08:00"),
      targetDays: 30,
      prayerType: "any",
    },
    {
      masjidId: "masjid-3",
      masjidName: "Masjid Taqwa",
      name: "Isyak Challenge",
      description: "Hadir solat Isyak berjemaah 20 hari",
      status: "active",
      startDate: new Date("2026-03-01T00:00:00+08:00"),
      endDate: new Date("2026-03-31T23:59:59+08:00"),
      targetDays: 20,
      prayerType: "isha",
    },
  ]);

  console.log("Done!");
}

seed().catch(console.error);
```

### Seed Test Dependents & Cards

```typescript
// scripts/seed-dependents.ts
import "dotenv/config";
import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import { dependent } from "../src/db/schema";

const sql = neon(process.env.DATABASE_URL!);
const db = drizzle(sql);

async function seed() {
  console.log("Seeding dependents and cards...");

  // Digital dependents (requires a real parent user ID)
  // await db.insert(dependent).values([
  //   {
  //     parentUserId: "REAL_USER_ID_HERE",
  //     name: "Ahmad Jr",
  //     guardianPhone: "+60123456789",
  //     dateOfBirth: "2018-05-15",
  //     type: "digital",
  //     status: "active",
  //   },
  // ]);

  // Physical cards (batch of unregistered cards)
  const cards = Array.from({ length: 10 }, (_, i) => ({
    type: "physical_card" as const,
    status: "active" as const,
    cardCode: `JM-TEST${String(i + 1).padStart(2, "0")}`,
  }));

  await db.insert(dependent).values(cards);

  // One registered physical card
  await db.insert(dependent).values({
    name: "Siti Aisyah",
    guardianPhone: "+60198765432",
    type: "physical_card",
    status: "active",
    cardCode: "JM-REG001",
    registeredAt: new Date(),
    registeredByAdminId: "admin-user-id",
  });

  console.log("Done!");
}

seed().catch(console.error);
```

---

## Testing Checklist

### Database
- [ ] Migration runs successfully (`pnpm db:push`)
- [ ] All 4 tables created with correct columns and types (campaign, campaign_participation, campaign_attendance, dependent)
- [ ] All indexes created (including partial unique indexes)
- [ ] Unique constraints work (test duplicate inserts)
- [ ] CHECK constraints work: digital dependent requires parent + name
- [ ] CHECK constraints work: exactly one of userProfileId/dependentId must be set in participation and attendance

### QR Token
- [ ] `GET /api/passport/token` returns valid JWT with `type: "passport"`
- [ ] `GET /api/passport/token?dependentId=X` returns valid JWT with `type: "dependent"`
- [ ] Token decodes with correct `sub`, `profileId`/`dependentId`, `type`
- [ ] Token expires after 5 minutes
- [ ] Expired token rejected on scan
- [ ] Dependent token rejected if dependent not owned by user
- [ ] Dependent token rejected if dependent is inactive

### User Endpoints
- [ ] `GET /api/passport/campaigns` returns only `active` campaigns
- [ ] `GET /api/passport/campaigns?masjidId=X` filters correctly
- [ ] `POST /api/passport/campaigns/:id/join` creates participation (for self)
- [ ] `POST /api/passport/campaigns/:id/join?dependentId=X` creates participation (for dependent)
- [ ] `POST /api/passport/campaigns/:id/join` again → 409
- [ ] `GET /api/passport/campaigns/:id/progress` returns participation + attendance (for self)
- [ ] `GET /api/passport/campaigns/:id/progress?dependentId=X` returns dependent's progress
- [ ] `GET /api/passport/my-campaigns` returns all joined campaigns (for self)
- [ ] `GET /api/passport/my-campaigns?dependentId=X` returns dependent's campaigns
- [ ] `GET /api/passport` returns composite data (token + campaigns + dependents with their tokens and campaigns)
- [ ] All authenticated endpoints return 401 without auth

### User Dependent Management
- [ ] `GET /api/passport/dependents` lists only user's active dependents
- [ ] `POST /api/passport/dependents` creates digital dependent with name required
- [ ] `PUT /api/passport/dependents/:id` updates dependent info
- [ ] `DELETE /api/passport/dependents/:id` sets status to inactive (soft delete)
- [ ] Cannot manage another user's dependents → 404

### Card Linking
- [ ] `POST /api/passport/dependents/link-card` with valid registered card → links to parent
- [ ] Link card with non-existent code → 404
- [ ] Link card that is inactive → 400
- [ ] Link card not yet registered → 400
- [ ] Link card already linked to another user → 409

### Admin Scan (3-way QR detection)
- [ ] JWT `type: "passport"` + valid campaign → attendance created for user
- [ ] JWT `type: "dependent"` + valid campaign → attendance created for dependent
- [ ] Physical card code `JM-XXXXXX` + valid campaign → attendance created for dependent
- [ ] Physical card unregistered → 400 `CARD_UNREGISTERED` with `cardCode` in response
- [ ] Physical card inactive → 400 `CARD_INACTIVE`
- [ ] Streak increments correctly for consecutive days
- [ ] Streak resets after gap
- [ ] `longestStreak` tracks maximum
- [ ] Same day scan → 409 `ALREADY_SCANNED_TODAY`
- [ ] Expired token → 400 `INVALID_TOKEN`
- [ ] Inactive campaign → 400 `CAMPAIGN_NOT_ACTIVE`
- [ ] Outside date range → 400 `OUTSIDE_DATE_RANGE`
- [ ] Wrong prayer type → 400 `WRONG_PRAYER_TYPE`
- [ ] Participant not joined → 400 `NOT_JOINED`
- [ ] After reaching `targetDays` → `isCompleted` flips to `true`
- [ ] Scan response includes `participantName` and `participantType`

### Admin Card Management
- [ ] `POST /api/admin/dependents/cards/batch` generates N cards with unique `JM-` codes
- [ ] Generated cards have `parentUserId: null`, `name: null`
- [ ] `POST /api/admin/dependents/cards/:cardCode/register` fills in name/phone/etc
- [ ] Cannot register already-registered card → 400
- [ ] Cannot register inactive card → 400
- [ ] `GET /api/admin/dependents/cards` lists cards with status/registered filters
- [ ] `PUT /api/admin/dependents/cards/:cardCode/deactivate` sets status to inactive
- [ ] `POST /api/admin/dependents/:id/reissue-card` creates new card, deactivates old, migrates participations

### Admin CRUD
- [ ] Create campaign → returns 201
- [ ] List campaigns with filters
- [ ] Get campaign detail with stats
- [ ] Update campaign fields
- [ ] Status transition: draft → active ✓
- [ ] Status transition: active → completed ✓
- [ ] Status transition: completed → active ✗ (rejected)

### Lifecycle Scenarios
- [ ] **Digital dependent lifecycle**: Parent adds → generates QR → admin scans JWT → attendance recorded → parent sees progress
- [ ] **Physical card lifecycle**: Admin batch generates → distributes → admin scans at event → registration form → admin registers → attendance recorded
- [ ] **Card linking**: Admin registers card → parent enters code in app → parent sees child's progress
- [ ] **Lost card**: Admin deactivates old → reissues new card → old participations migrated → new card scans work

---

## Files Reference

### Backend Files to Create/Modify

**Modify:**
- `src/db/schema.ts` — Add 4 enums + 4 tables + relations + type exports. Update `userProfileRelations` and `userRelations`.
- `src/index.ts` — Add passport + dependent + admin route handlers (or import from separate route files)
- `sst.config.ts` — Add `PassportJwtSecret` secret and link to Lambda

**Create:**
- `src/utils/passport-jwt.ts` — Token sign/verify using `hono/jwt` (supports both `passport` and `dependent` token types)
- `src/utils/prayer-times.ts` — Current prayer detection (simple time-based for MVP)
- `src/utils/card-code.ts` — Physical card code generation (`JM-` + 6 alphanumeric)
- `src/services/passport.service.ts` — All passport business logic (scan with 3-way QR detection, join, progress, streak)
- `src/services/dependent.service.ts` — Dependent CRUD, card linking, card management

**Optional:**
- `scripts/seed-campaigns.ts` — Seed test campaigns
- `scripts/seed-dependents.ts` — Seed test dependents and physical cards

### Frontend Files (DO NOT MODIFY — for reference only)

The mobile app has these files that consume the API:
- `types/passport.ts` — Type definitions for Campaign, CampaignParticipation, AttendanceRecord, PassportData, **Dependent**, **DependentPassportInfo**
- `lib/api.ts` — Mock API functions that will be replaced with real calls later
- `hooks/use-passport-token.ts` — TanStack Query hook for QR token
- `hooks/use-passport-campaigns.ts` — Hook for available campaigns
- `hooks/use-my-campaigns.ts` — Hook for user's joined campaigns
- `hooks/use-campaign-progress.ts` — Hook for campaign progress
- `app/passport/` — Passport screens
- `components/passport/` — Passport UI components

---

## Implementation Order

1. **Database**: Add enums (4), tables (4: campaign, campaign_participation, campaign_attendance, dependent), relations, CHECK constraints, partial unique indexes to `src/db/schema.ts` → run `pnpm db:push`
2. **SST Secret**: Add `PassportJwtSecret` to `sst.config.ts`, set value via `sst secret set PassportJwtSecret <value>`
3. **JWT Utils**: Create `src/utils/passport-jwt.ts` (supports both `passport` and `dependent` token types)
4. **Prayer Utils**: Create `src/utils/prayer-times.ts`
5. **Card Code Utils**: Create `src/utils/card-code.ts`
6. **Passport Service**: Create `src/services/passport.service.ts` (including 3-way QR scan detection)
7. **Dependent Service**: Create `src/services/dependent.service.ts` (CRUD, card linking, card management)
8. **User Endpoints (base)**: Add to `src/index.ts` — token, campaigns, join, progress, my-campaigns, passport composite (all with `?dependentId` support)
9. **User Endpoints (dependents)**: Add to `src/index.ts` — dependent CRUD, card linking
10. **Admin Scan Endpoint**: Add to `src/index.ts` — 3-way QR detection + attendance recording
11. **Admin CRUD Endpoints**: Add to `src/index.ts` — campaign create/update/status/report
12. **Admin Card Endpoints**: Add to `src/index.ts` — batch generate, register, list, deactivate, reissue
13. **Seed**: Create and run seed scripts for campaigns + test dependents/cards
14. **Deploy + Test**: `sst deploy`, test full flow end-to-end (all 3 QR types, card lifecycle, digital dependent lifecycle)

---

## Notes

1. **Malaysia Timezone (MYT = UTC+8)**: All date comparisons for day boundaries and streak calculation must use MYT. Store timestamps in UTC in the database, convert to MYT for business logic.

2. **User ID Mapping**: The backend uses `userProfileId` (UUID) internally, but the frontend expects `userId` (Better Auth user ID, text). Always map when returning responses.

3. **No New Dependencies**: Use `hono/jwt` for JWT (already available via Hono). No need to install `jsonwebtoken` or similar.

4. **Idempotency**: Partial unique indexes on `(campaign_id, user_profile_id, day)` and `(campaign_id, dependent_id, day)` in `campaign_attendance` prevent double-scanning. Catch the constraint violation and return a friendly 409.

5. **participantCount**: This is a denormalized counter on the `campaign` table. Increment on join (for both users and dependents), but don't decrement (no "leave campaign" feature for now).

6. **Route Organization**: The existing codebase has all routes in `src/index.ts`. Follow that pattern — add the new routes directly there. If the file gets too large, extract to `src/routes/passport.ts` and `src/routes/dependent.ts` and import.

7. **Dependent Data Model**: Dependents are stored in a separate `dependent` table, NOT as empty rows in `user`/`user_profile`. This keeps the user table clean and allows physical cards to exist without any user account.

8. **Physical Card Binding**: Cards are permanently tied to one dependent. If a card is lost, the admin deactivates the old card and issues a new one linked to the same dependent record (with campaign participations migrated).

9. **XOR Constraints**: `campaign_participation` and `campaign_attendance` enforce that exactly one of `user_profile_id` / `dependent_id` is set via CHECK constraints. This ensures data integrity at the database level.

10. **Backwards Compatibility**: The schema changes are additive — new nullable columns on existing tables, new tables. No existing data is affected. Existing queries that filter by `userProfileId` will continue to work since that column is still present (just nullable now with a CHECK constraint ensuring it's set when `dependent_id` is null).
