import * as THREE from 'three';
import {
  createCarbonTexture,
  createTireTreadTexture,
  createHexShieldTexture,
  createRadialGlowTexture
} from './ProceduralTextures.js';
import { getUnderglowPreset } from './AtmosphereConfig.js';
import {
  DEFAULT_CUSTOMIZATION,
  getFinishParams,
  getRimColorParams,
  sanitizeCustomization
} from './CarCustomization.js';

const WHEEL_RADIUS = 0.34;

let _sharedCarAssets = null;

function getSharedCarAssets() {
  if (_sharedCarAssets) return _sharedCarAssets;

  const carbonTex = createCarbonTexture();
  const treadTex = createTireTreadTexture();

  // Extruded JDM fastback coupe silhouette
  const shape = new THREE.Shape();
  shape.moveTo(-2.04, 0.26);
  shape.lineTo(-2.08, 0.72);
  shape.lineTo(-1.54, 0.80);
  shape.lineTo(-0.88, 1.15);
  shape.lineTo(-0.08, 1.17);
  shape.lineTo(0.62, 0.81);
  shape.lineTo(1.86, 0.67);
  shape.lineTo(2.06, 0.48);
  shape.lineTo(2.02, 0.23);
  shape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2
  });
  bodyGeo.translate(0, 0, -0.86);

  _sharedCarAssets = {
    carbonTex,
    treadTex,
    geos: {
      bodyGeo,
      fenderGeo: new THREE.BoxGeometry(0.22, 0.44, 0.94),
      hoodPanelGeo: new THREE.BoxGeometry(1.38, 0.04, 1.18),
      ventGeo: new THREE.BoxGeometry(0.76, 0.025, 0.11),
      splitterGeo: new THREE.BoxGeometry(2.02, 0.05, 0.46),
      wingletGeo: new THREE.BoxGeometry(0.04, 0.14, 0.34),
      skirtGeo: new THREE.BoxGeometry(0.14, 0.07, 1.84),
      mirrorStalkGeo: new THREE.BoxGeometry(0.14, 0.03, 0.05),
      mirrorHeadGeo: new THREE.BoxGeometry(0.18, 0.09, 0.12),
      diffuserGeo: new THREE.BoxGeometry(1.76, 0.16, 0.22),
      finGeo: new THREE.BoxGeometry(0.03, 0.16, 0.26),
      ducktailBladeGeo: new THREE.BoxGeometry(1.68, 0.12, 0.25),
      ducktailCapGeo: new THREE.BoxGeometry(0.06, 0.1, 0.22),
      streetPostGeo: new THREE.BoxGeometry(0.04, 0.21, 0.14),
      streetTipGeo: new THREE.BoxGeometry(0.03, 0.14, 0.28),
      streetBladeGeo: new THREE.BoxGeometry(1.78, 0.04, 0.26),
      gtStrutGeo: new THREE.BoxGeometry(0.045, 0.42, 0.16),
      gtBracketGeo: new THREE.BoxGeometry(0.055, 0.06, 0.18),
      gtEndplateGeo: new THREE.BoxGeometry(0.035, 0.26, 0.42),
      gtBladeGeo: new THREE.BoxGeometry(1.92, 0.045, 0.34),
      windshieldGeo: new THREE.PlaneGeometry(1.38, 0.72),
      rearGlassGeo: new THREE.PlaneGeometry(1.36, 0.82),
      sideWindowGeo: new THREE.PlaneGeometry(1.18, 0.34),
      barGeo: new THREE.CylinderGeometry(0.022, 0.022, 0.56, 8),
      crossBarGeo: new THREE.CylinderGeometry(0.022, 0.022, 1.18, 8),
      diagBarGeo: new THREE.CylinderGeometry(0.018, 0.018, 1.22, 8),
      seatBackGeo: new THREE.BoxGeometry(0.36, 0.54, 0.12),
      headGeo: new THREE.BoxGeometry(0.34, 0.08, 0.12),
      coneGeo: new THREE.ConeGeometry(0.75, 4.6, 16, 1, true),
      tailGeo: new THREE.BoxGeometry(0.42, 0.10, 0.08),
      centerBarGeo: new THREE.BoxGeometry(0.86, 0.045, 0.06),
      tipGeo: new THREE.CylinderGeometry(0.055, 0.055, 0.22, 12),
      outerFlameGeo: new THREE.ConeGeometry(0.09, 0.58, 12),
      innerFlameGeo: new THREE.ConeGeometry(0.048, 0.38, 10),
      tireGeo: new THREE.CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.28, 24),
      rotorGeo: new THREE.CylinderGeometry(0.22, 0.22, 0.035, 18),
      caliperGeo: new THREE.BoxGeometry(0.08, 0.14, 0.11),
      rimLip6Geo: new THREE.TorusGeometry(WHEEL_RADIUS * 0.68, 0.028, 8, 20),
      spoke6Geo: new THREE.BoxGeometry(0.028, WHEEL_RADIUS * 1.28, 0.036),
      hub6Geo: new THREE.CylinderGeometry(0.06, 0.06, 0.05, 12),
      rimLipMultiGeo: new THREE.TorusGeometry(WHEEL_RADIUS * 0.69, 0.024, 8, 24),
      spokeMultiGeo: new THREE.BoxGeometry(0.02, WHEEL_RADIUS * 1.3, 0.02),
      meshRingGeo: new THREE.TorusGeometry(WHEEL_RADIUS * 0.34, 0.014, 6, 16),
      hubMultiGeo: new THREE.CylinderGeometry(0.056, 0.066, 0.048, 12),
      lockNutGeo: new THREE.CylinderGeometry(0.028, 0.028, 0.058, 6),
      dishOuterLipGeo: new THREE.TorusGeometry(WHEEL_RADIUS * 0.69, 0.032, 10, 24),
      dishInnerLipGeo: new THREE.TorusGeometry(WHEEL_RADIUS * 0.65, 0.02, 8, 22),
      spoke5Geo: new THREE.BoxGeometry(0.032, WHEEL_RADIUS * 0.62, 0.052),
      hub5Geo: new THREE.CylinderGeometry(0.068, 0.068, 0.05, 12),
      turboLipGeo: new THREE.TorusGeometry(WHEEL_RADIUS * 0.7, 0.026, 8, 24),
      turboDiscGeo: new THREE.CylinderGeometry(WHEEL_RADIUS * 0.68, WHEEL_RADIUS * 0.68, 0.026, 24),
      turboVaneGeo: new THREE.BoxGeometry(0.036, 0.075, 0.018),
      turboCapGeo: new THREE.CylinderGeometry(0.075, 0.085, 0.045, 16)
    },
    mats: {
      chromeMat: new THREE.MeshStandardMaterial({ color: '#d8dee9', metalness: 0.95, roughness: 0.12 }),
      headlightMat: new THREE.MeshStandardMaterial({
        color: '#fff6e0',
        emissive: new THREE.Color('#ffe8bd'),
        emissiveIntensity: 2.2,
        roughness: 0.15
      }),
      glassMat: new THREE.MeshPhysicalMaterial({
        color: '#0e1520',
        metalness: 0.15,
        roughness: 0.06,
        transparent: true,
        opacity: 0.42,
        clearcoat: 1.0
      }),
      cageMat: new THREE.MeshStandardMaterial({ color: '#dc2626', metalness: 0.5, roughness: 0.35 }),
      seatMat: new THREE.MeshStandardMaterial({ color: '#1b1e24', roughness: 0.85 }),
      coneMat: new THREE.MeshBasicMaterial({
        color: '#ffe5b0',
        transparent: true,
        opacity: 0.085,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }),
      outerFlameMat: new THREE.MeshBasicMaterial({
        color: '#ff7b00',
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }),
      innerFlameMat: new THREE.MeshBasicMaterial({
        color: '#5ce1ff',
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }),
      tireMat: new THREE.MeshStandardMaterial({ map: treadTex, color: '#1b1d22', roughness: 0.85, metalness: 0.05 }),
      sidewallMat: new THREE.MeshStandardMaterial({ color: '#14161a', roughness: 0.78 }),
      rotorMat: new THREE.MeshStandardMaterial({ color: '#9ca3af', metalness: 0.9, roughness: 0.25 }),
      caliperMat: new THREE.MeshStandardMaterial({ color: '#e11d48', roughness: 0.3, metalness: 0.4 }),
      rivalCarbonMat: new THREE.MeshPhysicalMaterial({
        map: carbonTex,
        color: '#22262e',
        metalness: 0.25,
        roughness: 0.52,
        clearcoat: 0.3,
        clearcoatRoughness: 0.25
      }),
      rivalTrimDarkMat: new THREE.MeshStandardMaterial({ color: '#12151b', metalness: 0.5, roughness: 0.45 })
    }
  };

  return _sharedCarAssets;
}

