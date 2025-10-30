// === ESTRELLAS ===
function createStars() {
  const starsContainer = document.querySelector('.stars');
  for (let i = 0; i < 150; i++) {
    const star = document.createElement('div');
    star.classList.add('star');
    star.style.width = star.style.height = `${Math.random() * 3 + 1}px`;
    star.style.top = `${Math.random() * 100}%`;
    star.style.left = `${Math.random() * 100}%`;
    star.style.animationDelay = `${Math.random() * 3}s`;
    starsContainer.appendChild(star);
  }
}
createStars();

// === VALIDACIÓN DE CÉDULA ===
function validarCedula(cedula) {
  if (cedula.length !== 10 || !/^\d+$/.test(cedula)) return false;
  const provincia = parseInt(cedula.substring(0, 2));
  if (provincia < 1 || provincia > 24) return false;
  const digitos = cedula.split('').map(Number);
  const verificador = digitos.pop();
  let suma = 0;
  for (let i = 0; i < 9; i++) {
    let valor = digitos[i];
    if (i % 2 === 0) valor *= 2;
    if (valor > 9) valor -= 9;
    suma += valor;
  }
  return (10 - (suma % 10)) % 10 === verificador;
}

// === LOGIN ===
document.getElementById('loginForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const nombre = document.getElementById('nombre').value.trim();
  const cedula = document.getElementById('cedula').value.trim();
  const errorMsg = document.getElementById('errorMsg');

  if (!nombre || !cedula) return errorMsg.textContent = "Completa todos los campos";
  if (!validarCedula(cedula)) return errorMsg.textContent = "Cédula incorrecta";

  errorMsg.textContent = "";
  sessionStorage.setItem('user', JSON.stringify({ nombre, cedula }));
  document.getElementById('loginModal').style.display = 'none';
  document.getElementById('mainContent').style.display = 'block';
});

// === VARIABLES GLOBALES ===
let preguntas = [];
let respuestasUsuario = {};
let currentIndex = 0;
let fullscreenWarnings = 0;  // ← NUEVO: Contador específico para fullscreen
let tabWarnings = 0;        // ← Contador para pestañas
let examActive = false;
let timerInterval;
let fullscreenTimeout = null;
let fullscreenDenied = false;
let examBlocked = false;    // ← NUEVO: Bloqueo permanente

// === CARGAR PREGUNTAS ===
async function cargarPreguntas(universidad) {
  try {
    const res = await fetch(`preguntas/${universidad.toLowerCase()}.json`);
    if (!res.ok) throw new Error('JSON no encontrado');
    preguntas = await res.json();
    mezclarPreguntas();
    return true;
  } catch (err) {
    console.error(err);
    alert("Error al cargar preguntas. Verifica la carpeta 'preguntas/'.");
    return false;
  }
}

function mezclarPreguntas() {
  for (let i = preguntas.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [preguntas[i], preguntas[j]] = [preguntas[j], preguntas[i]];
  }
  preguntas = preguntas.slice(0, 120);
}

// === INICIAR EXAMEN ===
async function iniciarExamen() {
  const user = JSON.parse(sessionStorage.getItem('user'));
  document.getElementById('examTitle').textContent = `Simulador ${sessionStorage.getItem('uni')} - ${user.nombre}`;
  document.getElementById('totalQ').textContent = preguntas.length;

  document.getElementById('mainContent').style.display = 'none';
  const examScreen = document.getElementById('examScreen');
  examScreen.style.display = 'flex';
  examScreen.removeAttribute('aria-hidden');

  examActive = true;
  fullscreenWarnings = 0;
  tabWarnings = 0;
  document.getElementById('warningCount').textContent = '0';

  mostrarPregunta(0);
  iniciarTimer();
}

// === TIMER ===
function iniciarTimer() {
  let segundos = 120 * 60;
  timerInterval = setInterval(() => {
    segundos--;
    const min = Math.floor(segundos / 60).toString().padStart(2, '0');
    const seg = (segundos % 60).toString().padStart(2, '0');
    document.getElementById('timer').textContent = `${min}:${seg}`;
    if (segundos <= 0) finalizarExamen();
  }, 1000);
}

// === NAVEGACIÓN ===
document.getElementById('prevBtn').addEventListener('click', () => {
  if (currentIndex > 0) mostrarPregunta(currentIndex - 1);
});

document.getElementById('nextBtn').addEventListener('click', () => {
  if (currentIndex < preguntas.length - 1) mostrarPregunta(currentIndex + 1);
  else document.getElementById('submitBtn').style.display = 'block';
});

