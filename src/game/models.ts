import * as THREE from 'three';
import { COLORS, PLAZA_HALF_D, PLAZA_HALF_W } from './constants';

export interface PaintKartParts {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Mesh[];
  rollerGroup: THREE.Group;
  rollerDrum: THREE.Mesh;
  auraRing: THREE.Mesh;
}

export interface LoversBridgeGateParts {
  root: THREE.Group;
  archBeamMat: THREE.MeshStandardMaterial;
  floorChevronMat: THREE.MeshBasicMaterial;
  chargeRing: THREE.Mesh;
}

export interface FortParts {
  root: THREE.Group;
  flag: THREE.Mesh;
}

export interface BridgeLandmarkParts {
  root: THREE.Group;
  ledMaterials: THREE.MeshStandardMaterial[];
}

export interface HarborLampParts {
  root: THREE.Group;
  bulbMaterials: THREE.MeshStandardMaterial[];
}

export function createBeveledTileGeometry(size: number, height: number): THREE.ExtrudeGeometry {
  const half = size * 0.48;
  const r = 0.08;
  const shape = new THREE.Shape();
  shape.moveTo(-half + r, -half);
  shape.lineTo(half - r, -half);
  shape.quadraticCurveTo(half, -half, half, -half + r);
  shape.lineTo(half, half - r);
  shape.quadraticCurveTo(half, half, half - r, half);
  shape.lineTo(-half + r, half);
  shape.quadraticCurveTo(-half, half, -half, half - r);
  shape.lineTo(-half, -half + r);
  shape.quadraticCurveTo(-half, -half, -half + r, -half);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height * 0.72,
    bevelEnabled: true,
    bevelThickness: height * 0.16,
    bevelSize: 0.035,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

export function createPaintKart(
  team: 1 | 2,
  contactShadowTex: THREE.CanvasTexture,
): PaintKartParts {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const primaryHex = team === 1 ? COLORS.p1Hex : COLORS.p2Hex;
  const lightHex = team === 1 ? COLORS.p1LightHex : COLORS.p2LightHex;
  const darkHex = team === 1 ? COLORS.p1DarkHex : COLORS.p2DarkHex;

  // Grounded radial contact shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 1.9),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);

  // Ah-Gei golden power aura ring (visible when boosted)
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.74, 0.96, 32),
    new THREE.MeshBasicMaterial({
      color: 0xffd166,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.06;
  root.add(auraRing);

  // Materials with varied roughness & metalness (>= 0.25 delta)
  const bodyPaintMat = new THREE.MeshPhysicalMaterial({
    color: primaryHex,
    roughness: 0.24,
    metalness: 0.12,
    clearcoat: 0.9,
    clearcoatRoughness: 0.14,
  });
  const creamTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfbf4e4,
    roughness: 0.55,
    metalness: 0.05,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: darkHex,
    roughness: 0.62,
    metalness: 0.1,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe6e9ef,
    roughness: 0.18,
    metalness: 0.88,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x23262e,
    roughness: 0.9,
    metalness: 0.04,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1d2d44,
    roughness: 0.12,
    metalness: 0.35,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff4c2,
    emissive: 0xffd670,
    emissiveIntensity: 0.9,
    roughness: 0.15,
    metalness: 0.1,
  });

  // 1. Primary silhouette: Beveled retro harbor kart chassis (ExtrudeGeometry)
  const chassisShape = new THREE.Shape();
  chassisShape.moveTo(-0.36, -0.52);
  chassisShape.lineTo(0.36, -0.52);
  chassisShape.quadraticCurveTo(0.45, -0.46, 0.44, 0.24);
  chassisShape.quadraticCurveTo(0.38, 0.56, 0.0, 0.6);
  chassisShape.quadraticCurveTo(-0.38, 0.56, -0.44, 0.24);
  chassisShape.quadraticCurveTo(-0.45, -0.46, -0.36, -0.52);

  const chassisGeo = new THREE.ExtrudeGeometry(chassisShape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  chassisGeo.rotateX(Math.PI / 2);
  const chassis = new THREE.Mesh(chassisGeo, bodyPaintMat);
  chassis.position.set(0, 0.5, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyGroup.add(chassis);

  // 2. Cream harbor racing hood stripe & nose badge
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.88), creamTrimMat);
  stripe.position.set(0, 0.565, 0.08);
  bodyGroup.add(stripe);

  // 3. Secondary read: Curved windshield cowl & cockpit rim
  const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.2, 0.14), glassMat);
  cowl.position.set(0, 0.66, 0.24);
  cowl.rotation.x = -0.35;
  cowl.castShadow = true;
  bodyGroup.add(cowl);

  const cowlFrame = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, 0.16), chromeMat);
  cowlFrame.position.set(0, 0.75, 0.21);
  cowlFrame.rotation.x = -0.35;
  bodyGroup.add(cowlFrame);

  // 4. Cute driver character (helmet + goggles + team scarf/collar)
  const driverCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.16, 12), creamTrimMat);
  driverCollar.position.set(0, 0.6, -0.04);
  bodyGroup.add(driverCollar);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), bodyPaintMat);
  helmet.position.set(0, 0.8, -0.05);
  helmet.castShadow = true;
  bodyGroup.add(helmet);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.1, 0.12),
    team === 1 ? chromeMat : glassMat,
  );
  visor.position.set(0, 0.82, 0.12);
  bodyGroup.add(visor);

  // Team crest on top of helmet (P1: coral fin; P2: skipper cap brim)
  if (team === 1) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.24), creamTrimMat);
    fin.position.set(0, 1.0, -0.06);
    bodyGroup.add(fin);
  } else {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.05, 14), creamTrimMat);
    brim.position.set(0, 0.96, 0.02);
    brim.rotation.x = 0.18;
    bodyGroup.add(brim);
  }

  // 5. Accent detail: Front chrome bumper + twin headlights
  const frontBumper = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.78, 10), chromeMat);
  frontBumper.rotation.z = Math.PI / 2;
  frontBumper.position.set(0, 0.27, 0.62);
  bodyGroup.add(frontBumper);

  const lampGeo = new THREE.CylinderGeometry(0.085, 0.095, 0.1, 12);
  lampGeo.rotateX(Math.PI / 2);
  for (const sx of [-0.24, 0.24]) {
    const bezel = new THREE.Mesh(lampGeo, chromeMat);
    bezel.position.set(sx, 0.44, 0.56);
    bodyGroup.add(bezel);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), headlightMat);
    bulb.position.set(sx, 0.44, 0.6);
    bodyGroup.add(bulb);
  }

  // 6. Four chunky rotating wheels with metallic rims
  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.16, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.175, 12);
  rimGeo.rotateZ(Math.PI / 2);

  const wheelPositions: [number, number, number][] = [
    [-0.47, 0.21, 0.32],
    [0.47, 0.21, 0.32],
    [-0.47, 0.21, -0.32],
    [0.47, 0.21, -0.32],
  ];
  for (const [wx, wy, wz] of wheelPositions) {
    const wheel = new THREE.Mesh(wheelGeo, rubberMat);
    wheel.position.set(wx, wy, wz);
    wheel.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, chromeMat);
    wheel.add(rim);
    bodyGroup.add(wheel);
    wheels.push(wheel);
  }

  // 7. Rear articulated Paint Roller Assembly (scales 2x width on Ah-Gei power-up!)
  const rollerGroup = new THREE.Group();
  rollerGroup.position.set(0, 0.22, -0.72);
  bodyGroup.add(rollerGroup);

  // Support arms
  for (const sx of [-0.34, 0.34]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.34), darkTrimMat);
    arm.position.set(sx, 0.08, 0.14);
    rollerGroup.add(arm);
  }

  // Spinning paint roller drum
  const rollerMat = new THREE.MeshStandardMaterial({
    color: lightHex,
    emissive: primaryHex,
    emissiveIntensity: 0.32,
    roughness: 0.45,
    metalness: 0.05,
  });
  const rollerDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.92, 18), rollerMat);
  rollerDrum.rotation.z = Math.PI / 2;
  rollerDrum.castShadow = true;
  rollerGroup.add(rollerDrum);

  // Roller end caps
  for (const sx of [-0.47, 0.47]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.05, 14), chromeMat);
    cap.rotation.z = Math.PI / 2;
    cap.position.set(sx, 0, 0);
    rollerGroup.add(cap);
  }

  return {
    root,
    bodyGroup,
    wheels,
    rollerGroup,
    rollerDrum,
    auraRing,
  };
}

