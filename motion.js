const stiffness = 95;
const damping = 2 * Math.sqrt(stiffness);
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const mod = (value, n) => ((value % n) + n) % n;
export const count = 12;

export function spring(state, target, dt, tolerance = .0005) {
  const step = dt / 3;
  for (let i = 0; i < 3; i++) {
    state.velocity += (stiffness * (target - state.position) - damping * state.velocity) * step;
    state.position += state.velocity * step;
  }
  if (Math.abs(target - state.position) > tolerance || Math.abs(state.velocity) > tolerance) return true;
  state.position = target;
  state.velocity = 0;
  return false;
}

export function ringPose(body, position, width, height) {
  const step = Math.PI / 6;
  const angle = (mod(body - position + 6, count) - 6) * step;
  const cosine = Math.cos(angle);
  const radius = .62 * width;
  const perspective = 1.65 * width;
  const depth = radius * (1 - cosine);
  const ratio = perspective / (perspective + depth);
  const slots = Math.abs(angle) / step;
  const scale = ratio * (1 + .08 * clamp(1 - slots, 0, 1));
  return {
    x: .5 * width + radius * Math.sin(angle) * ratio,
    bottom: height - (.36 * height + (height - 34 - .36 * height) * ratio),
    scale, opacity: clamp((cosine + .55) / .3, 0, 1),
    blur: slots <= 1 ? 1.8 * slots : Math.min(1.8 + (slots - 1) * 2, 6.5),
    z: Math.round(scale * 1000)
  };
}

export function advanceClassic(body, index, target, dt, dragging, reduced) {
  const goal = mod(index - target, count);
  if (reduced) {
    Object.assign(body, {goal, follow:goal, position:goal, velocity:0, from:null});
    return false;
  }
  if (Math.abs(goal - body.goal) > count / 2) body.from = body.position;
  body.goal = goal;
  const lag = dragging ? .016 : body.from !== null ? .1 : .03 + .04 * Math.min(goal, 4);
  body.follow += (goal - body.follow) * (1 - Math.exp(-dt / lag));
  if (Math.abs(goal - body.follow) < .0006) body.follow = goal;
  const moving = spring(body, body.follow, dt, .0006);
  if (Math.abs(body.position - goal) < .02) body.from = null;
  return moving || body.follow !== goal;
}

export function classicPose(body, width) {
  let place = body.position;
  let exit = place < 0 ? Math.min(-place, 1.4) : -1;
  if (body.from !== null) {
    const progress = clamp(Math.abs(place - body.from) / Math.abs(body.goal - body.from), 0, 1);
    if (body.goal > body.from) {
      if (progress < .5) exit = 2.8 * progress;
      else place = body.goal + 2 * (1 - progress);
    } else if (progress < .5) place = body.from + 2 * progress;
    else exit = 2.8 * (1 - progress);
  }
  if (exit >= 0) return {
    x: width * (.3 - .55 * exit), bottom: 22 - 22 * exit,
    scale: 1 + .14 * exit, opacity: Math.max(0, 1 - 1.05 * exit),
    blur: 4 * Math.min(exit, 1), z: 1100
  };
  return {
    x: width * (.3 + .32 * place), bottom: 22 + 22 * place,
    scale: .76 ** place,
    opacity: place <= 3 ? 1 - .13 * place : Math.max(0, .61 * (4 - place)),
    blur: Math.min(.9 * place, 3.2), z: 1000 - Math.round(10 * place)
  };
}
