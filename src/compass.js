// Project the rear-camera axis (-device Z) onto the horizontal plane using
// the Device Orientation Z-X'-Y'' rotation convention. Screen roll does
// not change this axis, including when the UI switches to landscape.
export function cameraHeading(event) {
  if (!event.absolute || ![event.alpha, event.beta, event.gamma].every(Number.isFinite)) return null;
  const [a, b, g] = [event.alpha, event.beta, event.gamma].map(n => n * Math.PI / 180);
  const east = -Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g);
  const north = -Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g);
  if (Math.hypot(east, north) < 0.25) return null;
  return (Math.atan2(east, north) * 180 / Math.PI + 360) % 360;
}

export class Compass {
  constructor(correction) {
    this.correction = correction;
    this.abort = new AbortController();
  }
  async listen() {
    const api = window.DeviceOrientationEvent;
    if (!api) return false;
    if (api.requestPermission && await api.requestPermission(true) !== "granted") return false;
    if (this.abort.signal.aborted) return false;
    const receive = event => {
      if (!event.absolute) return;
      this.heading = cameraHeading(event);
      this.time = event.timeStamp;
    };
    for (const type of ["deviceorientationabsolute", "deviceorientation"])
      window.addEventListener(type, receive, {signal: this.abort.signal});
    return true;
  }
  read(now) {
    const age = now - this.time;
    if (!Number.isFinite(this.heading) || !(age >= 0 && age < 300)) return null;
    return (this.heading + this.correction + 360) % 360;
  }
  close() {
    this.abort.abort();
    this.heading = null;
  }
}