export function createFortSanDomingo(brickTex: THREE.CanvasTexture): FortParts {
  const root = new THREE.Group();

  const stoneBaseMat = new THREE.MeshStandardMaterial({
    color: 0xa69b8d,
    roughness: 0.88,
    metalness: 0.04,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x4b7447,
    roughness: 0.92,
    metalness: 0.0,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    map: brickTex,
    roughness: 0.82,
    metalness: 0.04,
  });
  const whiteTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf4eee4,
    roughness: 0.55,
    metalness: 0.05,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: COLORS.roofTerracotta,
    roughness: 0.72,
    metalness: 0.08,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffdf99,
    emissive: 0xffa63b,
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.1,
  });

  // 1. Stone retaining terrace plinth (grounded at y = 0)
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.35, 4.4), stoneBaseMat);
  terrace.position.set(0, 0.675, 0);
  terrace.receiveShadow = true;
  terrace.castShadow = true;
  root.add(terrace);

  // Lawn top
  const lawn = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.22, 4.1), grassMat);
  lawn.position.set(0, 1.44, 0);
  lawn.receiveShadow = true;
  root.add(lawn);

  // 2. Main Red Brick Keep (紅毛城主樓)
  const keep = new THREE.Mesh(new THREE.BoxGeometry(3.3, 2.3, 2.8), brickMat);
  keep.position.set(0, 2.65, -0.2);
  keep.castShadow = true;
  keep.receiveShadow = true;
  root.add(keep);

  // White cornice band
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(3.52, 0.18, 3.02), whiteTrimMat);
  cornice.position.set(0, 3.82, -0.2);
  root.add(cornice);

  // 3. Colonial arched veranda columns + glowing windows facing the plaza
  const colGeo = new THREE.BoxGeometry(0.24, 1.9, 0.24);
  for (let i = -1; i <= 1; i++) {
    const col = new THREE.Mesh(colGeo, brickMat);
    col.position.set(i * 1.15, 2.5, 1.48);
    col.castShadow = true;
    root.add(col);
  }
  const verandaDeck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.2, 0.78), stoneBaseMat);
  verandaDeck.position.set(0, 1.62, 1.36);
  root.add(verandaDeck);

  const verandaBeam = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.36, 0.42), brickMat);
  verandaBeam.position.set(0, 3.52, 1.45);
  root.add(verandaBeam);

  // Glowing colonial windows
  for (const wx of [-0.75, 0.75]) {
    for (const wy of [2.25, 3.15]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.56), windowGlowMat);
      win.position.set(wx, wy, 1.22);
      root.add(win);

      const sill = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.12), whiteTrimMat);
      sill.position.set(wx, wy - 0.3, 1.24);
      root.add(sill);
    }
  }

  // 4. Hipped terracotta roof + corner parapet merlons
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.55, 1.15, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.set(0, 4.46, -0.2);
  roof.castShadow = true;
  root.add(roof);

  // Brick chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, 0.42), brickMat);
  chimney.position.set(-0.9, 4.4, -0.7);
  chimney.castShadow = true;
  root.add(chimney);

  // 5. Flagpole + fluttering pennant
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.055, 2.2, 8),
    whiteTrimMat,
  );
  pole.position.set(1.85, 2.6, 1.35);
  root.add(pole);

  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.52, 6, 1),
    new THREE.MeshStandardMaterial({
      color: 0xe64833,
      roughness: 0.7,
      side: THREE.DoubleSide,
    }),
  );
  flag.position.set(2.32, 3.38, 1.35);
  root.add(flag);

  return { root, flag };
}

