import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const MONTEIRO_PB_COORDS = [-7.8897, -37.1208];

export default function MapaMonteiro({ vansAtivas = [], centralCoords = MONTEIRO_PB_COORDS }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: centralCoords,
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;
    markersLayerRef.current = markersLayer;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapInstanceRef.current || !markersLayerRef.current) return;

    markersLayerRef.current.clearLayers();

    if (Array.isArray(vansAtivas) && vansAtivas.length > 0) {
      vansAtivas.forEach((van) => {
        const lat = Number(van.lat ?? van.latitude);
        const lng = Number(van.lng ?? van.longitude);
        if (Number.isNaN(lat) || Number.isNaN(lng)) return;

        const marker = L.circleMarker([lat, lng], {
          radius: 9,
          color: '#1d4ed8',
          weight: 3,
          fillColor: '#2563eb',
          fillOpacity: 0.9,
        });

        marker.bindPopup(`<strong>${van.nome || 'Van Escolar'}</strong><br/>${van.status || 'Em rota'}`);
        marker.addTo(markersLayerRef.current);
      });
    }
  }, [vansAtivas]);

  const temVanAtiva = Array.isArray(vansAtivas) && vansAtivas.length > 0;

  return (
    <section
      style={{
        marginTop: '20px',
        background: '#ffffff',
        borderRadius: '14px',
        border: '1px solid #e2e8f0',
        padding: '16px 20px',
        boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '12px',
        }}
      >
        <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 600, color: '#0f172a' }}>
          Mapa em tempo real — Monteiro, PB
        </h3>
        <span style={{ fontSize: '13px', color: '#64748b' }}>
          {temVanAtiva ? `${vansAtivas.length} ativa(s)` : 'Nenhuma ativa'}
        </span>
      </div>

      <div
        style={{
          position: 'relative',
          height: '260px',
          width: '100%',
          borderRadius: '10px',
          overflow: 'hidden',
          border: '1px solid #e2e8f0',
        }}
      >
        <div ref={mapContainerRef} style={{ height: '100%', width: '100%' }} />

        {!temVanAtiva && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(255, 255, 255, 0.25)',
              zIndex: 400,
            }}
          >
            <span
              style={{
                background: 'rgba(255, 255, 255, 0.92)',
                color: '#2563eb',
                fontWeight: 600,
                fontSize: '14px',
                padding: '6px 14px',
                borderRadius: '8px',
                boxShadow: '0 2px 6px rgba(15, 23, 42, 0.08)',
              }}
            >
              Nenhuma van em rota agora
            </span>
          </div>
        )}
      </div>
    </section>
  );
}