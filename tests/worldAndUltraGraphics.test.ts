import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { installDomShim } from './setupDomShim';

installDomShim();

import {
  BUS_LIVERIES,
  BUS_STOPS,
  CURVED_ROADS,
  HIGHWAY_FACILITIES,
  ROAD_NETWORK,
  ROUTES,
} from '../src/game/constants';
import { isLotClearOfRoadsAndTerminals } from '../src/game/cityEnvironment';
import { BUS_SHOP_SPECS, GRAPHICS_PRESET_CONFIGS } from '../src/game/gameStore';
import {
  CommercialShopKind,
  TamilHouseVariant,
  createCommercialShopfront,
  createDravidianTemple,
  createEVChargingStation,
  createParkedVehicleProp,
  createRoadsideShrine,
  createTamilHouse,
  createWelcomeArch,
} from '../src/game/proceduralModels';
import {
  createAsphaltTextures,
  createTempleGopuramTexture,
  createTempleWallTexture,
  createWelcomeArchTexture,
} from '../src/game/textures';

test('Ultra Graphics presets scale renderScale, shadowQuality, reflectionQuality, and buildingDetail cleanly', () => {
  const low = GRAPHICS_PRESET_CONFIGS.low;
  const med = GRAPHICS_PRESET_CONFIGS.medium;
  const high = GRAPHICS_PRESET_CONFIGS.high;
  const ultra = GRAPHICS_PRESET_CONFIGS.ultra;

  assert.ok(low.renderScale < med.renderScale && med.renderScale < high.renderScale && high.renderScale < ultra.renderScale);
  assert.equal(low.shadowQuality, 'off');
  assert.equal(ultra.shadowQuality, 'high');
  assert.equal(low.reflectionQuality, 'off');
  assert.equal(ultra.reflectionQuality, 'high');
  assert.equal(low.buildingDetail, 'low');
  assert.equal(ultra.buildingDetail, 'high');
  assert.equal(ultra.drawDistance, 'ultra');

  const asphalt = createAsphaltTextures(4);
  assert.ok(asphalt.map && asphalt.bumpMap && asphalt.roughnessMap, 'Asphalt PBR maps include separated bumpMap & puddle roughnessMap');
  assert.notEqual(asphalt.bumpMap, asphalt.roughnessMap, 'Asphalt bumpMap and roughnessMap must be distinct maps');
  asphalt.map.dispose();
  asphalt.bumpMap.dispose();
  asphalt.roughnessMap.dispose();
});

