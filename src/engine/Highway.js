import * as THREE from 'three';
import {
  createRoadTexture,
  createRadialGlowTexture,
  createSkyTexture,
  createCheckeredBannerTexture,
  createSectorMarkerTexture
} from './ProceduralTextures.js';
import { getTrackTheme } from './AtmosphereConfig.js';
import { ROAD_WIDTH } from './CarPhysics.js';

const SEGMENT_LENGTH = 30;
const SEGMENT_COUNT = 11;
const TOTAL_LENGTH = SEGMENT_LENGTH * SEGMENT_COUNT;
const GANTRY_MILESTONES = [42, 2000, 4000, 6000];
const SECTOR_OFFSETS = [500, 1000, 1500];

/**
 * Golden-hour mountain/coastal touge circuit:
 * sunset sky dome, atmospheric haze, weathered asphalt with FIA curbs,
 * steel Armco guardrails, tire barriers, motorsport gantries, streetlamps,
 * and layered sunlit mountain silhouettes & trees.
 */
export class Highway {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.segments = [];
    this.scenery = [];
    this.raceGroup = new THREE.Group();
    this.raceGroup.visible = false;
    this.scene.add(this.raceGroup);
    this.startLightMats = [];
    this.sectorBoards = [];
    this.trackFlags = [];
    this.skyTextures = new Map();
    this.activeTheme = getTrackTheme('sunset');

