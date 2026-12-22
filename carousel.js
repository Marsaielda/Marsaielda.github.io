const carousel = document.getElementById("carousel");
const items = document.querySelectorAll(".box");
const prevBtn = document.getElementById("prevBtn");
const nextBtn = document.getElementById("nextBtn");
let currAngle = 0;
let currentItemIndex = 2; //about me

const angleStep = 360 / items.length;

/* Place the boxes around a circle. The radius is the distance from the centre
   to the middle of each side of a regular polygon with one side per box, so
   neighbouring boxes meet at their edges instead of cutting through each other. */
function placeBoxes() {
  // The boxes are hidden (display: none) until the intro has played, so measure
  // the carousel instead: it is as wide as one box (both are 70vw).
  const boxWidth = carousel.offsetWidth;
  const radius = boxWidth / (2 * Math.tan(Math.PI / items.length));
  items.forEach((item, index) => {
    const angle = angleStep * index;
    item.style.transform = `rotateY(${angle}deg) translateZ(${radius}px)`;
  });
}
placeBoxes();
window.addEventListener('resize', placeBoxes);

function rotateCarousel(direction) {
  currAngle += direction * angleStep;
  carousel.style.transform = `rotateY(${currAngle * -1}deg)`;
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
  carousel.style['transition'] = 'transform 0.2s linear';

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
    carousel.style['transitionDuration'] = '0.5s';
    carousel.style['transitionTimingFunction'] = 'ease-out';
    rotateCarousel(1);
  }, 1400 + (200*items.length));

  setTimeout(() => {
    carousel.style['transitionDuration'] = '1.5s';
    carousel.style['transitionTimingFunction'] = 'cubic-bezier(0.19, 1, 0.22, 1)';
    prevBtn.style.display = 'flex';
    nextBtn.style.display = 'flex';
    openBox(currentItemIndex);
  }, 1500 + (200*items.length));
  
});

