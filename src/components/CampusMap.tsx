import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair, Flame, Layers, MapPin, RotateCcw } from 'lucide-react';
import {
  CAMPUS_INFO,
  CAMPUS_LOCATIONS,
  type CampusLocationPreset,
} from '../utils/campusConfig';
import type { ComplaintSummary, LocationCoords } from '../types';

export interface CampusMapProps {
  mode: 'explore' | 'picker';
  heightClass?: string;
  items?: ComplaintSummary[];
  selectedItemId?: string | null;
  onSelectItem?: (item: ComplaintSummary) => void;
  pickerCoords?: LocationCoords | null;
  onPickCoords?: (coords: LocationCoords) => void;
  showHeatmapDefault?: boolean;
  compact?: boolean;
}

const TILE_URLS = {
  light: {
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
  },
  street: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
} as const;

function getIssueColor(item: ComplaintSummary): string {
  if (item.status === 'Resolved') return '#059669'; // emerald
  if (item.severity === 'Critical' || (item.priorityScore ?? 0) >= 80) return '#e11d48'; // rose
  if (item.severity === 'High' || (item.priorityScore ?? 0) >= 60) return '#ea580c'; // orange
  if (item.severity === 'Medium' || (item.priorityScore ?? 0) >= 30) return '#d97706'; // amber
  return '#4338ca'; // indigo
}

function getIssueWeight(item: ComplaintSummary): number {
  const base =
    item.status === 'Resolved'
      ? 0.35
      : item.severity === 'Critical'
        ? 1.0
        : item.severity === 'High'
          ? 0.85
          : item.severity === 'Medium'
            ? 0.65
            : 0.45;
  const upvoteBoost = Math.min(0.4, (item.upvoteCount ?? 0) * 0.08);
  return Math.min(1.4, base + upvoteBoost);
}

/** Deterministic small offset so items sharing identical preset coords remain clickable */
function resolveItemCoords(item: ComplaintSummary, index: number): LocationCoords {
  if (item.locationCoords) {
    return item.locationCoords;
  }
  const matched = CAMPUS_LOCATIONS.find(
    (loc) =>
      loc.name.toLowerCase() === item.location.toLowerCase() ||
      item.location.toLowerCase().includes(loc.shortLabel.toLowerCase())
  );
  const base = matched ?? CAMPUS_INFO.center;
  const angle = (index * 137.5 * Math.PI) / 180;
  const radius = matched ? 0.00012 + (index % 3) * 0.00004 : 0.00025 + (index % 4) * 0.00008;
  return {
    lat: base.lat + Math.cos(angle) * radius,
    lng: base.lng + Math.sin(angle) * radius,
  };
}

function createPinIcon(color: string, label?: string, selected = false): L.DivIcon {
  const size = selected ? 26 : 18;
  const ring = selected ? 'box-shadow: 0 0 0 4px rgba(67,56,202,0.28), 0 2px 6px rgba(15,23,42,0.35);' : 'box-shadow: 0 2px 5px rgba(15,23,42,0.3);';
  const badgeHtml = label
    ? `<span style="position:absolute;top:-10px;right:-10px;background:#0f172a;color:#fff;font-size:9px;font-weight:700;padding:1px 4px;border-radius:9999px;line-height:1.2;border:1px solid #fff;">${label}</span>`
    : '';
  return L.divIcon({
    className: '',
    html: `<div style="position:relative;width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:2.5px solid #ffffff;${ring}transition:transform 120ms ease;">${badgeHtml}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function createCampusPinIcon(preset: CampusLocationPreset): L.DivIcon {
  const safeShort = preset.shortLabel
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return L.divIcon({
    className: '',
    html: `<div style="display:inline-flex;align-items:center;gap:4px;white-space:nowrap;transform:translate(-50%,-50%);background:rgba(255,255,255,0.92);border:1px solid #cbd5e1;border-radius:6px;padding:2px 6px;font-size:10px;font-weight:600;color:#1e293b;box-shadow:0 1px 3px rgba(15,23,42,0.14);">
      <span style="width:6px;height:6px;border-radius:9999px;background:#4338ca;display:inline-block;"></span>
      <span>${safeShort}</span>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function createPickerIcon(): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div style="position:relative;width:28px;height:28px;transform:translate(-50%,-100%);">
      <div style="width:28px;height:28px;border-radius:9999px 9999px 9999px 0;background:#4338ca;transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 3px 10px rgba(15,23,42,0.35);"></div>
      <div style="position:absolute;top:9px;left:9px;width:10px;height:10px;border-radius:9999px;background:#fff;"></div>
    </div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
  });
}

