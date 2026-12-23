const carousel = document.getElementById("carousel");
const items = document.querySelectorAll(".box");
const dotRow = document.querySelector(".carousel-dots");
const dots = document.querySelectorAll(".dot");
let currentItemIndex = 2; //about me
const statusText = document.getElementById("carouselStatus");

/* Visitors who have asked their system for less motion get no intro and
   no turning animation: the carousel jumps straight to the next section. */
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Only the open section can be reached with the keyboard or read by a
   screen reader. For the closed ones, "inert" switches off the text box
   (its links), and aria-hidden hides the section from screen readers.
   The closed teardrops can still be clicked with a mouse or a finger. */
function setClosed(item, closed) {
  item.lastElementChild.inert = closed; // the .text
  if (closed) item.setAttribute('aria-hidden', 'true');
  else item.removeAttribute('aria-hidden');
}
items.forEach(item => setClosed(item, true));

const angleStep = 360 / items.length;

/* How the carousel works
   ----------------------
   Think of two rows of drops: a FRONT ROW that runs across the screen close
   to us, and a BACK ROW further away, drawn smaller. The two rows are joined
   by U-turns just outside the left and right screen edges, like a
   racetrack seen from the stands. All drops move along this track together.

     - Front row: full size, facing us, tilted only slightly outwards
       (up to FRONT_TILT degrees at the screen edges).
     - Back row:  BACK_SCALE size, facing away (its back towards us), also
       tilted slightly outwards (BACK_TILT).
     - U-turns:   happen off screen, so we never see a drop shrink or turn
       around. It leaves the screen in one row and comes back in the other.

   Each box has an angle on the track (from the old carousel): 0deg is the
   front, 180deg is the back, positive angles are to the right. One shared
   angle (shownAngle) moves all drops together; each click moves them one
   step (72deg with five drops).

   Where the drops are (x) is set like keyframes: we pin it at a few angles
   and draw a smooth curve through those pins (see smoothCurve below).
     - 0deg   front:              in the middle of the front row
     - 72deg  side, at rest:      front row (SIDE_SHARE, SIDE_MIN)
     - 108deg U-turn:             off screen (EXIT_MARGIN past the edge)
     - 144deg back, at rest:      back row (BACK_SHARE, BACK_MIN)
     - 180deg the very back:      in the middle of the back row
   The rest positions grow with the screen width, but have a minimum
   distance from the middle (see the settings), so:
     - wide screen:   all five fit between the arrows
     - narrow screen: the side drops start to slide off the screen edges
     - phone:         the side drops are fully off screen; the back drops are
                      pulled in (to stay on screen) and more hidden behind the
                      front one

   A drop in the back row shows its back: the class "facing-away" hides its
   label there, so we don't see mirrored text. */

/* Settings to tweak */
/* Where the drops rest, as a share of the distance from the middle to the
   screen edge (so the spacing grows with the screen and the drops move at
   similar speeds on every screen), but never closer in than the minimum (so
   on narrow screens the side drops slide off the edges). */
const SIDE_SHARE = 0.82;  // side drops: centre at 82% of the way to the edge
const SIDE_MIN = 460;     // ...but at least this many px from the middle
const BACK_SHARE = 0.5;   // back drops: centre halfway to the edge
                          // (0.82 and 0.5 give the most even speeds between
                          // the three kinds of step on 1280-1920px screens)
const BACK_MIN = 260;     // ...but at least this many px from the middle
                          // (the front drop is 133px wide on each side)
const BACK_SCALE = 0.6;   // size of the back row (front row = 1)
const SIDE_SCALE = 0.99;  // size of the side drops at rest (middle drop = 1);
                          // front drops shrink this little bit towards the sides
const FRONT_TILT = 20;    // degrees a front drop is turned at the screen edge
const BACK_TILT = 10;     // degrees a back drop is turned at the screen edge
const EDGE_MARGIN = 5;    // on small screens, back drops stay this far inside the edge
const EXIT_MARGIN = 20;   // how far past the screen edge the U-turn is

const DROP_HALF_WIDTH = 133.333; // half of the teardrop's 266.667px width

/* currAngle is how far the carousel has turned (in degrees). While it is
   turning, shownAngle runs from where it was towards currAngle. */
let currAngle = 0;
let shownAngle = 0;

