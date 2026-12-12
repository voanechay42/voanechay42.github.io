
const targetDate = new Date("2026-12-25T21:00:00Z").getTime();

const elements = {
    days: document.getElementById("days"),
    hours: document.getElementById("hours"),
    minutes: document.getElementById("minutes"),
    seconds: document.getElementById("seconds"),
    countdown: document.getElementById("countdown")
};

function updateCountdown() {
    const difference = targetDate - Date.now();

    if (difference <= 0) {
        elements.days.textContent = "00";
        elements.hours.textContent = "00";
        elements.minutes.textContent = "00";
        elements.seconds.textContent = "00";
        elements.countdown.innerHTML = '<span class="time-value">Событие началось</span>';
        return;
    }

    const days = Math.floor(difference / (1000 * 60 * 60 * 24));
    const hours = Math.floor((difference / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((difference / (1000 * 60)) % 60);
    const seconds = Math.floor((difference / 1000) % 60);

    elements.days.textContent = String(days).padStart(2, "0");
    elements.hours.textContent = String(hours).padStart(2, "0");
    elements.minutes.textContent = String(minutes).padStart(2, "0");
    elements.seconds.textContent = String(seconds).padStart(2, "0");
}

updateCountdown();
setInterval(updateCountdown, 1000);

/* Background waves */

const canvas = document.getElementById("backgroundCanvas");
const ctx = canvas.getContext("2d");

let width = 0;
let height = 0;
let particles = [];
let animationFrame;

function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    width = window.innerWidth;
    height = window.innerHeight;

    canvas.width = width * dpr;
    canvas.height = height * dpr;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    createParticles();
}

function createParticles() {
    particles = [];

    const spacing = width < 600 ? 38 : 48;
    const columns = Math.ceil(width / spacing);
    const rows = Math.ceil(height / spacing);

    for (let y = 0; y <= rows; y++) {
        for (let x = 0; x <= columns; x++) {
            particles.push({
                x: x * spacing,
                y: y * spacing,
                baseX: x * spacing,
                baseY: y * spacing,
                phase: Math.random() * Math.PI * 2,
                size: Math.random() * 1.1 + 0.35,
                opacity: Math.random() * 0.15 + 0.035
            });
        }
    }
}

let time = 0;

function drawBackground() {
    ctx.clearRect(0, 0, width, height);
    time += 0.004;

    for (const particle of particles) {
        const waveOne = Math.sin(particle.baseX * 0.004 + time + particle.phase) * 9;
        const waveTwo = Math.cos(particle.baseY * 0.006 + time * 0.7) * 7;

        const x = particle.baseX + waveOne;
        const y = particle.baseY + waveTwo;

        ctx.beginPath();
        ctx.arc(x, y, particle.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(210, 210, 210, ${particle.opacity})`;
        ctx.fill();
    }

    animationFrame = requestAnimationFrame(drawBackground);
}

window.addEventListener("resize", resizeCanvas);

resizeCanvas();
drawBackground();

document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
        cancelAnimationFrame(animationFrame);
    } else {
        drawBackground();
    }
});