test('Dravidian temples, roadside shrines, Tamil houses, EV stations, welcome arches, and commercial shopfronts build cleanly', () => {
  const gopTex = createTempleGopuramTexture();
  const wallTex = createTempleWallTexture();
  const archTex = createWelcomeArchTexture('கோயம்புத்தூர்', 'COIMBATORE');
  assert.equal(gopTex.colorSpace, THREE.SRGBColorSpace);
  assert.equal(wallTex.colorSpace, THREE.SRGBColorSpace);
  assert.equal(archTex.colorSpace, THREE.SRGBColorSpace);
  gopTex.dispose();
  wallTex.dispose();
  archTex.dispose();

  const grandTemple = createDravidianTemple('மதுரை மீனாட்சி', 'MEENAKSHI AMMAN', 'grand', true);
  const townTemple = createDravidianTemple('ஸ்ரீ விநாயகர்', 'VINAYAGAR TEMPLE', 'town', false);
  assert.ok(grandTemple.children.length > townTemple.children.length, 'Grand festival temple has extra tiers & festival lighting');

  const shrine = createRoadsideShrine('murugan');
  assert.ok(shrine.children.length >= 6, 'Roadside shrine renders sanctum, vimana, lamp & bell');

  const houseVariants: TamilHouseVariant[] = [
    'tiled_village',
    'modern_independent',
    'hill_cottage',
    'apartment',
    'mixed_shop_flat',
  ];
  for (const variant of houseVariants) {
    const h = createTamilHouse(variant, 0x168bff);
    assert.ok(h.children.length >= 4, `TamilHouse variant ${variant} should assemble architectural meshes`);
  }

  const evStation = createEVChargingStation('TANGEDCO EV HUB');
  assert.ok(evStation.children.length >= 6, 'EV station renders canopy, solar top, DC towers & glowing signage');

  const arch = createWelcomeArch('கோயம்புத்தூர்', 'WELCOME TO COIMBATORE', 0x168bff);
  const archBox = new THREE.Box3().setFromObject(arch);
  assert.ok(archBox.max.x - archBox.min.x > 23.6, 'Welcome arch clear width exceeds 20m roadway');
  assert.ok(archBox.max.y > 8.0, 'Welcome arch overhead clearance stays safely above 4.2m buses');

  const newShopKinds: CommercialShopKind[] = [
    'tea_kadai',
    'mobile_shop',
    'auto_spares',
    'showroom',
    'bank_atm',
    'clinic',
  ];
  for (const kind of newShopKinds) {
    const shop = createCommercialShopfront(kind, 'தமிழ்நாடு வணிகம்', `TEST ${kind.toUpperCase()}`, 0x168bff);
    assert.ok(shop.children.length >= 10, `Commercial shopfront ${kind} builds enclosure, awning, signage, and category props`);
  }

  const scooter = createParkedVehicleProp('scooter', 0x0ea5e9);
  const car = createParkedVehicleProp('car', 0xe2e8f0);
  assert.ok(scooter.children.length >= 5 && car.children.length >= 7);
});

test('isLotClearOfRoadsAndTerminals blocks road decks, highways, curves, facilities, and all 43 bus stops/terminals', () => {
  // Inner grid vertical road center (-14400, -5000) must be blocked; off-road lot (-14368, -5000) must be clear
  assert.equal(isLotClearOfRoadsAndTerminals(-14400, -5000, 5, 5), false, 'Grid road center must reject building lots');
  assert.equal(
    isLotClearOfRoadsAndTerminals(ROAD_NETWORK.verticalX[1] + 32, -5000, 5, 5),
    true,
    'Off-road urban lot outside sidewalk margin must be valid'
  );

  // Curved ghat midpoint must be blocked
  const curveMid = CURVED_ROADS[0].points[3];
  assert.equal(isLotClearOfRoadsAndTerminals(curveMid.x, curveMid.z, 4, 4), false, 'Curved ghat road must reject building lots');

  // Highway facilities must be blocked
  for (const fac of HIGHWAY_FACILITIES) {
    assert.equal(
      isLotClearOfRoadsAndTerminals(fac.x, fac.z, 4, 4),
      false,
      `Highway facility ${fac.id} must stay clear of buildings`
    );
  }

  // Every one of the 43 bus stops must reject overlapping lots
  for (const stop of BUS_STOPS) {
    assert.equal(
      isLotClearOfRoadsAndTerminals(stop.x, stop.z, 4, 4),
      false,
      `Bus stop ${stop.id} must stay clear of buildings`
    );
  }
});

test('Game preservation invariants: 12 playable buses, 43 stops, 28 routes, zero playable School Bus', () => {
  assert.equal(BUS_LIVERIES.length, 12, 'Must preserve all 12 playable buses');
  assert.equal(BUS_SHOP_SPECS.length, 12, 'Must preserve all 12 bus shop specs');
  assert.equal(BUS_STOPS.length, 43, 'Must preserve all 43 bus stops');
  assert.equal(ROUTES.length, 28, 'Must preserve all 28 routes');

  for (const bus of BUS_LIVERIES) {
    assert.equal(bus.id.toLowerCase().includes('school'), false, `Playable bus ${bus.id} must never be a School Bus`);
    assert.equal(bus.name.toLowerCase().includes('school'), false, `Playable bus name ${bus.name} must never be a School Bus`);
  }
});
