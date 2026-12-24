import * as THREE from 'three';

export const GADGET_DEFS = {
  warp: {
    id: 'warp',
    name: 'WARP PORTAL',
    color: '#00f0ff',
    toast: 'WARP PORTAL — HYPER-JUMP ENGAGED'
  },
  ramp: {
    id: 'ramp',
    name: 'ANTI-GRAV RAMP',
    color: '#ff00aa',
    toast: 'ANTI-GRAVITY LAUNCH!'
  },
  chrono: {
    id: 'chrono',
    name: 'CHRONO-SLOW',
    color: '#ffd000',
    toast: 'CHRONO-SLOW — 3.0s BULLET TIME'
  },
  shield: {
    id: 'shield',
    name: 'HOLO-SHIELD',
    color: '#00ff88',
    toast: 'HOLO-SHIELD ACTIVE — 1 HIT PROTECTION'
  },
  emp: {
    id: 'emp',
    name: 'EMP PULSE',
    color: '#3b82ff',
    toast: 'EMP CORE STORED — PRESS [SPACE] TO FIRE'
  },
  phase: {
    id: 'phase',
    name: 'PHASE-SHIFT CLOAK',
    color: '#b44cff',
    toast: 'PHASE-SHIFT CLOAK — GHOST TRAFFIC 4.0s'
  },
  magnet: {
    id: 'magnet',
    name: 'MAGNET RAIL',
    color: '#ff7b00',
    toast: 'MAGNET RAIL — AUTO-LANE & RAPID NITRO'
  }
};

/**
 * Industrial-motorsport procedural 3D meshes (brushed steel & carbon housings
 * with high-contrast glowing energy cores) so all 7 gadgets read cleanly in sunset lighting.
 */