export function CampusMap({
  mode,
  heightClass = 'h-[440px]',
  items = [],
  selectedItemId = null,
  onSelectItem,
  pickerCoords = null,
  onPickCoords,
  showHeatmapDefault = true,
  compact = false,
}: CampusMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const issueLayerRef = useRef<L.LayerGroup | null>(null);
  const heatLayerRef = useRef<L.LayerGroup | null>(null);
  const landmarkLayerRef = useRef<L.LayerGroup | null>(null);
  const pickerMarkerRef = useRef<L.Marker | null>(null);
  const onPickCoordsRef = useRef(onPickCoords);
  const onSelectItemRef = useRef(onSelectItem);

  const [tileStyle, setTileStyle] = useState<'light' | 'street'>('street');
  const [showHeatmap, setShowHeatmap] = useState(showHeatmapDefault);
  const [showLandmarks, setShowLandmarks] = useState(!compact);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState('');

  onPickCoordsRef.current = onPickCoords;
  onSelectItemRef.current = onSelectItem;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] = pickerCoords
      ? [pickerCoords.lat, pickerCoords.lng]
      : [CAMPUS_INFO.center.lat, CAMPUS_INFO.center.lng];

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: CAMPUS_INFO.defaultZoom,
      scrollWheelZoom: !compact,
      zoomControl: true,
    });

    const tile = L.tileLayer(TILE_URLS.street.url, {
      maxZoom: 19,
      attribution: TILE_URLS.street.attribution,
    }).addTo(map);

    tileLayerRef.current = tile;
    heatLayerRef.current = L.layerGroup().addTo(map);
    landmarkLayerRef.current = L.layerGroup().addTo(map);
    issueLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    if (mode === 'picker') {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onPickCoordsRef.current?.({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        });
      });
    }

    // Ensure accurate container sizing after layout paint
    const timer = window.setTimeout(() => map.invalidateSize(), 150);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      issueLayerRef.current = null;
      heatLayerRef.current = null;
      landmarkLayerRef.current = null;
      pickerMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch tile layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const cfg = TILE_URLS[tileStyle];
    tileLayerRef.current = L.tileLayer(cfg.url, {
      maxZoom: 19,
      attribution: cfg.attribution,
    }).addTo(map);
    tileLayerRef.current.bringToBack();
  }, [tileStyle]);

  // Render VTU campus building landmarks
  useEffect(() => {
    const group = landmarkLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showLandmarks) return;

    CAMPUS_LOCATIONS.forEach((loc) => {
      const marker = L.marker([loc.lat, loc.lng], {
        icon: createCampusPinIcon(loc),
        interactive: mode === 'picker',
        zIndexOffset: -200,
      });
      if (mode === 'picker') {
        marker.on('click', () => {
          onPickCoordsRef.current?.({ lat: loc.lat, lng: loc.lng });
        });
      }
      marker.addTo(group);
    });
  }, [showLandmarks, mode]);

  // Render picker marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mode !== 'picker') return;

    if (!pickerCoords) {
      if (pickerMarkerRef.current) {
        map.removeLayer(pickerMarkerRef.current);
        pickerMarkerRef.current = null;
      }
      return;
    }

    if (!pickerMarkerRef.current) {
      const marker = L.marker([pickerCoords.lat, pickerCoords.lng], {
        icon: createPickerIcon(),
        draggable: true,
        zIndexOffset: 500,
      }).addTo(map);
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onPickCoordsRef.current?.({
          lat: Number(pos.lat.toFixed(6)),
          lng: Number(pos.lng.toFixed(6)),
        });
      });
      pickerMarkerRef.current = marker;
    } else {
      pickerMarkerRef.current.setLatLng([pickerCoords.lat, pickerCoords.lng]);
    }
  }, [pickerCoords, mode]);

  // Render explore pins & heatmap glow rings
  useEffect(() => {
    const issueGroup = issueLayerRef.current;
    const heatGroup = heatLayerRef.current;
    if (!issueGroup || !heatGroup || mode !== 'explore') return;

    issueGroup.clearLayers();
    heatGroup.clearLayers();

    if (items.length === 0) {
      // Subtle campus center indicator when no complaints are plotted yet
      L.marker([CAMPUS_INFO.center.lat, CAMPUS_INFO.center.lng], {
        icon: createPinIcon('#4338ca', undefined, true),
      })
        .bindTooltip(CAMPUS_INFO.name, { direction: 'top', offset: [0, -12] })
        .addTo(issueGroup);
      return;
    }

    items.forEach((item, idx) => {
      const coords = resolveItemCoords(item, idx);
      const color = getIssueColor(item);
      const weight = getIssueWeight(item);
      const isSelected = selectedItemId === item.id;

      if (showHeatmap && item.status !== 'Resolved') {
        const outerRadius = 55 + weight * 38;
        const innerRadius = 24 + weight * 18;
        L.circle([coords.lat, coords.lng], {
          radius: outerRadius,
          stroke: false,
          fillColor: color,
          fillOpacity: 0.14,
          interactive: false,
        }).addTo(heatGroup);
        L.circle([coords.lat, coords.lng], {
          radius: innerRadius,
          stroke: false,
          fillColor: color,
          fillOpacity: 0.24,
          interactive: false,
        }).addTo(heatGroup);
      }

      const upvoteLabel = (item.upvoteCount ?? 0) > 0 ? `+${item.upvoteCount}` : undefined;
      const marker = L.marker([coords.lat, coords.lng], {
        icon: createPinIcon(color, upvoteLabel, isSelected),
        zIndexOffset: isSelected ? 400 : item.status === 'Resolved' ? 0 : 200,
      });

      marker.on('click', () => {
        onSelectItemRef.current?.(item);
      });
      marker.bindTooltip(`${item.complaintId} · ${item.location}`, {
        direction: 'top',
        offset: [0, -10],
      });
      marker.addTo(issueGroup);
    });
  }, [items, showHeatmap, selectedItemId, mode]);

  const handleRecenter = () => {
    mapRef.current?.setView(
      [CAMPUS_INFO.center.lat, CAMPUS_INFO.center.lng],
      CAMPUS_INFO.defaultZoom,
      { animate: true }
    );
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported in this browser.');
      return;
    }
    setGpsError('');
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        const coords: LocationCoords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        mapRef.current?.setView([coords.lat, coords.lng], 18, { animate: true });
        onPickCoordsRef.current?.(coords);
      },
      () => {
        setGpsLoading(false);
        setGpsError('Could not read GPS location. Tap directly on the map instead.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="space-y-2">
      {/* Compact Map Controls Bar */}
      {!compact ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {mode === 'explore' ? (
              <button
                type="button"
                onClick={() => setShowHeatmap((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-medium transition-colors ${
                  showHeatmap
                    ? 'border-orange-300 bg-orange-50 text-orange-800'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                {showHeatmap ? 'Heatmap On' : 'Heatmap Off'}
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setShowLandmarks((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-medium transition-colors ${
                showLandmarks
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {showLandmarks ? 'Buildings On' : 'Buildings Off'}
            </button>

            <button
              type="button"
              onClick={() => setTileStyle((prev) => (prev === 'street' ? 'light' : 'street'))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              {tileStyle === 'street' ? 'Light Canvas' : 'Street Map'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {mode === 'picker' ? (
              <button
                type="button"
                onClick={handleUseGps}
                disabled={gpsLoading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
              >
                <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                {gpsLoading ? 'Locating...' : 'Use My GPS'}
              </button>
            ) : null}

            <button
              type="button"
              onClick={handleRecenter}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Center on VTU
            </button>
          </div>
        </div>
      ) : null}

      {gpsError ? (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
          {gpsError}
        </p>
      ) : null}

      <div
        ref={containerRef}
        className={`w-full ${heightClass} rounded-xl border border-slate-200 overflow-hidden bg-slate-100 z-0`}
        aria-label={`Interactive campus map of ${CAMPUS_INFO.name}`}
      />
    </div>
  );
}
