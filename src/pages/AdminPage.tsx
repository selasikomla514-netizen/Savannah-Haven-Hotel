import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Eye,
  Image as ImageIcon,
  Lock,
  LogOut,
  MessageCircle,
  Plus,
  RefreshCw,
  Settings,
  Trash2,
  Upload,
} from 'lucide-react';
import { HotelImage } from '../components/HotelImage.tsx';
import {
  getCachedGoogleAccessToken,
  initGoogleAuth,
  signInWithGoogleCalendar,
  signOutGoogleCalendar,
} from '../lib/firebaseAuth.ts';
import { buildWhatsAppUrl, formatGhc, todayDateString } from '../lib/whatsapp.ts';
import type {
  BookingRecord,
  BookingStatus,
  CalendarSyncLog,
  ConferenceBookingRecord,
  ConferenceHallSettings,
  EnquiryRecord,
  GalleryCategory,
  GalleryImage,
  HotelSettings,
  ManualBlockRecord,
  RoomCategory,
  TestimonialRecord,
} from '../types/hotel.ts';

interface AdminDashboardPayload {
  stats: {
    totalBookings: number;
    pendingBookings: number;
    confirmedBookings: number;
    cancelledBookings: number;
    upcomingCheckIns: number;
    upcomingCheckOuts: number;
  };
  settings: HotelSettings;
  rooms: RoomCategory[];
  conference: ConferenceHallSettings;
  bookings: BookingRecord[];
  conferenceBookings: ConferenceBookingRecord[];
  manualBlocks: ManualBlockRecord[];
  gallery: GalleryImage[];
  enquiries: EnquiryRecord[];
  testimonials: TestimonialRecord[];
  calendarConfig: {
    hasServiceAccount: boolean;
    hasApiKey: boolean;
    lastSyncAt: string | null;
    lastSyncError: string | null;
  };
  syncLogs: CalendarSyncLog[];
}

type AdminTab =
  | 'overview'
  | 'rooms'
  | 'bookings'
  | 'calendars'
  | 'conference'
  | 'gallery'
  | 'enquiries'
  | 'settings';

interface AdminPageProps {
  onDataUpdated: () => void;
  onNavigate: (path: string) => void;
}

