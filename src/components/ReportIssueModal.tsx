import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  Crosshair,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  CivicIssue,
  ISSUE_CATEGORIES,
  ISSUE_SEVERITIES,
  IssueCategory,
  IssueSeverity,
  MUNICIPAL_DEPARTMENTS,
} from '../types/civic';
import {
  compressImageFileToDataUrl,
  requestAiTriage,
  reverseGeocodeCoords,
  uploadIssuePhoto,
} from '../services/civicApi';
import { AppUser, createLocalIssue } from '../services/civicLocalStore';
import { IssueValidationErrors, validateIssueDraft } from '../utils/civicLogic';
import { AddressAutocomplete } from './AddressAutocomplete';
import { CivicMap, DEFAULT_CITY_CENTER } from './CivicMap';

interface ReportIssueModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: AppUser | null;
  onRequireSignIn: () => void;
  onSubmitted: (issueId: string, createdIssue?: CivicIssue) => void;
  initialCategory?: IssueCategory;
  initialDepartment?: string;
}

export const ReportIssueModal: React.FC<ReportIssueModalProps> = ({
  isOpen,
  onClose,
  user,
  onRequireSignIn,
  onSubmitted,
  initialCategory,
  initialDepartment,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<IssueCategory>(initialCategory ?? 'Roads & Potholes');
  const [severity, setSeverity] = useState<IssueSeverity>('Medium');
  const [department, setDepartment] = useState<string>(initialDepartment ?? MUNICIPAL_DEPARTMENTS[0]);
  const [aiSummary, setAiSummary] = useState('');
  const [aiRationale, setAiRationale] = useState('');
  const [address, setAddress] = useState('');
  const [pickedLocation, setPickedLocation] = useState<{
    lat: number;
    lng: number;
  } | null>(DEFAULT_CITY_CENTER);

  const [photoPreviewDataUrl, setPhotoPreviewDataUrl] = useState<string | null>(null);
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const [triageLoading, setTriageLoading] = useState(false);
  const [triageError, setTriageError] = useState<string | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<IssueValidationErrors>({});

  useEffect(() => {
    if (!isOpen) return;
    if (initialCategory) {
      setCategory(initialCategory);
    }
    if (initialDepartment) {
      setDepartment(initialDepartment);
    }
  }, [isOpen, initialCategory, initialDepartment]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const resetForm = useCallback(() => {
    setTitle('');
    setDescription('');
    setCategory('Roads & Potholes');
    setSeverity('Medium');
    setDepartment(MUNICIPAL_DEPARTMENTS[0]);
    setAiSummary('');
    setAiRationale('');
    setAddress('');
    setPickedLocation(DEFAULT_CITY_CENTER);
    setPhotoPreviewDataUrl(null);
    setTriageError(null);
    setGeoError(null);
    setSubmitError(null);
    setFieldErrors({});
  }, []);

  const handleMapPick = useCallback(
    async (coords: { lat: number; lng: number }) => {
      setPickedLocation(coords);
      setFieldErrors((prev) => ({ ...prev, location: undefined }));
      setGeoError(null);
      setGeoLoading(true);
      try {
        const result = await reverseGeocodeCoords(coords.lat, coords.lng);
        setAddress(result.address);
        setFieldErrors((prev) => ({ ...prev, address: undefined }));
      } catch (err) {
        setGeoError(
          err instanceof Error
            ? err.message
            : 'Could not look up street address; please type it manually.'
        );
      } finally {
        setGeoLoading(false);
      }
    },
    []
  );

  const handleUseCurrentGps = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoError('Browser geolocation is unavailable on this device.');
      return;
    }
    setGeoLoading(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void handleMapPick({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => {
        setGeoLoading(false);
        setGeoError('Location permission denied. Search an address or tap the map instead.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, [handleMapPick]);

  const handlePhotoChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      setPhotoProcessing(true);
      setSubmitError(null);
      try {
        const compressed = await compressImageFileToDataUrl(file);
        setPhotoPreviewDataUrl(compressed);
      } catch (err) {
        setSubmitError(
          err instanceof Error ? err.message : 'Unable to process selected image.'
        );
      } finally {
        setPhotoProcessing(false);
        e.target.value = '';
      }
    },
    []
  );

  const handleRunAiTriage = useCallback(async () => {
    setTriageError(null);
    if (
      title.trim().length < 3 &&
      description.trim().length < 8 &&
      !photoPreviewDataUrl
    ) {
      setTriageError(
        'Enter a brief title, description, or attach a photo before running AI triage.'
      );
      return;
    }
    setTriageLoading(true);
    try {
      const suggestion = await requestAiTriage({
        title,
        description,
        address,
        imageDataUrl: photoPreviewDataUrl ?? undefined,
      });
      setCategory(suggestion.category);
      setSeverity(suggestion.severity);
      setDepartment(suggestion.department);
      setAiSummary(suggestion.summary);
      setAiRationale(suggestion.rationale);
    } catch (err) {
      setTriageError(
        err instanceof Error ? err.message : 'AI triage request failed.'
      );
    } finally {
      setTriageLoading(false);
    }
  }, [title, description, address, photoPreviewDataUrl]);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setSubmitError(null);

      if (!user) {
        onRequireSignIn();
        return;
      }

      const validation = validateIssueDraft({
        title,
        description,
        category,
        severity,
        department,
        aiSummary,
        address,
        latitude: pickedLocation?.lat ?? null,
        longitude: pickedLocation?.lng ?? null,
      });

      if (!validation.valid) {
        setFieldErrors(validation.errors);
        return;
      }

      setFieldErrors({});
      setSubmitLoading(true);
      try {
        let uploadedPhotoUrl: string | undefined;
        if (photoPreviewDataUrl) {
          uploadedPhotoUrl = await uploadIssuePhoto(photoPreviewDataUrl);
        }

        const { issue: createdIssue } = createLocalIssue(
          {
            title,
            description,
            category,
            severity,
            department,
            aiSummary: aiSummary.trim() || undefined,
            address,
            latitude: pickedLocation!.lat,
            longitude: pickedLocation!.lng,
            photoUrl: uploadedPhotoUrl,
          },
          user
        );

        resetForm();
        onSubmitted(createdIssue.id, createdIssue);
      } catch (err) {
        setSubmitError(
          err instanceof Error
            ? err.message
            : 'Unable to submit grievance. Please verify your inputs and try again.'
        );
      } finally {
        setSubmitLoading(false);
      }
    },
    [
      user,
      onRequireSignIn,
      title,
      description,
      category,
      severity,
      department,
      aiSummary,
      address,
      pickedLocation,
      photoPreviewDataUrl,
      resetForm,
      onSubmitted,
    ]
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="bg-white w-full md:max-w-3xl max-h-[92vh] md:max-h-[90vh] rounded-t-2xl md:rounded-2xl border border-slate-200 shadow-xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2
              id="report-modal-title"
              className="text-lg font-bold text-slate-900"
            >
              Report a Civic Issue
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pin the location, attach photo evidence, and use AI triage for rapid routing.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          className="flex-1 overflow-y-auto p-5 space-y-6"
        >
          {!user && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-sm text-blue-950">
                <p className="font-semibold">Sign in to publish your report</p>
                <p className="text-xs text-blue-800 mt-0.5">
                  Verified citizen sign-in attaches your grievance to live status tracking.
                </p>
              </div>
              <button
                type="button"
                onClick={onRequireSignIn}
                className="min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign in to Account
              </button>
            </div>
          )}

          {/* Location Picker Section */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[220px]">
                <AddressAutocomplete
                  value={address}
                  onChange={(val) => {
                    setAddress(val);
                    setFieldErrors((prev) => ({ ...prev, address: undefined }));
                  }}
                  onPlaceSelected={({ address: addr, latitude, longitude }) => {
                    setAddress(addr);
                    setPickedLocation({ lat: latitude, lng: longitude });
                    setFieldErrors((prev) => ({
                      ...prev,
                      address: undefined,
                      location: undefined,
                    }));
                  }}
                  errorText={fieldErrors.address}
                />
              </div>

              <button
                type="button"
                onClick={handleUseCurrentGps}
                disabled={geoLoading}
                className="min-h-[44px] px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {geoLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Crosshair className="w-4 h-4 text-blue-700" aria-hidden="true" />
                )}
                <span>Use GPS</span>
              </button>
            </div>

            {geoError && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                {geoError}
              </p>
            )}
            {fieldErrors.location && (
              <p className="text-xs text-red-700">{fieldErrors.location}</p>
            )}

            <div className="h-52 w-full">
              <CivicMap
                issues={[]}
                selectedIssue={null}
                onSelectIssue={() => {}}
                onOpenDetail={() => {}}
                pickerMode
                pickedLocation={pickedLocation}
                onPickLocation={(coords) => void handleMapPick(coords)}
                className="h-52 w-full"
              />
            </div>
            {pickedLocation && (
              <p className="text-xs font-mono tabular-nums text-slate-500">
                Pin coordinates: {pickedLocation.lat.toFixed(5)}, {pickedLocation.lng.toFixed(5)}
              </p>
            )}
          </div>

          {/* Title & Description */}
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="issue-title-input"
                  className="text-sm font-medium text-slate-800"
                >
                  Issue Title
                </label>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {title.length}/{BLUEPRINT_LIMITS.TITLE_MAX}
                </span>
              </div>
              <input
                id="issue-title-input"
                type="text"
                maxLength={BLUEPRINT_LIMITS.TITLE_MAX}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, title: undefined }));
                }}
                placeholder="e.g., Deep pothole at Market St crosswalk"
                aria-invalid={Boolean(fieldErrors.title)}
                className={`w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                  fieldErrors.title ? 'border-red-500' : 'border-slate-300'
                }`}
              />
              {fieldErrors.title && (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.title}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="issue-desc-input"
                  className="text-sm font-medium text-slate-800"
                >
                  Description
                </label>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {description.length}/{BLUEPRINT_LIMITS.DESCRIPTION_MAX}
                </span>
              </div>
              <textarea
                id="issue-desc-input"
                rows={3}
                maxLength={BLUEPRINT_LIMITS.DESCRIPTION_MAX}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, description: undefined }));
                }}
                placeholder="Describe the hazard, landmarks, and impact on pedestrians or traffic..."
                aria-invalid={Boolean(fieldErrors.description)}
                className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                  fieldErrors.description ? 'border-red-500' : 'border-slate-300'
                }`}
              />
              {fieldErrors.description && (
                <p className="mt-1 text-xs text-red-700">
                  {fieldErrors.description}
                </p>
              )}
            </div>
          </div>

          {/* Photo Evidence + AI Triage Trigger */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            <div className="space-y-2">
              <span className="block text-sm font-medium text-slate-800">
                Photo Evidence (Optional)
              </span>

              {photoPreviewDataUrl ? (
                <div className="relative rounded-xl overflow-hidden border border-slate-200 aspect-[4/3] bg-slate-100">
                  <img
                    src={photoPreviewDataUrl}
                    alt="Uploaded civic issue preview"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setPhotoPreviewDataUrl(null)}
                    aria-label="Remove attached photo"
                    className="absolute top-2 right-2 min-h-[36px] min-w-[36px] bg-slate-900/80 text-white rounded-lg flex items-center justify-center hover:bg-slate-900 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center min-h-[120px] px-4 py-4 border border-dashed border-slate-300 rounded-xl bg-slate-50 hover:bg-slate-100/70 transition-colors cursor-pointer text-center">
                  {photoProcessing ? (
                    <Loader2 className="w-5 h-5 text-blue-700 animate-spin mb-1" />
                  ) : (
                    <Camera className="w-5 h-5 text-slate-500 mb-1.5" aria-hidden="true" />
                  )}
                  <span className="text-xs font-medium text-slate-700">
                    {photoProcessing ? 'Processing photo...' : 'Upload JPEG, PNG, or WebP'}
                  </span>
                  <span className="text-[11px] text-slate-500 mt-0.5">
                    Auto-resized for quick field upload
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handlePhotoChange(e)}
                    className="sr-only"
                  />
                </label>
              )}
            </div>

            <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    AI-Assisted Triage
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Auto-classify category, severity, and municipal department from your notes and photo.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleRunAiTriage()}
                disabled={triageLoading}
                className="w-full min-h-[44px] px-3.5 py-2 text-xs font-semibold text-blue-800 bg-white border border-blue-200 rounded-lg hover:bg-blue-50 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                {triageLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{triageLoading ? 'Analyzing report...' : 'Analyze with AI'}</span>
              </button>

              {triageError && (
                <p className="text-xs text-red-700">{triageError}</p>
              )}

              {aiSummary && (
                <div className="text-xs text-slate-700 space-y-1 pt-2 border-t border-slate-200">
                  <p className="font-medium text-slate-900 inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                    AI Triage Applied
                  </p>
                  <p>{aiSummary}</p>
                  {aiRationale && (
                    <p className="text-slate-500">{aiRationale}</p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Category, Severity, Department Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="issue-category-select"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                Category
              </label>
              <select
                id="issue-category-select"
                value={category}
                onChange={(e) => setCategory(e.target.value as IssueCategory)}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
              >
                {ISSUE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="issue-severity-select"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                Severity
              </label>
              <select
                id="issue-severity-select"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as IssueSeverity)}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
              >
                {ISSUE_SEVERITIES.map((sev) => (
                  <option key={sev} value={sev}>
                    {sev}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="issue-department-select"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                Department
              </label>
              <select
                id="issue-department-select"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
              >
                {MUNICIPAL_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
                {!MUNICIPAL_DEPARTMENTS.includes(
                  department as (typeof MUNICIPAL_DEPARTMENTS)[number]
                ) && <option value={department}>{department}</option>}
              </select>
            </div>
          </div>

          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitLoading}
              className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{submitLoading ? 'Submitting...' : 'Submit Grievance'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
