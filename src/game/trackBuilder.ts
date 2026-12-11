import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import type { TrackDefinition, TrackSample } from './types';
import type { ProceduralTextureSet } from './textures';
import type { BuiltTrackData } from './trackMath';

export interface BuiltTrackScene {
  group: THREE.Group;
  wallBodies: CANNON.Body[];
  dispose: () => void;
}

function buildRoadRibbonGeometry(
  samples: TrackSample[],
  halfWidthOffsetStart: number,
  halfWidthOffsetEnd: number,
  yOffset: number,
  uRepeat: number,
  vRepeatPerMeter: number
): THREE.BufferGeometry {
  const n = samples.length;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const dist = i === n ? samples[n - 1].distance + 5 : s.distance;
    const lx = s.pos.x + s.right.x * halfWidthOffsetStart;
    const ly = s.pos.y + yOffset;
    const lz = s.pos.z + s.right.z * halfWidthOffsetStart;

    const rx = s.pos.x + s.right.x * halfWidthOffsetEnd;
    const ry = s.pos.y + yOffset;
    const rz = s.pos.z + s.right.z * halfWidthOffsetEnd;

    positions.push(lx, ly, lz, rx, ry, rz);
    normals.push(s.up.x, s.up.y, s.up.z, s.up.x, s.up.y, s.up.z);
    uvs.push(0, dist * vRepeatPerMeter, uRepeat, dist * vRepeatPerMeter);
  }

  for (let i = 0; i < n; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function buildBarrierWallGeometry(
  samples: TrackSample[],
  lateralOffset: number,
  height: number,
  thickness: number
): THREE.BufferGeometry {
  const n = samples.length;
  const positions: number[] = [];
  const indices: number[] = [];
  const halfT = thickness * 0.5;

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const cx = s.pos.x + s.right.x * lateralOffset;
    const cy = s.pos.y;
    const cz = s.pos.z + s.right.z * lateralOffset;

    const ix = cx - s.right.x * halfT;
    const iz = cz - s.right.z * halfT;
    const ox = cx + s.right.x * halfT;
    const oz = cz + s.right.z * halfT;

    // 4 vertices per ring: inner-bot, inner-top, outer-top, outer-bot
    positions.push(
      ix, cy - 0.1, iz,
      ix, cy + height, iz,
      ox, cy + height, oz,
      ox, cy - 0.1, oz
    );
  }

  for (let i = 0; i < n; i++) {
    const b0 = i * 4;
    const b1 = (i + 1) * 4;
    // Inner face
    indices.push(b0 + 0, b0 + 1, b1 + 0, b0 + 1, b1 + 1, b1 + 0);
    // Top face
    indices.push(b0 + 1, b0 + 2, b1 + 1, b0 + 2, b1 + 2, b1 + 1);
    // Outer face
    indices.push(b0 + 2, b0 + 3, b1 + 2, b0 + 3, b1 + 3, b1 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function minRoadDistanceSq(x: number, z: number, samples: TrackSample[]): { distSq: number; y: number } {
  let best = Infinity;
  let bestY = 0;
  for (let i = 0; i < samples.length; i += 2) {
    const p = samples[i].pos;
    const dx = x - p.x;
    const dz = z - p.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < best) {
      best = d2;
      bestY = p.y;
    }
  }
  return { distSq: best, y: bestY };
}

export function buildTrackScene(
  track: TrackDefinition,
  builtData: BuiltTrackData,
  textures: ProceduralTextureSet,
  physicsWorld: CANNON.World,
  wallMaterial: CANNON.Material
): BuiltTrackScene {
  const group = new THREE.Group();
  const disposables: (THREE.BufferGeometry | THREE.Material)[] = [];
  const wallBodies: CANNON.Body[] = [];

  const samples = builtData.samples;
  const halfW = track.roadWidth * 0.5;

  // 1. Road Surface
  const roadGeo = buildRoadRibbonGeometry(samples, -halfW, halfW, 0.02, 1, 0.065);
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.roadMap,
    roughnessMap: textures.roadRoughnessMap,
    roughness: track.id === 'city_night' ? 0.48 : 0.84,
    metalness: track.id === 'city_night' ? 0.18 : 0.04,
  });
  disposables.push(roadGeo, roadMat);
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // 2. Left & Right Curbs (disjoint Y offset >= 0.03 above road)
  const curbWidth = 1.25;
  const curbGeoL = buildRoadRibbonGeometry(samples, -halfW - curbWidth, -halfW, 0.04, 1, 0.18);
  const curbGeoR = buildRoadRibbonGeometry(samples, halfW, halfW + curbWidth, 0.04, 1, 0.18);
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.curbMap,
    roughness: 0.7,
    metalness: 0.1,
  });
  disposables.push(curbGeoL, curbGeoR, curbMat);
  const curbL = new THREE.Mesh(curbGeoL, curbMat);
  const curbR = new THREE.Mesh(curbGeoR, curbMat);
  curbL.receiveShadow = true;
  curbR.receiveShadow = true;
  group.add(curbL, curbR);

  // 3. Left & Right Barrier Walls + Neon/Reflector Rail
  const wallOffset = halfW + curbWidth + 0.55;
  const wallGeoL = buildBarrierWallGeometry(samples, -wallOffset, 1.1, 0.65);
  const wallGeoR = buildBarrierWallGeometry(samples, wallOffset, 1.1, 0.65);
  const wallMat = new THREE.MeshStandardMaterial({
    color: track.id === 'city_night' ? '#1e293b' : track.id === 'desert_highway' ? '#78350f' : '#334155',
    roughness: 0.65,
    metalness: 0.25,
  });
  disposables.push(wallGeoL, wallGeoR, wallMat);
  const wallL = new THREE.Mesh(wallGeoL, wallMat);
  const wallR = new THREE.Mesh(wallGeoR, wallMat);
  wallL.castShadow = true;
  wallL.receiveShadow = true;
  wallR.castShadow = true;
  wallR.receiveShadow = true;
  group.add(wallL, wallR);

  // Glowing barrier top stripe on City Night / accent strip on others
  const stripGeoL = buildBarrierWallGeometry(samples, -wallOffset, 1.18, 0.18);
  const stripGeoR = buildBarrierWallGeometry(samples, wallOffset, 1.18, 0.18);
  const stripMat = new THREE.MeshStandardMaterial({
    color: track.accentHex,
    emissive: track.accentHex,
    emissiveIntensity: track.id === 'city_night' ? 1.5 : 0.45,
    roughness: 0.3,
  });
  disposables.push(stripGeoL, stripGeoR, stripMat);
  group.add(new THREE.Mesh(stripGeoL, stripMat), new THREE.Mesh(stripGeoR, stripMat));

  // 4. Cannon-es Barrier Collider Segments around track
  const stride = 4;
  for (let i = 0; i < samples.length; i += stride) {
    const s0 = samples[i];
    const s1 = samples[(i + stride) % samples.length];

    for (const side of [-1, 1]) {
      const p0x = s0.pos.x + s0.right.x * wallOffset * side;
      const p0z = s0.pos.z + s0.right.z * wallOffset * side;
      const p1x = s1.pos.x + s1.right.x * wallOffset * side;
      const p1z = s1.pos.z + s1.right.z * wallOffset * side;

      const midX = (p0x + p1x) * 0.5;
      const midY = (s0.pos.y + s1.pos.y) * 0.5 + 1.0;
      const midZ = (p0z + p1z) * 0.5;
      const segLen = Math.hypot(p1x - p0x, p1z - p0z) + 0.6;
      const yaw = Math.atan2(p1x - p0x, p1z - p0z);

      const body = new CANNON.Body({
        mass: 0,
        material: wallMaterial,
        shape: new CANNON.Box(new CANNON.Vec3(0.55, 1.4, segLen * 0.5)),
      });
      body.position.set(midX, midY, midZ);
      body.quaternion.setFromEuler(0, yaw, 0);
      physicsWorld.addBody(body);
      wallBodies.push(body);
    }
  }

  // 5. Surrounding Ground Terrain (extends well beyond track into horizon fog)
  const terrainGeo = new THREE.PlaneGeometry(1400, 1400, 64, 64);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i) + 110;
    const vz = posAttr.getZ(i);
    posAttr.setX(i, vx);
    const { distSq, y: roadY } = minRoadDistanceSq(vx, vz, samples);
    const dist = Math.sqrt(distSq);
    if (dist < halfW + 6) {
      // Keep terrain neatly recessed below road surface so it never clips asphalt
      posAttr.setY(i, roadY - 0.65);
    } else {
      const hillFactor = Math.min(1, (dist - (halfW + 6)) / 65);
      const undulation =
        track.id === 'mountain_pass'
          ? (Math.sin(vx * 0.028) * Math.cos(vz * 0.025) * 22 + 12) * hillFactor
          : track.id === 'desert_highway'
            ? (Math.sin(vx * 0.02 + vz * 0.015) * 6 + 3) * hillFactor
            : -0.5;
      posAttr.setY(i, roadY - 0.65 + undulation);
    }
  }
  terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.groundMap,
    roughness: 0.94,
    metalness: 0.04,
  });
  disposables.push(terrainGeo, terrainMat);
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 6. Start / Finish Line Strip + Overhead Gantry Arch
  const s0 = samples[0];
  const sfStripGeo = new THREE.PlaneGeometry(track.roadWidth, 4.2);
  sfStripGeo.rotateX(-Math.PI / 2);
  const sfStripMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.startFinishMap,
    roughness: 0.55,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  disposables.push(sfStripGeo, sfStripMat);
  const sfStrip = new THREE.Mesh(sfStripGeo, sfStripMat);
  const startYaw = Math.atan2(s0.tangent.x, s0.tangent.z);
  sfStrip.position.set(s0.pos.x, s0.pos.y + 0.045, s0.pos.z);
  sfStrip.rotation.y = startYaw;
  group.add(sfStrip);

  const gantryGroup = new THREE.Group();
  gantryGroup.position.set(s0.pos.x, s0.pos.y, s0.pos.z);
  gantryGroup.rotation.y = startYaw;

  const pillarGeo = new THREE.BoxGeometry(0.9, 8.2, 0.9);
  const pillarMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.7 });
  const beamGeo = new THREE.BoxGeometry(track.roadWidth + 4.4, 1.7, 1.1);
  const bannerMat = new THREE.MeshStandardMaterial({
    color: track.accentHex,
    emissive: track.accentHex,
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });
  disposables.push(pillarGeo, pillarMat, beamGeo, bannerMat);

  const pL = new THREE.Mesh(pillarGeo, pillarMat);
  pL.position.set(-halfW - 1.8, 4.1, 0);
  pL.castShadow = true;
  const pR = new THREE.Mesh(pillarGeo, pillarMat);
  pR.position.set(halfW + 1.8, 4.1, 0);
  pR.castShadow = true;
  const beam = new THREE.Mesh(beamGeo, pillarMat);
  beam.position.set(0, 7.6, 0);
  beam.castShadow = true;
  const neonSign = new THREE.Mesh(new THREE.BoxGeometry(track.roadWidth + 2, 0.45, 1.16), bannerMat);
  disposables.push(neonSign.geometry);
  neonSign.position.set(0, 7.6, 0);
  gantryGroup.add(pL, pR, beam, neonSign);
  group.add(gantryGroup);

  // 7. Checkpoint Arches at 25%, 50%, 75%
  const cpMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    emissive: track.accentHex,
    emissiveIntensity: 0.85,
    roughness: 0.35,
  });
  const cpPostGeo = new THREE.BoxGeometry(0.45, 5.2, 0.45);
  disposables.push(cpMat, cpPostGeo);
  for (const frac of [0.25, 0.5, 0.75]) {
    const idx = Math.floor(frac * samples.length);
    const s = samples[idx];
    const cpG = new THREE.Group();
    cpG.position.set(s.pos.x, s.pos.y, s.pos.z);
    cpG.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
    const lPost = new THREE.Mesh(cpPostGeo, cpMat);
    lPost.position.set(-halfW - 1.3, 2.6, 0);
    const rPost = new THREE.Mesh(cpPostGeo, cpMat);
    rPost.position.set(halfW + 1.3, 2.6, 0);
    cpG.add(lPost, rPost);
    group.add(cpG);
  }

  // 8. Instanced Scenery Props tailored per Track Environment
  const dummy = new THREE.Object3D();
  if (track.id === 'city_night') {
    // Neon skyscrapers around track perimeter
    const bGeo = new THREE.BoxGeometry(1, 1, 1);
    const bMat = new THREE.MeshStandardMaterial({
      color: '#111827',
      roughness: 0.45,
      metalness: 0.65,
    });
    const bandGeo = new THREE.BoxGeometry(1.02, 0.08, 1.02);
    const bandMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#06b6d4',
      emissiveIntensity: 1.8,
    });
    disposables.push(bGeo, bMat, bandGeo, bandMat);

    const bCount = 96;
    const buildings = new THREE.InstancedMesh(bGeo, bMat, bCount);
    const bands = new THREE.InstancedMesh(bandGeo, bandMat, bCount);
    const neonPalette = [
      new THREE.Color('#06b6d4'),
      new THREE.Color('#ec4899'),
      new THREE.Color('#f59e0b'),
      new THREE.Color('#3b82f6'),
    ];
    let placed = 0;
    for (let i = 0; i < 420 && placed < bCount; i++) {
      const s = samples[(i * 3) % samples.length];
      const side = i % 2 === 0 ? 1 : -1;
      const distOut = halfW + 14 + ((i * 19) % 38);
      const bx = s.pos.x + s.right.x * distOut * side;
      const bz = s.pos.z + s.right.z * distOut * side;
      if (minRoadDistanceSq(bx, bz, samples).distSq < (halfW + 10) ** 2) continue;

      const w = 10 + (i % 5) * 3.5;
      const h = 24 + ((i * 13) % 52);
      const d = 10 + ((i * 7) % 4) * 3.5;
      dummy.position.set(bx, h * 0.5 - 0.6, bz);
      dummy.scale.set(w, h, d);
      dummy.rotation.set(0, ((i * 37) % 10) * 0.3, 0);
      dummy.updateMatrix();
      buildings.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(bx, h - 2.2, bz);
      dummy.scale.set(w, 1.2, d);
      dummy.updateMatrix();
      bands.setMatrixAt(placed, dummy.matrix);
      bands.setColorAt(placed, neonPalette[placed % neonPalette.length]);
      placed++;
    }
    buildings.count = placed;
    bands.count = placed;
    buildings.computeBoundingSphere();
    bands.computeBoundingSphere();
    group.add(buildings, bands);

    // Streetlamps every 12 samples
    const poleGeo = new THREE.CylinderGeometry(0.14, 0.18, 6.2, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.8, roughness: 0.3 });
    const lampGeo = new THREE.BoxGeometry(1.2, 0.18, 0.36);
    const lampMat = new THREE.MeshBasicMaterial({ color: '#67e8f9' });
    disposables.push(poleGeo, poleMat, lampGeo, lampMat);

    const lampIndices: number[] = [];
    for (let i = 6; i < samples.length; i += 10) lampIndices.push(i);
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampIndices.length);
    const lamps = new THREE.InstancedMesh(lampGeo, lampMat, lampIndices.length);

    lampIndices.forEach((sIdx, idx) => {
      const s = samples[sIdx];
      const side = idx % 2 === 0 ? 1 : -1;
      const lx = s.pos.x + s.right.x * (wallOffset + 0.9) * side;
      const lz = s.pos.z + s.right.z * (wallOffset + 0.9) * side;
      const yaw = Math.atan2(s.tangent.x, s.tangent.z);

      dummy.position.set(lx, s.pos.y + 3.0, lz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(
        lx - s.right.x * 0.6 * side,
        s.pos.y + 6.0,
        lz - s.right.z * 0.6 * side
      );
      dummy.updateMatrix();
      lamps.setMatrixAt(idx, dummy.matrix);
    });
    poles.computeBoundingSphere();
    lamps.computeBoundingSphere();
    group.add(poles, lamps);
  } else if (track.id === 'desert_highway') {
    // Sandstone mesas & boulders
    const mesaGeo = new THREE.CylinderGeometry(0.68, 1, 1, 7);
    const mesaMat = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.92, metalness: 0.05 });
    const cactusGeo = new THREE.CapsuleGeometry(0.28, 1.8, 4, 8);
    const cactusMat = new THREE.MeshStandardMaterial({ color: '#3f6212', roughness: 0.85 });
    disposables.push(mesaGeo, mesaMat, cactusGeo, cactusMat);

    const mesaMesh = new THREE.InstancedMesh(mesaGeo, mesaMat, 48);
    const cactusMesh = new THREE.InstancedMesh(cactusGeo, cactusMat, 110);
    const mesaColors = [new THREE.Color('#9a3412'), new THREE.Color('#b45309'), new THREE.Color('#c2410c')];

    let mPlaced = 0;
    let cPlaced = 0;
    for (let i = 0; i < 400; i++) {
      const s = samples[(i * 5) % samples.length];
      const side = i % 2 === 0 ? 1 : -1;
      const distOut = halfW + 16 + ((i * 29) % 65);
      const px = s.pos.x + s.right.x * distOut * side;
      const pz = s.pos.z + s.right.z * distOut * side;
      const near = minRoadDistanceSq(px, pz, samples);
      if (near.distSq < (halfW + 12) ** 2) continue;

      if (i % 4 === 0 && mPlaced < 48 && distOut > halfW + 26) {
        const rad = 10 + (i % 5) * 4;
        const h = 14 + ((i * 11) % 24);
        dummy.position.set(px, near.y + h * 0.42, pz);
        dummy.scale.set(rad, h, rad * 0.85);
        dummy.rotation.set(0, i * 0.4, 0);
        dummy.updateMatrix();
        mesaMesh.setMatrixAt(mPlaced, dummy.matrix);
        mesaMesh.setColorAt(mPlaced, mesaColors[mPlaced % mesaColors.length]);
        mPlaced++;
      } else if (cPlaced < 110) {
        const sc = 0.85 + (i % 4) * 0.25;
        dummy.position.set(px, near.y + 0.9 * sc, pz);
        dummy.scale.set(sc, sc, sc);
        dummy.rotation.set(0, i * 0.7, 0);
        dummy.updateMatrix();
        cactusMesh.setMatrixAt(cPlaced, dummy.matrix);
        cPlaced++;
      }
    }
    mesaMesh.count = mPlaced;
    cactusMesh.count = cPlaced;
    mesaMesh.computeBoundingSphere();
    cactusMesh.computeBoundingSphere();
    group.add(mesaMesh, cactusMesh);
  } else {
    // Mountain Pass: Pine trees & Alpine rocks
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 2.2, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.9 });
    const foliageGeo = new THREE.ConeGeometry(1.75, 5.8, 7);
    const foliageMat = new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.88 });
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.92, metalness: 0.08 });
    disposables.push(trunkGeo, trunkMat, foliageGeo, foliageMat, rockGeo, rockMat);

    const treeCount = 130;
    const rockCount = 56;
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const crowns = new THREE.InstancedMesh(foliageGeo, foliageMat, treeCount);
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    const pineTints = [new THREE.Color('#14532d'), new THREE.Color('#166534'), new THREE.Color('#064e3b')];

    let tPlaced = 0;
    let rPlaced = 0;
    for (let i = 0; i < 450; i++) {
      const s = samples[(i * 3) % samples.length];
      const side = i % 2 === 0 ? 1 : -1;
      const distOut = halfW + 10 + ((i * 23) % 45);
      const px = s.pos.x + s.right.x * distOut * side;
      const pz = s.pos.z + s.right.z * distOut * side;
      const near = minRoadDistanceSq(px, pz, samples);
      if (near.distSq < (halfW + 8) ** 2) continue;

      if (i % 5 === 0 && rPlaced < rockCount) {
        const sc = 2.4 + (i % 5) * 1.4;
        dummy.position.set(px, near.y + sc * 0.3, pz);
        dummy.scale.set(sc * 1.3, sc, sc * 1.1);
        dummy.rotation.set(i * 0.2, i * 0.6, 0);
        dummy.updateMatrix();
        rocks.setMatrixAt(rPlaced, dummy.matrix);
        rPlaced++;
      } else if (tPlaced < treeCount) {
        const sc = 0.85 + (i % 5) * 0.2;
        dummy.position.set(px, near.y + 0.6 * sc, pz);
        dummy.scale.set(sc, sc, sc);
        dummy.rotation.set(0, i * 0.5, 0);
        dummy.updateMatrix();
        trunks.setMatrixAt(tPlaced, dummy.matrix);

        dummy.position.set(px, near.y + 4.1 * sc, pz);
        dummy.updateMatrix();
        crowns.setMatrixAt(tPlaced, dummy.matrix);
        crowns.setColorAt(tPlaced, pineTints[tPlaced % pineTints.length]);
        tPlaced++;
      }
    }
    trunks.count = tPlaced;
    crowns.count = tPlaced;
    rocks.count = rPlaced;
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    rocks.computeBoundingSphere();
    group.add(trunks, crowns, rocks);
  }

  return {
    group,
    wallBodies,
    dispose: () => {
      for (const b of wallBodies) {
        physicsWorld.removeBody(b);
      }
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
