/* ---------- Countdown ---------- */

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

/* ---------- Mouse tracking ---------- */

const mouse = { x: -9999, y: -9999, active: false };

window.addEventListener("mousemove", (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
});

window.addEventListener("mouseleave", () => {
    mouse.active = false;
});

window.addEventListener("touchmove", (e) => {
    const t = e.touches[0];
    if (t) {
        mouse.x = t.clientX;
        mouse.y = t.clientY;
        mouse.active = true;
    }
}, { passive: true });

window.addEventListener("touchend", () => {
    mouse.active = false;
});

/* ---------- Background dots: хаотичные волны ---------- */

const dotsCanvas = document.getElementById("dotsCanvas");
const dotsCtx = dotsCanvas.getContext("2d");

let dots = [];
let dotsW = 0;
let dotsH = 0;
let dotsTime = 0;

function initDots() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    dotsW = window.innerWidth;
    dotsH = window.innerHeight;

    dotsCanvas.width = dotsW * dpr;
    dotsCanvas.height = dotsH * dpr;
    dotsCanvas.style.width = dotsW + "px";
    dotsCanvas.style.height = dotsH + "px";
    dotsCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    dots = [];

    const spacing = 34;
    const cols = Math.ceil(dotsW / spacing) + 1;
    const rows = Math.ceil(dotsH / spacing) + 1;

    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            dots.push({
                x: x * spacing,
                y: y * spacing,
                phase: Math.random() * Math.PI * 2,
                speed: 0.5 + Math.random() * 1.8,
                base: 0.03 + Math.random() * 0.05,
                amp: 0.14 + Math.random() * 0.26,
                size: 0.7 + Math.random() * 1.0,
                waveOffset: Math.random() * Math.PI * 2
            });
        }
    }
}

function drawDots(dtSec) {
    dotsTime += dtSec;
    dotsCtx.clearRect(0, 0, dotsW, dotsH);

    for (const d of dots) {
        /* две волны: «хаотичная» по фазе + пространственная по диагонали */
        const pulse = (Math.sin(d.phase + dotsTime * d.speed) + 1) * 0.5;
        const spatial =
            (Math.sin(d.x * 0.012 + d.y * 0.009 + dotsTime * 1.1 + d.waveOffset) + 1) * 0.5;

        const combined = pulse * 0.55 + spatial * 0.45;
        const alpha = d.base + combined * d.amp;

        dotsCtx.beginPath();
        dotsCtx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
        dotsCtx.fillStyle = `rgba(235, 235, 235, ${alpha})`;
        dotsCtx.fill();

        /* мягкое свечение у самых ярких точек */
        if (alpha > 0.14) {
            dotsCtx.beginPath();
            dotsCtx.arc(d.x, d.y, d.size * 3.2, 0, Math.PI * 2);
            dotsCtx.fillStyle = `rgba(220, 220, 220, ${alpha * 0.18})`;
            dotsCtx.fill();
        }
    }
}

/* ---------- Snowflakes with mouse repulsion ---------- */

const snowCanvas = document.getElementById("snowCanvas");
const snowCtx = snowCanvas.getContext("2d");

let snowflakes = [];
let snowW = 0;
let snowH = 0;

const PUSH_RADIUS = 150;
const PUSH_FORCE = 1800;

function initSnow() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    snowW = window.innerWidth;
    snowH = window.innerHeight;

    snowCanvas.width = snowW * dpr;
    snowCanvas.height = snowH * dpr;
    snowCanvas.style.width = snowW + "px";
    snowCanvas.style.height = snowH + "px";
    snowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const density = Math.floor((snowW * snowH) / 9000);
    const count = Math.max(70, Math.min(220, density));

    snowflakes = [];
    for (let i = 0; i < count; i++) {
        snowflakes.push(createSnowflake(true));
    }
}

function createSnowflake(anywhere) {
    const r = 0.8 + Math.random() * 2.4;
    return {
        x: Math.random() * snowW,
        y: anywhere ? Math.random() * snowH : -10,
        vx: (Math.random() - 0.5) * 20,
        vy: 20 + Math.random() * 35 + r * 10,
        r,
        alpha: 0.25 + Math.random() * 0.65,
        sway: Math.random() * Math.PI * 2,
        swaySpeed: 0.4 + Math.random() * 0.9,
        swayAmp: 8 + Math.random() * 16
    };
}

function updateSnow(dtSec) {
    snowCtx.clearRect(0, 0, snowW, snowH);

    for (const f of snowflakes) {
        if (mouse.active) {
            const dx = f.x - mouse.x;
            const dy = f.y - mouse.y;
            const d2 = dx * dx + dy * dy;

            if (d2 < PUSH_RADIUS * PUSH_RADIUS && d2 > 0.01) {
                const d = Math.sqrt(d2);
                const force = (1 - d / PUSH_RADIUS);
                f.vx += (dx / d) * force * PUSH_FORCE * dtSec;
                f.vy += (dy / d) * force * PUSH_FORCE * dtSec;
            }
        }

        f.vx *= Math.pow(0.88, dtSec * 60);

        const baseFall = 20 + f.r * 18;
        f.vy += (baseFall - f.vy) * Math.min(1, dtSec * 3);

        f.sway += dtSec * f.swaySpeed;
        const swayX = Math.cos(f.sway) * f.swayAmp;

        f.x += (f.vx + swayX) * dtSec;
        f.y += f.vy * dtSec;

        if (f.y > snowH + 10) {
            f.y = -10;
            f.x = Math.random() * snowW;
            f.vx = (Math.random() - 0.5) * 20;
            f.vy = baseFall;
        }
        if (f.x < -20) f.x = snowW + 20;
        if (f.x > snowW + 20) f.x = -20;

        snowCtx.beginPath();
        snowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        snowCtx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
        snowCtx.fill();
    }
}

/* ---------- Loop ---------- */

let lastTime = performance.now();
let rafId = null;

function loop(now) {
    const dtMs = Math.min(now - lastTime, 50);
    lastTime = now;
    const dtSec = dtMs / 1000;

    drawDots(dtSec);
    updateSnow(dtSec);

    rafId = requestAnimationFrame(loop);
}

function startLoop() {
    lastTime = performance.now();
    rafId = requestAnimationFrame(loop);
}

function stopLoop() {
    if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
    }
}

/* ---------- Resize ---------- */

let resizeTimeout = null;
window.addEventListener("resize", () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
        initDots();
        initSnow();
    }, 150);
});

/* ---------- Visibility ---------- */

document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopLoop();
    else startLoop();
});

/* ---------- Init ---------- */

initDots();
initSnow();
startLoop();
