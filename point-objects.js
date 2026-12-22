/*function used to create the points (the coloured star points)*/
function createPoint(colour, image, text){
    return '<div class="outer point"><div class="middle ' + colour + ' point"><div class="inner point"> <img src="' + image + '" alt=""> <p>' + text + '</p></div></div></div>';
}

/*creating points*/
const purple = createPoint('purple', 'CW1.svg', 'Creative Writing');
const red =    createPoint('red',    'PP1.svg', 'Programming <br>Projects');
const yellow = createPoint('yellow', 'AM1.svg', 'About Me');
const green =  createPoint('green',  'SS2.svg', 'Soft Skills');
const blue =   createPoint('blue',   'ID1.svg', 'Interaction <br>Design');

/*populate carousel*/
document.querySelector('#CW .symbol').innerHTML = purple;
document.querySelector('#PP .symbol').innerHTML = red;
document.querySelector('#AM .symbol').innerHTML = yellow;
document.querySelector('#SS .symbol').innerHTML = green;
document.querySelector('#ID .symbol').innerHTML = blue;

/*populate animation*/
document.getElementById('animate_first').innerHTML = purple;
document.getElementById('animate_second').innerHTML = red;
document.getElementById('animate_third').innerHTML = yellow;
document.getElementById('animate_fourth').innerHTML = green;
document.getElementById('animate_fifth').innerHTML = blue;