/**
 * Reusable procedural JDM widebody drift coupe 3D asset.
 * Designed for gameplay (Chase & Hood cams), 360° Start/Garage showroom,
 * and 60 FPS multi-car AI rival grids via shared geometries & static materials.
 */
export class DriftCarModel {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.isRival = Boolean(options.isRival);
    this.assets = getSharedCarAssets();

    this.root = new THREE.Group();
    this.chassis = new THREE.Group();
    this.root.add(this.chassis);
    this.scene.add(this.root);

    this.wheelSpins = [];
    this.frontSteerPivots = [];
    this.exhaustFlames = [];
    this.phaseMaterials = [];
    this.spoilerGroups = {};
    this.rimStyleGroups = {
      '6-spoke': [],
      'multi-spoke': [],
      '5-spoke': [],
      turbofan: []
    };
    this._isPhased = false;
    this.shieldFlashTimer = 0;
    this.shieldMesh = null;
    this.rotorHeat = 0;
    this.rotorMat = null;
    this.underglowMesh = null;
    this.underglowMat = null;

    this.carbonTex = this.assets.carbonTex;
    this.treadTex = this.assets.treadTex;

    this._buildMaterials();
    this._buildBodyAndAero();
    this._buildSpoilers();
    this._buildInteriorAndGlass();
    this._buildLightsAndExhaust();
    this._buildWheels();
    if (!this.isRival) {
      this._buildHoloShieldBubble();
      this._buildUnderglow();
    }
    this.applyCustomization(DEFAULT_CUSTOMIZATION);
  }

  _buildMaterials() {
    // Per-car body paint material
    this.paintMat = new THREE.MeshPhysicalMaterial({
      color: '#c81d32',
      metalness: 0.55,
      roughness: 0.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.07
    });

    // Rivals share static carbon/dark trim; player keeps dedicated instances for Phase-Shift wireframe
    if (this.isRival) {
      this.carbonMat = this.assets.mats.rivalCarbonMat;
      this.trimDarkMat = this.assets.mats.rivalTrimDarkMat;
    } else {
      this.carbonMat = new THREE.MeshPhysicalMaterial({
        map: this.carbonTex,
        color: '#22262e',
        metalness: 0.25,
        roughness: 0.52,
        clearcoat: 0.3,
        clearcoatRoughness: 0.25
      });
      this.trimDarkMat = new THREE.MeshStandardMaterial({
        color: '#12151b',
        metalness: 0.5,
        roughness: 0.45
      });
      this.rotorMat = this.assets.mats.rotorMat.clone();
      this.rotorMat.emissive = new THREE.Color('#ff3300');
      this.rotorMat.emissiveIntensity = 0;
    }

    this.chromeMat = this.assets.mats.chromeMat;
    this.headlightMat = this.assets.mats.headlightMat;

    this.rimMat = new THREE.MeshStandardMaterial({
      color: '#d8dee9',
      metalness: 0.92,
      roughness: 0.16
    });

    this.tailMat = new THREE.MeshStandardMaterial({
      color: '#ff1e2d',
      emissive: new THREE.Color('#ff1a24'),
      emissiveIntensity: 1.3,
      roughness: 0.2
    });

    this.phaseMaterials.push(this.paintMat, this.carbonMat, this.trimDarkMat);
  }

  _buildBodyAndAero() {
    const g = this.assets.geos;

    const bodyMesh = new THREE.Mesh(g.bodyGeo, this.paintMat);
    bodyMesh.rotation.y = Math.PI / 2; // Shape +X maps to -Z (car front)
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    this.chassis.add(bodyMesh);

    // Widebody fender flares on all 4 corners
    for (const sx of [-0.92, 0.92]) {
      for (const sz of [-1.32, 1.32]) {
        const fender = new THREE.Mesh(g.fenderGeo, this.paintMat);
        fender.position.set(sx, 0.48, sz);
        fender.castShadow = true;
        this.chassis.add(fender);
      }
    }

    // Vented carbon-fiber hood panel + 3 recessed louver vents
    const hoodPanel = new THREE.Mesh(g.hoodPanelGeo, this.carbonMat);
    hoodPanel.position.set(0, 0.76, -1.24);
    hoodPanel.rotation.x = 0.11;
    hoodPanel.castShadow = true;
    this.chassis.add(hoodPanel);

    for (let i = 0; i < 3; i++) {
      const vent = new THREE.Mesh(g.ventGeo, this.trimDarkMat);
      vent.position.set(0, 0.785 - i * 0.015, -1.04 - i * 0.22);
      vent.rotation.x = 0.22;
      this.chassis.add(vent);
    }

    // Front carbon splitter + side canard winglets
    const splitter = new THREE.Mesh(g.splitterGeo, this.carbonMat);
    splitter.position.set(0, 0.20, -1.96);
    splitter.castShadow = true;
    this.chassis.add(splitter);

    for (const sx of [-1.01, 1.01]) {
      const winglet = new THREE.Mesh(g.wingletGeo, this.carbonMat);
      winglet.position.set(sx, 0.25, -1.92);
      this.chassis.add(winglet);

      const skirt = new THREE.Mesh(g.skirtGeo, this.carbonMat);
      skirt.position.set(sx * 0.95, 0.20, 0);
      this.chassis.add(skirt);

      const mirrorStalk = new THREE.Mesh(g.mirrorStalkGeo, this.trimDarkMat);
      mirrorStalk.position.set(sx * 0.88, 0.84, -0.48);
      this.chassis.add(mirrorStalk);

      const mirrorHead = new THREE.Mesh(g.mirrorHeadGeo, this.carbonMat);
      mirrorHead.position.set(sx * 0.96, 0.87, -0.45);
      this.chassis.add(mirrorHead);
    }

    // Rear diffuser + vertical aero fins
    const diffuser = new THREE.Mesh(g.diffuserGeo, this.carbonMat);
    diffuser.position.set(0, 0.24, 2.02);
    this.chassis.add(diffuser);

    for (const fx of [-0.55, -0.18, 0.18, 0.55]) {
      const fin = new THREE.Mesh(g.finGeo, this.carbonMat);
      fin.position.set(fx, 0.23, 2.04);
      this.chassis.add(fin);
    }
  }

  _buildSpoilers() {
    const g = this.assets.geos;

    const noneGroup = new THREE.Group();
    this.chassis.add(noneGroup);

    const ducktailGroup = new THREE.Group();
    const lipBlade = new THREE.Mesh(g.ducktailBladeGeo, this.paintMat);
    lipBlade.position.set(0, 0.81, 1.97);
    lipBlade.rotation.x = 0.44;
    lipBlade.castShadow = true;
    ducktailGroup.add(lipBlade);

    for (const sx of [-0.83, 0.83]) {
      const cap = new THREE.Mesh(g.ducktailCapGeo, this.paintMat);
      cap.position.set(sx, 0.79, 1.94);
      cap.rotation.x = 0.34;
      ducktailGroup.add(cap);
    }
    this.chassis.add(ducktailGroup);

    const streetGroup = new THREE.Group();
    for (const wx of [-0.48, 0.48]) {
      const post = new THREE.Mesh(g.streetPostGeo, this.trimDarkMat);
      post.position.set(wx, 0.85, 1.84);
      post.rotation.x = -0.12;
      streetGroup.add(post);
    }
    for (const wx of [-0.89, 0.89]) {
      const tip = new THREE.Mesh(g.streetTipGeo, this.carbonMat);
      tip.position.set(wx, 0.96, 1.89);
      streetGroup.add(tip);
    }
    const streetBlade = new THREE.Mesh(g.streetBladeGeo, this.carbonMat);
    streetBlade.position.set(0, 0.96, 1.88);
    streetBlade.rotation.x = -0.09;
    streetBlade.castShadow = true;
    streetGroup.add(streetBlade);
    this.chassis.add(streetGroup);

    const gtGroup = new THREE.Group();
    for (const wx of [-0.56, 0.56]) {
      const strut = new THREE.Mesh(g.gtStrutGeo, this.trimDarkMat);
      strut.position.set(wx, 0.98, 1.82);
      strut.rotation.x = -0.18;
      gtGroup.add(strut);

      const bracket = new THREE.Mesh(g.gtBracketGeo, this.trimDarkMat);
      bracket.position.set(wx, 1.23, 1.83);
      gtGroup.add(bracket);

      const endplate = new THREE.Mesh(g.gtEndplateGeo, this.carbonMat);
      endplate.position.set(wx * 1.66, 1.18, 1.88);
      gtGroup.add(endplate);
    }
    const wingBlade = new THREE.Mesh(g.gtBladeGeo, this.carbonMat);
    wingBlade.position.set(0, 1.20, 1.88);
    wingBlade.rotation.x = -0.12;
    wingBlade.castShadow = true;
    gtGroup.add(wingBlade);
    this.chassis.add(gtGroup);

    this.spoilerGroups = {
      none: noneGroup,
      ducktail: ducktailGroup,
      street: streetGroup,
      gt_swan: gtGroup
    };
  }

  _buildInteriorAndGlass() {
    const g = this.assets.geos;
    const m = this.assets.mats;

    const windshield = new THREE.Mesh(g.windshieldGeo, m.glassMat);
    windshield.position.set(0, 0.99, -0.27);
    windshield.rotation.x = -1.08;
    this.chassis.add(windshield);

    const rearGlass = new THREE.Mesh(g.rearGlassGeo, m.glassMat);
    rearGlass.position.set(0, 0.99, 0.52);
    rearGlass.rotation.x = 1.14;
    this.chassis.add(rearGlass);

    for (const sx of [-0.74, 0.74]) {
      const sideWindow = new THREE.Mesh(g.sideWindowGeo, m.glassMat);
      sideWindow.position.set(sx, 0.96, 0.10);
      sideWindow.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      this.chassis.add(sideWindow);
    }

    for (const sx of [-0.58, 0.58]) {
      const bPillar = new THREE.Mesh(g.barGeo, m.cageMat);
      bPillar.position.set(sx, 0.88, 0.25);
      this.chassis.add(bPillar);
    }
    const crossBar = new THREE.Mesh(g.crossBarGeo, m.cageMat);
    crossBar.rotation.z = Math.PI / 2;
    crossBar.position.set(0, 1.10, 0.25);
    this.chassis.add(crossBar);

    const diagBar = new THREE.Mesh(g.diagBarGeo, m.cageMat);
    diagBar.position.set(0, 0.86, 0.42);
    diagBar.rotation.z = 1.08;
    diagBar.rotation.x = 0.45;
    this.chassis.add(diagBar);

    for (const sx of [-0.34, 0.34]) {
      const seatBack = new THREE.Mesh(g.seatBackGeo, m.seatMat);
      seatBack.position.set(sx, 0.72, 0.16);
      seatBack.rotation.x = -0.18;
      this.chassis.add(seatBack);
    }
  }

  _buildLightsAndExhaust() {
    const g = this.assets.geos;
    const m = this.assets.mats;

    for (const sx of [-0.66, 0.66]) {
      const head = new THREE.Mesh(g.headGeo, this.headlightMat);
      head.position.set(sx, 0.53, -2.02);
      this.chassis.add(head);

      if (!this.isRival) {
        const cone = new THREE.Mesh(g.coneGeo, m.coneMat);
        cone.rotation.x = -Math.PI / 2;
        cone.position.set(sx, 0.38, -4.35);
        this.chassis.add(cone);
      }

      const tail = new THREE.Mesh(g.tailGeo, this.tailMat);
      tail.position.set(sx, 0.66, 2.06);
      this.chassis.add(tail);
    }

    const centerBar = new THREE.Mesh(g.centerBarGeo, this.tailMat);
    centerBar.position.set(0, 0.66, 2.06);
    this.chassis.add(centerBar);

    for (const sx of [-0.46, 0.46]) {
      const tip = new THREE.Mesh(g.tipGeo, this.chromeMat);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(sx, 0.24, 2.10);
      this.chassis.add(tip);

      const flameGroup = new THREE.Group();
      flameGroup.position.set(sx, 0.24, 2.22);
      flameGroup.visible = false;

      const outerFlame = new THREE.Mesh(g.outerFlameGeo, m.outerFlameMat);
      outerFlame.rotation.x = Math.PI / 2;
      outerFlame.position.z = 0.24;
      flameGroup.add(outerFlame);

      const innerFlame = new THREE.Mesh(g.innerFlameGeo, m.innerFlameMat);
      innerFlame.rotation.x = Math.PI / 2;
      innerFlame.position.z = 0.16;
      flameGroup.add(innerFlame);

      this.chassis.add(flameGroup);
      this.exhaustFlames.push(flameGroup);
    }
  }

  _buildWheels() {
    const g = this.assets.geos;
    const m = this.assets.mats;
    const tireMats = [m.tireMat, m.sidewallMat, m.sidewallMat];

    const corners = [
      { x: -0.90, z: -1.32, isFront: true },
      { x: 0.90, z: -1.32, isFront: true },
      { x: -0.90, z: 1.32, isFront: false },
      { x: 0.90, z: 1.32, isFront: false }
    ];

    for (const c of corners) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(c.x, WHEEL_RADIUS, c.z);
      this.root.add(steerPivot);

      if (c.isFront) {
        this.frontSteerPivots.push(steerPivot);
      }

      const sideSign = Math.sign(c.x);
      const rotor = new THREE.Mesh(g.rotorGeo, this.rotorMat || m.rotorMat);
      rotor.rotation.z = Math.PI / 2;
      rotor.position.x = -sideSign * 0.04;
      steerPivot.add(rotor);

      const caliper = new THREE.Mesh(g.caliperGeo, m.caliperMat);
      caliper.position.set(sideSign * 0.02, 0.06, 0.14);
      steerPivot.add(caliper);

      const wheelSpin = new THREE.Group();
      steerPivot.add(wheelSpin);
      this.wheelSpins.push(wheelSpin);

      const tire = new THREE.Mesh(g.tireGeo, tireMats);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      wheelSpin.add(tire);

      // 1. 6-Spoke Tuner
      const g6 = new THREE.Group();
      const lip6 = new THREE.Mesh(g.rimLip6Geo, this.rimMat);
      lip6.rotation.y = Math.PI / 2;
      lip6.position.x = sideSign * 0.125;
      g6.add(lip6);
      for (let s = 0; s < 3; s++) {
        const spoke = new THREE.Mesh(g.spoke6Geo, this.rimMat);
        spoke.rotation.x = (s * Math.PI) / 3;
        spoke.position.x = sideSign * 0.12;
        g6.add(spoke);
      }
      const hub6 = new THREE.Mesh(g.hub6Geo, this.rimMat);
      hub6.rotation.z = Math.PI / 2;
      hub6.position.x = sideSign * 0.125;
      g6.add(hub6);
      wheelSpin.add(g6);
      this.rimStyleGroups['6-spoke'].push(g6);

      // 2. Multi-Spoke Mesh
      const gMulti = new THREE.Group();
      const lipMulti = new THREE.Mesh(g.rimLipMultiGeo, this.rimMat);
      lipMulti.rotation.y = Math.PI / 2;
      lipMulti.position.x = sideSign * 0.128;
      gMulti.add(lipMulti);
      for (let s = 0; s < 5; s++) {
        const spoke = new THREE.Mesh(g.spokeMultiGeo, this.rimMat);
        spoke.rotation.x = (s * Math.PI) / 5;
        spoke.position.x = sideSign * 0.122;
        gMulti.add(spoke);
      }
      const meshRing = new THREE.Mesh(g.meshRingGeo, this.rimMat);
      meshRing.rotation.y = Math.PI / 2;
      meshRing.position.x = sideSign * 0.124;
      gMulti.add(meshRing);
      const hubMulti = new THREE.Mesh(g.hubMultiGeo, this.rimMat);
      hubMulti.rotation.z = Math.PI / 2;
      hubMulti.position.x = sideSign * 0.125;
      gMulti.add(hubMulti);
      const lockNut = new THREE.Mesh(g.lockNutGeo, this.trimDarkMat);
      lockNut.rotation.z = Math.PI / 2;
      lockNut.position.x = sideSign * 0.129;
      gMulti.add(lockNut);
      wheelSpin.add(gMulti);
      this.rimStyleGroups['multi-spoke'].push(gMulti);

      // 3. 5-Spoke Deep Dish
      const g5 = new THREE.Group();
      const outerLip5 = new THREE.Mesh(g.dishOuterLipGeo, this.rimMat);
      outerLip5.rotation.y = Math.PI / 2;
      outerLip5.position.x = sideSign * 0.132;
      g5.add(outerLip5);
      const innerLip5 = new THREE.Mesh(g.dishInnerLipGeo, this.rimMat);
      innerLip5.rotation.y = Math.PI / 2;
      innerLip5.position.x = sideSign * 0.085;
      g5.add(innerLip5);
      for (let s = 0; s < 5; s++) {
        const a = (s * Math.PI * 2) / 5;
        const spoke = new THREE.Mesh(g.spoke5Geo, this.rimMat);
        const r = WHEEL_RADIUS * 0.34;
        spoke.position.set(sideSign * 0.086, Math.cos(a) * r, Math.sin(a) * r);
        spoke.rotation.x = a;
        g5.add(spoke);
      }
      const hub5 = new THREE.Mesh(g.hub5Geo, this.rimMat);
      hub5.rotation.z = Math.PI / 2;
      hub5.position.x = sideSign * 0.086;
      g5.add(hub5);
      wheelSpin.add(g5);
      this.rimStyleGroups['5-spoke'].push(g5);

      // 4. Aero Turbofan
      const gTurbo = new THREE.Group();
      const turboLip = new THREE.Mesh(g.turboLipGeo, this.rimMat);
      turboLip.rotation.y = Math.PI / 2;
      turboLip.position.x = sideSign * 0.132;
      gTurbo.add(turboLip);
      const turboDisc = new THREE.Mesh(g.turboDiscGeo, this.rimMat);
      turboDisc.rotation.z = Math.PI / 2;
      turboDisc.position.x = sideSign * 0.122;
      gTurbo.add(turboDisc);
      for (let s = 0; s < 12; s++) {
        const a = (s * Math.PI * 2) / 12;
        const vane = new THREE.Mesh(g.turboVaneGeo, this.trimDarkMat);
        const r = WHEEL_RADIUS * 0.56;
        vane.position.set(sideSign * 0.125, Math.cos(a) * r, Math.sin(a) * r);
        vane.rotation.x = a + 0.28;
        gTurbo.add(vane);
      }
      const turboCap = new THREE.Mesh(g.turboCapGeo, this.rimMat);
      turboCap.rotation.z = Math.PI / 2;
      turboCap.position.x = sideSign * 0.126;
      gTurbo.add(turboCap);
      const turboNut = new THREE.Mesh(g.lockNutGeo, this.trimDarkMat);
      turboNut.rotation.z = Math.PI / 2;
      turboNut.position.x = sideSign * 0.133;
      gTurbo.add(turboNut);
      wheelSpin.add(gTurbo);
      this.rimStyleGroups.turbofan.push(gTurbo);
    }
  }

  _buildHoloShieldBubble() {
    this.shieldTex = createHexShieldTexture();
    this.shieldMat = new THREE.MeshBasicMaterial({
      map: this.shieldTex,
      color: '#00ff88',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const shieldGeo = new THREE.SphereGeometry(2.35, 24, 16);
    shieldGeo.scale(0.58, 0.42, 1.05);
    this.shieldMesh = new THREE.Mesh(shieldGeo, this.shieldMat);
    this.shieldMesh.position.set(0, 0.72, 0);
    this.shieldMesh.visible = false;
    this.root.add(this.shieldMesh);
  }

  _buildUnderglow() {
    const glowTex = createRadialGlowTexture('rgba(255, 255, 255, 0.85)', 'rgba(255, 255, 255, 0)');
    this.underglowMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: '#00f0ff',
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const geo = new THREE.PlaneGeometry(3.3, 5.5);
    this.underglowMesh = new THREE.Mesh(geo, this.underglowMat);
    this.underglowMesh.rotation.x = -Math.PI / 2;
    this.underglowMesh.position.set(0, 0.032, 0);
    this.root.add(this.underglowMesh);
  }

  applyUnderglow(underglowId) {
    if (!this.underglowMesh || !this.underglowMat) return;
    const preset = getUnderglowPreset(underglowId);
    if (preset.id === 'none') {
      this.underglowMesh.visible = false;
      return;
    }
    this.underglowMesh.visible = true;
    this.underglowMat.color.set(preset.hex);
  }

  setHeadlightOpacity(opacity) {
    if (this.assets?.mats?.coneMat) {
      this.assets.mats.coneMat.opacity = opacity;
    }
  }

  applyCustomization(rawConfig) {
    const config = sanitizeCustomization(rawConfig);
    const finish = getFinishParams(config.finish);
    const rimColor = getRimColorParams(config.rimColor);

    this.paintMat.color.set(config.paintColor);
    this.paintMat.metalness = finish.metalness;
    this.paintMat.roughness = finish.roughness;
    this.paintMat.clearcoat = finish.clearcoat;
    this.paintMat.clearcoatRoughness = finish.clearcoatRoughness;

    this.rimMat.color.set(rimColor.hex);
    this.rimMat.metalness = rimColor.metalness;
    this.rimMat.roughness = rimColor.roughness;

    for (const [id, group] of Object.entries(this.spoilerGroups)) {
      group.visible = id === config.spoiler;
    }

    for (const [id, groups] of Object.entries(this.rimStyleGroups)) {
      const visible = id === config.rimStyle;
      for (const group of groups) {
        group.visible = visible;
      }
    }
  }

  setVisible(visible) {
    this.root.visible = visible;
  }

  triggerShieldFlash() {
    this.shieldFlashTimer = 0.45;
  }

  update({
    dt,
    x,
    y,
    z = 0,
    bobOffset,
    speed,
    steerAngle,
    pitch,
    roll,
    yawAngle,
    isBraking,
    isBoosting,
    gearShiftFlash,
    phaseTimer,
    hasShield
  }) {
    this.root.position.set(x, y, z);
    this.root.rotation.y = yawAngle;

    this.chassis.position.y = bobOffset;
    this.chassis.rotation.x = pitch;
    this.chassis.rotation.z = roll;

    // Spin all 4 wheels proportional to forward velocity
    const spinDelta = (speed * dt) / WHEEL_RADIUS;
    for (const w of this.wheelSpins) {
      w.rotation.x -= spinDelta;
    }

    // Turn front wheels visually with steering / counter-steering
    for (const pivot of this.frontSteerPivots) {
      pivot.rotation.y = -steerAngle;
    }

    // Taillights intensify on braking; brake rotors glow hot orange-red
    this.tailMat.emissiveIntensity = isBraking ? 4.2 : 1.3;
    if (this.rotorMat) {
      const targetHeat = isBraking && speed > 16 ? 1.0 : 0.0;
      const rate = targetHeat > this.rotorHeat ? 4.5 : 1.8;
      this.rotorHeat += (targetHeat - this.rotorHeat) * Math.min(1, dt * rate);
      this.rotorMat.emissiveIntensity = this.rotorHeat * 2.4;
    }

    // Animated backfire flames on boost or gear shift
    const showFlame = isBoosting || gearShiftFlash > 0;
    for (const flame of this.exhaustFlames) {
      flame.visible = showFlame;
      if (showFlame) {
        const flicker = 0.75 + Math.random() * 0.65;
        flame.scale.set(0.85 + Math.random() * 0.25, 0.85 + Math.random() * 0.25, flicker * (isBoosting ? 1.25 : 0.85));
      }
    }

    // Phase-Shift Cloak wireframe/translucent transition
    const isPhased = phaseTimer > 0;
    if (isPhased !== this._isPhased) {
      this._isPhased = isPhased;
      for (const mat of this.phaseMaterials) {
        mat.wireframe = isPhased;
        mat.transparent = isPhased;
        mat.opacity = isPhased ? 0.42 : 1.0;
        mat.emissive.set(isPhased ? '#a855f7' : '#000000');
        mat.emissiveIntensity = isPhased ? 0.85 : 0;
        mat.needsUpdate = true;
      }
    }
    if (isPhased) {
      const pulseFreq = phaseTimer < 0.85 ? 0.024 : 0.009;
      const pulse = 0.34 + Math.sin(performance.now() * pulseFreq) * 0.14;
      for (const mat of this.phaseMaterials) {
        mat.opacity = pulse;
      }
    }

    // Holo-Shield Bubble around exterior car (player only)
    if (!this.shieldMesh) return;
    if (this.shieldFlashTimer > 0) {
      this.shieldFlashTimer = Math.max(0, this.shieldFlashTimer - dt);
      this.shieldMesh.visible = true;
      this.shieldMat.color.set('#ffffff');
      this.shieldMat.opacity = (this.shieldFlashTimer / 0.45) * 0.75;
    } else if (hasShield) {
      this.shieldMesh.visible = true;
      this.shieldMat.color.set('#00ff88');
      this.shieldMat.opacity = 0.2 + Math.sin(performance.now() * 0.006) * 0.06;
      this.shieldTex.offset.y = (this.shieldTex.offset.y + dt * 0.18) % 1;
    } else {
      this.shieldMesh.visible = false;
    }
  }
}