export function createGadgetMesh(type) {
  const root = new THREE.Group();

  const steelMat = new THREE.MeshStandardMaterial({
    color: '#6b7280',
    metalness: 0.85,
    roughness: 0.3
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: '#1b1f26',
    metalness: 0.35,
    roughness: 0.55
  });

  if (type === 'warp') {
    const outerMat = new THREE.MeshStandardMaterial({
      color: '#00f0ff',
      emissive: new THREE.Color('#00d8ff'),
      emissiveIntensity: 1.4,
      roughness: 0.2
    });
    const innerMat = new THREE.MeshBasicMaterial({
      color: '#b5ffff',
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide
    });

    // Grounded steel base & twin support pylons
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 0.7), carbonMat);
    base.position.y = 0.07;
    root.add(base);

    for (const sx of [-1.45, 1.45]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.5, 0.26), steelMat);
      pylon.position.set(sx, 0.8, 0);
      root.add(pylon);
    }

    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.11, 10, 32), outerMat);
    ring1.position.y = 1.65;
    root.add(ring1);

    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.07, 8, 28), steelMat);
    ring2.position.y = 1.65;
    root.add(ring2);

    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.05, 24), innerMat);
    disc.position.y = 1.65;
    root.add(disc);

    root.userData.parts = { ring1, ring2 };
  } else if (type === 'ramp') {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(4.2, 0);
    shape.lineTo(4.2, 1.35);
    shape.closePath();

    const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 2.6,
      bevelEnabled: false
    });
    extrudeGeo.center();

    const rampMat = new THREE.MeshStandardMaterial({
      color: '#262932',
      roughness: 0.45,
      metalness: 0.55
    });

    const wedge = new THREE.Mesh(extrudeGeo, rampMat);
    wedge.rotation.y = Math.PI / 2;
    wedge.position.y = 0.68;
    wedge.castShadow = true;
    root.add(wedge);

    // High-contrast magenta LED guide rails & launch lip
    const neonMat = new THREE.MeshStandardMaterial({
      color: '#ff00aa',
      emissive: new THREE.Color('#ff00aa'),
      emissiveIntensity: 1.5
    });
    const lip = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.12, 0.18), neonMat);
    lip.position.set(0, 1.36, -2.05);
    root.add(lip);

    for (const sx of [-1.25, 1.25]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 4.3), neonMat);
      rail.position.set(sx, 0.72, 0);
      rail.rotation.x = 0.31;
      root.add(rail);
    }
  } else if (type === 'chrono') {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 0.25, 16), carbonMat);
    ped.position.y = 0.12;
    root.add(ped);

    const coreMat = new THREE.MeshStandardMaterial({
      color: '#ffd000',
      emissive: new THREE.Color('#ffb700'),
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.4
    });

    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.66, 1), coreMat);
    orb.position.y = 1.38;
    root.add(orb);

    const orbit1 = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.06, 8, 28), steelMat);
    orbit1.position.y = 1.38;
    orbit1.rotation.x = Math.PI / 3;
    root.add(orbit1);

    const orbit2 = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.05, 8, 28), coreMat);
    orbit2.position.y = 1.38;
    orbit2.rotation.y = Math.PI / 3;
    root.add(orbit2);

    root.userData.parts = { orb, orbit1, orbit2 };
  } else if (type === 'shield') {
    const emitterMat = new THREE.MeshStandardMaterial({
      color: '#00ff88',
      emissive: new THREE.Color('#00e676'),
      emissiveIntensity: 1.4
    });
    const fieldMat = new THREE.MeshBasicMaterial({
      color: '#00ff88',
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide
    });

    for (const sx of [-1.35, 1.35]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.8, 0.28), carbonMat);
      post.position.set(sx, 1.4, 0);
      root.add(post);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.5, 0.3), emitterMat);
      strip.position.set(sx, 1.4, 0);
      root.add(strip);
    }

    const topBar = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.24, 0.28), steelMat);
    topBar.position.set(0, 2.8, 0);
    root.add(topBar);

    const curtain = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 2.65), fieldMat);
    curtain.position.set(0, 1.4, 0);
    root.add(curtain);
  } else if (type === 'emp') {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.72, 0.22, 14), carbonMat);
    pod.position.y = 0.11;
    root.add(pod);

    const coreMat = new THREE.MeshStandardMaterial({
      color: '#3b82ff',
      emissive: new THREE.Color('#2563eb'),
      emissiveIntensity: 1.5,
      roughness: 0.2
    });
    const cageMat = new THREE.MeshBasicMaterial({ color: '#93c5fd', wireframe: true });

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), coreMat);
    core.position.y = 1.35;
    root.add(core);

    const cage = new THREE.Mesh(new THREE.OctahedronGeometry(1.04, 0), cageMat);
    cage.position.y = 1.35;
    root.add(cage);

    root.userData.parts = { core, cage };
  } else if (type === 'phase') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.6), carbonMat);
    base.position.y = 0.07;
    root.add(base);

    const ringMat = new THREE.MeshStandardMaterial({
      color: '#b44cff',
      emissive: new THREE.Color('#a855f7'),
      emissiveIntensity: 1.4
    });
    const wireMat = new THREE.MeshBasicMaterial({
      color: '#e9d5ff',
      wireframe: true,
      transparent: true,
      opacity: 0.85
    });
    const auraMat = new THREE.MeshBasicMaterial({
      color: '#9333ea',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide
    });

    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.1, 10, 32), ringMat);
    ring.position.y = 1.55;
    root.add(ring);

    const ghostRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.22, 8, 22), wireMat);
    ghostRing.position.y = 1.55;
    root.add(ghostRing);

    const aura = new THREE.Mesh(new THREE.CircleGeometry(1.24, 24), auraMat);
    aura.position.y = 1.55;
    root.add(aura);

    root.userData.parts = { ring, ghostRing };
  } else if (type === 'magnet') {
    const stripMat = new THREE.MeshStandardMaterial({
      color: '#3a1600',
      emissive: new THREE.Color('#ff7b00'),
      emissiveIntensity: 1.35,
      roughness: 0.25
    });
    const barMat = new THREE.MeshBasicMaterial({
      color: '#ffd180',
      transparent: true,
      opacity: 0.92
    });

    const housing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 4.7), carbonMat);
    housing.position.y = 0.04;
    root.add(housing);

    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.09, 4.55), stripMat);
    strip.position.y = 0.06;
    root.add(strip);

    for (const sx of [-0.92, 0.92]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 4.6), steelMat);
      rail.position.set(sx, 0.15, 0);
      root.add(rail);
    }

    const bars = [];
    for (let i = 0; i < 3; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.07, 0.22), barMat);
      bar.position.set(0, 0.34, -1.4 + i * 1.4);
      root.add(bar);
      bars.push(bar);
    }

    root.userData.parts = { bars };
  }

  return root;
}