document.getElementById('submitBtn').addEventListener('click', finalizarExamen);

// === MOSTRAR PREGUNTA ===
function mostrarPregunta(index) {
  currentIndex = index;
  const q = preguntas[index];
  document.getElementById('currentQ').textContent = index + 1;

  const container = document.getElementById('questionContainer');
  container.innerHTML = `
    <div class="question-text">${index + 1}. ${q.pregunta}</div>
    <div class="options">
      ${q.opciones.map((op, i) => `
        <div class="option ${respuestasUsuario[index] === i ? 'selected' : ''}" 
             onclick="seleccionarOpcion(${index}, ${i})">
          ${String.fromCharCode(65 + i)}. ${op}
        </div>
      `).join('')}
    </div>
  `;

  document.getElementById('prevBtn').disabled = index === 0;
  document.getElementById('nextBtn').disabled = index === preguntas.length - 1;
}

function seleccionarOpcion(preguntaIdx, opcionIdx) {
  respuestasUsuario[preguntaIdx] = opcionIdx;
  mostrarPregunta(preguntaIdx);
}

// === FINALIZAR EXAMEN ===
function finalizarExamen() {
  clearInterval(timerInterval);
  clearTimeout(fullscreenTimeout);
  examActive = false;
  calcularResultados();
}

function calcularResultados() {
  let correctas = 0;
  const erroresPorArea = {};

  preguntas.forEach((q, i) => {
    const respuesta = respuestasUsuario[i];
    if (respuesta === q.correcta) correctas++;
    else if (respuesta !== undefined) {
      const area = q.area || "General";
      erroresPorArea[area] = (erroresPorArea[area] || 0) + 1;
    }
  });

  const incorrectas = Object.keys(respuestasUsuario).length - correctas;
  const sinResponder = preguntas.length - Object.keys(respuestasUsuario).length;

  document.getElementById('finalScore').textContent = correctas;
  document.getElementById('percentage').textContent = `${Math.round((correctas / preguntas.length) * 100)}%`;
  document.getElementById('correct').textContent = correctas;
  document.getElementById('incorrect').textContent = incorrectas;
  document.getElementById('unanswered').textContent = sinResponder;

  const report = document.getElementById('errorReport');
  report.innerHTML = Object.entries(erroresPorArea)
    .map(([area, count]) => `<div class="area-error"><strong>${area}:</strong> ${count} errores</div>`)
    .join('') || "<p>¡Perfecto! No cometiste errores.</p>";

  document.getElementById('examScreen').style.display = 'none';
  document.getElementById('resultsScreen').style.display = 'flex';
}

