// FocusFlow - Lógica da Aplicação

// Sistema de Estado
let state = {
    // Configurações (padrão)
    config: {
        focusTime: 25,       // minutos
        shortBreakTime: 5,   // minutos
        longBreakTime: 15,   // minutos
        soundEnabled: true
    },
    // Temporizador
    timer: {
        timeLeft: 1500,      // segundos (25 * 60)
        totalDuration: 1500, // segundos
        isRunning: false,
        intervalId: null,
        currentMode: 'focus' // 'focus', 'short-break', 'long-break'
    },
    // Estatísticas
    stats: {
        completedPomodoros: 0,
        totalFocusMinutes: 0,
        completedTasksCount: 0
    },
    // Tarefas
    tasks: [],
    activeTaskId: null,
    currentFilter: 'all' // 'all', 'active', 'completed'
};

// Configuração da circunferência do círculo de progresso
const RING_CIRCUMFERENCE = 596.9; // 2 * Math.PI * 95 (raio = 95)

// Elementos do DOM
const elTimerCountdown = document.getElementById('timer-countdown');
const elTimerStateLabel = document.getElementById('timer-state-label');
const elProgressRingBar = document.getElementById('progress-ring-bar');
const elBtnTimerToggle = document.getElementById('btn-timer-toggle');
const elBtnTimerText = document.getElementById('btn-timer-text');
const elIconPlay = elBtnTimerToggle.querySelector('.icon-play');
const elIconPause = elBtnTimerToggle.querySelector('.icon-pause');
const elBtnTimerSkip = document.getElementById('btn-timer-skip');
const elBtnTimerReset = document.getElementById('btn-timer-reset');

const elModeFocus = document.getElementById('mode-focus');
const elModeShortBreak = document.getElementById('mode-short-break');
const elModeLongBreak = document.getElementById('mode-long-break');

const elActiveTaskDisplay = document.getElementById('active-task-display');
const elActiveTaskName = document.getElementById('active-task-name');

const elTaskForm = document.getElementById('task-form');
const elTaskInput = document.getElementById('task-input');
const elTaskEstPomodoros = document.getElementById('task-est-pomodoros');
const elTasksList = document.getElementById('tasks-list');
const elTasksEmptyState = document.getElementById('tasks-empty-state');

const elFilterAll = document.getElementById('filter-all');
const elFilterActive = document.getElementById('filter-active');
const elFilterCompleted = document.getElementById('filter-completed');

const elStatCompletedPomodoros = document.getElementById('stat-completed-pomodoros');
const elStatTotalMinutes = document.getElementById('stat-total-minutes');
const elStatCompletedTasks = document.getElementById('stat-completed-tasks');

const elSettingsToggle = document.getElementById('btn-settings-toggle');
const elSettingsModal = document.getElementById('settings-modal');
const elSettingsClose = document.getElementById('btn-settings-close');
const elSettingsForm = document.getElementById('settings-form');
const elCfgFocus = document.getElementById('cfg-focus');
const elCfgShort = document.getElementById('cfg-short');
const elCfgLong = document.getElementById('cfg-long');
const elCfgSound = document.getElementById('cfg-sound');

// Contexto de Áudio para o Sintetizador (iniciado após interação do usuário)
let audioCtx = null;

function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
}

// Tocar som de chime relaxante (sintetizado via Web Audio API)
function playChime() {
    if (!state.config.soundEnabled) return;
    
    initAudio();
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }

    const duration = 1.5;
    const now = audioCtx.currentTime;

    // Criar osciladores para criar um acorde harmônico agradável (sino)
    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    // Frequências (A5 e E6 - som de carrilhão harmônico)
    osc1.frequency.setValueAtTime(880, now); // A5
    osc2.frequency.setValueAtTime(1318.51, now); // E6

    osc1.type = 'triangle';
    osc2.type = 'sine';

    // Volume inicial e decaimento exponencial suave (fade out)
    gainNode.gain.setValueAtTime(0.3, now);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    // Conectar nós
    osc1.connect(gainNode);
    osc2.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    // Iniciar e parar
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration);
    osc2.stop(now + duration);
}

// Inicializar Aplicativo
function init() {
    loadLocalStorage();
    setupEventListeners();
    switchMode('focus', false);
    renderTasks();
    updateStatsDisplay();
}

