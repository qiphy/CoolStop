import { useEffect, useRef, useState } from "react";
import {
  AttributionControl,
  Map as MapLibreMapConstructor,
  Marker,
  NavigationControl,
  type GeoJSONSource,
  type Map as MapLibreMap,
} from "maplibre-gl";
import type { FeatureCollection, Point } from "geojson";

const ELMINA_CENTER: [number, number] = [101.517298, 3.180368];
const MAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";
const STOPS_SOURCE = "coolstop-stops";
const LOCATION_SOURCE = "coolstop-user-location";

type Stop = {
  id: string;
  name: string;
  facility_type: "cooling_shelter" | "pickup_dropoff";
  latitude: number;
  longitude: number;
};
type Location = { latitude: number; longitude: number };
type StopProperties = { id: string; name: string; selected: boolean };
type LocationProperties = { label: string };

function stopsGeoJson(
  stops: Stop[],
  selectedId: string | undefined,
): FeatureCollection<Point, StopProperties> {
  return {
    type: "FeatureCollection",
    features: stops.map((stop) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [stop.longitude, stop.latitude] },
      properties: { id: stop.id, name: stop.name, selected: stop.id === selectedId },
    })),
  };
}

function locationGeoJson(location: Location): FeatureCollection<Point, LocationProperties> {
  return {
    type: "FeatureCollection",
    features: [{
      type: "Feature",
      geometry: { type: "Point", coordinates: [location.longitude, location.latitude] },
      properties: { label: "Your location" },
    }],
  };
}

