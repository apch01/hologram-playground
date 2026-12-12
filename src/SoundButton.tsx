import { useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { setSound, soundEnabled } from "./sound";

export function SoundButton() {
  const [on, setOn] = useState(soundEnabled);
  return (
    <button
      aria-label="Sound effects"
      aria-pressed={on}
      title={on ? "Mute sound effects" : "Enable sound effects"}
      onClick={() => {
        setSound(!on);
        setOn(!on);
      }}
    >
      {on ? <Volume2 size={19} /> : <VolumeX size={19} />}
      Sound · {on ? "On" : "Off"}
    </button>
  );
}
