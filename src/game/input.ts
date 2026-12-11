import type { CarControlInput } from './physics';

export interface TouchInputState {
  steerLeft: boolean;
  steerRight: boolean;
  steerSlider: number | null; // -1..1 when using virtual slider
  throttle: boolean;
  brake: boolean;
  drift: boolean;
  nitro: boolean;
}

export class InputManager {
  private keys = new Set<string>();
  private gyroSteer = 0;
  private tiltEnabled = false;
  public activeDevice: 'keyboard' | 'touch' | 'gamepad' = 'keyboard';

  public touch: TouchInputState = {
    steerLeft: false,
    steerRight: false,
    steerSlider: null,
    throttle: false,
    brake: false,
    drift: false,
    nitro: false,
  };

  private onPausePressed?: () => void;
  private onCameraPressed?: () => void;
  private onResetPressed?: () => void;
  private gamepadPrevStart = false;
  private gamepadPrevCam = false;

  constructor(callbacks: {
    onPause: () => void;
    onCamera: () => void;
    onReset: () => void;
  }) {
    this.onPausePressed = callbacks.onPause;
    this.onCameraPressed = callbacks.onCamera;
    this.onResetPressed = callbacks.onReset;

    if (typeof window !== 'undefined') {
      const isTouchCapable = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      if (isTouchCapable && window.innerWidth < 1024) {
        this.activeDevice = 'touch';
      }
      window.addEventListener('keydown', this.handleKeyDown);
      window.addEventListener('keyup', this.handleKeyUp);
      window.addEventListener('blur', this.clearAllInputs);
      window.addEventListener('touchstart', this.handleTouchDetected, { passive: true });
      window.addEventListener('deviceorientation', this.handleOrientation);
    }
  }

  public setTiltEnabled(enabled: boolean): void {
    this.tiltEnabled = enabled;
    if (!enabled) this.gyroSteer = 0;
  }

  public async requestGyroPermission(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    const DevOrient = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (DevOrient && typeof DevOrient.requestPermission === 'function') {
      try {
        const res = await DevOrient.requestPermission();
        return res === 'granted';
      } catch {
        return false;
      }
    }
    return true;
  }

  private handleTouchDetected = (): void => {
    this.activeDevice = 'touch';
  };

  private handleOrientation = (e: DeviceOrientationEvent): void => {
    if (!this.tiltEnabled) return;
    // Gamma is left/right tilt in portrait (-90..90), beta in landscape
    const isLandscape = window.innerWidth > window.innerHeight;
    const raw = isLandscape ? e.beta ?? 0 : e.gamma ?? 0;
    const deadzone = 4;
    const maxAngle = 32;
    if (Math.abs(raw) < deadzone) {
      this.gyroSteer = 0;
    } else {
      const sign = raw > 0 ? 1 : -1;
      this.gyroSteer = Math.max(-1, Math.min(1, ((Math.abs(raw) - deadzone) / (maxAngle - deadzone)) * sign));
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.activeDevice = 'keyboard';
    const code = e.code;

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      // Prevent page scroll while driving
      if (document.body.dataset.state === 'playing' || document.body.dataset.state === 'countdown') {
        e.preventDefault();
      }
    }

    if (!e.repeat) {
      if (code === 'Escape' || code === 'KeyP') {
        this.onPausePressed?.();
      } else if (code === 'KeyC') {
        this.onCameraPressed?.();
      } else if (code === 'KeyR') {
        this.onResetPressed?.();
      }
    }

    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  public clearAllInputs = (): void => {
    this.keys.clear();
    this.touch.steerLeft = false;
    this.touch.steerRight = false;
    this.touch.steerSlider = null;
    this.touch.throttle = false;
    this.touch.brake = false;
    this.touch.drift = false;
    this.touch.nitro = false;
  };

  public vibrate(ms = 12): void {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch {
      // ignore unsupported vibration
    }
  }

  public sampleControl(): CarControlInput {
    let throttle = 0;
    let steer = 0;
    let handbrake = false;
    let nitro = false;

    // 1. Keyboard
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) throttle -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer += 1;
    if (this.keys.has('Space')) handbrake = true;
    if (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) nitro = true;

    // 2. Touch
    if (this.touch.throttle) throttle = 1;
    if (this.touch.brake) throttle = -1;
    if (this.touch.steerSlider !== null) {
      steer = this.touch.steerSlider;
    } else {
      if (this.touch.steerLeft) steer -= 1;
      if (this.touch.steerRight) steer += 1;
    }
    if (this.touch.drift) handbrake = true;
    if (this.touch.nitro) nitro = true;

    // 3. Optional Gyro Tilt
    if (this.tiltEnabled && Math.abs(this.gyroSteer) > 0.02 && steer === 0) {
      steer = this.gyroSteer;
    }

    // 4. Gamepad
    if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
      const pads = navigator.getGamepads();
      const pad = pads?.[0];
      if (pad) {
        const ax = pad.axes[0] ?? 0;
        if (Math.abs(ax) > 0.14) {
          steer = ax;
          this.activeDevice = 'gamepad';
        }
        const rt = pad.buttons[7]?.value ?? 0;
        const lt = pad.buttons[6]?.value ?? 0;
        if (rt > 0.1 || pad.buttons[0]?.pressed) {
          throttle = Math.max(throttle, rt || 1);
          this.activeDevice = 'gamepad';
        }
        if (lt > 0.1 || pad.buttons[1]?.pressed) {
          throttle = -Math.max(lt || 1, 0);
        }
        if (pad.buttons[2]?.pressed || pad.buttons[4]?.pressed) handbrake = true;
        if (pad.buttons[3]?.pressed || pad.buttons[5]?.pressed) nitro = true;

        const startNow = Boolean(pad.buttons[9]?.pressed);
        if (startNow && !this.gamepadPrevStart) this.onPausePressed?.();
        this.gamepadPrevStart = startNow;

        const camNow = Boolean(pad.buttons[8]?.pressed);
        if (camNow && !this.gamepadPrevCam) this.onCameraPressed?.();
        this.gamepadPrevCam = camNow;
      }
    }

    return {
      throttle: Math.max(-1, Math.min(1, throttle)),
      steer: Math.max(-1, Math.min(1, steer)),
      handbrake,
      nitro,
    };
  }

  public dispose(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.handleKeyDown);
      window.removeEventListener('keyup', this.handleKeyUp);
      window.removeEventListener('blur', this.clearAllInputs);
      window.removeEventListener('touchstart', this.handleTouchDetected);
      window.removeEventListener('deviceorientation', this.handleOrientation);
    }
  }
}