/* Made by measure() for the current screen size: */
let xCurve = () => 0;      // x for an angle from 0 to 180
let room = 1;              // px from the middle to the screen edge
let sideX = 1;             // px from the middle to a side drop at rest
let uTurnStart = 100;      // the angles between which a drop is fully off
let uTurnEnd = 116;        // screen: the U-turn happens there

const toRad = degrees => degrees * Math.PI / 180;

/* How far through the U-turn a drop is: 0 in the front row, 1 in the back
   row, and smoothly in between while it is off screen. */
function rowAt(a) {
  const t = Math.min(Math.max((a - uTurnStart) / (uTurnEnd - uTurnStart), 0), 1);
  return t * t * (3 - 2 * t); // "smoothstep": starts and ends gently
}

/* Size of a drop at angle a. In the front row it goes from 1 in the middle
   to SIDE_SCALE at the side position (and stays there further out). */
function scaleAt(a) {
  const towardsSide = Math.min(xCurve(a) / sideX, 1);
  const frontScale = 1 - (1 - SIDE_SCALE) * towardsSide;
  return frontScale + (BACK_SCALE - frontScale) * rowAt(a);
}

/* How far a drop is turned at angle a, in degrees: 0 = facing us,
   180 = facing away. Its slight tilt grows towards the screen edge. */
function turnAt(a) {
  const towardsEdge = Math.min(xCurve(a) / room, 1); // 0 in the middle, 1 at the edge
  const frontTurn = FRONT_TILT * towardsEdge;
  const backTurn = 180 - BACK_TILT * towardsEdge;
  return frontTurn + (backTurn - frontTurn) * rowAt(a);
}

/* Half the width a drop takes up on screen: smaller in the back row, and
   narrower the more it is turned (by cos(turn)). */
function visibleHalfWidth(a) {
  return DROP_HALF_WIDTH * scaleAt(a) * Math.abs(Math.cos(toRad(turnAt(a))));
}

/* A smooth curve through the points (xs[i], ys[i]), like a keyframed
   animation curve. It never overshoots: between two pins it stays between
   their values, so a drop at rest never sticks out further than planned.
   (This is "monotone cubic interpolation", Fritsch-Carlson method.) */
function smoothCurve(xs, ys) {
  const n = xs.length;
  const h = [], slope = [];
  for (let i = 0; i < n - 1; i++) {
    h[i] = xs[i + 1] - xs[i];
    slope[i] = (ys[i + 1] - ys[i]) / h[i];
  }
  // How steep the curve is at each pin. Flat at a peak or a valley.
  const m = [slope[0]];
  for (let i = 1; i < n - 1; i++) {
    if (slope[i - 1] * slope[i] <= 0) {
      m[i] = 0;
    } else {
      const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / slope[i - 1] + w2 / slope[i]);
    }
  }
  m[n - 1] = slope[n - 2];

  return x => {
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i];
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i]
         + (t3 - 2 * t2 + t) * h[i] * m[i]
         + (-2 * t3 + 3 * t2) * ys[i + 1]
         + (t3 - t2) * h[i] * m[i + 1];
  };
}

/* Pin the drops' positions for this screen size, and find where the
   U-turn can happen out of sight. */
function measure() {
  const rect = carousel.getBoundingClientRect();
  const boxLeft = parseFloat(getComputedStyle(items[0]).left) || 0;
  const centre = rect.left + boxLeft + rect.width / 2; // middle of the boxes
  room = Math.min(centre, window.innerWidth - centre); // centre to screen edge

  const side = angleStep;         // 72deg
  const back = 2 * angleStep;     // 144deg
  const exit = (side + back) / 2; // 108deg, halfway between side and back

  const xSide = Math.max(SIDE_MIN, SIDE_SHARE * room);
  sideX = xSide;
  // Pulled in on small screens so the back drops stay on screen.
  const xBack = Math.min(Math.max(BACK_MIN, BACK_SHARE * room),
                         room - EDGE_MARGIN - DROP_HALF_WIDTH * BACK_SCALE);
  // Fully off screen (and never closer in than the side position).
  const xExit = Math.max(room + EXIT_MARGIN + DROP_HALF_WIDTH, xSide);

  xCurve = smoothCurve([0, side, exit, back, 180], [0, xSide, xExit, xBack, 0]);

  // The U-turn happens while the drop is fully off screen. Use the full
  // front-row width to be on the safe side.
  const offScreen = a => xCurve(a) - DROP_HALF_WIDTH > room;
  uTurnStart = exit;
  uTurnEnd = exit;
  while (uTurnStart > side && offScreen(uTurnStart - 0.5)) uTurnStart -= 0.5;
  while (uTurnEnd < back && offScreen(uTurnEnd + 0.5)) uTurnEnd += 0.5;
  if (uTurnEnd - uTurnStart < 1) { uTurnStart = exit - 0.5; uTurnEnd = exit + 0.5; }
}

