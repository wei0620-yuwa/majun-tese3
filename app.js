

const LEADERBOARD_API = 'https://api.restful-api.dev/objects/ff8081819d82fab6019dc63c19e04cd6';

const app = document.getElementById('app');

let state = {
    view: 'menu',
    playerName: '',
    level: 1,
    maxLevel: 5,
    startTime: null,
    totalTime: 0,
    currentHand: null,
    currentWaits: [],
    selectedWaits: new Set(),
    leaderboard: [],
    penaltyMs: 0,
    timerInterval: null,
    elapsedMs: 0,
    loading: false,
    calcHand: [],
    calcWaits: [],
    calcImageSrc: null
};

function init() {
    render();
}

async function fetchLeaderboard() {
    try {
        const res = await fetch(LEADERBOARD_API);
        const json = await res.json();
        return (json.data && json.data.records) || [];
    } catch (e) {
        console.error(e);
        return [];
    }
}

async function saveToLeaderboard(name, time) {
    let records = await fetchLeaderboard();
    records.push({ name, time });
    records.sort((a, b) => a.time - b.time);
    records = records.slice(0, 10); // Top 10

    try {
        await fetch(LEADERBOARD_API, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: 'Leaderboard',
                data: { records }
            })
        });
    } catch (e) {
        console.error(e);
    }
}

function startGame() {
    const nameInput = document.getElementById('player-name');
    if (!nameInput.value.trim()) {
        alert('請輸入玩家名稱！');
        return;
    }
    state.playerName = nameInput.value.trim();
    state.level = 1;
    state.penaltyMs = 0;
    state.view = 'game';
    state.startTime = Date.now();
    
    startLevel();
    
    state.timerInterval = setInterval(() => {
        state.elapsedMs = (Date.now() - state.startTime) + state.penaltyMs;
        const timerEl = document.getElementById('timer-display');
        if (timerEl) {
            timerEl.innerText = formatTime(state.elapsedMs);
        }
    }, 100);
}

function startLevel() {
    app.innerHTML = `
        <div class="loading-screen">
            <h2>生成關卡 ${state.level}...</h2>
            <div class="spinner"></div>
        </div>
    `;
    
    // Use setTimeout to allow UI to render loading screen
    setTimeout(() => {
        const levelData = generateLevel(state.level);
        state.currentHand = levelData.hand;
        state.currentWaits = levelData.waits;
        state.selectedWaits = new Set();
        render();
    }, 50);
}

function toggleWait(index) {
    if (state.selectedWaits.has(index)) {
        state.selectedWaits.delete(index);
    } else {
        state.selectedWaits.add(index);
    }
    renderGame();
}