// === ADVERTENCIA DE FULLSCREEN (3 VECES = BLOQUEO PERMANENTE) ===
function showFullscreenWarning() {
  if (!examActive || examBlocked) return;

  fullscreenWarnings++;
  document.getElementById('warningCount').textContent = fullscreenWarnings + tabWarnings;

  if (fullscreenWarnings >= 3) {
    // BLOQUEO PERMANENTE
    examBlocked = true;
    localStorage.setItem('examBlocked', 'true');
    clearInterval(timerInterval);
    clearTimeout(fullscreenTimeout);

    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position: fixed; top: 0; left: 0; width: 100%; height: 100%;
      background: #000; color: #ff6b6b; z-index: 9999; display: flex;
      flex-direction: column; align-items: center; justify-content: center;
      font-family: 'Poppins', sans-serif; text-align: center; padding: 20px;
    `;
    overlay.innerHTML = `
      <h1 style="font-size: 3rem;">EXAMEN CANCELADO</h1>
      <p style="font-size: 1.5rem; margin: 20px 0;">
        Has salido 3 veces de pantalla completa.
      </p>
      <p style="font-size: 1.3rem; color: #ccc;">
        No puedes volver a realizar el simulador.
      </p>
      <button onclick="location.reload()" style="
        margin-top: 30px; padding: 15px 40px; background: #333; color: white;
        border: none; border-radius: 50px; font-size: 1.2rem; cursor: pointer;
      ">Cerrar</button>
    `;
    document.body.appendChild(overlay);
    return;
  }

  // Advertencia normal con 15 segundos
  const overlay = document.createElement('div');
  overlay.id = 'fsWarningOverlay';
  overlay.style.cssText = `
    position: fixed; top: 0; left: 0; width: 100%; height: 100%;
    background: rgba(0,0,0,0.95); z-index: 3000; display: flex;
    flex-direction: column; align-items: center; justify-content: center;
    color: white; text-align: center; font-family: 'Poppins', sans-serif;
  `;

  let secondsLeft = 15;
  overlay.innerHTML = `
    <h2 style="font-size: 2.5rem; color: #ff6b6b; margin-bottom: 20px;">
      ¡ADVERTENCIA ${fullscreenWarnings}/3!
    </h2>
    <p style="font-size: 1.3rem; margin-bottom: 20px;">
      Has salido de pantalla completa.
    </p>
    <p style="font-size: 1.5rem; margin-bottom: 30px;">
      Regresa en <strong id="countdown">15</strong> segundos.
    </p>
    <button id="returnFSBtn" style="
      padding: 15px 40px; background: #4ecdc4; color: white; border: none;
      border-radius: 50px; font-size: 1.2rem; cursor: pointer; font-weight: 600;
    ">
      Volver a Pantalla Completa
    </button>
  `;

  document.body.appendChild(overlay);

  const countdownEl = overlay.querySelector('#countdown');
  const returnBtn = overlay.querySelector('#returnFSBtn');

  returnBtn.onclick = () => {
    clearTimeout(fullscreenTimeout);
    overlay.remove();
    enterFullScreen();
  };

  fullscreenTimeout = setInterval(() => {
    secondsLeft--;
    countdownEl.textContent = secondsLeft;
    if (secondsLeft <= 0) {
      clearInterval(fullscreenTimeout);
      overlay.remove();
      showFullscreenWarning(); // Recursivo: vuelve a contar
    }
  }, 1000);
}

// === PANTALLA COMPLETA ===
function enterFullScreen() {
  if (examBlocked || fullscreenDenied) return;

  const elem = document.documentElement;
  const request = elem.requestFullscreen || elem.webkitRequestFullscreen || elem.mozRequestFullScreen || elem.msRequestFullscreen;
  if (request) {
    request.call(elem).catch(err => {
      console.warn('Fullscreen no permitido:', err.message);
      fullscreenDenied = true;
    });
  }
}

// Listener: Salir de fullscreen
document.addEventListener('fullscreenchange', () => {
  if (examActive && !document.fullscreenElement && !fullscreenDenied && !examBlocked) {
    showFullscreenWarning();
  }
});

// Listener: Cambiar pestaña
document.addEventListener('visibilitychange', () => {
  if (examActive && document.hidden && !examBlocked) {
    tabWarnings++;
    document.getElementById('warningCount').textContent = fullscreenWarnings + tabWarnings;
    if (tabWarnings >= 3) {
      examBlocked = true;
      localStorage.setItem('examBlocked', 'true');
      alert("EXAMEN CANCELADO: 3 advertencias por cambiar de pestaña.");
      location.reload();
    } else {
      alert(`Advertencia ${tabWarnings}/3: No cambies de pestaña.`);
    }
  }
});

// === BLOQUEO PERMANENTE AL INICIAR ===
window.addEventListener('load', () => {
  if (localStorage.getItem('examBlocked') === 'true') {
    examBlocked = true;
    document.querySelectorAll('.uni-card').forEach(card => {
      card.style.pointerEvents = 'none';
      card.style.opacity = '0.5';
      const btn = card.querySelector('.start-btn');
      if (btn) btn.textContent = 'BLOQUEADO';
    });
    alert("Tu acceso al simulador ha sido bloqueado por violación de reglas.");
  }
});

// === INICIAR SIMULADOR ===
document.querySelectorAll('.uni-card').forEach(card => {
  card.addEventListener('click', async () => {
    if (examBlocked) {
      alert("No puedes iniciar el examen. Has sido bloqueado.");
      return;
    }

    const uni = card.dataset.university;
    sessionStorage.setItem('uni', uni);

    card.style.pointerEvents = 'none';
    const btn = card.querySelector('.start-btn');
    if (btn) btn.textContent = 'Cargando...';

    const cargado = await cargarPreguntas(uni);
    if (!cargado) {
      card.style.pointerEvents = 'auto';
      if (btn) btn.textContent = 'Iniciar Simulador';
      return;
    }

    enterFullScreen();
    iniciarExamen();

    card.style.pointerEvents = 'auto';
    if (btn) btn.textContent = 'Iniciar Simulador';
  });
});

// === REINICIAR ===
document.getElementById('restartBtn').addEventListener('click', () => {
  location.reload();
});