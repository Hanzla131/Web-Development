// ============================
// MOBILE MENU
// ============================

const menuBtn = document.getElementById("menu-btn");
const navLinks = document.getElementById("nav-links");

menuBtn.addEventListener("click", ()=>{

    navLinks.classList.toggle("active");

});


// Close menu after clicking link

document.querySelectorAll(".nav-links a")
.forEach(link=>{

    link.addEventListener("click",()=>{

        navLinks.classList.remove("active");

    });

});


// ============================
// DARK / LIGHT MODE
// ============================

const themeBtn = document.getElementById("theme-btn");

themeBtn.addEventListener("click",()=>{

    document.body.classList.toggle("light");

    if(document.body.classList.contains("light")){

        themeBtn.innerHTML="🌙";

    }

    else{

        themeBtn.innerHTML="☀️";

    }

});


// ============================
// TYPING EFFECT
// ============================

const text =
"Web Development Learner & Future Engineer";

const typing =
document.getElementById("typing");

let index = 0;

function typeWriter(){

    if(index < text.length){

        typing.innerHTML += text.charAt(index);

        index++;

        setTimeout(typeWriter,80);

    }

}

window.addEventListener("load",()=>{

    typeWriter();

});


// ============================
// SCROLL REVEAL
// ============================

const sections =
document.querySelectorAll(".section");

function reveal(){

    sections.forEach(section=>{

        let position =
        section.getBoundingClientRect().top;

        if(position < window.innerHeight - 100){

            section.style.opacity="1";

            section.style.transform=
            "translateY(0)";

        }

    });

}


sections.forEach(section=>{

    section.style.opacity="0";

    section.style.transform=
    "translateY(50px)";

    section.style.transition=
    "1s";

});


window.addEventListener(
"scroll",
reveal
);

reveal();


// ============================
// IMAGE LIGHTBOX
// ============================

const images =
document.querySelectorAll(".gallery img");

const viewer =
document.getElementById("imageViewer");

const viewerImage =
document.getElementById("viewerImage");

const closeViewer =
document.querySelector(".close-viewer");


images.forEach(image=>{

    image.addEventListener("click",()=>{

        viewer.style.display="flex";

        viewerImage.src=image.src;

    });

});


closeViewer.addEventListener("click",()=>{

    viewer.style.display="none";

});


viewer.addEventListener("click",(e)=>{

    if(e.target === viewer){

        viewer.style.display="none";

    }

});


// ============================
// BACK TO TOP
// ============================

const topBtn =
document.getElementById("top-btn");

window.addEventListener("scroll",()=>{

    if(window.scrollY > 500){

        topBtn.style.display="block";

    }

    else{

        topBtn.style.display="none";

    }

});


topBtn.addEventListener("click",()=>{

    window.scrollTo({

        top:0,

        behavior:"smooth"

    });

});


// ============================
// ACTIVE NAVIGATION
// ============================

const allSections =
document.querySelectorAll("section[id]");

const navItems =
document.querySelectorAll(".nav-links a");

function updateActiveNav(){

    let current="";

    allSections.forEach(section=>{

        let top =
        section.getBoundingClientRect().top;

        let height =
        section.offsetHeight;

        if(
            top <= 160 &&
            top + height > 160
        ){

            current=section.id;

        }

    });


    navItems.forEach(link=>{

        link.classList.remove("active-link");

        if(
            link.getAttribute("href")
            === "#" + current
        ){

            link.classList.add("active-link");

        }

    });

}


window.addEventListener(
"scroll",
updateActiveNav
);

updateActiveNav();


// ============================
// MUSIC PERMISSION POPUP
// ============================

const music =
document.getElementById("background-music");

const musicPopup =
document.getElementById("music-popup");

const yesMusic =
document.getElementById("yes-music");

const noMusic =
document.getElementById("no-music");


yesMusic.addEventListener("click",()=>{

    music.play();

    musicPopup.style.display="none";

});


noMusic.addEventListener("click",()=>{

    musicPopup.style.display="none";

});


// ============================
// FADE ANIMATION
// ============================

const fadeElements =
document.querySelectorAll(".gallery img, .card");

function fadeAnimation(){

    fadeElements.forEach(element=>{

        const position =
        element.getBoundingClientRect().top;

        if(position < window.innerHeight - 80){

            element.classList.add("show");

        }

    });

}


window.addEventListener(
"scroll",
fadeAnimation
);

fadeAnimation();