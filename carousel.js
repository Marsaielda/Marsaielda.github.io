const carousel = document.getElementById("carousel");
const items = document.querySelectorAll(".box");
const prevBtn = document.getElementById("prevBtn");
const nextBtn = document.getElementById("nextBtn");
let currentItemIndex = 2; //about me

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
    const t = Math.min((now - start) / duration, 1);
    shownAngle = from + (to - from) * easing(t);
    render();
    if (t < 1) animationFrame = requestAnimationFrame(step);
  }
  animationFrame = requestAnimationFrame(step);
}

prevBtn.addEventListener("click", () => carouselMove(-1));
nextBtn.addEventListener("click", () => carouselMove(1));

/* Uncomment to automatically go to next slide every 5 seconds
setInterval(() => {
  nextBtn.click();
}, 5000);
*/

function carouselMove(direction){
  closeBox(currentItemIndex);
  setTimeout(function () {
    rotateCarousel(direction);
    shiftCurrentBoxIndex(direction);
  }, 350);
  setTimeout(function () {
    openBox(currentItemIndex)
  }, 700);
}


function closeBox(index){
  items[index].firstElementChild.style['animation'] = 'close_symbol 0.25s ease-in-out forwards'; //close old
  items[index].lastElementChild.style['animation'] = 'close_text 0.1s linear forwards'; //close old
}

function shiftCurrentBoxIndex(direction){
  currentItemIndex = (currentItemIndex + direction) % items.length;
  if(currentItemIndex < 0){ currentItemIndex = items.length - 1};
}

function openBox(index){
  setTimeout(() => {
    items[index].firstElementChild.style['animation'] = 'open_symbol 1s ease-in-out forwards'; //open new
    items[index].lastElementChild.style['animation'] = 'open_text 0.5s linear forwards 0.5s'; //open new
  }, 400)
};


window.addEventListener('load', () => {
  measure(); // again, now that everything (fonts, images) has loaded
  render();
  turnDuration = 200;
  turnEasing = easings.linear;

  rotateCarousel(1);
  setTimeout(() => {

    items.forEach((item, index) => {
      setTimeout(() => {
        rotateCarousel(1);
        item.style.display = 'flex';
      }, index*200);
    });
  }, 1400);

  setTimeout(() => {
    turnDuration = 500;
    turnEasing = easings.easeOut;
    rotateCarousel(1);
  }, 1400 + (200*items.length));

  setTimeout(() => {
    turnDuration = 1500;
    turnEasing = easings.glide;
    prevBtn.style.display = 'flex';
    nextBtn.style.display = 'flex';
    openBox(currentItemIndex);
  }, 1500 + (200*items.length));

});
