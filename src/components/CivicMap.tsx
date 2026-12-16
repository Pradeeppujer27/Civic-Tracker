import React, { useCallback, useEffect, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  MapMouseEvent,
  Pin,
  useApiIsLoaded,
  useApiLoadingStatus,
  APILoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import { MapPin, Navigation } from 'lucide-react';
import { CivicIssue } from '../types/civic';
import { getSeverityMeta, getStatusMeta } from './StatusMeta';

export const DEFAULT_CITY_CENTER = { lat: 37.7765, lng: -122.4194 };

interface MarkerItemProps {
  issue: CivicIssue;
  isSelected: boolean;
  onSelect: (issue: CivicIssue | null) => void;
  onOpenDetail: (issue: CivicIssue) => void;
}

const IssuePinMarker: React.FC<MarkerItemProps> = ({
  issue,
  isSelected,
  onSelect,
  onOpenDetail,
}) => {
  const [markerEl, setMarkerEl] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);

  const refCallback = useCallback(
    (m: google.maps.marker.AdvancedMarkerElement | null) => {
      setMarkerEl(m);
    },
    []
  );

  const severityMeta = getSeverityMeta(issue.severity);
  const statusMeta = getStatusMeta(issue.status);
  const isResolved = issue.status === 'Resolved' || issue.status === 'Closed';
  const pinColor = isResolved ? statusMeta.pinBg : severityMeta.pinColor;

  return (
    <>
      <AdvancedMarker
        ref={refCallback}
        position={{ lat: issue.latitude, lng: issue.longitude }}
        title={issue.title}
        zIndex={isSelected ? 50 : 10}
        onClick={() => onSelect(issue)}
      >
        <Pin
          background={pinColor}
          borderColor={isSelected ? '#0F172A' : '#FFFFFF'}
          glyphColor="#FFFFFF"
          scale={isSelected ? 1.25 : 1.0}
        />
      </AdvancedMarker>

      {isSelected && markerEl && (
        <InfoWindow
          anchor={markerEl}
          maxWidth={260}
          onCloseClick={() => onSelect(null)}
        >
          <div className="p-1 space-y-1.5 text-slate-900">
            <p className="text-xs font-medium text-slate-500">
              {issue.category} · {issue.status}
            </p>
            <h4 className="text-sm font-semibold leading-snug text-slate-900">
              {issue.title}
            </h4>
            <p className="text-xs text-slate-600 line-clamp-2">{issue.address}</p>
            <div className="pt-1 flex items-center justify-between gap-3">
              <span className="text-xs font-mono tabular-nums text-slate-600">
                {issue.upvoteCount} upvotes
              </span>
              <button
                type="button"
                onClick={() => onOpenDetail(issue)}
                className="text-xs font-semibold text-blue-700 hover:text-blue-900 underline cursor-pointer"
              >
                View Timeline
              </button>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

function MapCameraSync({
  focusCoords,
}: {
  focusCoords: { lat: number; lng: number } | null;
}) {
  const map = useMap();
  useEffect(() => {
    if (map && focusCoords) {
      map.panTo(focusCoords);
      const currentZoom = map.getZoom();
      if (typeof currentZoom === 'number' && currentZoom < 14) {
        map.setZoom(15);
      }
    }
  }, [map, focusCoords]);
  return null;
}

interface CivicMapProps {
  issues: CivicIssue[];
  selectedIssue: CivicIssue | null;
  onSelectIssue: (issue: CivicIssue | null) => void;
  onOpenDetail: (issue: CivicIssue) => void;
  pickerMode?: boolean;
  pickedLocation?: { lat: number; lng: number } | null;
  onPickLocation?: (coords: { lat: number; lng: number }) => void;
  focusCoords?: { lat: number; lng: number } | null;
  className?: string;
}

export const CivicMap: React.FC<CivicMapProps> = ({
  issues,
  selectedIssue,
  onSelectIssue,
  onOpenDetail,
  pickerMode = false,
  pickedLocation = null,
  onPickLocation,
  focusCoords = null,
  className = 'h-full w-full min-h-[360px]',
}) => {
  const isLoaded = useApiIsLoaded();
  const status = useApiLoadingStatus();

  const handleMapClick = useCallback(
    (ev: MapMouseEvent) => {
      if (!pickerMode || !onPickLocation || !ev.detail.latLng) return;
      onPickLocation({
        lat: ev.detail.latLng.lat,
        lng: ev.detail.latLng.lng,
      });
    },
    [pickerMode, onPickLocation]
  );

  if (
    status === APILoadingStatus.FAILED ||
    status === APILoadingStatus.AUTH_FAILURE
  ) {
    return (
      <div
        className={`${className} bg-slate-100 border border-slate-200 rounded-xl flex flex-col items-center justify-center p-6 text-center`}
      >
        <MapPin className="w-7 h-7 text-slate-500 mb-2" aria-hidden="true" />
        <p className="text-sm font-medium text-slate-800">
          Interactive map is temporarily unavailable
        </p>
        <p className="text-xs text-slate-500 mt-1 max-w-xs">
          You can continue browsing reports in the feed or entering street addresses directly.
        </p>
      </div>
    );
  }

  const initialCenter =
    pickedLocation ||
    focusCoords ||
    (selectedIssue
      ? { lat: selectedIssue.latitude, lng: selectedIssue.longitude }
      : DEFAULT_CITY_CENTER);

  return (
    <div className={`${className} relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100`}>
      {!isLoaded && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-100 text-xs text-slate-600">
          Loading neighborhood map...
        </div>
      )}

      {pickerMode && (
        <div className="absolute top-3 left-3 z-10 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-800 flex items-center gap-1.5 shadow-sm pointer-events-none">
          <Navigation className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
          Tap anywhere on the map to place pin
        </div>
      )}

      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={initialCenter}
        defaultZoom={pickerMode ? 15 : 13}
        gestureHandling="greedy"
        disableDefaultUI={false}
        mapTypeControl={false}
        streetViewControl={false}
        fullscreenControl={false}
        onClick={handleMapClick}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        <MapCameraSync focusCoords={focusCoords || pickedLocation} />

        {!pickerMode &&
          issues.map((issue) => (
            <IssuePinMarker
              key={issue.id}
              issue={issue}
              isSelected={selectedIssue?.id === issue.id}
              onSelect={onSelectIssue}
              onOpenDetail={onOpenDetail}
            />
          ))}

        {pickerMode && pickedLocation && (
          <AdvancedMarker
            position={pickedLocation}
            title="Selected grievance location"
          >
            <Pin
              background="#1D4ED8"
              borderColor="#0F172A"
              glyphColor="#FFFFFF"
              scale={1.2}
            />
          </AdvancedMarker>
        )}
      </GoogleMap>
    </div>
  );
};
