import * as THREE from 'three';
import type { CarDefinition } from './types';

export interface CarRig {
  root: THREE.Group;
  chassisGroup: THREE.Group; // pitches/rolls on suspension
  wheelSteerPivots: [THREE.Group, THREE.Group]; // FL, FR
  wheels: [THREE.Group, THREE.Group, THREE.Group, THREE.Group]; // FL, FR, RL, RR
  brakeLightMat: THREE.MeshStandardMaterial;
  nitroFlames: [THREE.Mesh, THREE.Mesh];
  bodyPaintMat: THREE.MeshPhysicalMaterial;
  setBodyColor: (hex: string, metalness?: number, roughness?: number) => void;
  setBraking: (braking: boolean) => void;
  setNitroActive: (active: boolean, time: number) => void;
  dispose: () => void;
}

function createLowerHull(style: CarDefinition['bodyStyle']): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  if (style === 'wedge') {
    shape.moveTo(-2.16, 0.14);
    shape.lineTo(2.16, 0.14);
    shape.lineTo(2.22, 0.35);
    shape.lineTo(1.25, 0.56);
    shape.lineTo(-1.85, 0.62);
    shape.lineTo(-2.16, 0.42);
  } else if (style === 'muscle') {
    shape.moveTo(-2.16, 0.16);
    shape.lineTo(2.12, 0.16);
    shape.lineTo(2.18, 0.55);
    shape.lineTo(1.15, 0.65);
    shape.lineTo(-1.85, 0.68);
    shape.lineTo(-2.16, 0.52);
  } else if (style === 'hyper') {
    shape.moveTo(-2.22, 0.13);
    shape.lineTo(2.22, 0.13);
    shape.lineTo(2.28, 0.34);
    shape.lineTo(1.32, 0.54);
    shape.lineTo(-1.9, 0.58);
    shape.lineTo(-2.22, 0.36);
  } else {
    shape.moveTo(-2.14, 0.15);
    shape.lineTo(2.14, 0.15);
    shape.lineTo(2.2, 0.44);
    shape.lineTo(1.18, 0.58);
    shape.lineTo(-1.85, 0.64);
    shape.lineTo(-2.14, 0.46);
  }
  shape.closePath();

  const width = style === 'muscle' ? 1.9 : style === 'hyper' ? 1.94 : 1.84;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.center();
  geo.rotateY(Math.PI / 2);
  const box = new THREE.Box3().setFromBufferAttribute(
    geo.attributes.position as THREE.BufferAttribute
  );
  geo.translate(0, -box.min.y + 0.15, 0);
  geo.computeVertexNormals();
  return geo;
}

function createCabinHull(style: CarDefinition['bodyStyle']): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  if (style === 'wedge' || style === 'hyper') {
    shape.moveTo(-1.05, 0.0);
    shape.lineTo(1.0, 0.0);
    shape.lineTo(0.4, 0.36);
    shape.lineTo(-0.55, 0.36);
  } else {
    shape.moveTo(-1.12, 0.0);
    shape.lineTo(1.05, 0.0);
    shape.lineTo(0.45, 0.4);
    shape.lineTo(-0.62, 0.4);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.32,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  geo.center();
  geo.rotateY(Math.PI / 2);
  const box = new THREE.Box3().setFromBufferAttribute(
    geo.attributes.position as THREE.BufferAttribute
  );
  geo.translate(0, -box.min.y + 0.62, 0.22);
  geo.computeVertexNormals();
  return geo;
}

function createWheelMesh(
  tireMat: THREE.Material,
  rimMat: THREE.Material,
  caliperMat: THREE.Material
): THREE.Group {
  const wg = new THREE.Group();
  const tireGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.28, 18);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wg.add(tire);

  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.29, 12);
  rimGeo.rotateZ(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  wg.add(rim);

  // 5-spoke accent disc
  const spokeGeo = new THREE.BoxGeometry(0.3, 0.38, 0.055);
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(spokeGeo, caliperMat);
    spoke.rotation.x = (i * Math.PI) / 3;
    wg.add(spoke);
  }
  return wg;
}