export function createLoversBridgeLandmark(): BridgeLandmarkParts {
  const root = new THREE.Group();
  const ledMaterials: THREE.MeshStandardMaterial[] = [];

  const whiteSteelMat = new THREE.MeshStandardMaterial({
    color: COLORS.bridgeWhite,
    roughness: 0.32,
    metalness: 0.42,
  });
  const deckRoadMat = new THREE.MeshStandardMaterial({
    color: 0x6f7582,
    roughness: 0.78,
    metalness: 0.08,
  });
  const cableMat = new THREE.MeshStandardMaterial({
    color: 0xe8eef5,
    roughness: 0.25,
    metalness: 0.75,
  });

  // 1. Curved Pedestrian Bridge Deck spanning behind the northern plaza edge
  const deckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-8.2, 0.45, 0.6),
    new THREE.Vector3(-4.2, 1.45, -0.35),
    new THREE.Vector3(0.0, 1.85, -0.7),
    new THREE.Vector3(4.2, 1.45, -0.35),
    new THREE.Vector3(8.2, 0.45, 0.6),
  ]);

  const deckSteps = 22;
  const pts = deckCurve.getPoints(deckSteps);
  for (let i = 0; i < deckSteps; i++) {
    const pA = pts[i];
    const pB = pts[i + 1];
    const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
    const len = pA.distanceTo(pB);

    const seg = new THREE.Mesh(new THREE.BoxGeometry(len + 0.08, 0.22, 1.35), whiteSteelMat);
    seg.position.copy(mid);
    seg.lookAt(pB);
    seg.rotateY(Math.PI / 2);
    seg.castShadow = true;
    root.add(seg);

    const topWalk = new THREE.Mesh(new THREE.BoxGeometry(len + 0.05, 0.06, 1.08), deckRoadMat);
    topWalk.position.copy(mid);
    topWalk.position.y += 0.12;
    topWalk.lookAt(pB.x, pB.y + 0.12, pB.z);
    topWalk.rotateY(Math.PI / 2);
    root.add(topWalk);

    // Underside glowing LED strip (animates in sunset/rainbow hues!)
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0xffb347,
      emissive: 0xff8c42,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    ledMaterials.push(ledMat);
    const led = new THREE.Mesh(new THREE.BoxGeometry(len * 0.92, 0.11, 0.2), ledMat);
    led.position.copy(mid);
    led.position.y -= 0.13;
    led.position.z += 0.52;
    led.lookAt(pB.x, pB.y - 0.13, pB.z + 0.52);
    led.rotateY(Math.PI / 2);
    root.add(led);
  }

  // 2. Iconic Slanted Lover's Bridge Pylon (white sail-shaped slanted tower)
  const pylonBase = new THREE.Vector3(4.9, 0.1, -0.5);
  const pylonTip = new THREE.Vector3(2.4, 7.6, -1.0);
  const pylonDir = new THREE.Vector3().subVectors(pylonTip, pylonBase);
  const pylonLen = pylonDir.length();

  const pylonGeo = new THREE.CylinderGeometry(0.16, 0.42, pylonLen, 12);
  const pylon = new THREE.Mesh(pylonGeo, whiteSteelMat);
  pylon.position.copy(pylonBase).addScaledVector(pylonDir, 0.5);
  pylon.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pylonDir.clone().normalize());
  pylon.castShadow = true;
  root.add(pylon);

  // Twin side fin ribs on pylon
  const pylonSupport = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.26, pylonLen * 0.72, 10), whiteSteelMat);
  pylonSupport.position.set(5.45, 2.5, -0.15);
  pylonSupport.rotation.z = 0.36;
  root.add(pylonSupport);

  // Concrete bridge abutments
  for (const ax of [-8.1, 8.1]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.3, 1.7), whiteSteelMat);
    pier.position.set(ax, 0.1, 0.6);
    root.add(pier);
  }

  // 3. Fan of 12 Cable Stays radiating from pylon tip to curved deck
  const cableIndices = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20];
  for (let i = 0; i < cableIndices.length; i++) {
    const anchor = pts[cableIndices[i]];
    const tHeight = 0.58 + (i / cableIndices.length) * 0.38;
    const topPt = new THREE.Vector3().lerpVectors(pylonBase, pylonTip, tHeight);

    const vec = new THREE.Vector3().subVectors(anchor, topPt);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, vec.length(), 6), cableMat);
    cable.position.copy(topPt).addScaledVector(vec, 0.5);
    cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vec.clone().normalize());
    root.add(cable);
  }

  return { root, ledMaterials };
}