function render() {
  items.forEach((item, index) => {
    // The drop's angle on the track, between -180 and 180 degrees.
    let angle = (angleStep * index - shownAngle) % 360;
    if (angle > 180) angle -= 360;
    if (angle < -180) angle += 360;
    const side = Math.sign(angle) || 1; // -1 left, +1 right
    const a = Math.abs(angle);          // 0 at the front, 180 at the back

    const x = xCurve(a);
    const turn = turnAt(a);
    const scale = scaleAt(a);
    item.style.transform = `translateX(${side * x}px) scale(${scale}) rotateY(${side * turn}deg)`;
    // Front row above back row; within a row, drops nearer the middle on top.
    item.style.zIndex = Math.round(scale * 1000 - x / 10);
    item.classList.toggle('facing-away', turn > 90);
  });
}

measure();
render();
window.addEventListener('resize', () => { measure(); render(); });

/* Easing curves: they take the time passed (0 to 1) and return how far along
   the turn is (0 to 1). */
const easings = {
  linear: t => t,
  easeOut: t => 1 - (1 - t) * (1 - t),
  // starts fast and glides to a stop (close to cubic-bezier(0.19, 1, 0.22, 1))
  glide: t => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
};

/* The speed used by the next turn. The start-up animation changes it, the
   same way it used to change the CSS transition. */
let turnDuration = 200; // milliseconds
let turnEasing = easings.linear;
let animationFrame = null;

function rotateCarousel(direction) {
  currAngle += direction * angleStep;
  const from = shownAngle;
  const to = currAngle;
  const duration = turnDuration;
  const easing = turnEasing;
  const start = performance.now();

  cancelAnimationFrame(animationFrame);
  function step(now) {
    const t = duration > 0 ? Math.min((now - start) / duration, 1) : 1;
    shownAngle = from + (to - from) * easing(t);
    render();
    if (t < 1) animationFrame = requestAnimationFrame(step);
  }
  animationFrame = requestAnimationFrame(step);
}

/* Ways to turn the carousel
   -------------------------
   All of them call carouselMove(steps): +1 is one step to the right
   (the drop on the right comes to the front), -1 one step to the left,
   +2/-2 two steps (a back drop comes to the front). */

let ready = false;  // true once the start-up is done
let moving = false; // true from closing one section until the next is open

/* The shortest way round to section `index`: -2 to +2 steps. */
function stepsTo(index) {
  let steps = ((index - currentItemIndex) % items.length + items.length) % items.length;
  if (steps > items.length / 2) steps -= items.length;
  return steps;
}

// The dots: go to that section.
dots.forEach(dot => {
  dot.addEventListener("click", () => carouselMove(stepsTo(Number(dot.dataset.index))));
});

// Clicking a teardrop that isn't open turns the carousel to it; clicking the
// open one goes to its page (data-page in index.html). For the keyboard and
// screen readers, the "Go to ..." link in the text box does the same.
items.forEach((item, index) => {
  item.firstElementChild.addEventListener("click", () => {
    if (index !== currentItemIndex) carouselMove(stepsTo(index));
    else if (!moving && item.classList.contains('open')) window.location.href = item.dataset.page;
  });
});

/* The left and right arrow keys. */
document.addEventListener("keydown", event => {
  if (event.target.closest && event.target.closest('input, textarea, select')) return;
  if (event.key === 'ArrowLeft') { event.preventDefault(); carouselMove(-1); }
  if (event.key === 'ArrowRight') { event.preventDefault(); carouselMove(1); }
});

/* Swiping on a touch screen. A finger that moves sideways more than
   SWIPE_DISTANCE (and more sideways than up or down) is a swipe: the
   carousel turns, and the tap that might follow is cancelled, so a swipe
   that starts on a teardrop never opens it. A finger that hardly moves is
   a normal tap. Up-and-down still scrolls the page (touch-action in index.css). */
const SWIPE_DISTANCE = 40; // px
const swipeArea = document.querySelector("main");
let swipeStart = null;
let swipedAt = -Infinity;

