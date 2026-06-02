/**
 * MapsView - Interactive map display with Leaflet
 *
 * @showcase This component is in _showcase/ for reference.
 * @requires npm install leaflet react-leaflet @types/leaflet --legacy-peer-deps
 * @usage Copy to components/, install deps, import in App.tsx
 *
 * Features:
 * - Interactive map with markers and popups
 * - Route polylines and location circles
 * - Map style switching (streets/satellite/terrain)
 * - Location list with filtering and selection
 */
import React, { useState } from 'react';
import { Card, CardBody, Button, Chip, Tooltip, ScrollShadow } from '@heroui/react';
import { MapContainer, TileLayer, Marker, Popup, Circle, Polyline } from 'react-leaflet';
import { Icon, LatLngExpression } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  MapPin,
  Navigation,
  Layers,
  ZoomIn,
  ZoomOut,
  Locate,
  Filter,
  Search,
  Building2,
  Warehouse,
  Truck,
  Users,
  AlertTriangle,
  CheckCircle2,
  Clock
} from 'lucide-react';

const defaultIcon = new Icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

interface Location {
  id: string;
  name: string;
  type: 'headquarters' | 'warehouse' | 'delivery' | 'customer';
  position: LatLngExpression;
  status: 'active' | 'warning' | 'inactive';
  details: {
    address: string;
    capacity?: number;
    utilization?: number;
    lastActivity?: string;
  };
}

const SAMPLE_LOCATIONS: Location[] = [
  {
    id: '1',
    name: 'San Francisco HQ',
    type: 'headquarters',
    position: [37.7749, -122.4194],
    status: 'active',
    details: {
      address: '123 Market St, San Francisco, CA',
      capacity: 500,
      utilization: 78,
      lastActivity: '2 min ago'
    }
  },
  {
    id: '2',
    name: 'Oakland Warehouse',
    type: 'warehouse',
    position: [37.8044, -122.2712],
    status: 'active',
    details: {
      address: '456 Industrial Blvd, Oakland, CA',
      capacity: 10000,
      utilization: 65,
      lastActivity: '5 min ago'
    }
  },
  {
    id: '3',
    name: 'Berkeley Distribution',
    type: 'warehouse',
    position: [37.8716, -122.2727],
    status: 'warning',
    details: {
      address: '789 University Ave, Berkeley, CA',
      capacity: 5000,
      utilization: 92,
      lastActivity: '1 hour ago'
    }
  },
  {
    id: '4',
    name: 'Palo Alto Office',
    type: 'headquarters',
    position: [37.4419, -122.1430],
    status: 'active',
    details: {
      address: '321 University Ave, Palo Alto, CA',
      capacity: 200,
      utilization: 45,
      lastActivity: '10 min ago'
    }
  },
  {
    id: '5',
    name: 'San Jose Fulfillment',
    type: 'warehouse',
    position: [37.3382, -121.8863],
    status: 'active',
    details: {
      address: '555 Technology Dr, San Jose, CA',
      capacity: 15000,
      utilization: 58,
      lastActivity: '3 min ago'
    }
  },
  {
    id: '6',
    name: 'Fremont Delivery Hub',
    type: 'delivery',
    position: [37.5485, -121.9886],
    status: 'active',
    details: {
      address: '100 Delivery Lane, Fremont, CA',
      lastActivity: '1 min ago'
    }
  }
];

const DELIVERY_ROUTES: LatLngExpression[][] = [
  [[37.8044, -122.2712], [37.5485, -121.9886], [37.3382, -121.8863]],
  [[37.7749, -122.4194], [37.4419, -122.1430]]
];

const getTypeIcon = (type: Location['type']) => {
  switch (type) {
    case 'headquarters': return <Building2 className="w-4 h-4" />;
    case 'warehouse': return <Warehouse className="w-4 h-4" />;
    case 'delivery': return <Truck className="w-4 h-4" />;
    case 'customer': return <Users className="w-4 h-4" />;
  }
};

const getStatusColor = (status: Location['status']) => {
  switch (status) {
    case 'active': return 'success';
    case 'warning': return 'warning';
    case 'inactive': return 'default';
  }
};

const getStatusIcon = (status: Location['status']) => {
  switch (status) {
    case 'active': return <CheckCircle2 className="w-3 h-3" />;
    case 'warning': return <AlertTriangle className="w-3 h-3" />;
    case 'inactive': return <Clock className="w-3 h-3" />;
  }
};

interface MapsViewProps {
  onLocationSelect?: (location: Location) => void;
}