// Carregar Dados do LocalStorage
function loadLocalStorage() {
    const savedConfig = localStorage.getItem('focusflow_config');
    const savedStats = localStorage.getItem('focusflow_stats');
    const savedTasks = localStorage.getItem('focusflow_tasks');
    const savedActiveTaskId = localStorage.getItem('focusflow_active_task_id');

    if (savedConfig) state.config = JSON.parse(savedConfig);
    if (savedStats) state.stats = JSON.parse(savedStats);
    if (savedTasks) state.tasks = JSON.parse(savedTasks);
    if (savedActiveTaskId) state.activeTaskId = savedActiveTaskId;

    // Atualizar inputs do formulário de configurações com os valores carregados
    elCfgFocus.value = state.config.focusTime;
    elCfgShort.value = state.config.shortBreakTime;
    elCfgLong.value = state.config.longBreakTime;
    elCfgSound.checked = state.config.soundEnabled;
}

// Salvar no LocalStorage
function saveToLocalStorage() {
    localStorage.setItem('focusflow_config', JSON.stringify(state.config));
    localStorage.setItem('focusflow_stats', JSON.stringify(state.stats));
    localStorage.setItem('focusflow_tasks', JSON.stringify(state.tasks));
    if (state.activeTaskId) {
        localStorage.setItem('focusflow_active_task_id', state.activeTaskId);
    } else {
        localStorage.removeItem('focusflow_active_task_id');
    }
}

// Configurar Escutadores de Eventos
function setupEventListeners() {
    // Controles do temporizador
    elBtnTimerToggle.addEventListener('click', toggleTimer);
    elBtnTimerSkip.addEventListener('click', skipTimer);
    elBtnTimerReset.addEventListener('click', resetTimer);

    // Seleção de modos do temporizador
    elModeFocus.addEventListener('click', () => switchMode('focus'));
    elModeShortBreak.addEventListener('click', () => switchMode('short-break'));
    elModeLongBreak.addEventListener('click', () => switchMode('long-break'));

    // Formulário de tarefas
    elTaskForm.addEventListener('submit', handleAddTask);

    // Filtros de tarefas
    elFilterAll.addEventListener('click', () => changeFilter('all'));
    elFilterActive.addEventListener('click', () => changeFilter('active'));
    elFilterCompleted.addEventListener('click', () => changeFilter('completed'));

    // Modal de Configurações
    elSettingsToggle.addEventListener('click', openSettings);
    elSettingsClose.addEventListener('click', closeSettings);
    elSettingsForm.addEventListener('submit', handleSaveSettings);

    // Fechar modal clicando fora dele
    window.addEventListener('click', (e) => {
        if (e.target === elSettingsModal) closeSettings();
    });
}

// --- LÓGICA DO TEMPORIZADOR POMODORO ---

function toggleTimer() {
    initAudio(); // Ativar AudioContext na primeira interação
    if (state.timer.isRunning) {
        pauseTimer();
    } else {
        startTimer();
    }
}

function startTimer() {
    if (state.timer.isRunning) return;
    
    state.timer.isRunning = true;
    elIconPlay.classList.add('hidden');
    elIconPause.classList.remove('hidden');
    elBtnTimerText.textContent = 'Pausar';
    elBtnTimerToggle.setAttribute('aria-label', 'Pausar foco');

    state.timer.intervalId = setInterval(() => {
        state.timer.timeLeft--;
        updateTimerDisplay();

        if (state.timer.timeLeft <= 0) {
            handleTimerCompleted();
        }
    }, 1000);
}

function pauseTimer() {
    if (!state.timer.isRunning) return;

    state.timer.isRunning = false;
    clearInterval(state.timer.intervalId);
    elIconPause.classList.add('hidden');
    elIconPlay.classList.remove('hidden');
    elBtnTimerText.textContent = 'Iniciar';
    elBtnTimerToggle.setAttribute('aria-label', 'Iniciar foco');
}

function resetTimer() {
    pauseTimer();
    // Restaura o tempo original do modo atual
    let minutes = state.config.focusTime;
    if (state.timer.currentMode === 'short-break') minutes = state.config.shortBreakTime;
    if (state.timer.currentMode === 'long-break') minutes = state.config.longBreakTime;

    state.timer.timeLeft = minutes * 60;
    state.timer.totalDuration = minutes * 60;
    updateTimerDisplay();
}

