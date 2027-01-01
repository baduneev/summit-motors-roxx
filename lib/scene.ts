export type SceneProps = {
  progress: React.MutableRefObject<number>;
  config: boolean;
  color: string;
  lights: boolean;
  doors: boolean;
  outdoor: boolean;
  quality: "high" | "balanced" | "performance";
  camera: { preset: string; id: number };
  wheels: number;
  onLoad: (percent: number) => void;
  onError: () => void;
  onHotspot: (index: number) => void;
};

// Chromium may report 8 GB even on larger devices. Prefer a conservative
// starting budget and leave High as an explicit override on those systems.
export function initialQuality(): SceneProps["quality"] {
  const memory =
    (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  if (memory <= 4 || navigator.hardwareConcurrency <= 4 || innerWidth < 650)
    return "performance";
  return memory > 8 && navigator.hardwareConcurrency >= 12
    ? "high"
    : "balanced";
}