export function buildCarModel(
  carDef: CarDefinition,
  paintHex: string,
  contactShadowMap?: THREE.Texture,
  options?: { isGhost?: boolean; castShadow?: boolean }
): CarRig {
  const isGhost = Boolean(options?.isGhost);
  const castShadow = options?.castShadow ?? !isGhost;
  const disposables: (THREE.BufferGeometry | THREE.Material)[] = [];

  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const bodyPaintMat = isGhost
    ? new THREE.MeshPhysicalMaterial({
        color: '#22d3ee',
        emissive: '#06b6d4',
        emissiveIntensity: 0.75,
        transparent: true,
        opacity: 0.36,
        roughness: 0.2,
        metalness: 0.1,
        depthWrite: false,
      })
    : new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(paintHex),
        metalness: 0.68,
        roughness: 0.2,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      });

  const carbonMat = isGhost
    ? bodyPaintMat
    : new THREE.MeshStandardMaterial({
        color: '#111827',
        roughness: 0.62,
        metalness: 0.25,
      });

  const glassMat = isGhost
    ? bodyPaintMat
    : new THREE.MeshPhysicalMaterial({
        color: '#09111f',
        roughness: 0.08,
        metalness: 0.15,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
      });

  const tireMat = isGhost
    ? bodyPaintMat
    : new THREE.MeshStandardMaterial({
        color: '#16181d',
        roughness: 0.88,
        metalness: 0.05,
      });

  const rimMat = isGhost
    ? bodyPaintMat
    : new THREE.MeshStandardMaterial({
        color: '#cbd5e1',
        roughness: 0.22,
        metalness: 0.9,
      });

  const caliperMat = isGhost
    ? bodyPaintMat
    : new THREE.MeshStandardMaterial({
        color: '#ef4444',
        roughness: 0.35,
        metalness: 0.4,
      });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#bae6fd',
    emissiveIntensity: isGhost ? 0.5 : 2.6,
    roughness: 0.1,
  });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: '#dc2626',
    emissive: '#ef4444',
    emissiveIntensity: isGhost ? 0.4 : 1.1,
    roughness: 0.2,
  });

  const flameMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.85,
  });

  disposables.push(
    bodyPaintMat,
    carbonMat,
    glassMat,
    tireMat,
    rimMat,
    caliperMat,
    headlightMat,
    brakeLightMat,
    flameMat
  );

  // 1. Primary sculpted lower hull + tapered greenhouse cabin
  const hullGeo = createLowerHull(carDef.bodyStyle);
  const cabinGeo = createCabinHull(carDef.bodyStyle);
  disposables.push(hullGeo, cabinGeo);
  const hullMesh = new THREE.Mesh(hullGeo, bodyPaintMat);
  hullMesh.castShadow = castShadow;
  hullMesh.receiveShadow = !isGhost;
  const cabinMesh = new THREE.Mesh(cabinGeo, glassMat);
  cabinMesh.castShadow = castShadow;
  chassisGroup.add(hullMesh, cabinMesh);

  // 2. Painted roof panel cap + hood air intake
  const roofGeo = new THREE.BoxGeometry(1.18, 0.06, 0.92);
  const intakeGeo = new THREE.BoxGeometry(0.68, 0.05, 0.55);
  disposables.push(roofGeo, intakeGeo);
  const roofCap = new THREE.Mesh(roofGeo, bodyPaintMat);
  roofCap.position.set(0, 1.03, 0.24);
  const hoodIntake = new THREE.Mesh(intakeGeo, carbonMat);
  hoodIntake.position.set(0, 0.65, -1.12);
  chassisGroup.add(roofCap, hoodIntake);

  // 3. Front aerodynamic splitter
  const splitterGeo = new THREE.BoxGeometry(1.94, 0.08, 0.45);
  disposables.push(splitterGeo);
  const splitter = new THREE.Mesh(splitterGeo, carbonMat);
  splitter.position.set(0, 0.2, -2.14);
  chassisGroup.add(splitter);

  // 4. Side skirts (L & R)
  const skirtGeo = new THREE.BoxGeometry(0.12, 0.1, 2.35);
  disposables.push(skirtGeo);
  const skirtL = new THREE.Mesh(skirtGeo, carbonMat);
  skirtL.position.set(-0.96, 0.2, 0);
  const skirtR = new THREE.Mesh(skirtGeo, carbonMat);
  skirtR.position.set(0.96, 0.2, 0);
  chassisGroup.add(skirtL, skirtR);

  // 5. Rear diffuser + twin exhausts
  const diffuserGeo = new THREE.BoxGeometry(1.78, 0.16, 0.28);
  disposables.push(diffuserGeo);
  const diffuser = new THREE.Mesh(diffuserGeo, carbonMat);
  diffuser.position.set(0, 0.22, 2.12);
  chassisGroup.add(diffuser);

  const exhaustGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.22, 10);
  exhaustGeo.rotateX(Math.PI / 2);
  disposables.push(exhaustGeo);
  const exL = new THREE.Mesh(exhaustGeo, rimMat);
  exL.position.set(-0.46, 0.25, 2.24);
  const exR = new THREE.Mesh(exhaustGeo, rimMat);
  exR.position.set(0.46, 0.25, 2.24);
  chassisGroup.add(exL, exR);

  // 6. Nitro flame cones (hidden until active)
  const flameGeo = new THREE.ConeGeometry(0.12, 0.75, 10);
  flameGeo.rotateX(Math.PI / 2);
  disposables.push(flameGeo);
  const flameL = new THREE.Mesh(flameGeo, flameMat);
  flameL.position.set(-0.46, 0.25, 2.66);
  flameL.visible = false;
  const flameR = new THREE.Mesh(flameGeo, flameMat);
  flameR.position.set(0.46, 0.25, 2.66);
  flameR.visible = false;
  chassisGroup.add(flameL, flameR);

  // 7. Rear GT Wing / Spoiler (customized by car style)
  const wingWidth = carDef.bodyStyle === 'muscle' ? 1.98 : 1.88;
  const wingHeight = carDef.bodyStyle === 'hyper' ? 1.06 : carDef.bodyStyle === 'wedge' ? 0.96 : 1.02;
  const wingBladeGeo = new THREE.BoxGeometry(wingWidth, 0.06, 0.34);
  const wingPylonGeo = new THREE.BoxGeometry(0.06, 0.34, 0.18);
  disposables.push(wingBladeGeo, wingPylonGeo);
  const wingBlade = new THREE.Mesh(wingBladeGeo, carbonMat);
  wingBlade.position.set(0, wingHeight, 2.04);
  wingBlade.rotation.x = 0.08;
  wingBlade.castShadow = castShadow;
  const pylonL = new THREE.Mesh(wingPylonGeo, carbonMat);
  pylonL.position.set(-0.56, wingHeight - 0.16, 2.02);
  const pylonR = new THREE.Mesh(wingPylonGeo, carbonMat);
  pylonR.position.set(0.56, wingHeight - 0.16, 2.02);
  chassisGroup.add(wingBlade, pylonL, pylonR);

  // 8. LED Headlights & Taillight bar
  const hlGeo = new THREE.BoxGeometry(0.38, 0.09, 0.1);
  disposables.push(hlGeo);
  const hlL = new THREE.Mesh(hlGeo, headlightMat);
  hlL.position.set(-0.62, 0.44, -2.18);
  const hlR = new THREE.Mesh(hlGeo, headlightMat);
  hlR.position.set(0.62, 0.44, -2.18);
  chassisGroup.add(hlL, hlR);

  const tlGeo = new THREE.BoxGeometry(1.64, 0.08, 0.09);
  disposables.push(tlGeo);
  const tailBar = new THREE.Mesh(tlGeo, brakeLightMat);
  tailBar.position.set(0, 0.56, 2.18);
  chassisGroup.add(tailBar);

  // 9. Side mirrors
  const mirrorGeo = new THREE.BoxGeometry(0.18, 0.08, 0.14);
  disposables.push(mirrorGeo);
  const mirL = new THREE.Mesh(mirrorGeo, bodyPaintMat);
  mirL.position.set(-1.02, 0.72, -0.45);
  const mirR = new THREE.Mesh(mirrorGeo, bodyPaintMat);
  mirR.position.set(1.02, 0.72, -0.45);
  chassisGroup.add(mirL, mirR);

  // 10. 4 Multi-part Wheels (front pair inside steering pivots)
  const wheelPositions: [number, number, number][] = [
    [-0.95, 0.35, -1.35], // FL
    [0.95, 0.35, -1.35], // FR
    [-0.96, 0.35, 1.38], // RL
    [0.96, 0.35, 1.38], // RR
  ];
  const flPivot = new THREE.Group();
  flPivot.position.set(...wheelPositions[0]);
  const frPivot = new THREE.Group();
  frPivot.position.set(...wheelPositions[1]);

  const wFL = createWheelMesh(tireMat, rimMat, caliperMat);
  const wFR = createWheelMesh(tireMat, rimMat, caliperMat);
  const wRL = createWheelMesh(tireMat, rimMat, caliperMat);
  const wRR = createWheelMesh(tireMat, rimMat, caliperMat);
  wRL.position.set(...wheelPositions[2]);
  wRR.position.set(...wheelPositions[3]);

  flPivot.add(wFL);
  frPivot.add(wFR);
  root.add(flPivot, frPivot, wRL, wRR);

  // 11. Grounded contact shadow disc
  if (contactShadowMap && !isGhost) {
    const shadowGeo = new THREE.PlaneGeometry(2.8, 5.2);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowMap,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    disposables.push(shadowGeo, shadowMat);
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.position.y = 0.025;
    root.add(shadowPlane);
  }

  return {
    root,
    chassisGroup,
    wheelSteerPivots: [flPivot, frPivot],
    wheels: [wFL, wFR, wRL, wRR],
    brakeLightMat,
    nitroFlames: [flameL, flameR],
    bodyPaintMat,
    setBodyColor: (hex: string, metalness = 0.68, roughness = 0.2) => {
      bodyPaintMat.color.set(hex);
      bodyPaintMat.metalness = metalness;
      bodyPaintMat.roughness = roughness;
    },
    setBraking: (braking: boolean) => {
      if (isGhost) return;
      brakeLightMat.emissiveIntensity = braking ? 3.5 : 1.0;
    },
    setNitroActive: (active: boolean, time: number) => {
      flameL.visible = active && !isGhost;
      flameR.visible = active && !isGhost;
      if (active) {
        const flicker = 0.85 + Math.sin(time * 48) * 0.25;
        flameL.scale.set(1, 1, flicker);
        flameR.scale.set(1, 1, flicker);
      }
    },
    dispose: () => {
      for (const item of disposables) {
        item.dispose();
      }
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
        }
      });
    },
  };
}