function skipTimer() {
    pauseTimer();
    handleTimerCompleted(true); // Pula sem registrar progresso se for skip manual (opcional, aqui pulamos direto para o próximo ciclo)
}

function switchMode(mode, reset = true) {
    pauseTimer();
    state.timer.currentMode = mode;

    // Atualizar classes corporais para mudar estilos do tema
    document.body.classList.remove('mode-short-break-active', 'mode-long-break-active');
    
    // Atualizar abas
    elModeFocus.classList.remove('active');
    elModeFocus.setAttribute('aria-selected', 'false');
    elModeShortBreak.classList.remove('active');
    elModeShortBreak.setAttribute('aria-selected', 'false');
    elModeLongBreak.classList.remove('active');
    elModeLongBreak.setAttribute('aria-selected', 'false');

    let minutes = state.config.focusTime;
    let label = 'Hora de focar!';

    if (mode === 'focus') {
        elModeFocus.classList.add('active');
        elModeFocus.setAttribute('aria-selected', 'true');
    } else if (mode === 'short-break') {
        document.body.classList.add('mode-short-break-active');
        elModeShortBreak.classList.add('active');
        elModeShortBreak.setAttribute('aria-selected', 'true');
        minutes = state.config.shortBreakTime;
        label = 'Descanse um pouco!';
    } else if (mode === 'long-break') {
        document.body.classList.add('mode-long-break-active');
        elModeLongBreak.classList.add('active');
        elModeLongBreak.setAttribute('aria-selected', 'true');
        minutes = state.config.longBreakTime;
        label = 'Pausa para respirar!';
    }

    elTimerStateLabel.textContent = label;
    state.timer.timeLeft = minutes * 60;
    state.timer.totalDuration = minutes * 60;

    if (reset) {
        updateTimerDisplay();
    }
}

function updateTimerDisplay() {
    const minutes = Math.floor(state.timer.timeLeft / 60);
    const seconds = state.timer.timeLeft % 60;
    const formattedTime = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    
    // Atualiza o contador de dígitos na tela
    elTimerCountdown.textContent = formattedTime;

    // Atualiza o título da aba do navegador para manter o usuário informado
    let modeChar = '⏱️';
    if (state.timer.currentMode === 'focus') modeChar = '💻';
    if (state.timer.currentMode === 'short-break') modeChar = '☕';
    if (state.timer.currentMode === 'long-break') modeChar = '🌴';
    document.title = `(${formattedTime}) ${modeChar} FocusFlow`;

    // Atualiza a barra de progresso circular
    const progressFraction = state.timer.timeLeft / state.timer.totalDuration;
    const offset = RING_CIRCUMFERENCE * (1 - progressFraction);
    elProgressRingBar.style.strokeDashoffset = offset;
}

function handleTimerCompleted(skipped = false) {
    clearInterval(state.timer.intervalId);
    state.timer.isRunning = false;

    if (!skipped) {
        // Tocar sino se completado naturalmente
        playChime();

        if (state.timer.currentMode === 'focus') {
            // Incrementar estatísticas de foco
            state.stats.completedPomodoros++;
            state.stats.totalFocusMinutes += state.config.focusTime;

            // Se houver uma tarefa ativa focada, incrementa os pomodoros nela
            if (state.activeTaskId) {
                const activeTask = state.tasks.find(t => t.id === state.activeTaskId);
                if (activeTask && !activeTask.completed) {
                    activeTask.completedPomodoros++;
                }
            }

            // Alternar para pausa: a cada 4 ciclos de foco, uma pausa longa. Senão, curta.
            if (state.stats.completedPomodoros % 4 === 0) {
                switchMode('long-break');
            } else {
                switchMode('short-break');
            }
        } else {
            // Pausa concluída -> Voltar a focar
            switchMode('focus');
        }
    } else {
        // Se foi pulado manualmente, apenas alterna o modo
        if (state.timer.currentMode === 'focus') {
            if (state.stats.completedPomodoros > 0 && state.stats.completedPomodoros % 4 === 0) {
                switchMode('long-break');
            } else {
                switchMode('short-break');
            }
        } else {
            switchMode('focus');
        }
    }

    // Resetar interface do botão de iniciar/pausar
    elIconPause.classList.add('hidden');
    elIconPlay.classList.remove('hidden');
    elBtnTimerText.textContent = 'Iniciar';
    elBtnTimerToggle.setAttribute('aria-label', 'Iniciar foco');

    saveToLocalStorage();
    updateStatsDisplay();
    renderTasks();
}