swipeArea.addEventListener("pointerdown", event => {
  if (event.pointerType === 'mouse') return; // only fingers and pens
  swipeStart = { x: event.clientX, y: event.clientY };
});
swipeArea.addEventListener("pointerup", event => {
  if (!swipeStart) return;
  const dx = event.clientX - swipeStart.x;
  const dy = event.clientY - swipeStart.y;
  swipeStart = null;
  if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy)) {
    swipedAt = performance.now();
    carouselMove(dx < 0 ? 1 : -1); // finger to the left: the right-hand drop comes in
  }
});
swipeArea.addEventListener("pointercancel", () => { swipeStart = null; });
// Cancel the click that follows a swipe (before it reaches a drop or a link).
swipeArea.addEventListener("click", event => {
  if (performance.now() - swipedAt < 500) {
    event.preventDefault();
    event.stopPropagation();
  }
}, true);

/* Uncomment to automatically go to next slide every 5 seconds
setInterval(() => {
  carouselMove(1);
}, 5000);
*/

function carouselMove(steps){
  // Wait for the start-up, and for the last move to finish.
  if (!ready || moving || steps === 0) return;
  moving = true;
  closeBox(currentItemIndex);
  setTimeout(function () {
    rotateCarousel(steps);
    shiftCurrentBoxIndex(steps);
    updateDots();
  }, 350);
  setTimeout(function () {
    openBox(currentItemIndex)
  }, 700);
}

/* Mark the open section's dot (screen readers hear it as "current"). */
function updateDots() {
  dots.forEach(dot => {
    dot.setAttribute('aria-current', Number(dot.dataset.index) === currentItemIndex ? 'true' : 'false');
  });
}

/* Show the dots and accept input: the end of the start-up. */
function carouselReady() {
  dotRow.style.display = 'flex';
  updateDots();
  ready = true;
  openBox(currentItemIndex);
}


function closeBox(index){
  items[index].classList.remove('open');
  setClosed(items[index], true);
  items[index].firstElementChild.style['animation'] = 'close_symbol 0.25s ease-in-out forwards'; //close old
  items[index].lastElementChild.style['animation'] = 'close_text 0.1s linear forwards'; //close old
}

function shiftCurrentBoxIndex(steps){
  currentItemIndex = ((currentItemIndex + steps) % items.length + items.length) % items.length;
}

function openBox(index){
  setTimeout(() => {
    items[index].firstElementChild.style['animation'] = 'open_symbol 1s ease-in-out forwards'; //open new
    items[index].lastElementChild.style['animation'] = 'open_text 0.5s linear forwards 0.5s'; //open new
    items[index].classList.add('open');
    setClosed(items[index], false);
    if (statusText) statusText.textContent = items[index].getAttribute('aria-label');
    moving = false;
  }, 400)
};


/* Start-up
   --------
   The intro (the #startUp drops in index.html/index.css) spins five drops in
   the middle of the screen, then sends them off to the left one by one,
   0.2s apart. The carousel takes over from there: each carousel drop
   appears at the moment its intro drop has left the screen, at the left
   U-turn (off screen), so it looks like the same drop going round the track
   and coming back in along the back row. */

const introDrops = ['animate_first', 'animate_second', 'animate_third',
                    'animate_fourth', 'animate_fifth'].map(id => document.getElementById(id));
const INTRO_GAP = 200;   // ms between two intro drops (the animation-delay steps in index.css)
const SETTLE_TIME = 600; // ms for the last part of the start-up, slowing down

/* Put the intro drops exactly where the front carousel drop is, so they
   have the same size and height. The carousel boxes are still hidden, so
   show the front one invisibly for a moment to measure it. */
function alignIntro() {
  const front = items[0]; // at the front before the carousel has turned
  front.style.visibility = 'hidden';
  front.style.display = 'flex';
  const drop = front.querySelector('.outer').getBoundingClientRect();
  front.style.display = '';
  front.style.visibility = '';

  introOffset = drop.left + drop.width / 2 - window.innerWidth / 2; // intro drops are centred on the screen
  introDrops.forEach(intro => {
    intro.style.top = drop.top + 'px';
    intro.style.translate = introOffset + 'px 0'; // separate from the animated rotation (transform)
  });
}
let introOffset = 0; // px the intro drops are moved sideways to line up

