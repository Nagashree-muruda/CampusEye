import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Plus,
  Printer,
  QrCode,
  Trash2,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useToast } from '../context/ToastContext';
import {
  CAMPUS_INFO,
  CAMPUS_LOCATIONS,
  buildQrReportUrl,
  type CampusZone,
} from '../utils/campusConfig';
import { CATEGORY_OPTIONS, formatShortCategory } from '../utils/formatters';
import type { ComplaintCategory } from '../types';

interface QrLocationItem {
  id: string;
  name: string;
  zone: CampusZone;
  floorHint: string;
  defaultCategory: ComplaintCategory;
  lat: number;
  lng: number;
  isCustom?: boolean;
}

const CUSTOM_QR_STORAGE_KEY = 'campuseye_custom_qr_locations_v1';

function loadCustomLocations(): QrLocationItem[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_QR_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QrLocationItem[]) : [];
  } catch {
    return [];
  }
}

export function QrCodesPage() {
  const { showToast } = useToast();
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const [customLocations, setCustomLocations] = useState<QrLocationItem[]>(() =>
    loadCustomLocations()
  );
  const [zoneFilter, setZoneFilter] = useState<'All' | CampusZone>('All');
  const [qrImages, setQrImages] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState('');

  // Custom QR form state
  const [customName, setCustomName] = useState('');
  const [customZone, setCustomZone] = useState<CampusZone>('Academic');
  const [customFloor, setCustomFloor] = useState('');
  const [customCategory, setCustomCategory] = useState<ComplaintCategory>('damaged_equipment');

  const allLocations = useMemo<QrLocationItem[]>(() => {
    const base: QrLocationItem[] = CAMPUS_LOCATIONS.map((loc) => ({
      id: loc.slug,
      name: loc.name,
      zone: loc.zone,
      floorHint: loc.floorHint,
      defaultCategory: loc.defaultCategory,
      lat: loc.lat,
      lng: loc.lng,
    }));
    return [...customLocations, ...base];
  }, [customLocations]);

  const visibleLocations = useMemo(() => {
    if (zoneFilter === 'All') return allLocations;
    return allLocations.filter((l) => l.zone === zoneFilter);
  }, [allLocations, zoneFilter]);

  useEffect(() => {
    let active = true;
    const generateAll = async () => {
      const next: Record<string, string> = {};
      for (const loc of allLocations) {
        const url = buildQrReportUrl({
          origin,
          location: loc.name,
          category: loc.defaultCategory,
          lat: loc.lat,
          lng: loc.lng,
        });
        try {
          next[loc.id] = await QRCode.toDataURL(url, {
            width: 320,
            margin: 1,
            color: { dark: '#0f172a', light: '#ffffff' },
          });
        } catch (err) {
          console.warn('QR generation failed for', loc.name, err);
        }
      }
      if (active) setQrImages(next);
    };
    void generateAll();
    return () => {
      active = false;
    };
  }, [allLocations, origin]);

  const handleAddCustom = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = customName.trim();
    if (trimmed.length < 3) {
      showToast({
        title: 'Enter a location name',
        description: 'Provide at least 3 characters (e.g., CS Lab 204 or Boys Hostel B2).',
        variant: 'error',
      });
      return;
    }

    const item: QrLocationItem = {
      id: `custom-${Date.now()}`,
      name: trimmed,
      zone: customZone,
      floorHint: customFloor.trim() || 'Custom Campus Location',
      defaultCategory: customCategory,
      lat: CAMPUS_INFO.center.lat,
      lng: CAMPUS_INFO.center.lng,
      isCustom: true,
    };

    const next = [item, ...customLocations];
    setCustomLocations(next);
    try {
      window.localStorage.setItem(CUSTOM_QR_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues
    }
    setCustomName('');
    setCustomFloor('');
    showToast({
      title: 'QR poster created',
      description: `Added "${trimmed}" ready for download or printing.`,
      variant: 'success',
    });
  };

  const handleDeleteCustom = (id: string) => {
    const next = customLocations.filter((l) => l.id !== id);
    setCustomLocations(next);
    try {
      window.localStorage.setItem(CUSTOM_QR_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const handleCopyUrl = async (loc: QrLocationItem) => {
    const url = buildQrReportUrl({
      origin,
      location: loc.name,
      category: loc.defaultCategory,
      lat: loc.lat,
      lng: loc.lng,
    });
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(loc.id);
      window.setTimeout(() => setCopiedId(''), 1800);
      showToast({
        title: 'Report link copied',
        description: `Direct pre-filled URL for "${loc.name}".`,
        variant: 'info',
      });
    } catch {
      showToast({
        title: 'Copy failed',
        description: 'Please copy the URL manually.',
        variant: 'error',
      });
    }
  };

  const handleDownloadPoster = async (loc: QrLocationItem) => {
    const qrSrc = qrImages[loc.id];
    if (!qrSrc) return;

    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 920;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background card
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Top Indigo Header Band
    ctx.fillStyle = '#312e81';
    ctx.fillRect(0, 0, canvas.width, 165);

    ctx.fillStyle = '#c7d2fe';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(CAMPUS_INFO.name.toUpperCase(), canvas.width / 2, 58);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillText('CampusEye', canvas.width / 2, 114);

    ctx.fillStyle = '#e0e7ff';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Scan to Report a Maintenance Issue', canvas.width / 2, 145);

    // Location name
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 30px system-ui, sans-serif';
    const words = loc.name.split(' ');
    let line = '';
    let y = 225;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > 610 && line) {
        ctx.fillText(line, canvas.width / 2, y);
        line = word;
        y += 38;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, canvas.width / 2, y);

    ctx.fillStyle = '#475569';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`${loc.zone} Zone  •  ${loc.floorHint}`, canvas.width / 2, y + 40);

    // Draw QR code image centered inside subtle border
    const img = new Image();
    img.src = qrSrc;
    await new Promise<void>((resolve) => {
      img.onload = () => resolve();
      img.onerror = () => resolve();
    });

    const boxSize = 420;
    const boxX = (canvas.width - boxSize) / 2;
    const boxY = Math.max(y + 72, 325);
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.fillRect(boxX - 20, boxY - 20, boxSize + 40, boxSize + 40);
    ctx.strokeRect(boxX - 20, boxY - 20, boxSize + 40, boxSize + 40);
    ctx.drawImage(img, boxX, boxY, boxSize, boxSize);

    // Footer instruction
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('1. Open phone camera   2. Scan QR   3. Snap photo & submit', canvas.width / 2, 822);

    ctx.fillStyle = '#64748b';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(CAMPUS_INFO.address, canvas.width / 2, 862);
    ctx.fillText(
      `Office Hours: ${CAMPUS_INFO.officeHours}  |  ${CAMPUS_INFO.phones[0]}`,
      canvas.width / 2,
      888
    );

    const link = document.createElement('a');
    link.download = `CampusEye-QR-${loc.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <DashboardLayout
      title="QR Code Location Stickers"
      breadcrumb={`Admin Console / ${CAMPUS_INFO.shortName} / QR Codes`}
      actions={
        <button
          type="button"
          onClick={() => window.print()}
          className="no-print inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white whitespace-nowrap shrink-0"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          Print Poster Sheet
        </button>
      }
    >
      <div className="space-y-6">
        {/* Intro & Custom QR Creator */}
        <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 font-display">
                <QrCode className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                Zero-Cost Instant Location Reporting
              </div>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                Download high-resolution PNG posters or print the sheet below for hostels, labs, classrooms, washrooms, and gates at <strong>{CAMPUS_INFO.name}</strong>. Scanning any sticker opens the complaint form with the exact location, category hint, and map pin pre-filled.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['All', 'Admin', 'Academic', 'Hostel', 'Utility', 'Outdoor'] as const).map(
                (zone) => (
                  <button
                    key={zone}
                    type="button"
                    onClick={() => setZoneFilter(zone)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      zoneFilter === zone
                        ? 'border-indigo-700 bg-indigo-700 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {zone}
                  </button>
                )
              )}
            </div>
          </div>

          <form
            onSubmit={handleAddCustom}
            className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-3"
          >
            <h2 className="text-sm font-bold text-slate-900 font-display flex items-center gap-1.5">
              <Plus className="h-4 w-4 text-indigo-700" aria-hidden="true" />
              Create Custom Room / Block QR Code
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="custom-qr-name"
                  className="block text-xs font-medium text-slate-700"
                >
                  Location / Room Label *
                </label>
                <input
                  id="custom-qr-name"
                  type="text"
                  maxLength={90}
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="e.g., CS Lab 204 or Girls Hostel Floor 2"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label
                  htmlFor="custom-qr-floor"
                  className="block text-xs font-medium text-slate-700"
                >
                  Floor / Landmark Hint
                </label>
                <input
                  id="custom-qr-floor"
                  type="text"
                  maxLength={60}
                  value={customFloor}
                  onChange={(e) => setCustomFloor(e.target.value)}
                  placeholder="e.g., Near drinking water cooler"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label
                  htmlFor="custom-qr-zone"
                  className="block text-xs font-medium text-slate-700"
                >
                  Zone
                </label>
                <select
                  id="custom-qr-zone"
                  value={customZone}
                  onChange={(e) => setCustomZone(e.target.value as CampusZone)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="Admin">Admin</option>
                  <option value="Academic">Academic</option>
                  <option value="Hostel">Hostel</option>
                  <option value="Utility">Utility</option>
                  <option value="Outdoor">Outdoor</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="custom-qr-category"
                  className="block text-xs font-medium text-slate-700"
                >
                  Suggested Issue Category
                </label>
                <select
                  id="custom-qr-category"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value as ComplaintCategory)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add QR Location
              </button>
            </div>
          </form>
        </div>

        {/* Printable QR Poster Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {visibleLocations.map((loc) => {
            const reportPath = `/student/report?location=${encodeURIComponent(
              loc.name
            )}&category=${loc.defaultCategory}&lat=${loc.lat.toFixed(6)}&lng=${loc.lng.toFixed(6)}`;
            const qrSrc = qrImages[loc.id];

            return (
              <div
                key={loc.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col break-inside-avoid"
              >
                <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold tracking-wider text-indigo-300 uppercase truncate">
                      {CAMPUS_INFO.shortName}
                    </p>
                    <p className="text-sm font-bold truncate font-display">{loc.name}</p>
                  </div>
                  <span className="rounded bg-indigo-600 px-2 py-0.5 text-[10px] font-semibold shrink-0">
                    {loc.zone}
                  </span>
                </div>

                <div className="p-5 flex-1 flex flex-col items-center text-center">
                  <div className="h-44 w-44 rounded-lg border border-slate-200 bg-slate-50 p-2 flex items-center justify-center">
                    {qrSrc ? (
                      <img
                        src={qrSrc}
                        alt={`QR code for ${loc.name}`}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <span className="text-xs text-slate-400">Generating...</span>
                    )}
                  </div>

                  <p className="mt-3 text-xs font-semibold text-slate-800">
                    Scan to report an issue here
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {loc.floorHint} &middot; Default: {formatShortCategory(loc.defaultCategory)}
                  </p>

                  <div className="no-print mt-4 pt-3 border-t border-slate-100 w-full flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      disabled={!qrSrc}
                      onClick={() => void handleDownloadPoster(loc)}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-700 hover:bg-indigo-800 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Download PNG
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyUrl(loc)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700"
                    >
                      {copiedId === loc.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedId === loc.id ? 'Copied' : 'Copy'}
                    </button>
                    <Link
                      to={reportPath}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700"
                      title="Test pre-filled student report form"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      Test
                    </Link>
                    {loc.isCustom ? (
                      <button
                        type="button"
                        onClick={() => handleDeleteCustom(loc.id)}
                        className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 p-1.5 text-rose-700"
                        aria-label={`Remove ${loc.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </DashboardLayout>
  );
}
