"use client";
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
const icon = new L.Icon({ iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png', shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png', iconSize: [25,41], iconAnchor: [12,41] });
function MarkerEvents({ position, onSelect }: { position: [number, number]; onSelect: (lat: number, lng: number) => void }) {
  useMapEvents({ click(e) { onSelect(e.latlng.lat, e.latlng.lng); } });
  return <Marker draggable position={position} icon={icon} eventHandlers={{ dragend(event) { const next = event.target.getLatLng(); onSelect(next.lat, next.lng); } }} />;
}
export default function MapPickerInner({ center, onSelect }: { center: [number, number]; onSelect: (lat: number, lng: number) => void }) {
  return <div className="overflow-hidden rounded-3xl border border-stone-200"><MapContainer center={center} zoom={12} scrollWheelZoom className="h-[360px] w-full"><TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" /><MarkerEvents position={center} onSelect={onSelect} /></MapContainer></div>;
}
