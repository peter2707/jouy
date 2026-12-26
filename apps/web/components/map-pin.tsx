'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import { CAMBODIA_BOUNDS } from '@jouy/shared';
import type { Map, Marker, StyleSpecification } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { useText } from './choices-provider';

export interface Point {
  latitude: number;
  longitude: number;
}

// OpenFreeMap: free, with no account or key. The map data is from OpenStreetMap.
const STYLE = 'https://tiles.openfreemap.org/styles/bright';
const PHNOM_PENH: [number, number] = [104.92, 11.56];
const { west, south, east, north } = CAMBODIA_BOUNDS;

/**
 * A map with one pin, drawn only when it is about to be seen. On a slow or data-saving connection
 * it waits for a tap, because the map is the heaviest thing on the site.
 */
export function MapPin(props: MapPinProps) {
  const { t } = useText();
  const place = useRef<HTMLDivElement>(null);
  const [wanted, setWanted] = useState(false);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (wanted || !place.current) {
      return;
    }
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          seen.disconnect();
          if (isSlowConnection()) {
            setAsking(true);
          } else {
            setWanted(true);
          }
        }
      },
      { rootMargin: '300px' },
    );
    seen.observe(place.current);
    return () => seen.disconnect();
  }, [wanted]);

  if (wanted) {
    return <DrawnMap {...props} />;
  }
  return (
    <div ref={place} className="map map-waiting">
      {asking && (
        <button type="button" onClick={() => setWanted(true)}>
          {t('Show the map')}
        </button>
      )}
    </div>
  );
}

interface MapPinProps {
  point?: Point;
  /** Moves the map to the pin at this zoom, for a place the person didn't pick by eye. */
  zoom?: number;
  onPick: (point: Point) => void;
}

/** Tap to place the pin, or drag it. With a keyboard: arrows move, Enter places. */
function DrawnMap({ point, zoom, onPick }: MapPinProps) {
  const { t } = useText();
  const box = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState<{ map: Map; pin: Marker }>();
  const [failed, setFailed] = useState(false);
  const latest = useRef({ point, onPick });
  useEffect(() => {
    latest.current = { point, onPick };
  }, [point, onPick]);

  useEffect(() => {
    let map: Map | undefined;
    let current = true;
    const draw = async () => {
      // Loaded only here, because the map library is large and most pages don't need it.
      const [maplibre, style] = await Promise.all([import('maplibre-gl'), lightStyle()]);
      if (!current || !box.current) {
        return;
      }
      // The library can't find its own worker file once Next.js has bundled it.
      maplibre.setWorkerUrl(
        new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).href,
      );
      const saved = latest.current.point;
      map = new maplibre.Map({
        container: box.current,
        style,
        // Fewer dots to draw on a phone with little memory, and nothing that only looks nice.
        pixelRatio: hasLittleMemory() ? 1 : Math.min(window.devicePixelRatio, 2),
        fadeDuration: 0,
        pitchWithRotate: false,
        dragRotate: false,
        maxTileCacheSize: 30,
        center: saved ? [saved.longitude, saved.latitude] : PHNOM_PENH,
        zoom: saved ? 14 : 11,
        maxBounds: [
          [west - 1, south - 1],
          [east + 1, north + 1],
        ],
        // The map's own words, which are English otherwise.
        locale: {
          'CooperativeGesturesHandler.MobileHelpText': t('Use two fingers to move the map'),
          'NavigationControl.ZoomIn': t('Zoom in'),
          'NavigationControl.ZoomOut': t('Zoom out'),
          'Map.Title': t('Map'),
        },
        // One finger scrolls the page past the map, and two fingers move the map.
        cooperativeGestures: window.matchMedia('(pointer: coarse)').matches,
      });
      map.on('error', (event) => {
        console.error('Map problem', event.error);
        // One missing square is fine. Without its style, there is no map at all.
        if (current && !('sourceId' in event) && !map?.isStyleLoaded()) {
          setFailed(true);
        }
      });
      map.addControl(new maplibre.NavigationControl({ showCompass: false }));
      const pin = new maplibre.Marker({ color: '#0b6b4b', draggable: true });
      const send = ({ lat, lng }: { lat: number; lng: number }) =>
        latest.current.onPick({ latitude: lat, longitude: lng });
      pin.on('dragend', () => send(pin.getLngLat()));
      map.on('click', (event) => send(event.lngLat));
      map.getCanvas().addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && map) {
          event.preventDefault(); // not the form's Enter
          send(map.getCenter());
        }
      });
      setDrawn({ map, pin });
    };
    draw().catch((error: unknown) => {
      console.error('Could not draw the map', error);
      if (current) {
        setFailed(true);
      }
    });
    return () => {
      current = false;
      map?.remove();
    };
  }, [t]);

  useEffect(() => {
    if (!drawn || !point) {
      return;
    }
    const { map, pin } = drawn;
    const place: [number, number] = [point.longitude, point.latitude];
    pin.setLngLat(place).addTo(map);
    if (zoom) {
      map.jumpTo({ center: place, zoom });
    } else if (!map.getBounds().contains(place)) {
      map.jumpTo({ center: place, zoom: 15 });
    }
  }, [drawn, point, zoom]);

  if (failed) {
    return (
      <p role="alert" className="problem">
        {t("The map couldn't load. Use the button below instead.")}
      </p>
    );
  }
  return <div ref={box} className="map" />;
}

/** Without shop pictures, buildings and shading: less to download and draw, and easier to read. */
async function lightStyle(): Promise<StyleSpecification> {
  const response = await fetch(STYLE);
  if (!response.ok) {
    throw new Error(`The map style returned ${response.status}`);
  }
  const style = (await response.json()) as StyleSpecification;
  const { ne2_shaded: _shading, ...sources } = style.sources;
  return {
    ...style,
    sources,
    layers: style.layers.filter(
      (layer) =>
        !/^(poi|building|highway-shield|road_shield|airport)/.test(layer.id) &&
        !('source' in layer && layer.source === 'ne2_shaded'),
    ),
  };
}

// Only some browsers say these. Without an answer, assume the phone is fine.
type Hints = Navigator & {
  connection?: { saveData?: boolean; effectiveType?: string };
  deviceMemory?: number;
};

function isSlowConnection() {
  const { connection } = navigator as Hints;
  return Boolean(connection?.saveData) || /^(slow-2g|2g|3g)$/.test(connection?.effectiveType ?? '');
}

const hasLittleMemory = () => ((navigator as Hints).deviceMemory ?? 4) <= 2;