export function createLoversBridgeGateBeacon(): LoversBridgeGateParts {
  const root = new THREE.Group();

  const whitePylonMat = new THREE.MeshStandardMaterial({
    color: 0xf7f5ef,
    roughness: 0.28,
    metalness: 0.35,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf6c453,
    roughness: 0.25,
    metalness: 0.78,
  });
  const archBeamMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xff7b54,
    emissiveIntensity: 1.15,
    roughness: 0.2,
    metalness: 0.2,
  });

  // Two sleek white slanted mini-pylons straddling Row 5 (wide enough at ±1.32m on Z so karts sail through cleanly!)
  for (const sz of [-1.35, 1.35]) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.26, 12), goldTrimMat);
    base.position.set(0, 0.13, sz);
    root.add(base);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.15, 2.05, 10), whitePylonMat);
    post.position.set(0, 1.12, sz * 0.96);
    post.rotation.x = sz > 0 ? 0.12 : -0.12;
    post.castShadow = true;
    root.add(post);
  }

  // Sweeping glowing Rainbow Arch overhead
  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.25, -1.35),
    new THREE.Vector3(0, 1.95, -0.95),
    new THREE.Vector3(0, 2.55, 0),
    new THREE.Vector3(0, 1.95, 0.95),
    new THREE.Vector3(0, 0.25, 1.35),
  ]);
  const archTube = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 28, 0.11, 10, false), archBeamMat);
  archTube.castShadow = true;
  root.add(archTube);

  // Secondary white outer structural rib
  const outerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.22, -1.42),
    new THREE.Vector3(0, 2.15, -1.0),
    new THREE.Vector3(0, 2.78, 0),
    new THREE.Vector3(0, 2.15, 1.0),
    new THREE.Vector3(0, 0.22, 1.42),
  ]);
  const outerRib = new THREE.Mesh(new THREE.TubeGeometry(outerCurve, 28, 0.065, 8, false), whitePylonMat);
  root.add(outerRib);

  // Glowing floor gate trigger pad (coplanar polygonOffset prevents Z-fighting)
  const floorChevronMat = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const floorPad = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.88, 28), floorChevronMat);
  floorPad.rotation.x = -Math.PI / 2;
  floorPad.position.y = 0.095;
  root.add(floorPad);

  // Rotating top crown ring indicating ready status
  const chargeRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.05, 8, 24),
    archBeamMat,
  );
  chargeRing.position.set(0, 2.95, 0);
  root.add(chargeRing);

  return { root, archBeamMat, floorChevronMat, chargeRing };
}

