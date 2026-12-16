import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { Loader2, MapPin, RotateCcw, Search } from 'lucide-react';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions';

interface AddressAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onPlaceSelected: (place: {
    address: string;
    latitude: number;
    longitude: number;
  }) => void;
  placeholder?: string;
  errorText?: string;
  label?: string;
}

export const AddressAutocomplete: React.FC<AddressAutocompleteProps> = ({
  value,
  onChange,
  onPlaceSelected,
  placeholder = 'Search street address or intersection...',
  errorText,
  label = 'Location Address',
}) => {
  const inputId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const placesLib = useMapsLibrary('places');
  const [isOpen, setIsOpen] = useState(false);
  const [selectingPlace, setSelectingPlace] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isOpen]);

  const { suggestions, isLoading, error, retry, resetSession } =
    useAutocompleteSuggestions(isOpen ? value : '');

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      setSelectingPlace(true);
      try {
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['formattedAddress', 'location', 'displayName'],
        });

        const formatted =
          place.formattedAddress ||
          suggestion.placePrediction.text.text ||
          value;
        const loc = place.location;
        if (loc) {
          onPlaceSelected({
            address: formatted,
            latitude: loc.lat(),
            longitude: loc.lng(),
          });
        } else {
          onChange(formatted);
        }
        setIsOpen(false);
        resetSession();
      } catch (err) {
        console.error('Failed to fetch place details:', err);
      } finally {
        setSelectingPlace(false);
      }
    },
    [placesLib, value, onPlaceSelected, onChange, resetSession]
  );

  return (
    <div ref={containerRef} className="relative">
      <label
        htmlFor={inputId}
        className="block text-sm font-medium text-slate-800 mb-1.5"
      >
        {label}
      </label>
      <div className="relative">
        <Search
          className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          id={inputId}
          type="text"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && isOpen && suggestions.length > 0) {
              e.stopPropagation();
              setIsOpen(false);
            }
          }}
          placeholder={placeholder}
          aria-invalid={Boolean(errorText)}
          aria-describedby={errorText ? `${inputId}-error` : undefined}
          className={`w-full min-h-[44px] pl-9 pr-9 py-2 text-sm bg-white border rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
            errorText ? 'border-red-500' : 'border-slate-300'
          }`}
        />
        {(isLoading || selectingPlace) && (
          <Loader2
            className="w-4 h-4 text-blue-700 animate-spin absolute right-3 top-1/2 -translate-y-1/2"
            aria-label="Searching addresses"
          />
        )}
      </div>

      {errorText && (
        <p id={`${inputId}-error`} className="mt-1 text-xs text-red-700">
          {errorText}
        </p>
      )}

      {error && isOpen && (
        <div
          role="alert"
          className="mt-1.5 flex items-center justify-between gap-2 px-3 py-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg"
        >
          <span>Address suggestions temporarily unavailable. You can still type an address or tap the map.</span>
          <button
            type="button"
            onClick={retry}
            className="inline-flex items-center gap-1 font-medium text-amber-950 underline shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Retry
          </button>
        </div>
      )}

      {isOpen && suggestions.length > 0 && (
        <ul
          role="listbox"
          aria-label="Suggested addresses"
          className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-56 overflow-y-auto divide-y divide-slate-100"
        >
          {suggestions.map((suggestion) => {
            const pred = suggestion.placePrediction;
            if (!pred) return null;
            return (
              <li key={pred.placeId || pred.text.text}>
                <button
                  type="button"
                  onClick={() => void handleSelectSuggestion(suggestion)}
                  className="w-full min-h-[44px] px-3 py-2.5 text-left text-sm text-slate-800 hover:bg-slate-50 flex items-start gap-2.5 transition-colors cursor-pointer"
                >
                  <MapPin
                    className="w-4 h-4 text-blue-700 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span className="leading-snug">{pred.text.text}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
