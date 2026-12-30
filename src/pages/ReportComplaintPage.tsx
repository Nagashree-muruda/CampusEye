import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  ImagePlus,
  Info,
  Loader2,
  MapPin,
  QrCode,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  FIELD_LIMITS,
  type AISuggestion,
  type ComplaintCategory,
  type ComplaintSeverity,
  type ComplaintSummary,
  type DuplicateMatch,
  type LocationCoords,
} from '../types';
import {
  CAMPUS_LOCATION_PRESETS,
  CATEGORY_OPTIONS,
  SEVERITY_OPTIONS,
  formatBytes,
  formatCategoryLabel,
} from '../utils/formatters';
import { findCampusLocationPreset } from '../utils/campusConfig';
import { compressComplaintImage, type CompressedImageResult } from '../utils/imageCompressor';
import { analyzeComplaintImage } from '../services/aiService';
import { detectDuplicateComplaints } from '../services/duplicateDetection';
import { calculatePriorityScore } from '../services/priorityService';
import {
  fetchComplaintSummaries,
  fetchUserUpvotedDocIds,
  submitComplaint,
  upvoteExistingComplaint,
} from '../services/complaintService';
import { CampusMap } from '../components/CampusMap';

export function ReportComplaintPage() {
  const { profile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [locationCoords, setLocationCoords] = useState<LocationCoords | null>(null);
  const [qrPrefilledLabel, setQrPrefilledLabel] = useState('');
  const [showMapPicker, setShowMapPicker] = useState(true);
  const [category, setCategory] = useState<ComplaintCategory>('garbage');
  const [severity, setSeverity] = useState<ComplaintSeverity>('Medium');

  const [compressedImage, setCompressedImage] = useState<CompressedImageResult | null>(null);
  const [imageProcessing, setImageProcessing] = useState(false);
  const [imageError, setImageError] = useState('');

  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<AISuggestion | null>(null);
  const [aiUnavailableMessage, setAiUnavailableMessage] = useState('');

  const [existingSummaries, setExistingSummaries] = useState<ComplaintSummary[]>([]);
  const [upvotedDocIds, setUpvotedDocIds] = useState<Set<string>>(new Set());
  const [upvotingDocId, setUpvotingDocId] = useState('');
  const [duplicateThreshold] = useState<number>(FIELD_LIMITS.DEFAULT_DUPLICATE_THRESHOLD);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Pre-fill from campus QR sticker query parameters (?location=...&category=...&lat=...&lng=...)
  useEffect(() => {
    const locParam = searchParams.get('location')?.trim();
    const catParam = searchParams.get('category')?.trim();
    const latParam = Number(searchParams.get('lat'));
    const lngParam = Number(searchParams.get('lng'));

    if (locParam) {
      setLocation(locParam.slice(0, FIELD_LIMITS.LOCATION_MAX));
      setQrPrefilledLabel(locParam.slice(0, FIELD_LIMITS.LOCATION_MAX));
      const matched = findCampusLocationPreset(locParam);
      if (Number.isFinite(latParam) && Number.isFinite(lngParam) && latParam !== 0 && lngParam !== 0) {
        setLocationCoords({ lat: latParam, lng: lngParam });
      } else if (matched) {
        setLocationCoords({ lat: matched.lat, lng: matched.lng });
      }
    }

    if (
      catParam === 'garbage' ||
      catParam === 'pothole' ||
      catParam === 'water_leakage' ||
      catParam === 'damaged_equipment'
    ) {
      setCategory(catParam);
    }
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    fetchComplaintSummaries(100)
      .then((items) => {
        if (active) setExistingSummaries(items);
      })
      .catch((err) => {
        console.warn('Could not load complaint summaries for duplicate check:', err);
      });
    return () => {
      active = false;
    };
  }, []);

  const duplicateMatches = useMemo(() => {
    if (title.trim().length < 4 && description.trim().length < 8) return [];
    return detectDuplicateComplaints(
      {
        title: title.trim(),
        description: description.trim(),
        location: location.trim(),
        category,
      },
      existingSummaries,
      duplicateThreshold
    );
  }, [title, description, location, category, existingSummaries, duplicateThreshold]);

  // Check whether current user already upvoted any matched duplicate candidates
  useEffect(() => {
    if (!profile || duplicateMatches.length === 0) return;
    const ids = duplicateMatches
      .map((m) => m.docId)
      .filter((id): id is string => Boolean(id));
    if (ids.length === 0) return;

    let active = true;
    fetchUserUpvotedDocIds(ids, profile.uid)
      .then((voted) => {
        if (active && voted.size > 0) {
          setUpvotedDocIds((prev) => new Set([...prev, ...voted]));
        }
      })
      .catch(() => {
        // Non-blocking check
      });
    return () => {
      active = false;
    };
  }, [duplicateMatches, profile]);

  const handleUpvoteDuplicate = async (match: DuplicateMatch) => {
    if (!profile || !match.docId) return;
    if (match.status === 'Resolved') return;

    setUpvotingDocId(match.docId);
    try {
      const result = await upvoteExistingComplaint({
        summaryDocId: match.docId,
        complaintId: match.complaintId,
        user: profile,
      });

      setUpvotedDocIds((prev) => new Set(prev).add(match.docId!));
      setExistingSummaries((prev) =>
        prev.map((item) =>
          item.id === match.docId
            ? {
                ...item,
                upvoteCount: result.newUpvoteCount,
                priorityScore: result.newPriorityScore ?? item.priorityScore,
              }
            : item
        )
      );

      showToast({
        title: `Upvoted ${match.complaintId} ("Me Too")`,
        description: `Thanks for confirming! Priority score boosted${
          result.newPriorityScore !== null ? ` to ${result.newPriorityScore}/100` : ''
        } so admins see this sooner.`,
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Could not upvote',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setUpvotingDocId('');
    }
  };

  const priorityPreview = useMemo(() => {
    return calculatePriorityScore(severity, duplicateMatches.length);
  }, [severity, duplicateMatches.length]);

  const runAiClassification = async (dataUrl: string) => {
    setAiAnalyzing(true);
    setAiUnavailableMessage('');
    const result = await analyzeComplaintImage({
      imageDataUrl: dataUrl,
      title: title.trim(),
      location: location.trim(),
    });
    setAiAnalyzing(false);

    if (result.available) {
      setAiSuggestion(result.suggestion);
    } else {
      setAiSuggestion(null);
      setAiUnavailableMessage(result.message);
    }
  };

  const handleImageSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImageError('');
    setAiSuggestion(null);
    setAiUnavailableMessage('');
    setImageProcessing(true);

    try {
      const result = await compressComplaintImage(file);
      setCompressedImage(result);
      setImageProcessing(false);
      void runAiClassification(result.dataUrl);
    } catch (err) {
      setCompressedImage(null);
      setImageProcessing(false);
      setImageError(
        err instanceof Error
          ? err.message
          : 'Failed to process the selected image.'
      );
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemoveImage = () => {
    setCompressedImage(null);
    setImageError('');
    setAiSuggestion(null);
    setAiUnavailableMessage('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleApplyAiCategory = () => {
    if (!aiSuggestion || aiSuggestion.predictedCategory === 'unknown') return;
    setCategory(aiSuggestion.predictedCategory);
    showToast({
      title: 'Category updated',
      description: `Selected "${formatCategoryLabel(aiSuggestion.predictedCategory)}" based on AI suggestion.`,
      variant: 'info',
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setFormError('');

    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();
    const trimmedLocation = location.trim();

    if (
      trimmedTitle.length < FIELD_LIMITS.TITLE_MIN ||
      trimmedTitle.length > FIELD_LIMITS.TITLE_MAX
    ) {
      setFormError(
        `Complaint title must be between ${FIELD_LIMITS.TITLE_MIN} and ${FIELD_LIMITS.TITLE_MAX} characters.`
      );
      return;
    }
    if (
      trimmedDescription.length < FIELD_LIMITS.DESCRIPTION_MIN ||
      trimmedDescription.length > FIELD_LIMITS.DESCRIPTION_MAX
    ) {
      setFormError(
        `Description must be between ${FIELD_LIMITS.DESCRIPTION_MIN} and ${FIELD_LIMITS.DESCRIPTION_MAX} characters.`
      );
      return;
    }
    if (
      trimmedLocation.length < FIELD_LIMITS.LOCATION_MIN ||
      trimmedLocation.length > FIELD_LIMITS.LOCATION_MAX
    ) {
      setFormError(
        `Campus location must be between ${FIELD_LIMITS.LOCATION_MIN} and ${FIELD_LIMITS.LOCATION_MAX} characters.`
      );
      return;
    }
    if (imageProcessing) {
      setFormError('Please wait for image compression to finish before submitting.');
      return;
    }
    if (imageError) {
      setFormError('Please resolve the image upload error or remove the invalid file before submitting.');
      return;
    }
    if (compressedImage && compressedImage.byteSize > FIELD_LIMITS.MAX_IMAGE_BYTES) {
      setFormError('Compressed image exceeds the 300 KB maximum limit.');
      return;
    }

    setSubmitting(true);
    try {
      const { docId, complaintId } = await submitComplaint({
        user: profile,
        title: trimmedTitle,
        description: trimmedDescription,
        location: trimmedLocation,
        category,
        severity,
        imageDataUrl: compressedImage?.dataUrl ?? '',
        aiSuggestion,
        duplicateMatches,
        locationCoords,
      });

      showToast({
        title: `Complaint ${complaintId} submitted`,
        description: 'Your maintenance complaint has been logged and prioritized.',
        variant: 'success',
      });
      navigate(`/student/complaint/${docId}`, { replace: true });
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Failed to save your complaint. Your form inputs have been preserved.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="Report a Campus Problem"
      breadcrumb="Student Portal / New Complaint"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 sm:p-7 space-y-6"
        >
          {qrPrefilledLabel ? (
            <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3.5 text-xs text-indigo-900 flex items-start gap-2.5">
              <QrCode className="h-4 w-4 shrink-0 mt-0.5 text-indigo-700" aria-hidden="true" />
              <div>
                <p className="font-semibold">Location pre-filled from campus QR code</p>
                <p className="mt-0.5 text-indigo-800">
                  Reporting for <strong>{qrPrefilledLabel}</strong>. You can adjust the description, category, or exact map pin below.
                </p>
              </div>
            </div>
          ) : null}

          {formError ? (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800 flex items-start gap-2.5"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          ) : null}

          {/* Student Profile Context (Read-Only) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-5 border-b border-slate-200">
            <div>
              <label className="block text-xs font-medium text-slate-500">
                Student Name
              </label>
              <input
                type="text"
                readOnly
                value={profile?.fullName ?? ''}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">
                Student USN / College ID
              </label>
              <input
                type="text"
                readOnly
                value={profile?.studentId ?? ''}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono text-slate-700"
              />
            </div>
          </div>

          {/* Core Complaint Fields */}
          <div className="space-y-4">
            <div>
              <label htmlFor="complaint-title" className="block text-sm font-medium text-slate-800">
                Complaint Title <span className="text-rose-600">*</span>
              </label>
              <input
                id="complaint-title"
                type="text"
                required
                maxLength={FIELD_LIMITS.TITLE_MAX}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Overflowing waste bins near Engineering Block B"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>

            <div>
              <label htmlFor="complaint-location" className="block text-sm font-medium text-slate-800">
                Campus Location <span className="text-rose-600">*</span>
              </label>
              <input
                id="complaint-location"
                type="text"
                required
                maxLength={FIELD_LIMITS.LOCATION_MAX}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Engineering Block B, Ground Floor Entrance"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {CAMPUS_LOCATION_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setLocation(preset);
                      const matched = findCampusLocationPreset(preset);
                      if (matched) {
                        setLocationCoords({ lat: matched.lat, lng: matched.lng });
                      }
                    }}
                    className={`px-2.5 py-1 text-xs rounded-md border transition-colors ${
                      location === preset
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-800 font-medium'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              {/* Interactive Campus Map Pin Picker */}
              <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                    <MapPin className="h-3.5 w-3.5 text-indigo-700" aria-hidden="true" />
                    <span>Pin Exact Spot on Campus Map (Optional)</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px]">
                    {locationCoords ? (
                      <span className="font-mono text-emerald-700 tabular-nums">
                        {locationCoords.lat.toFixed(5)}, {locationCoords.lng.toFixed(5)}
                      </span>
                    ) : (
                      <span className="text-slate-500">Tap map or use GPS</span>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowMapPicker((v) => !v)}
                      className="font-medium text-indigo-700 hover:underline"
                    >
                      {showMapPicker ? 'Hide map' : 'Show map'}
                    </button>
                  </div>
                </div>
                {showMapPicker ? (
                  <CampusMap
                    mode="picker"
                    heightClass="h-[240px]"
                    pickerCoords={locationCoords}
                    onPickCoords={setLocationCoords}
                  />
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="complaint-category" className="block text-sm font-medium text-slate-800">
                  Category <span className="text-rose-600">*</span>
                </label>
                <select
                  id="complaint-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="complaint-severity" className="block text-sm font-medium text-slate-800">
                  Severity <span className="text-rose-600">*</span>
                </label>
                <select
                  id="complaint-severity"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as ComplaintSeverity)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                >
                  {SEVERITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label} — {opt.description}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="complaint-description" className="block text-sm font-medium text-slate-800">
                Detailed Description <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="complaint-description"
                rows={4}
                required
                maxLength={FIELD_LIMITS.DESCRIPTION_MAX}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what happened, exact landmark details, and any safety hazards."
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
              <p className="mt-1 text-xs text-slate-500 text-right tabular-nums">
                {description.length} / {FIELD_LIMITS.DESCRIPTION_MAX}
              </p>
            </div>
          </div>

          {/* Photograph Upload + Compression + AI Assist */}
          <div className="pt-5 border-t border-slate-200 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-800">
                  Photograph Evidence (Optional)
                </label>
                <p className="text-xs text-slate-500 mt-0.5">
                  Accepts JPG, JPEG, PNG, or WEBP. Automatically compressed in-browser to JPEG (150–250 KB target, 300 KB max).
                </p>
              </div>
            </div>

            {!compressedImage ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                <input
                  ref={fileInputRef}
                  id="complaint-photo"
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  onChange={handleImageSelect}
                  className="sr-only"
                />
                <ImagePlus className="h-8 w-8 text-slate-400 mx-auto" aria-hidden="true" />
                <p className="mt-2 text-sm font-medium text-slate-700">
                  {imageProcessing ? 'Compressing photograph to JPEG...' : 'Attach a photo of the campus issue'}
                </p>
                <button
                  type="button"
                  disabled={imageProcessing}
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-3 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-indigo-700 bg-white border border-indigo-200 hover:bg-indigo-50 rounded-lg transition-colors"
                >
                  {imageProcessing ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Compressing...
                    </>
                  ) : (
                    'Select Image File'
                  )}
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
                <div className="flex flex-col sm:flex-row gap-4 items-start">
                  <img
                    src={compressedImage.dataUrl}
                    alt="Compressed complaint preview"
                    className="w-full sm:w-44 h-32 object-cover rounded-lg border border-slate-200 bg-white shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-2">
                    <p className="text-sm font-semibold text-slate-900">
                      Compressed JPEG Ready
                    </p>
                    <p className="text-xs text-slate-600 tabular-nums">
                      Original: {formatBytes(compressedImage.originalSize)} &rarr; Compressed:{' '}
                      <span className="font-semibold text-emerald-700">
                        {formatBytes(compressedImage.byteSize)}
                      </span>{' '}
                      ({compressedImage.width}&times;{compressedImage.height}px)
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={aiAnalyzing}
                        onClick={() => void runAiClassification(compressedImage.dataUrl)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-700 bg-white border border-indigo-200 hover:bg-indigo-50 rounded-md transition-colors"
                      >
                        {aiAnalyzing ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Bot className="h-3.5 w-3.5" />
                        )}
                        {aiAnalyzing ? 'Analyzing photo...' : 'Re-run AI Check'}
                      </button>
                      <button
                        type="button"
                        onClick={handleRemoveImage}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 rounded-md transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove Photo
                      </button>
                    </div>
                  </div>
                </div>

                {/* AI Classification Result or Unavailable State */}
                {aiAnalyzing ? (
                  <div className="rounded-lg border border-indigo-200 bg-white p-3.5 flex items-center gap-3 text-xs text-slate-600">
                    <Loader2 className="h-4 w-4 text-indigo-600 animate-spin shrink-0" />
                    <span>Running Gemini vision inspection to suggest a category...</span>
                  </div>
                ) : null}

                {!aiAnalyzing && aiUnavailableMessage ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
                    <Info className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
                    <span>{aiUnavailableMessage}</span>
                  </div>
                ) : null}

                {!aiAnalyzing && aiSuggestion ? (
                  <div className="rounded-lg border border-indigo-200 bg-white p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-indigo-800">
                        <Bot className="h-4 w-4" aria-hidden="true" />
                        <span>AI Category Suggestion (Advisory Only)</span>
                      </div>
                      {typeof aiSuggestion.confidence === 'number' ? (
                        <span className="text-xs font-mono text-slate-600 tabular-nums">
                          Confidence: {Math.round(aiSuggestion.confidence * 100)}%
                        </span>
                      ) : null}
                    </div>

                    <p className="text-sm font-semibold text-slate-900">
                      Suggested: {formatCategoryLabel(aiSuggestion.predictedCategory)}
                      {!aiSuggestion.isRelevantCampusIssue ? (
                        <span className="ml-2 text-xs font-normal text-amber-700">
                          (Image may not depict a clear campus maintenance issue)
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      <span className="font-medium text-slate-800">Observed:</span>{' '}
                      {aiSuggestion.visualDescription}
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      <span className="font-medium text-slate-800">Reasoning:</span>{' '}
                      {aiSuggestion.reasoning}
                    </p>

                    {aiSuggestion.predictedCategory !== 'unknown' &&
                    aiSuggestion.predictedCategory !== category ? (
                      <button
                        type="button"
                        onClick={handleApplyAiCategory}
                        className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-md transition-colors"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Apply Suggested Category
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            )}

            {imageError ? (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex items-start gap-2"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" aria-hidden="true" />
                <span>{imageError}</span>
              </div>
            ) : null}
          </div>

          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-slate-500">
              AI predictions and duplicate warnings never block submission.
            </p>
            <button
              type="submit"
              disabled={submitting || imageProcessing}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {submitting ? 'Submitting Complaint...' : 'Submit Complaint'}
            </button>
          </div>
        </form>

        {/* Right Decision-Support Sidebar */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Transparent Priority Score Preview */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-sm font-bold text-slate-900 font-display">
              Priority Score Preview
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Decision-support indicator calculated transparently on submission.
            </p>
            <div className="mt-4 flex items-baseline justify-between">
              <span className="text-3xl font-extrabold text-slate-900 tabular-nums font-display">
                {priorityPreview.score}
                <span className="text-base font-medium text-slate-400"> / 100</span>
              </span>
              <span className="text-xs font-semibold text-indigo-700">
                {priorityPreview.label} Priority
              </span>
            </div>
            <div className="mt-3 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-indigo-700 transition-all duration-200"
                style={{ width: `${priorityPreview.score}%` }}
              />
            </div>
            <ul className="mt-4 space-y-1.5 text-xs text-slate-600 tabular-nums">
              <li className="flex justify-between">
                <span>Severity ({severity})</span>
                <span className="font-mono font-medium text-slate-900">
                  +{priorityPreview.severityPoints}
                </span>
              </li>
              <li className="flex justify-between">
                <span>Similar reports ({priorityPreview.similarReportCount})</span>
                <span className="font-mono font-medium text-slate-900">
                  +{priorityPreview.duplicatePoints}
                </span>
              </li>
            </ul>
          </div>

          {/* Duplicate Detection Warning */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 font-display">
                Duplicate Check
              </h2>
              <span className="text-xs font-mono text-slate-500">
                &ge;{duplicateThreshold}% match
              </span>
            </div>

            {duplicateMatches.length === 0 ? (
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                No similar existing complaints detected yet across recent campus summaries.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <p className="font-semibold">
                    {duplicateMatches.length} possible duplicate report
                    {duplicateMatches.length === 1 ? '' : 's'} found
                  </p>
                  <p className="mt-1 leading-relaxed">
                    You may still submit this complaint if it is a separate or ongoing issue. This match list will be attached for administrator review.
                  </p>
                </div>

                <ul className="space-y-2">
                  {duplicateMatches.map((match) => {
                    const isUpvoted = match.docId ? upvotedDocIds.has(match.docId) : false;
                    const isBusy = match.docId ? upvotingDocId === match.docId : false;
                    const canUpvote = Boolean(match.docId) && match.status !== 'Resolved';

                    return (
                      <li
                        key={match.complaintId}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-2"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-indigo-700">
                              {match.complaintId}
                            </span>
                            <span className="font-mono font-semibold text-amber-700 tabular-nums">
                              {match.similarity}% similar
                            </span>
                          </div>
                          <p className="mt-1 font-medium text-slate-800 line-clamp-1">
                            {match.title}
                          </p>
                          <p className="mt-0.5 text-slate-500">
                            {match.location} · Status: {match.status}
                          </p>
                        </div>

                        {canUpvote ? (
                          <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
                            <span className="text-[11px] text-slate-600 tabular-nums">
                              {match.upvoteCount ?? 0} Me Too vote{(match.upvoteCount ?? 0) === 1 ? '' : 's'}
                            </span>
                            {isUpvoted ? (
                              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Upvoted! (+5 priority)
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleUpvoteDuplicate(match)}
                                className="inline-flex items-center gap-1 rounded-md bg-indigo-700 hover:bg-indigo-800 px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-60"
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <ThumbsUp className="h-3 w-3" aria-hidden="true" />
                                )}
                                Me Too — Upvote
                              </button>
                            )}
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </aside>
      </div>
    </DashboardLayout>
  );
}