// --- LÓGICA DE TAREFAS (TO-DO LIST) ---

function handleAddTask(e) {
    e.preventDefault();

    const title = elTaskInput.value.trim();
    const estPomodoros = parseInt(elTaskEstPomodoros.value) || 1;

    if (!title) return;

    const newTask = {
        id: 'task_' + Date.now(),
        title: title,
        completed: false,
        estimatedPomodoros: estPomodoros,
        completedPomodoros: 0
    };

    state.tasks.push(newTask);
    
    // Se for a primeira tarefa adicionada, seleciona ela como ativa automaticamente
    if (!state.activeTaskId) {
        selectActiveTask(newTask.id);
    }

    elTaskInput.value = '';
    elTaskEstPomodoros.value = 1;

    saveToLocalStorage();
    renderTasks();
}

function toggleTaskComplete(taskId) {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;

    task.completed = !task.completed;

    if (task.completed) {
        state.stats.completedTasksCount++;
        // Se a tarefa concluída era a ativa, limpa a seleção ativa
        if (state.activeTaskId === taskId) {
            clearActiveTask();
        }
    } else {
        state.stats.completedTasksCount = Math.max(0, state.stats.completedTasksCount - 1);
        // Seleciona novamente se não houver nenhuma ativa
        if (!state.activeTaskId) {
            selectActiveTask(taskId);
        }
    }

    saveToLocalStorage();
    updateStatsDisplay();
    renderTasks();
}

function deleteTask(taskId) {
    state.tasks = state.tasks.filter(t => t.id !== taskId);

    if (state.activeTaskId === taskId) {
        clearActiveTask();
        // Seleciona a primeira tarefa não concluída disponível como ativa
        const nextActive = state.tasks.find(t => !t.completed);
        if (nextActive) {
            selectActiveTask(nextActive.id);
        }
    }

    // Recalcular tarefas completadas baseando-se no vetor atual para evitar inconsistências
    state.stats.completedTasksCount = state.tasks.filter(t => t.completed).length;

    saveToLocalStorage();
    updateStatsDisplay();
    renderTasks();
}

function selectActiveTask(taskId) {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task || task.completed) return;

    state.activeTaskId = taskId;
    elActiveTaskDisplay.classList.add('active-focus');
    elActiveTaskName.textContent = task.title;

    saveToLocalStorage();
    renderTasks();
}

function clearActiveTask() {
    state.activeTaskId = null;
    elActiveTaskDisplay.classList.remove('active-focus');
    elActiveTaskName.textContent = 'Nenhuma tarefa selecionada';
    saveToLocalStorage();
}

function changeFilter(filter) {
    state.currentFilter = filter;
    
    elFilterAll.classList.remove('active');
    elFilterActive.classList.remove('active');
    elFilterCompleted.classList.remove('active');

    if (filter === 'all') elFilterAll.classList.add('active');
    if (filter === 'active') elFilterActive.classList.add('active');
    if (filter === 'completed') elFilterCompleted.classList.add('active');

    renderTasks();
}

