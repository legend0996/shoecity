"use client";
import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import 'leaflet/dist/leaflet.css';
const DynamicMap = dynamic(() => import('./MapPickerInner'), { ssr: false });
export function MapPicker({ onLocationChange }: { onLocationChange: (x: any) => void }) {
  const [position, setPosition] = useState<[number, number]>([-1.286389, 36.817223]);
  useEffect(() => { if (!navigator.geolocation) return; navigator.geolocation.getCurrentPosition(async (pos) => { const p: [number, number] = [pos.coords.latitude, pos.coords.longitude]; setPosition(p); await reverseGeocode(p[0], p[1]); }); }, []);
  async function reverseGeocode(lat: number, lng: number) { try { const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`); const d = await r.json(); onLocationChange({ latitude: lat, longitude: lng, county: d.address?.county || d.address?.state || '', city: d.address?.city || d.address?.town || d.address?.village || '', areaName: d.address?.suburb || d.address?.road || '', formattedAddress: d.display_name || '' }); } catch { onLocationChange({ latitude: lat, longitude: lng }); } }
  return <div className="space-y-3"><DynamicMap center={position} onSelect={async (lat: number, lng: number) => { setPosition([lat, lng]); await reverseGeocode(lat, lng); }} /><p className="text-sm text-stone-500">Allow location access or drag the marker.</p></div>;
}
