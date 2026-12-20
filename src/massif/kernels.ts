// These same functions are interpolated into the live shader programs and the
// source view. Keep their inputs local so the extract can stand on its own.
export const kernels = [
  `float contour(float height) {
  float h = height * 16.0;
  float edge = abs(fract(h) - 0.5);
  return 1.0 - smoothstep(
    0.0, fwidth(h) * 1.4, edge
  );
}`,
  `float wave(float year, float cursor) {
  float d = (year - cursor) * 54.0;
  return exp(-d * d * 0.38);
}`,
  `float signal(float arc, float time) {
  float gap = time - arc;
  float tail = exp(-abs(gap) * 15.0);
  return tail * smoothstep(
    -0.02, 0.0, gap
  );
}`,
  `vec3 gather(vec3 start, vec3 page,
            float t, float delay) {
  float k = smoothstep(
    delay, delay + 0.48, t
  );
  return mix(start, page, k);
}`,
  `vec3 transmit(float depth) {
  vec3 loss = vec3(0.13, 0.05, 0.027);
  return exp(-loss * depth);
}`,
  `vec3 transport(vec3 a, vec3 b,
               float seed, float t) {
  float k = smoothstep(
    0.011 + 0.52 * seed,
    0.480 + 0.515 * seed, t
  );
  return mix(a, b, k);
}`,
  `vec3 alignRay(vec2 mark, float z) {
  float distanceToEye = 4.0 - z;
  return vec3(
    mark * distanceToEye, z
  );
}`,
  `float conductor(float distanceIn,
                float lane, float t) {
  float phase = distanceIn * 2.2;
  float wave = fract(phase + lane + t);
  return exp(-wave * 6.0);
}`,
];
export const sources = [
  ["Zugspitze", "Elevation contours", "alpine", "fragment"],
  ["Zenarios", "Annual path samples", "finance", "vertex"],
  ["Undercurrent", "Signal propagation", "under", "fragment"],
  ["PaperScores", "Typesetting in space", "paper", "vertex"],
  ["Apnoe", "Light absorption", "sea", "fragment"],
  ["Timeline", "Surface interpolation", "chronos", "vertex"],
  ["Massif", "Perspective alignment", "finale", "vertex"],
  ["Munich", "Copper traces", "zoom", "fragment"],
];
