/**
 * Zero-dependency 2.5D Living Image Widget for SUPPORT DEVELOPER.
 * Uses assets/support-developer-badge.jfif with multiple motion presets
 * ('wave', 'heartbeat', 'hover', 'ripple', 'bounce', 'shimmer', 'tilt', 'auto'),
 * speed & intensity controls, specular cyan sheen, and click chord feedback.
 */
export function createSupportDeveloperImageWidget(container, userOptions = {}) {
  if (!container) {
    throw new Error('createSupportDeveloperImageWidget requires a valid DOM container element.');
  }

  const options = {
    imageSrc: './assets/support-developer-badge.jfif',
    motionMode: 'wave',
    speed: 1.0,
    intensity: 1.0,
    enableSoundFeedback: true,
    masterVolume: 70,
    onClick: null,
    ...userOptions,
  };

  let motionMode = options.motionMode;
  let speed = Math.max(0.2, Math.min(2.5, Number(options.speed) || 1.0));
  let intensity = Math.max(0.2, Math.min(2.0, Number(options.intensity) || 1.0));
  let volume = Math.max(0, Math.min(1, options.masterVolume / 100));
  let audioCtx = null;
  let pointerTiltX = 0;
  let pointerTiltY = 0;
  let clickBounce = 0;
  let noteStep = 0;
  let disposed = false;
  let rafId = 0;

  const AUTO_CYCLE = ['wave', 'heartbeat', 'hover', 'bounce', 'shimmer', 'tilt'];

  function playSupportChime() {
    if (!options.enableSoundFeedback || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtx) audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const scale = [329.63, 392.0, 440.0, 493.88, 587.33];
      const base = scale[noteStep % scale.length];
      noteStep += 1;

      [base, base * 1.25, base * 1.5].forEach((freq, idx) => {
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.03);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.03);
        gain.gain.exponentialRampToValueAtTime(
          (idx === 0 ? 0.12 : 0.06) * volume,
          now + idx * 0.03 + 0.02,
        );
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.03 + 0.36);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + idx * 0.03);
        osc.stop(now + idx * 0.03 + 0.38);
      });
    } catch {
      // Ignore audio autoplay errors
    }
  }

  const root = document.createElement('div');
  root.style.cssText = [
    'position: relative',
    'width: 100%',
    'height: 100%',
    'display: flex',
    'align-items: center',
    'justify-content: center',
    'perspective: 1100px',
    'user-select: none',
  ].join(';');

  const stage = document.createElement('div');
  stage.style.cssText = [
    'position: relative',
    'width: min(100%, 640px)',
    'aspect-ratio: 16 / 9',
    'border-radius: 18px',
    'overflow: hidden',
    'cursor: pointer',
    'box-shadow: 0 24px 60px rgba(15, 23, 42, 0.24)',
    'transform-style: preserve-3d',
    'will-change: transform',
  ].join(';');

  const img = document.createElement('img');
  img.src = options.imageSrc;
  img.alt = 'Support Developer 3D Emblem';
  img.draggable = false;
  img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
  stage.appendChild(img);

  const sheen = document.createElement('div');
  sheen.style.cssText = [
    'position: absolute',
    'inset: -40%',
    'pointer-events: none',
    'background: linear-gradient(115deg, transparent 40%, rgba(125, 211, 252, 0.24) 50%, transparent 60%)',
    'will-change: transform',
  ].join(';');
  stage.appendChild(sheen);

  stage.addEventListener('pointermove', (e) => {
    const rect = stage.getBoundingClientRect();
    pointerTiltX = ((e.clientX - rect.left) / rect.width - 0.5) * 16;
    pointerTiltY = -((e.clientY - rect.top) / rect.height - 0.5) * 11;
  });

  stage.addEventListener('pointerleave', () => {
    pointerTiltX = 0;
    pointerTiltY = 0;
  });

  stage.addEventListener('click', () => {
    clickBounce = 1.0;
    playSupportChime();
    options.onClick?.();
  });

  root.appendChild(stage);
  container.appendChild(root);

  let lastTime = performance.now();
  let phase = 0;

  function animate(now) {
    if (disposed) return;
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    phase += dt * speed;
    clickBounce *= 0.88;

    const active =
      motionMode === 'auto'
        ? AUTO_CYCLE[Math.floor(phase / 4.5) % AUTO_CYCLE.length]
        : motionMode;

    let tx = 0;
    let ty = 0;
    let rx = 0;
    let ry = 0;
    let rz = 0;
    let sc = 1;
    let sheenSpeed = 0.32;

    if (active === 'heartbeat') {
      const lub = Math.pow(Math.max(0, Math.sin(phase * 2.8)), 8);
      const dub = Math.pow(Math.max(0, Math.sin(phase * 2.8 - 0.55)), 10);
      const beat = lub * 0.65 + dub * 0.45;
      sc += beat * 0.045 * intensity;
      ty = -beat * 6 * intensity;
    } else if (active === 'hover') {
      tx = Math.sin(phase * 0.9) * 10 * intensity;
      ty = Math.sin(phase * 1.7) * 9 * intensity;
      rx = Math.sin(phase * 1.2) * 5 * intensity;
      ry = Math.sin(phase * 0.8) * 8 * intensity;
      rz = Math.cos(phase * 0.95) * 2.2 * intensity;
    } else if (active === 'bounce') {
      const hop = Math.pow(Math.max(0, Math.sin(phase * 2.6)), 4);
      ty = -hop * 14 * intensity;
      sc += hop * 0.03 * intensity;
    } else if (active === 'shimmer') {
      ry = Math.sin(phase * 0.8) * 4 * intensity;
      sheenSpeed = 0.72;
    } else if (active === 'tilt') {
      rx = Math.sin(phase * 0.9) * 4 * intensity;
      ry = Math.cos(phase * 0.7) * 6 * intensity;
    } else {
      ty = Math.sin(phase * 1.8) * 6 * intensity;
      rx = Math.sin(phase * 1.1) * 3.5 * intensity;
      ry = Math.cos(phase * 0.9) * 5 * intensity;
      sc += Math.sin(phase * 2.4) * 0.012 * intensity;
    }

    sc -= clickBounce * 0.035;
    stage.style.transform = `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) rotateX(${(rx + pointerTiltY).toFixed(2)}deg) rotateY(${(ry + pointerTiltX).toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) scale(${sc.toFixed(4)})`;

    const sweep = ((phase * sheenSpeed) % 2) - 1;
    sheen.style.transform = `translateX(${(sweep * 75).toFixed(1)}%)`;

    rafId = requestAnimationFrame(animate);
  }
  rafId = requestAnimationFrame(animate);

  return {
    pulse: () => {
      clickBounce = 1.0;
      playSupportChime();
    },
    setMotionMode: (mode) => {
      motionMode = mode;
    },
    setSpeed: (nextSpeed) => {
      speed = Math.max(0.2, Math.min(2.5, Number(nextSpeed) || 1));
    },
    setIntensity: (nextIntensity) => {
      intensity = Math.max(0.2, Math.min(2.0, Number(nextIntensity) || 1));
    },
    setMasterVolume: (percent) => {
      volume = Math.max(0, Math.min(1, percent / 100));
    },
    destroy: () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (audioCtx) audioCtx.close().catch(() => {});
      if (root.parentElement === container) container.removeChild(root);
    },
  };
}