export function createAhGeiPickup(): THREE.Group {
  const group = new THREE.Group();

  // Golden-brown fried tofu pouch (油豆腐外皮)
  const tofuMat = new THREE.MeshStandardMaterial({
    color: 0xd98a3c,
    roughness: 0.72,
    metalness: 0.04,
  });
  // Pale fish-paste seal (魚漿封口)
  const pasteMat = new THREE.MeshStandardMaterial({
    color: 0xf4ead2,
    roughness: 0.42,
    metalness: 0.02,
  });
  // Glossy Tamsui sweet chili sauce (甜辣醬)
  const sauceMat = new THREE.MeshPhysicalMaterial({
    color: 0xe84830,
    roughness: 0.16,
    metalness: 0.05,
    clearcoat: 0.9,
  });
  // Glowing golden pedestal ring
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xffae2b,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    metalness: 0.6,
  });

  // Base glowing halo
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.048, 10, 28), ringMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.16;
  group.add(halo);

  // Cute pillow-shaped tofu pouch
  const pouchShape = new THREE.Shape();
  pouchShape.moveTo(-0.26, -0.22);
  pouchShape.quadraticCurveTo(0.0, -0.28, 0.26, -0.22);
  pouchShape.quadraticCurveTo(0.32, 0.0, 0.24, 0.24);
  pouchShape.quadraticCurveTo(0.0, 0.3, -0.24, 0.24);
  pouchShape.quadraticCurveTo(-0.32, 0.0, -0.26, -0.22);

  const pouchGeo = new THREE.ExtrudeGeometry(pouchShape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.07,
    bevelSegments: 3,
  });
  pouchGeo.rotateX(Math.PI / 2);
  const pouch = new THREE.Mesh(pouchGeo, tofuMat);
  pouch.position.set(0, 0.62, 0);
  pouch.castShadow = true;
  group.add(pouch);

  // Fish-paste cap dome on top
  const paste = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), pasteMat);
  paste.position.set(0, 0.65, 0);
  paste.scale.set(1.05, 0.72, 0.95);
  group.add(paste);

  // Sweet-chili sauce glossy drizzle zigzag
  const drizzleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, 0.74, -0.1),
    new THREE.Vector3(-0.08, 0.83, 0.06),
    new THREE.Vector3(0.08, 0.83, -0.06),
    new THREE.Vector3(0.22, 0.74, 0.1),
  ]);
  const drizzle = new THREE.Mesh(new THREE.TubeGeometry(drizzleCurve, 16, 0.036, 8, false), sauceMat);
  group.add(drizzle);

  // Tiny translucent vermicelli curl peeking from the side
  const noodle = new THREE.Mesh(
    new THREE.TorusGeometry(0.08, 0.02, 6, 12, Math.PI * 1.4),
    new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.25 }),
  );
  noodle.position.set(0.26, 0.56, 0.06);
  noodle.rotation.y = 0.5;
  group.add(noodle);

  return group;
}

