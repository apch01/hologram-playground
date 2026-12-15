import type { HandFrame } from "./mimic";

const names: Record<string, string> = {
  Closed_Fist: "Closed fist",
  Open_Palm: "Open palm",
  Thumb_Up: "Thumbs up",
  Thumb_Down: "Thumbs down",
  Pointing_Up: "Pointing up",
  Victory: "Victory",
  ILoveYou: "I love you",
};
export function handOverlay(
  c: CanvasRenderingContext2D,
  { landmarks, gestures }: HandFrame,
) {
  c.clearRect(0, 0, 1000, 1000);
  const labels = landmarks.map((points, index) => {
    c.strokeStyle = index ? "#ffac34" : "#39ffdf";
    c.fillStyle = "#fff";
    c.lineWidth = 5;
    for (const path of [
      [0, 1, 2, 3, 4],
      [0, 5, 6, 7, 8],
      [5, 9, 10, 11, 12],
      [9, 13, 14, 15, 16],
      [13, 17, 18, 19, 20],
      [17, 0],
    ]) {
      c.beginPath();
      for (const i of path) c.lineTo(points[i].x * 1000, points[i].y * 1000);
      c.stroke();
    }
    for (const p of points) {
      c.beginPath();
      c.arc(p.x * 1000, p.y * 1000, 7, 0, 2 * Math.PI);
      c.fill();
      c.stroke();
    }
    const best = gestures[index]?.[0];
    return best && best.score >= 0.5 && names[best.categoryName]
      ? names[best.categoryName] + " " + Math.round(best.score * 100) + "%"
      : "Hand detected";
  });
  return labels.join(" · ") || "Show one or two hands";
}