function renderTasks() {
    elTasksList.innerHTML = '';
    
    const filteredTasks = state.tasks.filter(task => {
        if (state.currentFilter === 'active') return !task.completed;
        if (state.currentFilter === 'completed') return task.completed;
        return true;
    });

    if (filteredTasks.length === 0) {
        elTasksEmptyState.classList.remove('hidden');
        elTasksList.classList.add('hidden');
    } else {
        elTasksEmptyState.classList.add('hidden');
        elTasksList.classList.remove('hidden');

        filteredTasks.forEach(task => {
            const isSelected = task.id === state.activeTaskId;
            
            const li = document.createElement('li');
            li.className = `task-item ${task.completed ? 'completed' : ''} ${isSelected ? 'active-session' : ''}`;
            
            li.innerHTML = `
                <div class="task-item-left">
                    <div class="custom-checkbox" aria-label="${task.completed ? 'Marcar como não concluída' : 'Marcar como concluída'}">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="20 6 9 17 4 12"/>
                        </svg>
                    </div>
                    <div class="task-content">
                        <span class="task-title-text">${escapeHTML(task.title)}</span>
                        <div class="task-metadata">
                            <span class="badge-pomodoro-count">${task.completedPomodoros}/${task.estimatedPomodoros} ciclos</span>
                        </div>
                    </div>
                </div>
                <div class="task-actions">
                    ${!task.completed ? `
                        <button class="btn-icon btn-select-task" aria-label="Focar nesta tarefa" ${isSelected ? 'disabled' : ''}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <circle cx="12" cy="12" r="10"/>
                                <polyline points="12 6 12 12 16 14"/>
                            </svg>
                        </button>
                    ` : ''}
                    <button class="btn-icon btn-delete" aria-label="Excluir tarefa">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="3 6 5 6 21 6"/>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                            <line x1="10" y1="11" x2="10" y2="17"/>
                            <line x1="14" y1="11" x2="14" y2="17"/>
                        </svg>
                    </button>
                </div>
            `;

            // Clique no checkbox para marcar conclusão
            const checkbox = li.querySelector('.custom-checkbox');
            checkbox.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleTaskComplete(task.id);
            });

            // Clique na área do conteúdo seleciona a tarefa para focar
            const content = li.querySelector('.task-content');
            content.addEventListener('click', () => {
                if (!task.completed) {
                    selectActiveTask(task.id);
                }
            });

            // Botão de focar
            const btnSelect = li.querySelector('.btn-select-task');
            if (btnSelect) {
                btnSelect.addEventListener('click', (e) => {
                    e.stopPropagation();
                    selectActiveTask(task.id);
                });
            }

            // Botão de deletar
            const btnDelete = li.querySelector('.btn-delete');
            btnDelete.addEventListener('click', (e) => {
                e.stopPropagation();
                deleteTask(task.id);
            });

            elTasksList.appendChild(li);
        });
    }

    // Sincronizar painel superior de tarefa ativa
    if (state.activeTaskId) {
        const activeTask = state.tasks.find(t => t.id === state.activeTaskId);
        if (activeTask && !activeTask.completed) {
            elActiveTaskDisplay.classList.add('active-focus');
            elActiveTaskName.textContent = activeTask.title;
        } else {
            clearActiveTask();
        }
    } else {
        clearActiveTask();
    }
}

// Auxiliar para evitar injeção de HTML no input do usuário
function escapeHTML(str) {
    return str.replace(/[&<>'"]/g, 
        tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
    );
}

// --- CONFIGURAÇÕES & ESTATÍSTICAS ---

function updateStatsDisplay() {
    elStatCompletedPomodoros.textContent = state.stats.completedPomodoros;
    elStatCompletedTasks.textContent = state.stats.completedTasksCount;

    // Formatar horas e minutos totais de foco
    const totalMinutes = state.stats.totalFocusMinutes;
    if (totalMinutes >= 60) {
        const hours = Math.floor(totalMinutes / 60);
        const mins = totalMinutes % 60;
        elStatTotalMinutes.textContent = `${hours}h ${mins.toString().padStart(2, '0')}m`;
    } else {
        elStatTotalMinutes.textContent = `${totalMinutes}m`;
    }
}

function openSettings() {
    elCfgFocus.value = state.config.focusTime;
    elCfgShort.value = state.config.shortBreakTime;
    elCfgLong.value = state.config.longBreakTime;
    elCfgSound.checked = state.config.soundEnabled;

    elSettingsModal.classList.remove('hidden');
    elSettingsModal.setAttribute('aria-hidden', 'false');
}

function closeSettings() {
    elSettingsModal.classList.add('hidden');
    elSettingsModal.setAttribute('aria-hidden', 'true');
}

function handleSaveSettings(e) {
    e.preventDefault();

    const focusVal = parseInt(elCfgFocus.value) || 25;
    const shortVal = parseInt(elCfgShort.value) || 5;
    const longVal = parseInt(elCfgLong.value) || 15;
    const soundVal = elCfgSound.checked;

    // Limites de segurança
    state.config.focusTime = Math.max(1, Math.min(60, focusVal));
    state.config.shortBreakTime = Math.max(1, Math.min(30, shortVal));
    state.config.longBreakTime = Math.max(1, Math.min(60, longVal));
    state.config.soundEnabled = soundVal;

    saveToLocalStorage();
    closeSettings();

    // Se o cronômetro NÃO estiver rodando atualmente, recarrega os tempos na UI do modo atual
    if (!state.timer.isRunning) {
        switchMode(state.timer.currentMode, true);
    }
}

// Inicia a aplicação
window.onload = init;
