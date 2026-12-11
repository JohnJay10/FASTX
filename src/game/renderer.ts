import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import type { CameraMode, QualityLevel, TrackDefinition } from './types';

const SpeedBlurVignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    uBlurStrength: { value: 0.0 },
    uVignette: { value: 0.32 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uBlurStrength;
    uniform float uVignette;
    varying vec2 vUv;

    void main() {
      vec2 dir = vUv - vec2(0.5);
      float dist = length(dir);
      vec4 col = texture2D(tDiffuse, vUv);

      if (uBlurStrength > 0.001) {
        vec2 stepUv = dir * uBlurStrength * dist;
        vec4 s1 = texture2D(tDiffuse, vUv - stepUv);
        vec4 s2 = texture2D(tDiffuse, vUv - stepUv * 2.0);
        vec4 s3 = texture2D(tDiffuse, vUv + stepUv);
        col = (col + s1 + s2 + s3) * 0.25;
      }

      float vig = smoothstep(0.42, 0.92, dist);
      col.rgb *= (1.0 - vig * uVignette);
      gl_FragColor = col;
    }
  `,
};

const _targetPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

export function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class RaceRenderer {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;

  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private speedBlurPass: ShaderPass | null = null;
  private quality: QualityLevel = 'medium';

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private headlight: THREE.SpotLight;
  private headlightTarget = new THREE.Object3D();

  private camPos = new THREE.Vector3(0, 5, 12);
  private camLook = new THREE.Vector3(0, 1, 0);
  private trauma = 0;
  private currentFov = 64;
  private showcaseAngle = 0;

  private contextLost = false;
  private onContextChange?: (lost: boolean) => void;

  constructor(
    container: HTMLElement,
    quality: QualityLevel,
    onContextChange?: (lost: boolean) => void
  ) {
    this.isSoftwareGl = detectSoftwareWebGL();
    this.quality = quality;
    this.onContextChange = onContextChange;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h);
    this.applyPixelRatio();

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(64, w / h, 0.25, 950);

    // Mandatory RoomEnvironment reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Warm/Cool Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
    this.keyLight.position.set(60, 85, 45);
    this.keyLight.castShadow = !this.isSoftwareGl && quality !== 'low';
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 10;
    this.keyLight.shadow.camera.far = 260;
    const d = 68;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    // Player car headlight cone (active on City Night / Medium+)
    this.headlight = new THREE.SpotLight(0xe0f2fe, 45, 75, Math.PI / 5, 0.45, 1.4);
    this.scene.add(this.headlight);
    this.scene.add(this.headlightTarget);
    this.headlight.target = this.headlightTarget;

    this.setupPostProcessing(w, h);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.onContextChange?.(true);
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.onContextChange?.(false);
  };

  private applyPixelRatio(): void {
    const isMobile = window.innerWidth < 768;
    const cap = this.isSoftwareGl ? 1 : isMobile ? 1.5 : this.quality === 'high' ? 2 : 1.5;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
  }

  private setupPostProcessing(w: number, h: number): void {
    if (this.isSoftwareGl) {
      this.composer = null;
      return;
    }
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w * 0.5, h * 0.5), 0.38, 0.4, 0.88);
    this.composer.addPass(this.bloomPass);

    this.speedBlurPass = new ShaderPass(SpeedBlurVignetteShader);
    this.composer.addPass(this.speedBlurPass);
  }

  public setQuality(q: QualityLevel): void {
    this.quality = q;
    this.applyPixelRatio();
    const enableShadows = !this.isSoftwareGl && q !== 'low';
    this.renderer.shadowMap.enabled = enableShadows;
    this.keyLight.castShadow = enableShadows;
    if (this.bloomPass) {
      this.bloomPass.enabled = q !== 'low';
      this.bloomPass.strength = q === 'high' ? 0.45 : 0.28;
    }
    if (this.speedBlurPass) {
      this.speedBlurPass.enabled = q !== 'low';
    }
  }

  public configureTrackAtmosphere(track: TrackDefinition, skyMap: THREE.Texture): void {
    this.scene.background = skyMap;
    this.scene.fog = new THREE.FogExp2(track.fogHex, track.fogDensity);

    if (track.id === 'city_night') {
      this.keyLight.color.set('#bae6fd');
      this.keyLight.intensity = 1.45;
      this.hemiLight.color.set('#38bdf8');
      this.hemiLight.groundColor.set('#0f172a');
      this.hemiLight.intensity = 0.72;
      this.headlight.visible = true;
    } else if (track.id === 'desert_highway') {
      this.keyLight.color.set('#fed7aa');
      this.keyLight.intensity = 2.6;
      this.hemiLight.color.set('#fdba74');
      this.hemiLight.groundColor.set('#78350f');
      this.hemiLight.intensity = 0.95;
      this.headlight.visible = false;
    } else {
      this.keyLight.color.set('#e2e8f0');
      this.keyLight.intensity = 2.1;
      this.hemiLight.color.set('#93c5fd');
      this.hemiLight.groundColor.set('#1e293b');
      this.hemiLight.intensity = 0.88;
      this.headlight.visible = false;
    }
  }

  public addImpactTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  public snapCameraToPlayer(px: number, py: number, pz: number, yaw: number, mode: CameraMode): void {
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    const dist = mode === 'far' ? 11.2 : mode === 'hood' ? -0.45 : 7.6;
    const height = mode === 'far' ? 4.4 : mode === 'hood' ? 1.32 : 3.0;
    this.camPos.set(px - sinY * dist, py + height, pz - cosY * dist);
    this.camLook.set(px + sinY * 8, py + 1.0, pz + cosY * 8);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  public snapShowcaseCamera(px: number, py: number, pz: number, isGarageView: boolean): void {
    const rad = isGarageView ? 6.2 : 9.4;
    const h = isGarageView ? 2.1 : 3.2;
    this.showcaseAngle = isGarageView ? 0.55 : 0.72;
    this.camPos.set(px + Math.cos(this.showcaseAngle) * rad, py + h, pz + Math.sin(this.showcaseAngle) * rad);
    this.camLook.set(px, py + 0.75, pz);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.camera.fov = 54;
    this.currentFov = 54;
    this.camera.updateProjectionMatrix();
    this.updateLightsAround(px, py, pz, 0);
  }

  public updateShowcaseCamera(
    px: number,
    py: number,
    pz: number,
    dt: number,
    isGarageView: boolean
  ): void {
    this.showcaseAngle += dt * (isGarageView ? 0.55 : 0.28);
    const rad = isGarageView ? 6.2 : 9.4;
    const h = isGarageView ? 2.1 : 3.2;
    // Offset slightly right in title/garage so car sits nicely beside left menu
    const tx = px + Math.cos(this.showcaseAngle) * rad;
    const tz = pz + Math.sin(this.showcaseAngle) * rad;
    this.camPos.lerp(_targetPos.set(tx, py + h, tz), 1 - Math.exp(-4 * dt));
    this.camLook.lerp(_lookTarget.set(px, py + 0.75, pz), 1 - Math.exp(-6 * dt));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.currentFov = THREE.MathUtils.damp(this.currentFov, 54, 5, dt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }
    this.updateLightsAround(px, py, pz, 0);
  }

  public updateRaceCamera(
    px: number,
    py: number,
    pz: number,
    yaw: number,
    speedMs: number,
    isNitro: boolean,
    mode: CameraMode,
    dt: number
  ): void {
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);

    if (mode === 'hood') {
      _targetPos.set(px + sinY * 0.45, py + 1.28, pz + cosY * 0.45);
      _lookTarget.set(px + sinY * 22, py + 1.15, pz + cosY * 22);
      this.camPos.copy(_targetPos);
      this.camLook.copy(_lookTarget);
    } else {
      const dist = mode === 'far' ? 10.8 : 7.4;
      const height = mode === 'far' ? 4.2 : 2.95;
      _targetPos.set(px - sinY * dist, py + height, pz - cosY * dist);
      _lookTarget.set(px + sinY * 8.5, py + 1.05, pz + cosY * 8.5);
      const dampPos = 1 - Math.exp(-9.5 * dt);
      const dampLook = 1 - Math.exp(-13 * dt);
      this.camPos.lerp(_targetPos, dampPos);
      this.camLook.lerp(_lookTarget, dampLook);
    }

    // Decaying trauma shake
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    const shake = this.trauma * this.trauma * 0.35;
    this.camera.position.set(
      this.camPos.x + (Math.random() - 0.5) * shake,
      this.camPos.y + (Math.random() - 0.5) * shake,
      this.camPos.z + (Math.random() - 0.5) * shake
    );
    this.camera.lookAt(this.camLook);

    // Speed + Nitro FOV widening
    const speedRatio = Math.min(1, Math.abs(speedMs) / 80);
    const targetFov = 62 + speedRatio * 14 + (isNitro ? 7 : 0);
    this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 7, dt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    if (this.speedBlurPass) {
      const blur = isNitro ? 0.016 : Math.max(0, speedRatio - 0.45) * 0.014;
      this.speedBlurPass.uniforms['uBlurStrength'].value = blur;
      this.speedBlurPass.uniforms['uVignette'].value = isNitro ? 0.46 : 0.28;
    }

    this.updateLightsAround(px, py, pz, yaw);
  }

  private updateLightsAround(px: number, py: number, pz: number, yaw: number): void {
    this.keyLight.position.set(px + 50, py + 75, pz + 40);
    this.keyLight.target.position.set(px, py, pz);
    this.keyLight.target.updateMatrixWorld();

    if (this.headlight.visible) {
      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);
      this.headlight.position.set(px + sinY * 1.9, py + 0.8, pz + cosY * 1.9);
      this.headlightTarget.position.set(px + sinY * 26, py + 0.1, pz + cosY * 26);
      this.headlightTarget.updateMatrixWorld();
    }
  }

  public prewarm(): void {
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.applyPixelRatio();
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(w * 0.5, h * 0.5);
    }
  }

  public render(): void {
    if (this.contextLost) return;
    if (this.composer && !this.isSoftwareGl && this.quality !== 'low') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public dispose(): void {
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