function stopMarkerIcon(facilityType: Stop["facility_type"]): string {
  if (facilityType === "cooling_shelter") {
    return `<svg viewBox="0 0 64 64" aria-hidden="true">
      <ellipse cx="32" cy="55" rx="22" ry="5" fill="#302b21" opacity=".18"/>
      <path d="M17 25v23m30-23v23M25 29v23m14-23v23" stroke="#647064" stroke-width="3"/>
      <path d="M8 20 32 7l24 13-24 13z" fill="#ff8a24"/>
      <path d="m8 20 24 13v6L8 26z" fill="#e83d32"/>
      <path d="m32 33 24-13v6L32 39z" fill="#f05236"/>
      <path d="m23 15 18-1 7 4-18 2z" fill="#377b68"/>
      <path d="m27 16 1 5m5-6 1 4m5-5 1 4" stroke="#bce3ce" stroke-width="1"/>
      <path d="M16 49h32" stroke="#485247" stroke-width="2"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 64 64" aria-hidden="true">
    <ellipse cx="32" cy="55" rx="20" ry="5" fill="#302b21" opacity=".18"/>
    <path d="M46 15v36" stroke="#43806e" stroke-width="3"/>
    <path d="m38 11 8-4 9 5-8 5z" fill="#ff8a24"/>
    <path d="m38 11 9 5v8l-9-5z" fill="#e83d32"/>
    <path d="m47 16 8-4v8l-8 4z" fill="#f05236"/>
    <path d="M13 38 29 30l17 9-16 9z" fill="#c18a4d"/>
    <path d="m13 38 17 10v4L13 42z" fill="#896035"/>
    <path d="m30 48 16-9v4l-16 9z" fill="#a8733d"/>
    <path d="M18 42v8m23-9v8" stroke="#647064" stroke-width="2"/>
  </svg>`;
}

function syncSource(map: MapLibreMap, sourceId: string, data: FeatureCollection<Point, StopProperties | LocationProperties>) {
  const source = map.getSource(sourceId) as GeoJSONSource | undefined;
  source?.setData(data);
}

export default function OpenStreetMapPanel({
  infrastructures,
  selected,
  location,
  onSelect,
  selectionVersion = 0,
  selectionMode = false,
  onLocationSelect,
}: {
  infrastructures: Stop[];
  selected?: Stop;
  location: Location;
  onSelect: (id: string) => void;
  selectionVersion?: number;
  selectionMode?: boolean;
  onLocationSelect?: (location: Location) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const stopMarkersRef = useRef(new Map<string, Marker>());
  const onSelectRef = useRef(onSelect);
  const onLocationSelectRef = useRef(onLocationSelect);
  const selectionModeRef = useRef(selectionMode);
  const previousSelectionRef = useRef(selected?.id);
  const previousSelectionVersionRef = useRef(selectionVersion);
  const previousLocationRef = useRef(location);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState("");
  const [is3d, setIs3d] = useState(true);

  onSelectRef.current = onSelect;
  onLocationSelectRef.current = onLocationSelect;
  selectionModeRef.current = selectionMode;

  useEffect(() => {
    if (!containerRef.current) return;
    const map = new MapLibreMapConstructor({
      container: containerRef.current,
      style: MAP_STYLE,
      center: ELMINA_CENTER,
      zoom: 14.5,
      pitch: 55,
      bearing: -18,
      maxPitch: 75,
      attributionControl: false,
      cooperativeGestures: !selectionMode,
    });
    mapRef.current = map;
    map.addControl(new NavigationControl({ visualizePitch: true }), "top-right");
    map.addControl(
      new AttributionControl({
        compact: true,
        customAttribution: "© OpenStreetMap contributors · OpenFreeMap",
      }),
      "bottom-right",
    );

    map.on("load", () => {
      const emptyStops = stopsGeoJson([], undefined);
      map.addSource(STOPS_SOURCE, { type: "geojson", data: emptyStops });
      map.addSource(LOCATION_SOURCE, { type: "geojson", data: locationGeoJson(previousLocationRef.current) });

      const labelLayer = map.getStyle().layers?.find((layer) => layer.type === "symbol")?.id;
      const insertBefore = labelLayer;
      map.addLayer(
        {
          id: "coolstop-stop-glow",
          type: "circle",
          source: STOPS_SOURCE,
          paint: {
            "circle-radius": ["case", ["boolean", ["get", "selected"], false], 17, 13],
            "circle-color": "#f05236",
            "circle-opacity": 0.24,
            "circle-blur": 0.45,
          },
        },
        insertBefore,
      );
      map.addLayer(
        {
          id: "coolstop-stop-points",
          type: "circle",
          source: STOPS_SOURCE,
          paint: {
            "circle-radius": ["case", ["boolean", ["get", "selected"], false], 9, 7],
            "circle-color": "#f05236",
            "circle-stroke-color": "#fffaf1",
            "circle-stroke-width": 2.5,
          },
        },
        insertBefore,
      );
      map.addLayer(
        {
          id: "coolstop-stop-names",
          type: "symbol",
          source: STOPS_SOURCE,
          layout: {
            "text-field": ["get", "name"],
            "text-font": ["Noto Sans Bold"],
            "text-size": 11,
            "text-offset": [0, 1.5],
            "text-anchor": "top",
            "text-allow-overlap": true,
            "text-ignore-placement": true,
          },
          paint: {
            "text-color": "#332d24",
            "text-halo-color": "#fffaf1",
            "text-halo-width": 1.5,
          },
        },
        insertBefore,
      );
      map.addLayer(
        {
          id: "coolstop-location-halo",
          type: "circle",
          source: LOCATION_SOURCE,
          paint: {
            "circle-radius": 12,
            "circle-color": selectionMode ? "#f05236" : "#4386d2",
            "circle-opacity": 0.2,
          },
        },
        insertBefore,
      );
      map.addLayer(
        {
          id: "coolstop-location-point",
          type: "circle",
          source: LOCATION_SOURCE,
          paint: {
            "circle-radius": 5,
            "circle-color": selectionMode ? "#f05236" : "#4386d2",
            "circle-stroke-color": "#ffffff",
            "circle-stroke-width": 2,
          },
        },
        insertBefore,
      );
      map.setLayoutProperty("coolstop-stop-glow", "visibility", is3d ? "none" : "visible");
      map.setLayoutProperty("coolstop-stop-points", "visibility", is3d ? "none" : "visible");

      map.on("click", "coolstop-stop-points", (event) => {
        const id = event.features?.[0]?.properties?.id;
        if (typeof id === "string") onSelectRef.current(id);
      });
      map.on("click", (event) => {
        if (!selectionModeRef.current) return;
        onLocationSelectRef.current?.({
          latitude: event.lngLat.lat,
          longitude: event.lngLat.lng,
        });
      });
      map.on("mouseenter", "coolstop-stop-points", () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "coolstop-stop-points", () => {
        map.getCanvas().style.cursor = "";
      });
      map.setPaintProperty("building-3d", "fill-extrusion-color", "#e7d4b8");
      setMapReady(true);
    });

    map.on("error", (event) => {
      if (!map.isStyleLoaded()) {
        setMapError(event.error.message || "The OpenStreetMap layer could not be loaded.");
      }
    });

    return () => {
      stopMarkersRef.current.forEach((marker) => marker.remove());
      stopMarkersRef.current.clear();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !map.isStyleLoaded()) return;
    syncSource(map, STOPS_SOURCE, stopsGeoJson(infrastructures, selected?.id));
  }, [infrastructures, mapReady, selected?.id]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !map.isStyleLoaded()) return;
    map.setLayoutProperty("coolstop-stop-glow", "visibility", is3d ? "none" : "visible");
    map.setLayoutProperty("coolstop-stop-points", "visibility", is3d ? "none" : "visible");
  }, [is3d, mapReady, selectionMode]);

  useEffect(() => {
    const map = mapRef.current;
    const markers = stopMarkersRef.current;
    if (!mapReady || !map) return;

    if (!is3d || selectionMode) {
      markers.forEach((marker) => marker.remove());
      markers.clear();
      return;
    }

    const activeIds = new Set(infrastructures.map((stop) => stop.id));
    for (const [id, marker] of markers) {
      if (!activeIds.has(id)) {
        marker.remove();
        markers.delete(id);
      }
    }

    for (const stop of infrastructures) {
      let marker = markers.get(stop.id);
      if (marker && marker.getElement().dataset.facilityType !== stop.facility_type) {
        marker.remove();
        markers.delete(stop.id);
        marker = undefined;
      }
      if (!marker) {
        const element = document.createElement("button");
        element.type = "button";
        element.className = "stop-model-marker";
        element.innerHTML = stopMarkerIcon(stop.facility_type);
        element.addEventListener("click", (event) => {
          event.stopPropagation();
          onSelectRef.current(stop.id);
        });
        marker = new Marker({
          element,
          anchor: "bottom",
          pitchAlignment: "viewport",
          rotationAlignment: "viewport",
        }).setLngLat([stop.longitude, stop.latitude]).addTo(map);
        markers.set(stop.id, marker);
      }

      const element = marker.getElement();
      const facilityName = stop.facility_type === "cooling_shelter" ? "cooling shelter" : "pick-up/drop-off stop";
      element.className = `stop-model-marker ${stop.facility_type}${selected?.id === stop.id ? " selected" : ""}`;
      element.dataset.facilityType = stop.facility_type;
      element.setAttribute("aria-label", `Select ${stop.name}, ${facilityName}`);
      element.setAttribute("aria-pressed", String(selected?.id === stop.id));
      element.title = `${stop.name} · ${facilityName}`;
      marker.setLngLat([stop.longitude, stop.latitude]);
    }
  }, [infrastructures, is3d, mapReady, selected?.id, selectionMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !map.isStyleLoaded()) return;
    syncSource(map, LOCATION_SOURCE, locationGeoJson(location));
    const previous = previousLocationRef.current;
    if (previous.latitude !== location.latitude || previous.longitude !== location.longitude) {
      map.flyTo({ center: [location.longitude, location.latitude], zoom: 15.5, pitch: is3d ? 55 : 0 });
    }
    previousLocationRef.current = location;
  }, [location, is3d, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !selected) return;
    if (previousSelectionRef.current === selected.id && previousSelectionVersionRef.current === selectionVersion) return;
    map.flyTo({
      center: [selected.longitude, selected.latitude],
      zoom: Math.max(map.getZoom(), 15),
      pitch: is3d ? 55 : 0,
    });
    previousSelectionRef.current = selected.id;
    previousSelectionVersionRef.current = selectionVersion;
  }, [selected?.id, selectionVersion, is3d, mapReady]);

  const toggle3d = () => {
    const map = mapRef.current;
    if (!map) return;
    const next = !is3d;
    setIs3d(next);
    map.easeTo({ pitch: next ? 55 : 0, duration: 500 });
  };

  const returnToElmina = () => {
    mapRef.current?.flyTo({ center: ELMINA_CENTER, zoom: 14.5, pitch: is3d ? 55 : 0, bearing: -18 });
  };

  const selectMapCenter = () => {
    const center = mapRef.current?.getCenter();
    if (center) onLocationSelectRef.current?.({ latitude: center.lat, longitude: center.lng });
  };

  return (
    <section className={`map-panel${selectionMode ? " location-picker" : ""}`} aria-label={selectionMode ? "Select an infrastructure location on the map" : "Interactive OpenStreetMap centered on Elmina"}>
      <div className="map-topline">
        <div><span className="section-kicker">OPENSTREETMAP · ELMINA, SHAH ALAM</span><h2>{selectionMode ? "Choose infrastructure location" : "Cooling stops around you"}</h2></div>
        {!selectionMode && <span className="map-count"><i /> {infrastructures.length} {infrastructures.length === 1 ? "stop" : "stops"}</span>}
      </div>
      <div className="map-canvas maplibre-canvas">
        <div className="maplibre-target" ref={containerRef} />
        {selectionMode && <div className="map-center-crosshair" aria-hidden="true">⌖</div>}
        <div className="map-place-chip"><span>⌖</span> {selectionMode ? "Pick a location" : "Elmina City"}</div>
        <div className="map-action-stack">
          <button type="button" className="map-action-button" onClick={returnToElmina} aria-label="Recenter map on Elmina" title="Recenter on Elmina">⌖ <span>Elmina</span></button>
          <button type="button" className={`map-action-button map-3d-button ${is3d ? "active" : ""}`} onClick={toggle3d} aria-label={is3d ? "Turn off 3D map mode" : "Turn on 3D map mode"} aria-pressed={is3d} title="Toggle 3D buildings and tilt">{is3d ? "3D" : "2D"}</button>
        </div>
        {selectionMode && <button type="button" className="map-pick-center" onClick={selectMapCenter} disabled={!mapReady}>Use map center</button>}
        {!mapReady && !mapError && <div className="map-loading">Loading OpenStreetMap…</div>}
        {mapError && <div className="map-error" role="status">{mapError} Check your connection and reload the map.</div>}
      </div>
      <div className="map-caption"><span className="map-pin">⌖</span> {selectionMode ? "Pan to your site and click the map, or center the crosshair and use “Use map center”." : "3D shelter and stop models · select one for readings · drag to pan, scroll to zoom"} <span className="osm-credit">© OpenStreetMap contributors</span></div>
    </section>
  );
}