function formatTime(ms) {
    let totalSeconds = Math.floor(ms / 1000);
    let millis = Math.floor((ms % 1000) / 10);
    let minutes = Math.floor(totalSeconds / 60);
    let seconds = totalSeconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${millis.toString().padStart(2, '0')}`;
}

async function submitAnswer() {
    const selected = Array.from(state.selectedWaits).sort((a, b) => a - b);
    const correct = state.currentWaits.slice().sort((a, b) => a - b);
    
    let isCorrect = selected.length === correct.length && selected.every((val, index) => val === correct[index]);
    
    if (isCorrect) {
        const toast = document.createElement('div');
        toast.className = 'toast success';
        toast.innerText = '正確！';
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 1500);

        if (state.level === state.maxLevel) {
            clearInterval(state.timerInterval);
            state.totalTime = state.elapsedMs;
            state.view = 'gameover';
            state.loading = true;
            render();
            
            await saveToLeaderboard(state.playerName, state.totalTime);
            
            state.loading = false;
            state.view = 'leaderboard';
            render();
        } else {
            state.level++;
            startLevel();
        }
    } else {
        state.penaltyMs += 15000; // 15 seconds penalty
        const toast = document.createElement('div');
        toast.className = 'toast error';
        toast.innerText = '錯誤！時間 +15 秒';
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 1500);

        // Jumpscare logic
        const jumpscare = document.createElement('div');
        jumpscare.className = 'jumpscare-overlay show';
        jumpscare.innerHTML = '<img src="scared.png" class="jumpscare-img" />';
        document.body.appendChild(jumpscare);
        setTimeout(() => {
            jumpscare.classList.remove('show');
            setTimeout(() => jumpscare.remove(), 200);
        }, 1500);
        state.selectedWaits.clear();
        renderGame();
    }
}

async function showLeaderboard() {
    state.view = 'leaderboard';
    state.loading = true;
    render();
    
    state.leaderboard = await fetchLeaderboard();
    state.loading = false;
    render();
}

function render() {
    app.innerHTML = '';
    if (state.view === 'menu') {
        app.innerHTML = `
            <div class="menu-container slide-in">
                <h1 class="glow-text">🀄 台灣麻將 16張<br>聽牌極速挑戰</h1>
                <p class="subtitle">五道關卡，考驗你的聽牌眼力！(答錯罰15秒)</p>
                <div class="input-group">
                    <input type="text" id="player-name" placeholder="輸入玩家名稱" autocomplete="off" />
                </div>
                <div class="btn-group">
                    <button class="btn primary" onclick="startGame()">開始遊戲</button>
                    <button class="btn secondary" onclick="showLeaderboard()">全域排行榜</button>
                    <button class="btn secondary" onclick="showCalculator()">聽牌計算機</button>
                </div>
            </div>
        `;
        window.startGame = startGame;
        window.showLeaderboard = showLeaderboard;
        window.showCalculator = showCalculator;
    } else if (state.view === 'game') {
        renderGame();
    } else if (state.view === 'gameover') {
        app.innerHTML = `
            <div class="menu-container fade-in">
                <h1 class="glow-text">通關完成！</h1>
                <h2>總計時間: ${formatTime(state.totalTime)}</h2>
                <p>成績上傳中...</p>
                <div class="spinner"></div>
            </div>
        `;
    } else if (state.view === 'leaderboard') {
        let rows = state.leaderboard.map((r, i) => `
            <div class="lb-row">
                <span class="rank ${i < 3 ? 'top'+(i+1) : ''}">#${i + 1}</span>
                <span class="name">${r.name}</span>
                <span class="time">${formatTime(r.time)}</span>
            </div>
        `).join('');

        if (state.loading) {
            rows = `<div class="spinner"></div>`;
        } else if (state.leaderboard.length === 0) {
            rows = `<p>目前還沒有任何紀錄喔！</p>`;
        }

        app.innerHTML = `
            <div class="menu-container slide-in lb-container">
                <h1 class="glow-text">🏆 英雄榜</h1>
                <div class="lb-table">
                    ${rows}
                </div>
                <button class="btn primary mt-4" onclick="state.view = 'menu'; render()">回主畫面</button>
            </div>
        `;
    } else if (state.view === 'calculator') {
        renderCalculator();
    }
}

function showCalculator() {
    state.view = 'calculator';
    state.calcHand = [];
    state.calcWaits = [];
    state.calcImageSrc = null;
    render();
}

function toggleCalcTile(index) {
    if (state.calcHand.length < 16) {
        let count = state.calcHand.filter(x => x === index).length;
        if (count < 4) {
            state.calcHand.push(index);
            state.calcHand.sort((a,b) => a-b);
        } else {
            const toast = document.createElement('div');
            toast.className = 'toast error';
            toast.innerText = '同一張牌最多只能4張！';
            document.body.appendChild(toast);
            setTimeout(() => toast.remove(), 1500);
        }
    }
    
    if (state.calcHand.length === 16) {
        state.calcWaits = getWaits(state.calcHand);
    } else {
        state.calcWaits = [];
    }
    renderCalculator();
}

function removeCalcTile(pos) {
    state.calcHand.splice(pos, 1);
    state.calcWaits = [];
    renderCalculator();
}

function handleImageUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        state.calcImageSrc = e.target.result;
        renderCalculator();
    };
    reader.readAsDataURL(file);
}

function renderCalculator() {
    app.innerHTML = '';
    
    const calcBoard = document.createElement('div');
    calcBoard.className = 'game-board fade-in';
    
    // Header
    const header = document.createElement('div');
    header.className = 'game-header';
    header.innerHTML = `
        <div class="level-badge" style="background: transparent; color: white; border: none; box-shadow: none; font-size: 1.2rem;">聽牌計算機</div>
        <button class="btn secondary" style="padding: 8px 16px; font-size: 0.9rem;" onclick="state.view = 'menu'; render()">返回</button>
    `;
    calcBoard.appendChild(header);

    // Photo Area
    const photoArea = document.createElement('div');
    photoArea.className = 'selection-area';
    photoArea.style.textAlign = 'center';
    
    let imgPreview = '';
    if (state.calcImageSrc) {
        imgPreview = `<img src="${state.calcImageSrc}" style="max-width: 100%; max-height: 200px; border-radius: 8px; margin-bottom: 15px;"/><br>`;
    }

    photoArea.innerHTML = `
        ${imgPreview}
        <label class="btn primary" style="display: inline-block; cursor: pointer; padding: 10px 20px;">
            📸 拍照 / 上傳圖片參考
            <input type="file" accept="image/*" capture="environment" style="display: none;" onchange="handleImageUpload(event)">
        </label>
        <p style="margin-top: 10px; font-size: 0.85rem; color: var(--text-muted);">(照片僅供對照參考，請手動點選下方鍵盤輸入牌組)</p>
    `;
    window.handleImageUpload = handleImageUpload;
    calcBoard.appendChild(photoArea);
    
    // Current Hand
    const handContainer = document.createElement('div');
    handContainer.className = 'hand-container';
    handContainer.style.minHeight = '90px';
    handContainer.style.flexWrap = 'wrap';
    
    if (state.calcHand.length === 0) {
        handContainer.innerHTML = `<p style="color: var(--text-muted); width: 100%; text-align: center; padding-top: 20px;">尚無選擇任何牌 (0/16)</p>`;
    } else {
        state.calcHand.forEach((tileIndex, pos) => {
            const tileEl = document.createElement('div');
            tileEl.className = `mahjong-tile ${getTileClass(tileIndex)}`;
            tileEl.innerHTML = formatTile(tileIndex);
            tileEl.onclick = () => removeCalcTile(pos);
            tileEl.style.cursor = 'pointer';
            handContainer.appendChild(tileEl);
        });
    }
    calcBoard.appendChild(handContainer);

    // Result Area
    if (state.calcHand.length === 16) {
        const resultArea = document.createElement('div');
        resultArea.className = 'selection-area';
        resultArea.style.textAlign = 'center';
        resultArea.style.border = '2px solid var(--primary)';
        resultArea.style.boxShadow = '0 0 15px var(--primary-glow)';
        
        let resultHtml = '<h2 class="glow-text" style="font-size: 1.5rem; margin-bottom: 15px;">計算結果</h2>';
        
        if (state.calcWaits.length === 0) {
            resultHtml += '<p style="color: var(--secondary); font-size: 1.3rem; font-weight: bold;">沒有聽牌</p>';
        } else {
            resultHtml += '<p style="margin-bottom: 15px; color: var(--text);">您聽的牌是：</p>';
            resultHtml += '<div class="all-tiles-container" style="justify-content: center;">';
            state.calcWaits.forEach(tileIndex => {
                resultHtml += `
                    <div class="mahjong-tile ${getTileClass(tileIndex)}">
                        ${formatTile(tileIndex)}
                    </div>
                `;
            });
            resultHtml += '</div>';
        }
        resultArea.innerHTML = resultHtml;
        calcBoard.appendChild(resultArea);
    }
    
    // Keyboard
    const selectionArea = document.createElement('div');
    selectionArea.className = 'selection-area';
    const instructions = document.createElement('p');
    instructions.innerText = `選擇牌組 (${state.calcHand.length}/16)：`;
    selectionArea.appendChild(instructions);
    
    const allTilesContainer = document.createElement('div');
    allTilesContainer.className = 'all-tiles-container';
    
    for (let i = 0; i < 34; i++) {
        let count = state.calcHand.filter(x => x === i).length;
        const tileBtn = document.createElement('div');
        let disabledClass = count >= 4 ? 'opacity: 0.3; pointer-events: none;' : 'cursor: pointer;';
        tileBtn.className = `mahjong-tile sm ${getTileClass(i)}`;
        tileBtn.style = disabledClass;
        tileBtn.innerHTML = formatTile(i);
        tileBtn.onclick = () => toggleCalcTile(i);
        allTilesContainer.appendChild(tileBtn);
    }
    
    selectionArea.appendChild(allTilesContainer);
    calcBoard.appendChild(selectionArea);
    
    app.appendChild(calcBoard);
}

function renderGame() {
    app.innerHTML = '';
    
    const gameBoard = document.createElement('div');
    gameBoard.className = 'game-board fade-in';
    
    // Header
    const header = document.createElement('div');
    header.className = 'game-header';
    header.innerHTML = `
        <div class="level-badge">關卡 ${state.level} / ${state.maxLevel}</div>
        <div class="timer" id="timer-display">${formatTime(state.elapsedMs)}</div>
    `;
    gameBoard.appendChild(header);
    
    // Hand
    const handContainer = document.createElement('div');
    handContainer.className = 'hand-container';
    state.currentHand.forEach(tileIndex => {
        const tileEl = document.createElement('div');
        tileEl.className = `mahjong-tile ${getTileClass(tileIndex)}`;
        tileEl.innerHTML = formatTile(tileIndex);
        handContainer.appendChild(tileEl);
    });
    gameBoard.appendChild(handContainer);
    
    // Selection Area
    const selectionArea = document.createElement('div');
    selectionArea.className = 'selection-area';
    const instructions = document.createElement('p');
    instructions.innerText = '請點選這副牌聽的牌 (點選下方牌組)：';
    selectionArea.appendChild(instructions);
    
    const allTilesContainer = document.createElement('div');
    allTilesContainer.className = 'all-tiles-container';
    
    for (let i = 0; i < 34; i++) {
        const tileBtn = document.createElement('div');
        tileBtn.className = `mahjong-tile sm ${getTileClass(i)} ${state.selectedWaits.has(i) ? 'selected' : ''}`;
        tileBtn.innerHTML = formatTile(i);
        tileBtn.onclick = () => toggleWait(i);
        allTilesContainer.appendChild(tileBtn);
    }
    
    selectionArea.appendChild(allTilesContainer);
    gameBoard.appendChild(selectionArea);
    
    // Submit
    const submitContainer = document.createElement('div');
    submitContainer.className = 'submit-container';
    
    const submitBtn = document.createElement('button');
    submitBtn.className = 'btn primary submit-btn';
    submitBtn.innerText = '確認送出';
    submitBtn.onclick = submitAnswer;
    submitContainer.appendChild(submitBtn);
    
    gameBoard.appendChild(submitContainer);
    app.appendChild(gameBoard);
}

init();
