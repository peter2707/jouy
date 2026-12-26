'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import { CAMBODIA_BOUNDS } from '@jouy/shared';
import type { Map, Marker } from 'maplibre-gl';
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

/** A map with one pin. Tap to place it, or drag it. With a keyboard: arrows move, Enter places. */
export function MapPin({ point, onPick }: { point?: Point; onPick: (point: Point) => void }) {
  const { t } = useText();
  const box = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState<{ map: Map; pin: Marker }>();
  const [failed, setFailed] = useState(false);
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  }, [onPick]);

  useEffect(() => {
    let map: Map | undefined;
    let current = true;
    const draw = async () => {
      // Loaded only here, because the map library is large and most pages don't need it.
      const maplibre = await import('maplibre-gl');
      if (!current || !box.current) {
        return;
      }
      // The library can't find its own worker file once Next.js has bundled it.
      maplibre.setWorkerUrl(
        new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).href,
      );
      map = new maplibre.Map({
        container: box.current,
        style: STYLE,
        center: PHNOM_PENH,
        zoom: 11,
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
        pick.current({ latitude: lat, longitude: lng });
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
    if (!map.getBounds().contains(place) || map.getZoom() < 13) {
      map.jumpTo({ center: place, zoom: Math.max(map.getZoom(), 15) });
    }
  }, [drawn, point]);

  if (failed) {
    return (
      <p role="alert" className="problem">
        {t("The map couldn't load. Use the button above instead.")}
      </p>
    );
  }
  return <div ref={box} className="map" />;
}