export function createHarborLamps(): HarborLampParts {
  const root = new THREE.Group();
  const bulbMaterials: THREE.MeshStandardMaterial[] = [];

  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x2a3140,
    roughness: 0.42,
    metalness: 0.72,
  });

  // Place vintage Tamsui waterfront lampposts along the four outer promenade corners
  const positions: [number, number][] = [
    [-PLAZA_HALF_W - 0.85, -PLAZA_HALF_D - 0.75],
    [PLAZA_HALF_W + 0.85, -PLAZA_HALF_D - 0.75],
    [-PLAZA_HALF_W - 0.85, PLAZA_HALF_D + 0.75],
    [PLAZA_HALF_W + 0.85, PLAZA_HALF_D + 0.75],
    [-PLAZA_HALF_W - 0.95, 0],
    [PLAZA_HALF_W + 0.95, 0],
  ];

  for (const [lx, lz] of positions) {
    const lamp = new THREE.Group();
    lamp.position.set(lx, 0, lz);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.35, 8), poleMat);
    plinth.position.y = 0.175;
    lamp.add(plinth);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.25, 8), poleMat);
    post.position.y = 1.3;
    post.castShadow = true;
    lamp.add(post);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.22, 8), poleMat);
    cap.position.y = 2.66;
    lamp.add(cap);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff0c2,
      emissive: 0xffa73b,
      emissiveIntensity: 0.6,
      roughness: 0.2,
    });
    bulbMaterials.push(bulbMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), bulbMat);
    bulb.position.y = 2.44;
    lamp.add(bulb);

    root.add(lamp);
  }

  return { root, bulbMaterials };
}

export function createTamsuiFerryBoat(): THREE.Group {
  const boat = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.45, metalness: 0.08 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e5c84, roughness: 0.4, metalness: 0.15 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x9b663f, roughness: 0.8, metalness: 0.04 });
  const cabinGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffdf99,
    emissive: 0xffa63b,
    emissiveIntensity: 0.7,
    roughness: 0.2,
  });

  // Boat hull
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 1.05), hullMat);
  hull.position.y = 0.22;
  hull.castShadow = true;
  boat.add(hull);

  // Bow nose
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.74, 0.9, 4), hullMat);
  bow.rotation.z = -Math.PI / 2;
  bow.rotation.x = Math.PI / 4;
  bow.position.set(1.75, 0.24, 0);
  boat.add(bow);

  // Blue waterline stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.14, 1.08), trimMat);
  stripe.position.y = 0.12;
  boat.add(stripe);

  // Wooden deck + passenger cabin
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.88), woodMat);
  deck.position.y = 0.48;
  boat.add(deck);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.56, 0.74), hullMat);
  cabin.position.set(-0.1, 0.78, 0);
  cabin.castShadow = true;
  boat.add(cabin);

  const cabinRoof = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.09, 0.88), trimMat);
  cabinRoof.position.set(-0.1, 1.08, 0);
  boat.add(cabinRoof);

  const windows = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.22, 0.78), cabinGlassMat);
  windows.position.set(-0.1, 0.82, 0);
  boat.add(windows);

  return boat;
}