export function AdminPage({ onDataUpdated, onNavigate }: AdminPageProps) {
  const [authLoading, setAuthLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [adminEmail, setAdminEmail] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [dashboard, setDashboard] = useState<AdminDashboardPayload | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Google Workspace OAuth state (in-memory only)
  const [googleUserEmail, setGoogleUserEmail] = useState<string | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(getCachedGoogleAccessToken());
  const [googleCalendars, setGoogleCalendars] = useState<Array<{ id: string; summary: string; primary?: boolean }>>([]);
  const [syncTestResults, setSyncTestResults] = useState<
    Array<{ target: string; calendarId: string; ok: boolean; eventCount: number; error?: string }>
  >([]);

  // View booking detail state
  const [selectedBooking, setSelectedBooking] = useState<BookingRecord | null>(null);

  // Explicit Confirmation Dialog state for mutating/destructive Google Calendar & DB actions
  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Room editing state
  const [roomDrafts, setRoomDrafts] = useState<Record<string, RoomCategory>>({});

  // Calendar credentials & manual block form state
  const [serviceAccountInput, setServiceAccountInput] = useState('');
  const [calendarApiKeyInput, setCalendarApiKeyInput] = useState('');
  const [blockForm, setBlockForm] = useState({
    targetType: 'room' as 'room' | 'conference',
    targetSlug: 'standard',
    startDate: todayDateString(),
    endDate: todayDateString(),
    roomsBlocked: 1,
    reason: 'Maintenance',
    notes: '',
  });

  // Conference editing state
  const [confDraft, setConfDraft] = useState<ConferenceHallSettings | null>(null);

  // Gallery upload/add form
  const [galleryForm, setGalleryForm] = useState({
    title: '',
    category: 'Rooms' as GalleryCategory,
    imageUrl: '',
  });
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Settings form
  const [settingsDraft, setSettingsDraft] = useState<HotelSettings | null>(null);
  const [newAdminPassword, setNewAdminPassword] = useState('');

  const buildHeaders = (extra?: Record<string, string>) => {
    const h: Record<string, string> = { 'Content-Type': 'application/json', ...(extra || {}) };
    const tok = googleToken || getCachedGoogleAccessToken();
    if (tok) h['x-google-access-token'] = tok;
    return h;
  };

  const loadDashboard = async () => {
    const res = await fetch('/api/admin/dashboard');
    if (res.status === 401) {
      setAuthenticated(false);
      return;
    }
    const payload = (await res.json()) as AdminDashboardPayload;
    setDashboard(payload);
    const map: Record<string, RoomCategory> = {};
    for (const r of payload.rooms) map[r.slug] = r;
    setRoomDrafts(map);
    setConfDraft(payload.conference);
    setSettingsDraft(payload.settings);
  };

  useEffect(() => {
    fetch('/api/admin/me')
      .then((r) => r.json())
      .then((data) => {
        setAuthenticated(Boolean(data.authenticated));
        setAdminEmail(data.email || '');
        if (data.authenticated) {
          return loadDashboard();
        }
        return undefined;
      })
      .finally(() => setAuthLoading(false));

    const unsub = initGoogleAuth(
      (user, tok) => {
        setGoogleUserEmail(user.email || null);
        setGoogleToken(tok);
      },
      () => {
        setGoogleUserEmail(null);
        setGoogleToken(null);
      }
    );
    return () => unsub();
  }, []);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || 'Invalid credentials.');
        return;
      }
      setAuthenticated(true);
      setAdminEmail(data.email);
      await loadDashboard();
    } catch {
      setLoginError('Network error signing in.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    setAuthenticated(false);
    setDashboard(null);
  };

  const handleGoogleSignIn = async () => {
    setNotice(null);
    try {
      const res = await signInWithGoogleCalendar();
      setGoogleUserEmail(res.user.email || null);
      setGoogleToken(res.accessToken);
      setNotice({ type: 'ok', text: `Connected Google Calendar account: ${res.user.email}` });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Google Sign-In failed or was cancelled.',
      });
    }
  };

  const handleProvision4Calendars = () => {
    setConfirmModal({
      title: 'Create 4 Hotel Calendars in Google Calendar?',
      description:
        'This will create separate Google Calendars (Standard Room, Deluxe Room, Executive Suite, Conference Hall) for any unlinked categories in your connected Google account.',
      confirmLabel: 'Create Calendars',
      onConfirm: async () => {
        const res = await fetch('/api/admin/calendars/provision', {
          method: 'POST',
          headers: buildHeaders(),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to create calendars');
        await loadDashboard();
        onDataUpdated();
        setNotice({ type: 'ok', text: 'All 4 Google Calendars are now created and linked.' });
      },
    });
  };

  const handleFetchGoogleCalendars = async () => {
    setNotice(null);
    const res = await fetch('/api/admin/calendars/google-list', {
      headers: buildHeaders(),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice({ type: 'err', text: data.error || 'Failed to list calendars.' });
      return;
    }
    setGoogleCalendars(data.calendars || []);
  };

  const handleTestAndSync = async () => {
    setNotice(null);
    const res = await fetch('/api/admin/calendars/test-and-sync', {
      method: 'POST',
      headers: buildHeaders(),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice({ type: 'err', text: data.error || 'Sync failed.' });
      return;
    }
    setSyncTestResults(data.results || []);
    await loadDashboard();
    onDataUpdated();
    setNotice({ type: 'ok', text: 'Calendar connection test & sync completed.' });
  };

  const handleSaveCredentials = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const res = await fetch('/api/admin/calendars/credentials', {
      method: 'PUT',
      headers: buildHeaders(),
      body: JSON.stringify({
        serviceAccountJson: serviceAccountInput || undefined,
        apiKey: calendarApiKeyInput || undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice({ type: 'err', text: data.error || 'Failed to save credentials.' });
      return;
    }
    setServiceAccountInput('');
    setCalendarApiKeyInput('');
    await loadDashboard();
    onDataUpdated();
    setNotice({ type: 'ok', text: 'Google Calendar credentials saved securely on the server.' });
  };

  const handleSaveRoom = async (slug: string) => {
    const draft = roomDrafts[slug];
    if (!draft) return;
    setNotice(null);
    const res = await fetch(`/api/admin/rooms/${slug}`, {
      method: 'PUT',
      headers: buildHeaders(),
      body: JSON.stringify(draft),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice({ type: 'err', text: data.error || 'Failed to update room.' });
      return;
    }
    await loadDashboard();
    onDataUpdated();
    setNotice({ type: 'ok', text: `Saved updates for ${draft.name}.` });
  };

  const handleBookingStatusAction = (b: BookingRecord, status: BookingStatus) => {
    const isCancel = status === 'cancelled';
    setConfirmModal({
      title: isCancel ? `Cancel Booking ${b.bookingRef}?` : `Confirm Booking ${b.bookingRef}?`,
      description: isCancel
        ? `This will mark ${b.guestName}'s reservation (${b.roomName}, ${b.checkIn} to ${b.checkOut}) as CANCELLED, release ${b.numRooms} room(s) back to inventory, and remove its event from Google Calendar.`
        : `This will mark ${b.guestName}'s reservation (${b.roomName}, ${b.checkIn} to ${b.checkOut}) as CONFIRMED and update its Google Calendar event.`,
      confirmLabel: isCancel ? 'Cancel Booking' : 'Confirm Booking',
      onConfirm: async () => {
        const res = await fetch(`/api/admin/bookings/${b.id}/status`, {
          method: 'PATCH',
          headers: buildHeaders(),
          body: JSON.stringify({ status }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Action failed');
        await loadDashboard();
        onDataUpdated();
        setNotice({
          type: 'ok',
          text: `Booking ${b.bookingRef} updated to ${status.toUpperCase()}.`,
        });
      },
    });
  };

  const handleConferenceStatusAction = (b: ConferenceBookingRecord, status: BookingStatus) => {
    const isCancel = status === 'cancelled';
    setConfirmModal({
      title: isCancel ? `Cancel Conference Booking ${b.bookingRef}?` : `Confirm Conference Booking ${b.bookingRef}?`,
      description: isCancel
        ? `This will cancel ${b.guestName}'s Conference Hall reservation on ${b.eventDate} (${b.period}) and remove its Google Calendar event.`
        : `This will confirm ${b.guestName}'s Conference Hall reservation on ${b.eventDate} (${b.period}) and update the Conference Hall Google Calendar event.`,
      confirmLabel: isCancel ? 'Cancel Booking' : 'Confirm Booking',
      onConfirm: async () => {
        const res = await fetch(`/api/admin/conference-bookings/${b.id}/status`, {
          method: 'PATCH',
          headers: buildHeaders(),
          body: JSON.stringify({ status }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Action failed');
        await loadDashboard();
        setNotice({ type: 'ok', text: `Conference booking ${b.bookingRef} marked ${status.toUpperCase()}.` });
      },
    });
  };

  const handleAddBlock = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const res = await fetch('/api/admin/blocks', {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify(blockForm),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice({ type: 'err', text: data.error || 'Failed to add manual block.' });
      return;
    }
    await loadDashboard();
    setNotice({ type: 'ok', text: 'Manual block saved and synchronized to Google Calendar if linked.' });
  };

  const handleDeleteBlock = (blk: ManualBlockRecord) => {
    setConfirmModal({
      title: 'Remove Manual Block?',
      description: `Remove ${blk.reason} block on ${blk.targetSlug} (${blk.startDate} to ${blk.endDate}) and delete its Google Calendar event?`,
      confirmLabel: 'Remove Block',
      onConfirm: async () => {
        const res = await fetch(`/api/admin/blocks/${blk.id}`, {
          method: 'DELETE',
          headers: buildHeaders(),
        });
        if (!res.ok) throw new Error('Failed to remove block');
        await loadDashboard();
        setNotice({ type: 'ok', text: 'Manual block removed.' });
      },
    });
  };

  const uploadFileToServer = async (file: File): Promise<string> => {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.readAsDataURL(file);
    });

    const res = await fetch('/api/admin/upload', {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify({ dataUrl, filename: file.name }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Image upload failed');
    return data.imageUrl as string;
  };

  const handleRoomFileUpload = async (slug: string, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingPhoto(true);
      const url = await uploadFileToServer(file);
      setRoomDrafts((prev) => ({
        ...prev,
        [slug]: { ...prev[slug], imageUrl: url },
      }));
      setNotice({ type: 'ok', text: 'Photo uploaded. Click Save Room to apply.' });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Upload failed' });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleGalleryFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingPhoto(true);
      const url = await uploadFileToServer(file);
      setGalleryForm((prev) => ({ ...prev, imageUrl: url }));
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Upload failed' });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleAddGallery = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/gallery', {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify(galleryForm),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice({ type: 'err', text: data.error || 'Could not add gallery image.' });
      return;
    }
    setGalleryForm({ title: '', category: 'Rooms', imageUrl: '' });
    await loadDashboard();
    onDataUpdated();
    setNotice({ type: 'ok', text: 'Gallery image added.' });
  };

  const handleDeleteGallery = (img: GalleryImage) => {
    setConfirmModal({
      title: `Delete "${img.title}"?`,
      description: 'This will remove the photograph from your hotel gallery.',
      confirmLabel: 'Delete Photo',
      onConfirm: async () => {
        await fetch(`/api/admin/gallery/${img.id}`, { method: 'DELETE', headers: buildHeaders() });
        await loadDashboard();
        onDataUpdated();
      },
    });
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!settingsDraft) return;
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: buildHeaders(),
      body: JSON.stringify({
        ...settingsDraft,
        ...(newAdminPassword.trim().length >= 8 ? { newAdminPassword: newAdminPassword.trim() } : {}),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice({ type: 'err', text: data.error || 'Could not save settings.' });
      return;
    }
    setNewAdminPassword('');
    await loadDashboard();
    onDataUpdated();
    setNotice({ type: 'ok', text: 'Hotel settings saved successfully.' });
  };

  if (authLoading) {
    return <div className="py-24 text-center text-sm text-[#555555]">Checking administrator session...</div>;
  }

  if (!authenticated) {
    return (
      <div className="min-h-[75vh] bg-[#F8F5F0] flex items-center justify-center px-4 py-16">
        <div className="max-w-md w-full bg-white border border-[#EAEAEA] rounded p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-[#1A2B3C] text-[#C9A45C] flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-serif text-2xl font-bold text-[#1A2B3C]">Hotel Admin Portal</h1>
              <p className="text-xs text-[#555555]">Restricted to authorized hotel management</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
                Administrator Email
              </label>
              <input
                id="admin-email"
                type="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@savannahhaventamale.com"
                className="w-full h-11 px-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C]"
                required
              />
            </div>

            <div>
              <label htmlFor="admin-pass" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
                Password
              </label>
              <input
                id="admin-pass"
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full h-11 px-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C]"
                required
              />
            </div>

            {loginError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-[#B91C1C]">{loginError}</div>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full py-3 bg-[#1A2B3C] text-white text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#243B53] transition-colors cursor-pointer"
            >
              {loggingIn ? 'Signing In...' : 'Sign In to Dashboard'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="w-full text-center text-xs text-[#555555] hover:text-[#1A2B3C] cursor-pointer"
          >
            Return to Public Website
          </button>
        </div>
      </div>
    );
  }

  if (!dashboard) {
    return <div className="py-24 text-center text-sm text-[#555555]">Loading Admin Dashboard...</div>;
  }

  const TABS: Array<{ id: AdminTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'rooms', label: 'Rooms' },
    { id: 'bookings', label: 'Bookings' },
    { id: 'calendars', label: 'Google Calendar' },
    { id: 'conference', label: 'Conference Hall' },
    { id: 'gallery', label: 'Gallery' },
    { id: 'enquiries', label: 'Enquiries' },
    { id: 'settings', label: 'Hotel Settings' },
  ];

  return (
    <div className="bg-[#F8F5F0] min-h-screen py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Top Admin Header */}
        <div className="bg-white border border-[#EAEAEA] rounded p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-2xl font-bold text-[#1A2B3C]">
              {dashboard.settings.hotelName} — Admin Dashboard
            </h1>
            <p className="text-xs text-[#555555] mt-0.5">Signed in as {adminEmail}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="px-4 py-2 border border-[#EAEAEA] text-xs font-medium text-[#1A2B3C] rounded hover:bg-[#F8F5F0] cursor-pointer"
            >
              View Live Site
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1A2B3C] text-white text-xs font-medium rounded hover:bg-[#243B53] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-2.5 text-xs font-semibold rounded border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === t.id
                  ? 'bg-[#1A2B3C] text-white border-[#1A2B3C]'
                  : 'bg-white text-[#555555] border-[#EAEAEA] hover:text-[#1A2B3C]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {notice && (
          <div
            className={`p-4 rounded border text-sm flex items-center justify-between gap-3 ${
              notice.type === 'ok'
                ? 'bg-green-50 border-green-200 text-[#15803D]'
                : 'bg-red-50 border-red-200 text-[#B91C1C]'
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-xs underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* TAB A: OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {[
                { label: 'Total Bookings', val: dashboard.stats.totalBookings },
                { label: 'Pending', val: dashboard.stats.pendingBookings },
                { label: 'Confirmed', val: dashboard.stats.confirmedBookings },
                { label: 'Cancelled', val: dashboard.stats.cancelledBookings },
                { label: 'Upcoming Check-ins', val: dashboard.stats.upcomingCheckIns },
                { label: 'Upcoming Check-outs', val: dashboard.stats.upcomingCheckOuts },
              ].map((stat) => (
                <div key={stat.label} className="bg-white border border-[#EAEAEA] rounded p-5">
                  <div className="text-xs text-[#555555]">{stat.label}</div>
                  <div className="mt-2 text-2xl font-bold text-[#1A2B3C] tabular-nums">{stat.val}</div>
                </div>
              ))}
            </div>

            <div className="bg-white border border-[#EAEAEA] rounded p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-serif text-lg font-bold text-[#1A2B3C]">Google Calendar Status</h2>
                <p className="text-sm text-[#555555] mt-1">
                  Linked Room Calendars: {dashboard.rooms.filter((r) => Boolean(r.calendarId)).length} / 3 · Conference
                  Hall: {dashboard.conference.calendarId ? 'Linked' : 'Not Linked'} · Server Credentials:{' '}
                  {dashboard.calendarConfig.hasServiceAccount
                    ? 'Service Account Ready (24/7 Live Sync)'
                    : dashboard.calendarConfig.hasApiKey
                    ? 'API Key (Read-Only)'
                    : 'Not Configured'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab('calendars')}
                className="px-4 py-2.5 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#B89249] cursor-pointer"
              >
                Manage Google Calendars
              </button>
            </div>
          </div>
        )}

        {/* TAB B: ROOM MANAGEMENT (3 Categories Only) */}
        {tab === 'rooms' && (
          <div className="space-y-6">
            <div className="bg-white border border-[#EAEAEA] rounded p-4 text-xs text-[#555555]">
              Room categories are intentionally limited to Standard Room, Deluxe Room, and Executive Suite to keep
              booking simple for guests.
            </div>

            {dashboard.rooms.map((r) => {
              const draft = roomDrafts[r.slug] || r;
              return (
                <div key={r.slug} className="bg-white border border-[#EAEAEA] rounded p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EAEAEA] pb-3">
                    <h2 className="font-serif text-xl font-bold text-[#1A2B3C]">{draft.name}</h2>
                    <button
                      type="button"
                      onClick={() => handleSaveRoom(r.slug)}
                      className="px-5 py-2 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#B89249] cursor-pointer"
                    >
                      Save Room Changes
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-4 space-y-3">
                      <div className="aspect-[4/3] rounded overflow-hidden border border-[#EAEAEA]">
                        <HotelImage src={draft.imageUrl} alt={draft.name} className="w-full h-full object-cover" />
                      </div>
                      <label className="inline-flex items-center gap-2 px-3 py-2 border border-[#EAEAEA] rounded text-xs font-medium text-[#1A2B3C] hover:bg-[#F8F5F0] cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-[#C9A45C]" />
                        <span>{uploadingPhoto ? 'Uploading...' : 'Replace Room Photo'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => handleRoomFileUpload(r.slug, e)}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Room Name</label>
                        <input
                          type="text"
                          value={draft.name}
                          onChange={(e) =>
                            setRoomDrafts((p) => ({ ...p, [r.slug]: { ...draft, name: e.target.value } }))
                          }
                          className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#1A2B3C] mb-1">
                          Price Per Night (GH₵)
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={draft.pricePerNight}
                          onChange={(e) =>
                            setRoomDrafts((p) => ({
                              ...p,
                              [r.slug]: { ...draft, pricePerNight: Number(e.target.value) },
                            }))
                          }
                          className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#1A2B3C] mb-1">
                          Total Rooms Available (Inventory)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={draft.totalInventory}
                          onChange={(e) =>
                            setRoomDrafts((p) => ({
                              ...p,
                              [r.slug]: { ...draft, totalInventory: Number(e.target.value) },
                            }))
                          }
                          className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Max Guests</label>
                        <input
                          type="number"
                          min={1}
                          max={6}
                          value={draft.maxGuests}
                          onChange={(e) =>
                            setRoomDrafts((p) => ({
                              ...p,
                              [r.slug]: { ...draft, maxGuests: Number(e.target.value) },
                            }))
                          }
                          className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm tabular-nums"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Description</label>
                        <textarea
                          rows={2}
                          value={draft.description}
                          onChange={(e) =>
                            setRoomDrafts((p) => ({ ...p, [r.slug]: { ...draft, description: e.target.value } }))
                          }
                          className="w-full p-3 border border-[#EAEAEA] rounded text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-[#1A2B3C] mb-1">
                          Amenities (comma-separated, max 6)
                        </label>
                        <input
                          type="text"
                          value={draft.amenities.join(', ')}
                          onChange={(e) =>
                            setRoomDrafts((p) => ({
                              ...p,
                              [r.slug]: {
                                ...draft,
                                amenities: e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean)
                                  .slice(0, 6),
                              },
                            }))
                          }
                          className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-[#1A2B3C] mb-1">
                          Linked Google Calendar ID
                        </label>
                        <input
                          type="text"
                          value={draft.calendarId}
                          onChange={(e) =>
                            setRoomDrafts((p) => ({ ...p, [r.slug]: { ...draft, calendarId: e.target.value } }))
                          }
                          placeholder="e.g. abc123@group.calendar.google.com"
                          className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm font-mono"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB C: BOOKING MANAGEMENT */}
        {tab === 'bookings' && (
          <div className="bg-white border border-[#EAEAEA] rounded overflow-hidden">
            <div className="p-5 border-b border-[#EAEAEA] flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold text-[#1A2B3C]">Room Bookings</h2>
              <span className="text-xs text-[#555555] tabular-nums">{dashboard.bookings.length} total</span>
            </div>

            {dashboard.bookings.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#555555]">No room bookings have been submitted yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8F5F0] text-[#1A2B3C] border-b border-[#EAEAEA]">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Ref</th>
                      <th className="py-3 px-4 font-semibold">Guest</th>
                      <th className="py-3 px-4 font-semibold">Phone</th>
                      <th className="py-3 px-4 font-semibold">Room</th>
                      <th className="py-3 px-4 font-semibold">Check-in / Out</th>
                      <th className="py-3 px-4 font-semibold">Rooms</th>
                      <th className="py-3 px-4 font-semibold">Total</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEAEA]">
                    {dashboard.bookings.map((b) => (
                      <tr key={b.id} className="hover:bg-[#F8F5F0]/50">
                        <td className="py-3 px-4 font-mono font-medium text-[#1A2B3C] whitespace-nowrap">
                          {b.bookingRef}
                        </td>
                        <td className="py-3 px-4 text-[#1A2B3C] font-medium">{b.guestName}</td>
                        <td className="py-3 px-4 tabular-nums">{b.guestPhone}</td>
                        <td className="py-3 px-4">{b.roomName}</td>
                        <td className="py-3 px-4 tabular-nums whitespace-nowrap">
                          {b.checkIn} → {b.checkOut}
                        </td>
                        <td className="py-3 px-4 tabular-nums">{b.numRooms}</td>
                        <td className="py-3 px-4 font-semibold text-[#1A2B3C] tabular-nums whitespace-nowrap">
                          {formatGhc(b.totalAmount)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`font-semibold uppercase ${
                              b.status === 'confirmed'
                                ? 'text-[#15803D]'
                                : b.status === 'cancelled'
                                ? 'text-[#B91C1C]'
                                : 'text-[#B69047]'
                            }`}
                          >
                            {b.status}
                          </span>
                          <div className="text-[11px] text-[#555555]">Cal: {b.calendarSyncStatus}</div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => setSelectedBooking(b)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#EAEAEA] rounded hover:bg-[#F8F5F0] cursor-pointer"
                          >
                            <Eye className="w-3 h-3" /> View
                          </button>
                          {b.status !== 'confirmed' && (
                            <button
                              type="button"
                              onClick={() => handleBookingStatusAction(b, 'confirmed')}
                              className="px-2.5 py-1.5 bg-green-700 text-white rounded hover:bg-green-800 cursor-pointer"
                            >
                              Confirm
                            </button>
                          )}
                          {b.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => handleBookingStatusAction(b, 'cancelled')}
                              className="px-2.5 py-1.5 bg-red-700 text-white rounded hover:bg-red-800 cursor-pointer"
                            >
                              Cancel
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB D: GOOGLE CALENDAR MANAGEMENT */}
        {tab === 'calendars' && (
          <div className="space-y-6">
            {/* Step 1: Google Workspace Sign-In */}
            <div className="bg-white border border-[#EAEAEA] rounded p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-serif text-xl font-bold text-[#1A2B3C]">
                    Connect Hotel Google Calendar Account
                  </h2>
                  <p className="text-sm text-[#555555] mt-1">
                    Sign in with the hotel&apos;s Google account to auto-create the 4 dedicated calendars (Standard,
                    Deluxe, Executive, Conference Hall) and synchronize events.
                  </p>
                </div>

                {!googleToken ? (
                  <button type="button" onClick={handleGoogleSignIn} className="gsi-material-button">
                    <div className="gsi-material-button-state" />
                    <div className="gsi-material-button-content-wrapper">
                      <div className="gsi-material-button-icon">
                        <svg viewBox="0 0 48 48" style={{ display: 'block' }}>
                          <path
                            fill="#EA4335"
                            d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                          />
                          <path
                            fill="#4285F4"
                            d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                          />
                          <path
                            fill="#34A853"
                            d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                          />
                        </svg>
                      </div>
                      <span className="gsi-material-button-contents">Sign in with Google</span>
                    </div>
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xs font-medium text-[#15803D]">Connected: {googleUserEmail}</span>
                    <button
                      type="button"
                      onClick={handleProvision4Calendars}
                      className="px-4 py-2 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded cursor-pointer"
                    >
                      Auto-Create 4 Hotel Calendars
                    </button>
                    <button
                      type="button"
                      onClick={handleFetchGoogleCalendars}
                      className="px-4 py-2 border border-[#EAEAEA] text-xs font-medium text-[#1A2B3C] rounded cursor-pointer"
                    >
                      Load My Calendars
                    </button>
                    <button
                      type="button"
                      onClick={() => void signOutGoogleCalendar()}
                      className="px-3 py-2 text-xs text-[#555555] underline cursor-pointer"
                    >
                      Disconnect
                    </button>
                  </div>
                )}
              </div>

              {googleCalendars.length > 0 && (
                <div className="p-4 bg-[#F8F5F0] rounded text-xs space-y-2">
                  <div className="font-semibold text-[#1A2B3C]">Your Google Calendars (click ID to copy):</div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {googleCalendars.map((c) => (
                      <div key={c.id} className="bg-white p-2.5 border border-[#EAEAEA] rounded flex justify-between gap-2">
                        <span className="font-medium text-[#1A2B3C] truncate">{c.summary}</span>
                        <code className="text-[11px] text-[#555555] truncate">{c.id}</code>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleTestAndSync}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1A2B3C] text-white text-xs font-semibold uppercase tracking-wider rounded cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Test &amp; Sync All 4 Calendars
                </button>
              </div>

              {syncTestResults.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
                  {syncTestResults.map((res) => (
                    <div
                      key={res.target}
                      className={`p-3 rounded border text-xs ${
                        res.ok ? 'bg-green-50 border-green-200 text-[#15803D]' : 'bg-red-50 border-red-200 text-[#B91C1C]'
                      }`}
                    >
                      <div className="font-semibold">{res.target}</div>
                      <div className="mt-1">
                        {res.ok ? `Connected (${res.eventCount} upcoming events)` : res.error}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Step 2: Autonomous 24/7 Server Credentials */}
            <form onSubmit={handleSaveCredentials} className="bg-white border border-[#EAEAEA] rounded p-6 space-y-4">
              <h2 className="font-serif text-xl font-bold text-[#1A2B3C]">
                24/7 Guest Availability Credentials (Server-Side)
              </h2>
              <p className="text-sm text-[#555555]">
                To allow public website guests to check live availability and submit bookings 24/7 without requiring
                your personal browser session, paste a Google Service Account JSON key (and share your 4 calendars with
                the service account email with &ldquo;Make changes to events&rdquo; permission). Credentials are stored
                strictly on the server and never exposed to visitors.
              </p>

              <div className="text-xs text-[#555555]">
                Current status:{' '}
                <strong className="text-[#1A2B3C]">
                  {dashboard.calendarConfig.hasServiceAccount
                    ? 'Service Account Configured'
                    : 'Not Configured'}
                </strong>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1A2B3C] mb-1">
                  Google Service Account JSON (Optional if already set via environment)
                </label>
                <textarea
                  rows={4}
                  value={serviceAccountInput}
                  onChange={(e) => setServiceAccountInput(e.target.value)}
                  placeholder='{"type": "service_account", "client_email": "...", "private_key": "..."}'
                  className="w-full p-3 border border-[#EAEAEA] rounded text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1A2B3C] mb-1">
                  Optional Read-Only Google Calendar API Key (for publicly shared calendars)
                </label>
                <input
                  type="password"
                  value={calendarApiKeyInput}
                  onChange={(e) => setCalendarApiKeyInput(e.target.value)}
                  placeholder="AIza..."
                  className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm font-mono"
                />
              </div>

              <button
                type="submit"
                className="px-5 py-2.5 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded cursor-pointer"
              >
                Save Server Credentials
              </button>
            </form>

            {/* Step 3: Manual Room Inventory / Maintenance Blocks */}
            <div className="bg-white border border-[#EAEAEA] rounded p-6 space-y-5">
              <h2 className="font-serif text-xl font-bold text-[#1A2B3C]">
                Add Manual Maintenance or Inventory Block
              </h2>
              <form onSubmit={handleAddBlock} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                <div>
                  <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Calendar Target</label>
                  <select
                    value={blockForm.targetSlug}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBlockForm((p) => ({
                        ...p,
                        targetSlug: val,
                        targetType: val === 'conference' ? 'conference' : 'room',
                      }));
                    }}
                    className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm"
                  >
                    {dashboard.rooms.map((r) => (
                      <option key={r.slug} value={r.slug}>
                        {r.name}
                      </option>
                    ))}
                    <option value="conference">Conference Hall</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Start Date</label>
                  <input
                    type="date"
                    value={blockForm.startDate}
                    onChange={(e) => setBlockForm((p) => ({ ...p, startDate: e.target.value }))}
                    className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1A2B3C] mb-1">End Date (Exclusive)</label>
                  <input
                    type="date"
                    value={blockForm.endDate}
                    onChange={(e) => setBlockForm((p) => ({ ...p, endDate: e.target.value }))}
                    className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Rooms Blocked</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={blockForm.roomsBlocked}
                    onChange={(e) => setBlockForm((p) => ({ ...p, roomsBlocked: Number(e.target.value) }))}
                    className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Reason</label>
                  <select
                    value={blockForm.reason}
                    onChange={(e) => setBlockForm((p) => ({ ...p, reason: e.target.value }))}
                    className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm"
                  >
                    <option value="Maintenance">Maintenance</option>
                    <option value="Renovation">Renovation</option>
                    <option value="Private Use">Private Use</option>
                    <option value="Temporary Closure">Temporary Closure</option>
                  </select>
                </div>

                <button
                  type="submit"
                  className="h-10 px-4 bg-[#1A2B3C] text-white text-xs font-semibold uppercase tracking-wider rounded cursor-pointer"
                >
                  Add Block
                </button>
              </form>

              {dashboard.manualBlocks.length > 0 && (
                <div className="divide-y divide-[#EAEAEA] border-t border-[#EAEAEA]">
                  {dashboard.manualBlocks.map((blk) => (
                    <div key={blk.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div>
                        <strong className="text-[#1A2B3C]">{blk.reason}</strong> · {blk.targetSlug} ·{' '}
                        <span className="tabular-nums">
                          {blk.startDate} → {blk.endDate}
                        </span>{' '}
                        · {blk.roomsBlocked} unit(s)
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteBlock(blk)}
                        className="text-[#B91C1C] hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Sync Logs */}
            <div className="bg-white border border-[#EAEAEA] rounded p-6 space-y-3">
              <h3 className="font-serif text-lg font-bold text-[#1A2B3C]">Recent Synchronization Logs</h3>
              {dashboard.syncLogs.length === 0 ? (
                <p className="text-xs text-[#555555]">No calendar sync activity recorded yet.</p>
              ) : (
                <div className="divide-y divide-[#EAEAEA] text-xs max-h-64 overflow-y-auto">
                  {dashboard.syncLogs.map((log) => (
                    <div key={log.id} className="py-2 flex items-start justify-between gap-4">
                      <div>
                        <span className={log.status === 'ok' ? 'text-[#15803D] font-semibold' : 'text-[#B91C1C] font-semibold'}>
                          [{log.status.toUpperCase()}]
                        </span>{' '}
                        <strong className="text-[#1A2B3C]">{log.target}</strong> ({log.action}): {log.message}
                      </div>
                      <span className="text-[#555555] shrink-0 tabular-nums">{log.createdAt.slice(0, 16)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB E: CONFERENCE HALL */}
        {tab === 'conference' && confDraft && (
          <div className="space-y-6">
            <div className="bg-white border border-[#EAEAEA] rounded p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3">
                <h2 className="font-serif text-xl font-bold text-[#1A2B3C]">Conference Hall Settings</h2>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await fetch('/api/admin/conference', {
                      method: 'PUT',
                      headers: buildHeaders(),
                      body: JSON.stringify(confDraft),
                    });
                    if (res.ok) {
                      await loadDashboard();
                      onDataUpdated();
                      setNotice({ type: 'ok', text: 'Conference Hall settings saved.' });
                    }
                  }}
                  className="px-5 py-2 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded cursor-pointer"
                >
                  Save Conference Settings
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Morning Rate (GH₵)</label>
                  <input
                    type="number"
                    value={confDraft.morningPrice}
                    onChange={(e) => setConfDraft({ ...confDraft, morningPrice: Number(e.target.value) })}
                    className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Afternoon Rate (GH₵)</label>
                  <input
                    type="number"
                    value={confDraft.afternoonPrice}
                    onChange={(e) => setConfDraft({ ...confDraft, afternoonPrice: Number(e.target.value) })}
                    className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Full Day Rate (GH₵)</label>
                  <input
                    type="number"
                    value={confDraft.fullDayPrice}
                    onChange={(e) => setConfDraft({ ...confDraft, fullDayPrice: Number(e.target.value) })}
                    className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Max Capacity</label>
                  <input
                    type="number"
                    max={50}
                    value={confDraft.maxCapacity}
                    onChange={(e) => setConfDraft({ ...confDraft, maxCapacity: Number(e.target.value) })}
                    className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-4">
                  <label className="block text-xs font-medium text-[#1A2B3C] mb-1">
                    Linked Conference Hall Google Calendar ID
                  </label>
                  <input
                    type="text"
                    value={confDraft.calendarId}
                    onChange={(e) => setConfDraft({ ...confDraft, calendarId: e.target.value })}
                    className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#EAEAEA] rounded overflow-hidden">
              <div className="p-5 border-b border-[#EAEAEA]">
                <h3 className="font-serif text-lg font-bold text-[#1A2B3C]">Conference Hall Bookings</h3>
              </div>
              {dashboard.conferenceBookings.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#555555]">No conference bookings yet.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F8F5F0] text-[#1A2B3C] border-b border-[#EAEAEA]">
                      <tr>
                        <th className="py-3 px-4">Ref</th>
                        <th className="py-3 px-4">Date &amp; Period</th>
                        <th className="py-3 px-4">Organizer</th>
                        <th className="py-3 px-4">Attendees</th>
                        <th className="py-3 px-4">Amount</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAEAEA]">
                      {dashboard.conferenceBookings.map((b) => (
                        <tr key={b.id}>
                          <td className="py-3 px-4 font-mono">{b.bookingRef}</td>
                          <td className="py-3 px-4 tabular-nums">
                            {b.eventDate} ({b.period})
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-[#1A2B3C]">{b.guestName}</div>
                            <div className="text-[#555555]">{b.guestPhone}</div>
                          </td>
                          <td className="py-3 px-4 tabular-nums">{b.attendees}</td>
                          <td className="py-3 px-4 font-semibold tabular-nums">{formatGhc(b.totalAmount)}</td>
                          <td className="py-3 px-4 font-semibold uppercase">{b.status}</td>
                          <td className="py-3 px-4 space-x-2 whitespace-nowrap">
                            {b.status !== 'confirmed' && (
                              <button
                                type="button"
                                onClick={() => handleConferenceStatusAction(b, 'confirmed')}
                                className="px-2.5 py-1.5 bg-green-700 text-white rounded cursor-pointer"
                              >
                                Confirm
                              </button>
                            )}
                            {b.status !== 'cancelled' && (
                              <button
                                type="button"
                                onClick={() => handleConferenceStatusAction(b, 'cancelled')}
                                className="px-2.5 py-1.5 bg-red-700 text-white rounded cursor-pointer"
                              >
                                Cancel
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB F: GALLERY MANAGEMENT */}
        {tab === 'gallery' && (
          <div className="space-y-6">
            <form onSubmit={handleAddGallery} className="bg-white border border-[#EAEAEA] rounded p-6 space-y-4">
              <h2 className="font-serif text-xl font-bold text-[#1A2B3C]">Add Gallery Photograph</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Photo Title *</label>
                  <input
                    type="text"
                    value={galleryForm.title}
                    onChange={(e) => setGalleryForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. Executive Lounge"
                    className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Category *</label>
                  <select
                    value={galleryForm.category}
                    onChange={(e) =>
                      setGalleryForm((p) => ({ ...p, category: e.target.value as GalleryCategory }))
                    }
                    className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm"
                  >
                    <option value="Rooms">Rooms</option>
                    <option value="Reception">Reception</option>
                    <option value="Restaurant">Restaurant</option>
                    <option value="Conference Hall">Conference Hall</option>
                    <option value="Hotel Exterior">Hotel Exterior</option>
                    <option value="Pool & Recreation">Pool & Recreation</option>
                    <option value="Exterior & Grounds">Exterior & Grounds</option>
                    <option value="Suites & Lounges">Suites & Lounges</option>
                    <option value="Conference & Events">Conference & Events</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Upload or Image URL *</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={galleryForm.imageUrl}
                      onChange={(e) => setGalleryForm((p) => ({ ...p, imageUrl: e.target.value }))}
                      placeholder="/uploads/... or URL"
                      className="flex-1 h-10 px-3 border border-[#EAEAEA] rounded text-sm"
                      required
                    />
                    <label className="h-10 px-3 border border-[#EAEAEA] rounded inline-flex items-center gap-1 text-xs cursor-pointer hover:bg-[#F8F5F0]">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleGalleryFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Photograph
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {dashboard.gallery.map((img) => (
                <div key={img.id} className="bg-white border border-[#EAEAEA] rounded overflow-hidden">
                  <div className="aspect-[4/3]">
                    <HotelImage src={img.imageUrl} alt={img.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#1A2B3C] truncate">{img.title}</div>
                      <div className="text-xs text-[#555555]">{img.category}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteGallery(img)}
                      className="p-2 text-[#B91C1C] hover:bg-red-50 rounded cursor-pointer"
                      aria-label={`Delete ${img.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB G: ENQUIRIES */}
        {tab === 'enquiries' && (
          <div className="bg-white border border-[#EAEAEA] rounded overflow-hidden">
            <div className="p-5 border-b border-[#EAEAEA]">
              <h2 className="font-serif text-xl font-bold text-[#1A2B3C]">Guest Enquiries</h2>
            </div>
            {dashboard.enquiries.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#555555]">No contact enquiries received yet.</div>
            ) : (
              <div className="divide-y divide-[#EAEAEA]">
                {dashboard.enquiries.map((enq) => (
                  <div key={enq.id} className="p-5 flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1 max-w-2xl">
                      <div className="text-sm font-semibold text-[#1A2B3C]">
                        {enq.fullName} · <span className="tabular-nums font-normal">{enq.phone}</span>
                      </div>
                      <p className="text-sm text-[#555555]">{enq.message}</p>
                      <div className="text-xs text-[#555555]/80 tabular-nums">{enq.createdAt.slice(0, 16)}</div>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={enq.status}
                        onChange={async (e) => {
                          await fetch(`/api/admin/enquiries/${enq.id}`, {
                            method: 'PATCH',
                            headers: buildHeaders(),
                            body: JSON.stringify({ status: e.target.value }),
                          });
                          await loadDashboard();
                        }}
                        className="h-9 px-2.5 border border-[#EAEAEA] rounded text-xs"
                      >
                        <option value="new">New</option>
                        <option value="contacted">Contacted</option>
                        <option value="resolved">Resolved</option>
                      </select>
                      <a
                        href={buildWhatsAppUrl(
                          enq.phone,
                          `Hello ${enq.fullName}, thank you for contacting ${dashboard.settings.hotelName}.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-2 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold rounded"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> Reply
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB H: HOTEL SETTINGS */}
        {tab === 'settings' && settingsDraft && (
          <form onSubmit={handleSaveSettings} className="bg-white border border-[#EAEAEA] rounded p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3">
              <h2 className="font-serif text-xl font-bold text-[#1A2B3C] flex items-center gap-2">
                <Settings className="w-5 h-5 text-[#C9A45C]" />
                Hotel Settings &amp; Location
              </h2>
              <button
                type="submit"
                className="px-5 py-2 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded cursor-pointer"
              >
                Save All Settings
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Hotel Name</label>
                <input
                  type="text"
                  value={settingsDraft.hotelName}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, hotelName: e.target.value })}
                  className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Email Address</label>
                <input
                  type="email"
                  value={settingsDraft.email}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, email: e.target.value })}
                  className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Phone Number</label>
                <input
                  type="text"
                  value={settingsDraft.phone}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, phone: e.target.value })}
                  className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1A2B3C] mb-1">WhatsApp Number</label>
                <input
                  type="text"
                  value={settingsDraft.whatsapp}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, whatsapp: e.target.value })}
                  className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Physical Address (Tamale)</label>
                <input
                  type="text"
                  value={settingsDraft.address}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, address: e.target.value })}
                  className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Check-in Time</label>
                <input
                  type="text"
                  value={settingsDraft.checkInTime}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, checkInTime: e.target.value })}
                  className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Check-out Time</label>
                <input
                  type="text"
                  value={settingsDraft.checkOutTime}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, checkOutTime: e.target.value })}
                  className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Google Maps Latitude</label>
                <input
                  type="number"
                  step="any"
                  value={settingsDraft.mapLat}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, mapLat: Number(e.target.value) })}
                  className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Google Maps Longitude</label>
                <input
                  type="number"
                  step="any"
                  value={settingsDraft.mapLng}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, mapLng: Number(e.target.value) })}
                  className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Facebook URL</label>
                <input
                  type="url"
                  value={settingsDraft.facebookUrl}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, facebookUrl: e.target.value })}
                  className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1A2B3C] mb-1">Instagram URL</label>
                <input
                  type="url"
                  value={settingsDraft.instagramUrl}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, instagramUrl: e.target.value })}
                  className="w-full h-10 px-3 border border-[#EAEAEA] rounded text-sm"
                />
              </div>
              <div className="sm:col-span-2 border-t border-[#EAEAEA] pt-4">
                <label className="block text-xs font-medium text-[#1A2B3C] mb-1">
                  Update Admin Password (leave blank to keep current password, min 8 characters)
                </label>
                <input
                  type="password"
                  value={newAdminPassword}
                  onChange={(e) => setNewAdminPassword(e.target.value)}
                  placeholder="New password..."
                  className="w-full sm:max-w-sm h-10 px-3 border border-[#EAEAEA] rounded text-sm"
                />
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Booking Detail Drawer/Modal */}
      {selectedBooking && (
        <div
          className="fixed inset-0 z-50 bg-[#1A2B3C]/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#EAEAEA] rounded max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3">
              <h3 className="font-serif text-xl font-bold text-[#1A2B3C]">
                Booking {selectedBooking.bookingRef}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="text-xs text-[#555555] hover:text-[#1A2B3C] cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-xs text-[#555555] block">Guest</span>
                <strong>{selectedBooking.guestName}</strong>
              </div>
              <div>
                <span className="text-xs text-[#555555] block">Phone</span>
                <strong className="tabular-nums">{selectedBooking.guestPhone}</strong>
              </div>
              <div>
                <span className="text-xs text-[#555555] block">Room Type</span>
                <strong>{selectedBooking.roomName}</strong>
              </div>
              <div>
                <span className="text-xs text-[#555555] block">Dates</span>
                <strong className="tabular-nums">
                  {selectedBooking.checkIn} → {selectedBooking.checkOut}
                </strong>
              </div>
              <div>
                <span className="text-xs text-[#555555] block">Rooms / Guests</span>
                <strong className="tabular-nums">
                  {selectedBooking.numRooms} / {selectedBooking.numGuests}
                </strong>
              </div>
              <div>
                <span className="text-xs text-[#555555] block">Total</span>
                <strong className="tabular-nums">{formatGhc(selectedBooking.totalAmount)}</strong>
              </div>
              <div className="col-span-2">
                <span className="text-xs text-[#555555] block">Payment Preference</span>
                <strong>{selectedBooking.paymentMethod}</strong>
              </div>
              {selectedBooking.specialRequest && (
                <div className="col-span-2">
                  <span className="text-xs text-[#555555] block">Special Request</span>
                  <p className="text-[#1A2B3C]">{selectedBooking.specialRequest}</p>
                </div>
              )}
              {selectedBooking.calendarSyncError && (
                <div className="col-span-2 p-2.5 bg-red-50 border border-red-200 rounded text-xs text-[#B91C1C]">
                  Calendar Sync Note: {selectedBooking.calendarSyncError}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Explicit Confirmation Modal for Workspace Calendar Mutations */}
      {confirmModal && (
        <div
          className="fixed inset-0 z-50 bg-[#1A2B3C]/65 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#EAEAEA] rounded max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-6 h-6 text-[#C9A45C] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-serif text-lg font-bold text-[#1A2B3C]">{confirmModal.title}</h3>
                <p className="text-sm text-[#555555] mt-1 leading-relaxed">{confirmModal.description}</p>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2 border border-[#EAEAEA] text-xs font-semibold text-[#1A2B3C] rounded hover:bg-[#F8F5F0] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={async () => {
                  setConfirmBusy(true);
                  try {
                    await confirmModal.onConfirm();
                    setConfirmModal(null);
                  } catch (err) {
                    setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Operation failed' });
                    setConfirmModal(null);
                  } finally {
                    setConfirmBusy(false);
                  }
                }}
                className="px-4 py-2 bg-[#1A2B3C] text-white text-xs font-semibold rounded hover:bg-[#243B53] cursor-pointer"
              >
                {confirmBusy ? 'Processing...' : confirmModal.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