    this._buildEnvironment();
    this._buildSegments();
    this._buildMountainScenery();
    this._buildRaceLandmarks();
    this._buildRainSystem();
  }

  _buildEnvironment() {
    this.scene.background = new THREE.Color('#c8764a');
    this.scene.fog = new THREE.FogExp2('#c97a4b', 0.0046);

    // Sunset sky dome gradient
    const skyGeo = new THREE.SphereGeometry(315, 32, 20);
    const defaultSkyTex = createSkyTexture(this.activeTheme.skyStops);
    this.skyTextures.set(this.activeTheme.id, defaultSkyTex);
    this.skyMat = new THREE.MeshBasicMaterial({
      map: defaultSkyTex,
      side: THREE.BackSide,
      fog: false
    });
    const skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    this.group.add(skyDome);

    // Low-angle golden-hour sun disc & atmospheric halo
    const sunGeo = new THREE.CircleGeometry(28, 40);
    const sunMat = new THREE.MeshBasicMaterial({
      color: '#ffe6ad',
      transparent: true,
      opacity: 0.95,
      fog: false
    });
    this.horizonSun = new THREE.Mesh(sunGeo, sunMat);
    this.horizonSun.position.set(-28, 34, -290);
    this.group.add(this.horizonSun);

    const glowTex = createRadialGlowTexture('rgba(255, 210, 120, 0.72)', 'rgba(255, 130, 60, 0)');
    this.haloMat = new THREE.SpriteMaterial({
      map: glowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      fog: false,
      depthWrite: false
    });
    const halo = new THREE.Sprite(this.haloMat);
    halo.scale.set(200, 140, 1);
    halo.position.set(-28, 34, -291);
    this.group.add(halo);

    // Sun-warmed terrain ground flanking the touge road
    const groundGeo = new THREE.PlaneGeometry(720, 440);
    this.groundMat = new THREE.MeshStandardMaterial({
      color: '#342b23',
      roughness: 0.95,
      metalness: 0.0
    });
    const ground = new THREE.Mesh(groundGeo, this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.14, -140);
    ground.receiveShadow = true;
    this.group.add(ground);
  }

  _buildSegments() {
    const roadTex = createRoadTexture();
    roadTex.repeat.set(1, 2);

    const roadGeo = new THREE.PlaneGeometry(ROAD_WIDTH, SEGMENT_LENGTH);
    this.roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.76,
      metalness: 0.08
    });
    const roadMat = this.roadMat;

    // Brushed galvanized steel Armco guardrail materials
    const steelMat = new THREE.MeshStandardMaterial({
      color: '#8f96a0',
      roughness: 0.38,
      metalness: 0.78
    });
    const postMat = new THREE.MeshStandardMaterial({
      color: '#4e555e',
      roughness: 0.55,
      metalness: 0.65
    });
    const tireRedMat = new THREE.MeshStandardMaterial({ color: '#c82333', roughness: 0.8 });
    const tireWhiteMat = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.75 });
    const gantrySignMat = new THREE.MeshStandardMaterial({ color: '#1b2028', roughness: 0.5, metalness: 0.4 });
    this.gantryAccentMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
    this.lampBulbMat = new THREE.MeshBasicMaterial({ color: '#ffdfa0' });
    const gantryAccentMat = this.gantryAccentMat;
    const lampBulbMat = this.lampBulbMat;

    const railBeamGeo = new THREE.BoxGeometry(0.14, 0.34, SEGMENT_LENGTH);
    const postGeo = new THREE.BoxGeometry(0.14, 0.85, 0.14);
    const tireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 14);
    const poleGeo = new THREE.CylinderGeometry(0.09, 0.13, 6.8, 10);

    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const seg = new THREE.Group();
      seg.position.z = 15 - i * SEGMENT_LENGTH;

      const road = new THREE.Mesh(roadGeo, roadMat);
      road.rotation.x = -Math.PI / 2;
      road.receiveShadow = true;
      seg.add(road);

      // Left & right steel Armco guardrails + posts + tire barrier stacks
      for (const side of [-1, 1]) {
        const railX = side * (ROAD_WIDTH / 2 + 0.35);

        const rail = new THREE.Mesh(railBeamGeo, steelMat);
        rail.position.set(railX, 0.56, 0);
        rail.castShadow = true;
        seg.add(rail);

        for (const pz of [-12, -4, 4, 12]) {
          const post = new THREE.Mesh(postGeo, postMat);
          post.position.set(railX + side * 0.1, 0.42, pz);
          seg.add(post);
        }

        // Red-and-white motorsport tire barrier stacks just outside Armco rail
        if (i % 2 === 0) {
          for (let stack = 0; stack < 3; stack++) {
            const tire = new THREE.Mesh(tireGeo, stack % 2 === 0 ? tireRedMat : tireWhiteMat);
            tire.position.set(railX + side * 0.72, 0.14 + stack * 0.25, -4);
            seg.add(tire);
          }
        }
      }

      // Overhead motorsport steel distance gantry every 3 segments
      if (i % 3 === 1) {
        for (const side of [-1, 1]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 7.2, 0.42), postMat);
          leg.position.set(side * (ROAD_WIDTH / 2 + 0.9), 3.6, 0);
          seg.add(leg);
        }

        const truss = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 2.2, 0.48, 0.52), steelMat);
        truss.position.set(0, 7.1, 0);
        seg.add(truss);

        const board = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.15, 0.22), gantrySignMat);
        board.position.set(0, 6.75, 0.28);
        seg.add(board);

        const amberStrip = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.14, 0.05), gantryAccentMat);
        amberStrip.position.set(0, 6.3, 0.4);
        seg.add(amberStrip);
      } else {
        // Streetlamp poles along sides
        const side = i % 2 === 0 ? -1 : 1;
        const lampX = side * (ROAD_WIDTH / 2 + 1.1);
        const pole = new THREE.Mesh(poleGeo, postMat);
        pole.position.set(lampX, 3.4, 0);
        seg.add(pole);

        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 0.1), postMat);
        arm.position.set(lampX - side * 0.75, 6.7, 0);
        seg.add(arm);

        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.18), lampBulbMat);
        bulb.position.set(lampX - side * 1.4, 6.62, 0);
        seg.add(bulb);
      }

      this.segments.push(seg);
      this.group.add(seg);
    }
  }

  _buildMountainScenery() {
    const mountainMat = new THREE.MeshStandardMaterial({
      color: '#4e3b36',
      roughness: 0.95,
      metalness: 0.05
    });
    const distantRidgeMat = new THREE.MeshStandardMaterial({
      color: '#6b4f47',
      roughness: 0.95
    });
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#3b281c', roughness: 0.9 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: '#274029', roughness: 0.85 });

    for (let i = 0; i < 26; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const zPos = -(i * 13);

      // Sunlit mountain peak ridge
      const peakH = 18 + ((i * 17) % 28);
      const peakR = 14 + ((i * 11) % 14);
      const peak = new THREE.Mesh(
        new THREE.ConeGeometry(peakR, peakH, 6),
        i % 3 === 0 ? distantRidgeMat : mountainMat
      );
      peak.position.set(side * (32 + ((i * 13) % 26)), peakH * 0.42, zPos);
      peak.rotation.y = (i * 0.7) % Math.PI;
      this.scenery.push(peak);
      this.group.add(peak);

      // Roadside touge pine/cypress tree cluster
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 2.2, 6), trunkMat);
      trunk.position.y = 1.1;
      tree.add(trunk);

      const crown1 = new THREE.Mesh(new THREE.ConeGeometry(1.45, 3.6, 7), foliageMat);
      crown1.position.y = 3.2;
      tree.add(crown1);

      const crown2 = new THREE.Mesh(new THREE.ConeGeometry(1.05, 2.8, 7), foliageMat);
      crown2.position.y = 4.9;
      tree.add(crown2);

      tree.position.set(side * (11.5 + ((i * 5) % 9)), -0.1, zPos + 4);
      this.scenery.push(tree);
      this.group.add(tree);
    }
  }

  _buildRaceLandmarks() {
    const steelMat = new THREE.MeshStandardMaterial({ color: '#8f96a0', roughness: 0.35, metalness: 0.78 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#1b2028', roughness: 0.5, metalness: 0.4 });
    const beaconMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
    const bannerTex = createCheckeredBannerTexture();
    const bannerMat = new THREE.MeshBasicMaterial({ map: bannerTex, side: THREE.DoubleSide });

    // Overhead Start/Finish Motorsport Gantry with Checkered Banner, Marshal Stands, and 3 Start-Light Pods
    const gantry = new THREE.Group();
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.48, 7.6, 0.48), steelMat);
      leg.position.set(side * (ROAD_WIDTH / 2 + 0.95), 3.8, 0);
      gantry.add(leg);

      // Side Marshal Stand
      const stand = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.1, 2.2), darkMat);
      stand.position.set(side * (ROAD_WIDTH / 2 + 1.9), 1.05, 0);
      gantry.add(stand);

      const standRoof = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 2.4), steelMat);
      standRoof.position.set(side * (ROAD_WIDTH / 2 + 1.9), 2.4, 0);
      gantry.add(standRoof);

      const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.28), beaconMat);
      beacon.position.set(side * (ROAD_WIDTH / 2 + 1.9), 2.6, 0);
      gantry.add(beacon);
    }

    const truss = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 2.4, 0.5, 0.55), steelMat);
    truss.position.set(0, 7.4, 0);
    gantry.add(truss);

    const banner = new THREE.Mesh(new THREE.BoxGeometry(13.2, 1.35, 0.22), bannerMat);
    banner.position.set(0, 6.45, 0.16);
    gantry.add(banner);

    // Asphalt checkered start/finish stripe
    const lineMat = new THREE.MeshBasicMaterial({ map: bannerTex, transparent: true, opacity: 0.9 });
    const startLine = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH - 1.0, 1.8), lineMat);
    startLine.rotation.x = -Math.PI / 2;
    startLine.position.set(0, 0.028, 0);
    gantry.add(startLine);

    // 3 Glowing Start-Light Pods under the gantry banner
    const podBoxGeo = new THREE.BoxGeometry(0.92, 0.92, 0.36);
    const lensGeo = new THREE.CircleGeometry(0.32, 20);
    for (const px of [-2.0, 0, 2.0]) {
      const pod = new THREE.Mesh(podBoxGeo, darkMat);
      pod.position.set(px, 5.2, 0.22);
      gantry.add(pod);

      const lensMat = new THREE.MeshBasicMaterial({ color: '#1d2129' });
      const lens = new THREE.Mesh(lensGeo, lensMat);
      lens.position.set(px, 5.2, 0.42);
      gantry.add(lens);
      this.startLightMats.push(lensMat);
    }

    gantry.visible = false;
    this.startFinishGantry = gantry;
    this.raceGroup.add(gantry);

    // Sector Distance Marker Boards (500m, 1000m, 1500m per lap)
    const signGeo = new THREE.PlaneGeometry(2.3, 1.15);
    const signPostGeo = new THREE.BoxGeometry(0.14, 3.2, 0.14);
    for (const offset of SECTOR_OFFSETS) {
      const tex = createSectorMarkerTexture(`${offset}M`);
      const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
      const pair = new THREE.Group();
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(signPostGeo, steelMat);
        post.position.set(side * (ROAD_WIDTH / 2 + 1.15), 1.6, 0);
        pair.add(post);

        const board = new THREE.Mesh(signGeo, mat);
        board.position.set(side * (ROAD_WIDTH / 2 + 1.15), 2.95, 0.09);
        pair.add(board);
      }
      pair.visible = false;
      this.raceGroup.add(pair);
      this.sectorBoards.push({ offset, group: pair });
    }

    // Trackside motorsport flags along Armco barriers
    const poleGeo = new THREE.CylinderGeometry(0.035, 0.045, 2.8, 6);
    const flagGeo = new THREE.PlaneGeometry(0.9, 0.55);
    const flagRedMat = new THREE.MeshBasicMaterial({ color: '#e11d48', side: THREE.DoubleSide });
    const flagAmberMat = new THREE.MeshBasicMaterial({ color: '#f59e0b', side: THREE.DoubleSide });
    for (let i = 0; i < 10; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const fg = new THREE.Group();
      const pole = new THREE.Mesh(poleGeo, steelMat);
      pole.position.set(side * (ROAD_WIDTH / 2 + 0.55), 1.4, 0);
      fg.add(pole);

      const cloth = new THREE.Mesh(flagGeo, i % 2 === 0 ? flagRedMat : flagAmberMat);
      cloth.position.set(side * (ROAD_WIDTH / 2 + 0.98), 2.48, 0);
      cloth.rotation.y = side * 0.25;
      fg.add(cloth);

      fg.position.z = -i * 32;
      this.trackFlags.push(fg);
      this.raceGroup.add(fg);
    }
  }

  _buildRainSystem() {
    const count = 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 34;
      positions[i * 3 + 1] = Math.random() * 14 + 0.3;
      positions[i * 3 + 2] = 10 - Math.random() * 120;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#a5d8ff',
      size: 0.16,
      transparent: true,
      opacity: 0.65,
      depthWrite: false
    });
    this.rainPoints = new THREE.Points(geo, mat);
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);
  }

  applyTheme(themeId) {
    const theme = getTrackTheme(themeId);
    this.activeTheme = theme;

    let skyTex = this.skyTextures.get(theme.id);
    if (!skyTex) {
      skyTex = createSkyTexture(theme.skyStops);
      this.skyTextures.set(theme.id, skyTex);
    }
    this.skyMat.map = skyTex;
    this.skyMat.needsUpdate = true;

    this.scene.background.set(theme.bgColor);
    this.scene.fog.color.set(theme.fogColor);
    this.scene.fog.density = theme.fogDensity;

    this.groundMat.color.set(theme.groundColor);
    this.roadMat.roughness = theme.roadRoughness;
    this.roadMat.metalness = theme.roadMetalness;
    this.gantryAccentMat.color.set(theme.gantryAccent);
    this.lampBulbMat.color.set(theme.lampColor);

    this.horizonSun.material.color.set(theme.sunColor);
    this.horizonSun.material.opacity = theme.sunOpacity;
    this.haloMat.opacity = theme.id === 'sunset' ? 1.0 : 0.32;
    this.rainPoints.visible = theme.hasRain;
    return theme;
  }

  setRaceMode(enabled) {
    this.raceGroup.visible = Boolean(enabled);
  }

  setStartLights(stage) {
    for (let i = 0; i < this.startLightMats.length; i++) {
      const mat = this.startLightMats[i];
      if (stage === 'green' || stage === 0) {
        mat.color.set('#00ff66');
      } else if (stage === 3) {
        mat.color.set(i === 0 ? '#ff1e2d' : '#261418');
      } else if (stage === 2) {
        mat.color.set(i <= 1 ? '#ff1e2d' : '#261418');
      } else if (stage === 1) {
        mat.color.set('#ff1e2d');
      } else {
        mat.color.set('#1d2129');
      }
    }
  }

  updateRaceLandmarks(playerDistance) {
    if (!this.raceGroup.visible) return;

    const activeMilestone = GANTRY_MILESTONES.find((m) => m > playerDistance - 16);
    if (activeMilestone !== undefined && activeMilestone - playerDistance < 280) {
      this.startFinishGantry.visible = true;
      this.startFinishGantry.position.z = -(activeMilestone - playerDistance);
    } else {
      this.startFinishGantry.visible = false;
    }

    const lapBase = Math.floor(Math.max(0, playerDistance) / 2000) * 2000;
    for (const sector of this.sectorBoards) {
      let targetDist = lapBase + sector.offset;
      if (playerDistance - targetDist > 18) {
        targetDist += 2000;
      }
      const relZ = -(targetDist - playerDistance);
      if (targetDist < 6000 && relZ > -260 && relZ < 20) {
        sector.group.visible = true;
        sector.group.position.z = relZ;
      } else {
        sector.group.visible = false;
      }
    }
  }

  update(scrollDelta, chronoActive) {
    for (const seg of this.segments) {
      seg.position.z += scrollDelta;
      if (seg.position.z > SEGMENT_LENGTH * 1.1) {
        seg.position.z -= TOTAL_LENGTH;
      }
    }

    if (this.raceGroup.visible) {
      for (const fg of this.trackFlags) {
        fg.position.z += scrollDelta;
        if (fg.position.z > 20) {
          fg.position.z -= 320;
        }
      }
    }

    const sceneryDelta = scrollDelta * 0.65;
    for (const item of this.scenery) {
      item.position.z += sceneryDelta;
      if (item.position.z > 26) {
        item.position.z -= 338;
      }
    }

    if (this.rainPoints.visible) {
      const posAttr = this.rainPoints.geometry.getAttribute('position');
      const arr = posAttr.array;
      const forwardStep = Math.max(0.2, scrollDelta * 1.15);
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] -= 0.42;
        arr[i + 2] += forwardStep;
        if (arr[i + 1] < 0 || arr[i + 2] > 14) {
          arr[i] = (Math.random() - 0.5) * 34;
          arr[i + 1] = 12 + Math.random() * 4;
          arr[i + 2] = -10 - Math.random() * 110;
        }
      }
      posAttr.needsUpdate = true;
    }

    // Subtle warm/gold horizon cue during Chrono-Slow
    this.horizonSun.material.color.set(chronoActive ? '#fff3a8' : this.activeTheme.sunColor);
  }
}
