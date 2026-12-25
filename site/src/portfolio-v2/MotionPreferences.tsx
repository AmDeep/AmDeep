import type { ChangeEvent } from "react";
import "./portfolio-v2.css";

/**
 * Props: all visualization preferences are controlled by the host. Update
 * callbacks are called with the new value; `reducedMotion` should reflect the
 * user's effective reduced-motion state (system preference or app override).
 * `onResetVisualizations` is invoked only by the explicit reset button.
 */
export interface MotionPreferencesProps {
  playing: boolean;
  onPlayingChange: (playing: boolean) => void;
  ambientIntensity: number;
  onAmbientIntensityChange: (intensity: number) => void;
  parallaxEnabled: boolean;
  onParallaxEnabledChange: (enabled: boolean) => void;
  reducedMotion: boolean;
  onResetVisualizations: () => void;
}

export function MotionPreferences({
  playing,
  onPlayingChange,
  ambientIntensity,
  onAmbientIntensityChange,
  parallaxEnabled,
  onParallaxEnabledChange,
  reducedMotion,
  onResetVisualizations,
}: MotionPreferencesProps) {
  const boundedIntensity = Math.max(0, Math.min(100, Math.round(ambientIntensity)));
  const handleIntensity = (event: ChangeEvent<HTMLInputElement>) => {
    onAmbientIntensityChange(Number(event.currentTarget.value));
  };

  return (
    <section className="portfolio-v2 pv2-motion-panel" aria-labelledby="pv2-motion-title">
      <header className="pv2-motion-panel__head">
        <p className="pv2-kicker">Your viewing controls</p>
        <h2 id="pv2-motion-title">Motion & visualizations</h2>
        <p>Adjust the live portfolio visuals. These settings do not change project content.</p>
      </header>

      <div className="pv2-motion-panel__controls">
        <label className="pv2-motion-control" htmlFor="pv2-motion-playing">
          <span className="pv2-motion-control__label">
            Ambient motion
            <span className="pv2-motion-control__hint">Play or pause animated visuals</span>
          </span>
          <input
            id="pv2-motion-playing"
            type="checkbox"
            role="switch"
            checked={playing}
            onChange={(event) => onPlayingChange(event.currentTarget.checked)}
            aria-label={playing ? "Pause ambient motion" : "Play ambient motion"}
            data-testid="input-motion-playing"
          />
        </label>

        <label className="pv2-motion-control pv2-motion-control--range" htmlFor="pv2-ambient-intensity">
          <span className="pv2-motion-control__label">
            Ambient intensity
            <span className="pv2-motion-control__hint">Lower the visual activity</span>
          </span>
          <input
            id="pv2-ambient-intensity"
            type="range"
            min={0}
            max={100}
            step={5}
            value={boundedIntensity}
            onChange={handleIntensity}
            aria-label="Ambient intensity percentage"
            data-testid="input-ambient-intensity"
          />
          <output className="pv2-motion-control__value" htmlFor="pv2-ambient-intensity">
            {boundedIntensity}%
          </output>
        </label>

        <label className="pv2-motion-control" htmlFor="pv2-parallax-enabled">
          <span className="pv2-motion-control__label">
            Pointer parallax
            <span className="pv2-motion-control__hint">Depth response to pointer movement</span>
          </span>
          <input
            id="pv2-parallax-enabled"
            type="checkbox"
            role="switch"
            checked={parallaxEnabled}
            onChange={(event) => onParallaxEnabledChange(event.currentTarget.checked)}
            aria-label="Enable pointer parallax"
            data-testid="input-parallax-enabled"
          />
        </label>
      </div>

      <footer className="pv2-motion-panel__footer">
        <p className="pv2-motion-panel__status" role="status" aria-live="polite">
          {reducedMotion
            ? "Reduced motion is active. Ambient motion and parallax should remain minimized."
            : "Motion preference follows the controls above."}
        </p>
        <button
          className="pv2-motion-panel__reset"
          type="button"
          onClick={onResetVisualizations}
          data-testid="button-reset-visualizations"
        >
          Reset visualizations
        </button>
      </footer>
    </section>
  );
}