export function createCoastalFoliageAndMountains(): THREE.Group {
  const group = new THREE.Group();

  // Distant Guanyin Mountain (觀音山) layered silhouettes across the Tamsui River
  const mountainMat1 = new THREE.MeshStandardMaterial({
    color: 0x4b3f66,
    roughness: 0.95,
    metalness: 0.0,
  });
  const mountainMat2 = new THREE.MeshStandardMaterial({
    color: 0x624d6e,
    roughness: 0.95,
    metalness: 0.0,
  });

  const peaks: [number, number, number, number, number, boolean][] = [
    [-22, -26, 15, 7.2, 9, true],
    [-8, -28, 19, 9.6, 11, false],
    [9, -27, 17, 7.8, 10, true],
    [24, -25, 14, 6.2, 8, false],
  ];
  for (const [mx, mz, rx, ry, rz, alt] of peaks) {
    const peak = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 7), alt ? mountainMat1 : mountainMat2);
    peak.scale.set(rx, ry, rz);
    peak.position.set(mx, ry * 0.42 - 1.1, mz);
    group.add(peak);
  }

  // Instanced coastal harbor trees around Fort San Domingo & promenade corners (varied scale + color)
  const treeSpots: [number, number, number][] = [
    [-11.8, -7.2, 1.05],
    [-12.6, -5.6, 0.9],
    [-11.5, -3.9, 1.12],
    [-6.6, -8.3, 0.88],
    [11.4, -6.5, 1.0],
    [12.2, -4.8, 0.92],
    [-11.2, 6.6, 0.95],
    [11.2, 6.6, 1.05],
    [-12.4, 2.8, 0.85],
    [12.4, 2.8, 0.92],
  ];

  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.2, 1.1, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpots.length);

  const canopyGeo = new THREE.DodecahedronGeometry(0.82, 1);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 });
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeSpots.length);
  canopies.castShadow = true;

  const dummy = new THREE.Object3D();
  const baseGreen = new THREE.Color(0x3e6b48);
  const tintColor = new THREE.Color();

  treeSpots.forEach(([tx, tz, sc], idx) => {
    const scaleJitter = sc * (0.9 + (idx % 3) * 0.08);
    dummy.position.set(tx, 0.55 * scaleJitter, tz);
    dummy.rotation.set(0, idx * 1.1, 0);
    dummy.scale.setScalar(scaleJitter);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, 1.48 * scaleJitter, tz);
    dummy.scale.set(scaleJitter * 1.12, scaleJitter * 0.9, scaleJitter * 1.12);
    dummy.updateMatrix();
    canopies.setMatrixAt(idx, dummy.matrix);

    tintColor.copy(baseGreen).offsetHSL(((idx % 4) - 1.5) * 0.025, 0.04, ((idx % 3) - 1) * 0.04);
    canopies.setColorAt(idx, tintColor);
  });

  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  canopies.computeBoundingSphere();

  group.add(trunks);
  group.add(canopies);

  // Harbor mooring bollards along southern & eastern quay edges
  const bollardGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.42, 10);
  const bollardMat = new THREE.MeshStandardMaterial({ color: 0x3b3f4a, roughness: 0.45, metalness: 0.65 });
  const bollardSpots: [number, number][] = [
    [-6.2, PLAZA_HALF_D + 0.95],
    [-2.0, PLAZA_HALF_D + 0.95],
    [2.0, PLAZA_HALF_D + 0.95],
    [6.2, PLAZA_HALF_D + 0.95],
  ];
  for (const [bx, bz] of bollardSpots) {
    const b = new THREE.Mesh(bollardGeo, bollardMat);
    b.position.set(bx, 0.21, bz);
    b.castShadow = true;
    group.add(b);
  }

  return group;
}