export const MapsView: React.FC<MapsViewProps> = ({ onLocationSelect }) => {
  const [selectedLocation, setSelectedLocation] = useState<Location | null>(null);
  const [mapStyle, setMapStyle] = useState<'streets' | 'satellite' | 'terrain'>('streets');
  const [showRoutes, setShowRoutes] = useState(true);
  const [filterType, setFilterType] = useState<Location['type'] | 'all'>('all');

  const filteredLocations = filterType === 'all'
    ? SAMPLE_LOCATIONS
    : SAMPLE_LOCATIONS.filter(l => l.type === filterType);

  const handleLocationClick = (location: Location) => {
    setSelectedLocation(location);
    onLocationSelect?.(location);
  };

  const getTileUrl = () => {
    switch (mapStyle) {
      case 'satellite':
        return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
      case 'terrain':
        return 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png';
      default:
        return 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    }
  };

  return (
    <>
      <Card className="shadow-md border border-default-200">
        <CardBody className="p-0">
          <div className="px-4 py-3 border-b border-default-200 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <MapPin className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold text-default-900">Location Map</h3>
                <p className="text-xs text-default-500">
                  {filteredLocations.length} locations • {DELIVERY_ROUTES.length} active routes
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Tooltip content="Search locations">
                <Button isIconOnly size="sm" variant="light">
                  <Search className="w-4 h-4" />
                </Button>
              </Tooltip>
              <Tooltip content="Filter">
                <Button isIconOnly size="sm" variant="light">
                  <Filter className="w-4 h-4" />
                </Button>
              </Tooltip>
              <Tooltip content="My location">
                <Button isIconOnly size="sm" variant="light">
                  <Locate className="w-4 h-4" />
                </Button>
              </Tooltip>
            </div>
          </div>

          <div className="flex" style={{ height: '500px' }}>
            <div className="flex-1 relative">
              <MapContainer
                center={[37.6, -122.1]}
                zoom={10}
                style={{ height: '100%', width: '100%' }}
                zoomControl={false}
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url={getTileUrl()}
                />

                {showRoutes && DELIVERY_ROUTES.map((route, idx) => (
                  <Polyline
                    key={idx}
                    positions={route}
                    color="#0070f3"
                    weight={3}
                    opacity={0.7}
                    dashArray="10, 10"
                  />
                ))}

                {filteredLocations.map(location => (
                  <React.Fragment key={location.id}>
                    <Circle
                      center={location.position}
                      radius={location.type === 'warehouse' ? 2000 : 1000}
                      pathOptions={{
                        color: location.status === 'active' ? '#17c964' :
                               location.status === 'warning' ? '#f5a524' : '#71717a',
                        fillOpacity: 0.1,
                        weight: 2
                      }}
                    />
                    <Marker
                      position={location.position}
                      icon={defaultIcon}
                      eventHandlers={{
                        click: () => handleLocationClick(location)
                      }}
                    >
                      <Popup>
                        <div className="min-w-48">
                          <div className="font-semibold">{location.name}</div>
                          <div className="text-xs text-gray-500">{location.details.address}</div>
                          {location.details.utilization && (
                            <div className="mt-2 text-xs">
                              Utilization: {location.details.utilization}%
                            </div>
                          )}
                        </div>
                      </Popup>
                    </Marker>
                  </React.Fragment>
                ))}
              </MapContainer>

              <div className="absolute top-4 left-4 z-[1000] flex flex-col gap-2">
                <Card className="shadow-lg">
                  <CardBody className="p-1">
                    <div className="flex flex-col gap-1">
                      <Tooltip content="Zoom in" placement="right">
                        <Button isIconOnly size="sm" variant="light">
                          <ZoomIn className="w-4 h-4" />
                        </Button>
                      </Tooltip>
                      <Tooltip content="Zoom out" placement="right">
                        <Button isIconOnly size="sm" variant="light">
                          <ZoomOut className="w-4 h-4" />
                        </Button>
                      </Tooltip>
                    </div>
                  </CardBody>
                </Card>
              </div>

              <div className="absolute top-4 right-4 z-[1000]">
                <Card className="shadow-lg">
                  <CardBody className="p-2">
                    <div className="flex gap-1">
                      {(['streets', 'satellite', 'terrain'] as const).map(style => (
                        <Button
                          key={style}
                          size="sm"
                          variant={mapStyle === style ? 'solid' : 'light'}
                          color={mapStyle === style ? 'primary' : 'default'}
                          onPress={() => setMapStyle(style)}
                          className="capitalize"
                        >
                          {style}
                        </Button>
                      ))}
                    </div>
                  </CardBody>
                </Card>
              </div>

              <div className="absolute bottom-4 left-4 z-[1000]">
                <Card className="shadow-lg">
                  <CardBody className="p-3">
                    <div className="text-xs font-semibold mb-2">Legend</div>
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-xs">
                        <div className="w-3 h-3 rounded-full bg-success" />
                        <span>Active</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <div className="w-3 h-3 rounded-full bg-warning" />
                        <span>Warning</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <div className="w-2 h-0.5 bg-primary" style={{ borderStyle: 'dashed' }} />
                        <span>Delivery Route</span>
                      </div>
                    </div>
                  </CardBody>
                </Card>
              </div>
            </div>

            <div className="w-72 border-l border-default-200 flex flex-col">
              <div className="px-3 py-2 border-b border-default-200">
                <div className="flex gap-1 flex-wrap">
                  {(['all', 'headquarters', 'warehouse', 'delivery'] as const).map(type => (
                    <Button
                      key={type}
                      size="sm"
                      variant={filterType === type ? 'solid' : 'flat'}
                      color={filterType === type ? 'primary' : 'default'}
                      onPress={() => setFilterType(type)}
                      className="capitalize text-xs"
                    >
                      {type === 'all' ? 'All' : type.slice(0, 3)}
                    </Button>
                  ))}
                </div>
              </div>

              <ScrollShadow className="flex-1">
                <div className="p-2 space-y-1">
                  {filteredLocations.map(location => (
                    <button
                      key={location.id}
                      onClick={() => handleLocationClick(location)}
                      className={`w-full p-3 rounded-lg text-left transition-all ${
                        selectedLocation?.id === location.id
                          ? 'bg-primary/10 border border-primary/30'
                          : 'hover:bg-default-100 border border-transparent'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <div className={`p-1.5 rounded-lg ${
                          location.type === 'headquarters' ? 'bg-primary/10 text-primary' :
                          location.type === 'warehouse' ? 'bg-secondary/10 text-secondary' :
                          'bg-success/10 text-success'
                        }`}>
                          {getTypeIcon(location.type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-sm text-default-900 truncate">
                            {location.name}
                          </div>
                          <div className="text-xs text-default-500 truncate">
                            {location.details.address}
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <Chip
                              size="sm"
                              color={getStatusColor(location.status)}
                              variant="flat"
                              startContent={getStatusIcon(location.status)}
                              className="h-5"
                            >
                              {location.status}
                            </Chip>
                            {location.details.utilization && (
                              <span className="text-xs text-default-400">
                                {location.details.utilization}% full
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </ScrollShadow>

              <div className="p-3 border-t border-default-200">
                <Button
                  size="sm"
                  variant="flat"
                  className="w-full"
                  startContent={<Navigation className="w-4 h-4" />}
                  onPress={() => setShowRoutes(!showRoutes)}
                >
                  {showRoutes ? 'Hide Routes' : 'Show Routes'}
                </Button>
              </div>
            </div>
          </div>
        </CardBody>
      </Card>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="shadow-sm border border-default-200">
          <CardBody className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Building2 className="w-5 h-5 text-primary" />
              </div>
              <div>
                <div className="text-2xl font-bold text-default-900">2</div>
                <div className="text-xs text-default-500 font-medium">Headquarters</div>
              </div>
            </div>
          </CardBody>
        </Card>

        <Card className="shadow-sm border border-default-200">
          <CardBody className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-secondary/10">
                <Warehouse className="w-5 h-5 text-secondary" />
              </div>
              <div>
                <div className="text-2xl font-bold text-default-900">3</div>
                <div className="text-xs text-default-500 font-medium">Warehouses</div>
              </div>
            </div>
          </CardBody>
        </Card>

        <Card className="shadow-sm border border-default-200">
          <CardBody className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-success/10">
                <Truck className="w-5 h-5 text-success" />
              </div>
              <div>
                <div className="text-2xl font-bold text-default-900">1</div>
                <div className="text-xs text-default-500 font-medium">Delivery Hubs</div>
              </div>
            </div>
          </CardBody>
        </Card>

        <Card className="shadow-sm border border-default-200">
          <CardBody className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-warning/10">
                <AlertTriangle className="w-5 h-5 text-warning" />
              </div>
              <div>
                <div className="text-2xl font-bold text-warning">1</div>
                <div className="text-xs text-default-500 font-medium">Alerts</div>
              </div>
            </div>
          </CardBody>
        </Card>
      </div>
    </>
  );
};

export default MapsView;