/* Send the intro drops off to the left, speeding up as they go, so that
   when they cross the screen edge they move exactly as fast as the
   carousel drops do at that spot during the fast part of the start-up.
   (Like a car joining a motorway at the speed of the traffic.)
   Each drop starts moving at EXIT_START of its own CSS animation, just
   before its spin ends, as the old CSS version did. */
const EXIT_START = 950; // ms into each drop's own animation (50% of 1.9s)

function runIntroExit() {
  // Where a front-row drop's centre crosses the screen edge, and how fast it
  // goes there while the carousel turns angleStep every INTRO_GAP ms.
  let edgeAngle = 0;
  while (edgeAngle < 180 && xCurve(edgeAngle) < room) edgeAngle += 0.25;
  const dxPerDegree = xCurve(edgeAngle + 0.5) - xCurve(edgeAngle - 0.5); // over 1 degree
  const carouselSpeed = dxPerDegree * angleStep / INTRO_GAP; // px per ms

  // Speeding up evenly (x = k * t^2, so speed = 2 * k * t), the drop reaches
  // that speed exactly when its centre gets to the screen edge.
  const toEdge = window.innerWidth / 2 + introOffset; // centre to the left edge
  const k = carouselSpeed * carouselSpeed / (4 * toEdge);

  const animations = introDrops.map(intro => intro.getAnimations()[0]);

  function frame() {
    let allGone = true;
    introDrops.forEach((intro, i) => {
      const animation = animations[i];
      if (!animation) return;
      const delay = animation.effect.getTiming().delay;
      // Time since the animation started (it keeps counting after the
      // animation itself has finished), minus its delay and EXIT_START.
      if (animation.startTime === null) { allGone = false; return; } // not started yet
      const t = document.timeline.currentTime - animation.startTime - delay - EXIT_START;
      const x = t > 0 ? k * t * t : 0;
      intro.style.translate = (introOffset - x) + 'px 0';
      if (intro.getBoundingClientRect().right > 0) allGone = false;
    });
    if (!allGone) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/* Run the start-up, one frame at a time:
   1. wait until the first intro drop has left the screen on the left;
   2. turn the carousel 72deg every INTRO_GAP ms, the same pace as the intro
      drops leave, so carousel drop i is at the left U-turn (-108deg) just as
      intro drop i has gone, and show it there;
   3. once all five are out, slow down until About Me is at the front. */
function runStartUp() {
  const uTurn = (angleStep + 2 * angleStep) / 2;            // 108deg
  const lastShown = uTurn + angleStep * (items.length - 1); // 396deg
  const finalAngle = angleStep * currentItemIndex + 360;    // 504deg: About Me at the front
  const speed = angleStep / INTRO_GAP;                      // degrees per ms
  let startTime = null;

  function frame(now) {
    if (startTime === null) {
      if (introDrops[0].getBoundingClientRect().right > 0) {
        requestAnimationFrame(frame); // the first intro drop is still on screen
        return;
      }
      startTime = now;
    }

    const t = now - startTime;
    const fastTime = (lastShown - uTurn) / speed; // until the last drop is shown
    if (t < fastTime) {
      shownAngle = uTurn + speed * t;
    } else {
      // Slow down smoothly, starting at the same speed (ease-out).
      const p = Math.min((t - fastTime) / SETTLE_TIME, 1);
      shownAngle = lastShown + (finalAngle - lastShown) * (1 - (1 - p) * (1 - p));
    }

    // Show each drop when it reaches the left U-turn.
    items.forEach((item, index) => {
      if (shownAngle >= uTurn + angleStep * index) item.style.display = 'flex';
    });
    render();

    if (shownAngle < finalAngle) {
      requestAnimationFrame(frame);
    } else {
      currAngle = finalAngle;
      turnDuration = 1500;
      turnEasing = easings.glide;
      carouselReady();
    }
  }
  requestAnimationFrame(frame);
}

// After all scripts have run (point-objects.js fills in the drops).
document.addEventListener('DOMContentLoaded', () => {
  if (reduceMotion) {
    // No intro: show the carousel straight away with About Me open.
    document.getElementById('startUp').style.display = 'none';
    currAngle = shownAngle = angleStep * currentItemIndex + 360;
    items.forEach(item => { item.style.display = 'flex'; });
    render();
    turnDuration = 0;
    carouselReady();
    return;
  }
  alignIntro();
  runIntroExit();
  runStartUp();
});

window.addEventListener('load', () => {
  measure(); // again, now that everything (fonts, images) has loaded
  render();
});
