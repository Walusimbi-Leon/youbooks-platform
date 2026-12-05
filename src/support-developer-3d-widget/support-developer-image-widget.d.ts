import type { SupportMotionMode } from './support-developer-3d.js';

export interface SupportImageOptions {
  imageSrc?: string;
  motionMode?: SupportMotionMode;
  speed?: number;
  intensity?: number;
  enableSoundFeedback?: boolean;
  masterVolume?: number;
  onClick?: () => void;
}

export interface SupportImageController {
  pulse: () => void;
  setMotionMode: (mode: SupportMotionMode) => void;
  setSpeed: (nextSpeed: number) => void;
  setIntensity: (nextIntensity: number) => void;
  setMasterVolume: (percent: number) => void;
  destroy: () => void;
}

export declare function createSupportDeveloperImageWidget(
  container: HTMLElement,
  options?: SupportImageOptions,
): SupportImageController;
