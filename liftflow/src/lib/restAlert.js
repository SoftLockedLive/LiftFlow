import { useEffect, useRef, useState } from "react";

const KEY = "liftflow_rest_alert";

// The rest timer's end alert: three short beeps plus a vibration where the phone allows it
// (Android; iOS has no web vibration). The beeps are scheduled on the audio clock when rest
// starts, from the Start tap, which also unlocks audio on iOS. That keeps them on time
// even when the page's timers are throttled in the background.
export function useRestAlert() {
  const [enabled, setEnabled] = useState(true);
  const audio = useRef({ ctx: null, nodes: [], vibrateTimer: 0 });

  useEffect(() => {
    const timer = window.setTimeout(() => setEnabled(readEnabled()), 0);
    const state = audio.current;
    return () => {
      window.clearTimeout(timer);
      stopScheduled(state);
      state.ctx?.close?.().catch(() => {});
    };
  }, []);

  function toggle() {
    const next = !enabled;
    setEnabled(next);
    try {
      localStorage.setItem(KEY, next ? "on" : "off");
    } catch {
      // The preference just won't persist.
    }
    if (!next) stopScheduled(audio.current);
  }

  function schedule(seconds) {
    const state = audio.current;
    stopScheduled(state);
    if (!enabled || !(seconds > 0)) return;

    state.vibrateTimer = window.setTimeout(() => navigator.vibrate?.([200, 100, 200]), seconds * 1000);

    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      state.ctx ||= new AudioContext();
      const ctx = state.ctx;
      ctx.resume?.().catch(() => {});
      const start = ctx.currentTime + seconds;
      state.nodes = [0, 0.22, 0.44].map((offset, index) => {
        const at = start + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = index === 2 ? 1320 : 880;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.3, at + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
        osc.connect(gain).connect(ctx.destination);
        osc.start(at);
        osc.stop(at + 0.18);
        return osc;
      });
    } catch {
      // No audio on this device; the visual countdown still works.
    }
  }

  function cancel() {
    stopScheduled(audio.current);
  }

  return { enabled, toggle, schedule, cancel };
}

function readEnabled() {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

function stopScheduled(state) {
  window.clearTimeout(state.vibrateTimer);
  state.nodes.forEach((node) => {
    try {
      node.stop();
    } catch {
      // Already stopped.
    }
  });
  state.nodes = [];
}
