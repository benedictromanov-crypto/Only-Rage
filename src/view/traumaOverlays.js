// Overlays de trauma (olho perdido e sangramento) em #trauma-layer.
import { clamp } from '../state.js';

const EYE_LOST = 'assets/ui/overlay_eye_lost.png';
const BLOOD = 'assets/ui/overlay_blood_vignette.png';
const traumaLayer = document.getElementById('trauma-layer');

function overlay(src, fallbackClass) {
  const wrap = document.createElement('div');
  wrap.className = 'trauma-overlay';
  wrap.hidden = true;
  const img = document.createElement('img');
  img.className = 'trauma-img';
  img.alt = '';
  wrap.appendChild(img);
  traumaLayer.appendChild(wrap);
  img.onerror = () => {
    img.remove();
    wrap.classList.add(fallbackClass);
  };
  img.src = src;
  return wrap;
}

const eyeOverlay = overlay(EYE_LOST, 'eye-mask-fallback');
const bloodOverlay = overlay(BLOOD, 'blood-fallback');

export function renderTraumaOverlays(state) {
  const { limbs, bleeding } = state.player;
  eyeOverlay.hidden = limbs.eye.status !== 'severed';
  bloodOverlay.hidden = !(bleeding > 0);
  bloodOverlay.style.opacity = bleeding > 0 ? String(clamp(0, 1, 0.3 + bleeding * 0.14)) : '';
}
