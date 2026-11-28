import { PERSONALITIES } from './config.js';

export class UIManager {
    constructor(game) {
        this.game = game;

        this.timeDisplay = document.getElementById('time-display');
        this.cameraTarget = document.getElementById('camera-target');
        this.moveBanner = document.getElementById('move-mode-banner');
        this.charSelector = document.getElementById('char-selector');
        this.noSelection = document.getElementById('no-selection');
        this.detailContent = document.getElementById('detail-content');

        this.charAvatarBox = document.getElementById('char-avatar-box');
        this.charName = document.getElementById('char-name');
        this.charPersonalityTag = document.getElementById('char-personality-tag');
        this.charDesc = document.getElementById('char-desc');
        this.charState = document.getElementById('char-state');

        this.btnMove = document.getElementById('btn-move');

        this.bars = {
            hunger: { fill: document.getElementById('bar-hunger'), val: document.getElementById('val-hunger') },
            energy: { fill: document.getElementById('bar-energy'), val: document.getElementById('val-energy') },
            social: { fill: document.getElementById('bar-social'), val: document.getElementById('val-social') },
            stress: { fill: document.getElementById('bar-stress'), val: document.getElementById('val-stress') }
        };

        this.relationList = document.getElementById('relation-list');
        this.logList = document.getElementById('log-list');
        this.logContainer = document.getElementById('log-container');

        this._bindActions();
    }

    initCharacterTabs(characters) {
        this.charSelector.innerHTML = '';
        characters.forEach(char => {
            const btn = document.createElement('button');
            btn.className = 'char-tab';
            btn.dataset.id = char.id;
            btn.innerHTML = `<span class="dot-indicator" style="background:${char.color}"></span><span>${char.name}</span>`;
            btn.addEventListener('click', () => this.game.selectCharacter(char.id));
            this.charSelector.appendChild(btn);
        });
    }

    setMoveModeUI(active) {
        this.btnMove.classList.toggle('active-mode', active);
        this.moveBanner.classList.toggle('hidden', !active);
    }

    _bindActions() {
        // 위치 지정 강제 이동 토글
        this.btnMove.addEventListener('click', () => {
            const char = this.game.getSelectedCharacter();
            if (!char) return;
            this.game.toggleMoveMode();
        });

        document.getElementById('btn-gift').addEventListener('click', () => {
            const char = this.game.getSelectedCharacter();
            if (!char) return;
            char.needs.hunger = Math.min(100, char.needs.hunger + 30);
            char.needs.stress = Math.min(100, char.needs.stress + 10);
            char.say("복도에 맛있는 간식이 있네!", 3);
            this.addLog(`[관리자] ${char.name} 근처에 간식을 배치했습니다.`, 'good');
            this.updateDetail();
        });

        document.getElementById('btn-intro').addEventListener('click', () => {
            const char = this.game.getSelectedCharacter();
            if (!char) return;
            const others = this.game.characters.filter(c => c.id !== char.id);
            if (others.length === 0) return;
            const target = others[Math.floor(Math.random() * others.length)];
            const destX = Math.round(target.x + (Math.random() < 0.5 ? -28 : 28));
            char.forceMoveTo(destX);
            this.addLog(`[관리자] ${char.name}의 동선을 ${target.name} 근처(${destX}m)로 유도했습니다.`, 'sys');
        });
    }

    updateSelection(selectedId) {
        document.querySelectorAll('.char-tab').forEach(tab => {
            tab.classList.toggle('active', tab.dataset.id === selectedId);
        });

        if (!selectedId) {
            this.noSelection.classList.remove('hidden');
            this.detailContent.classList.add('hidden');
            this.cameraTarget.textContent = '시점: 자유';
            return;
        }

        const char = this.game.getSelectedCharacter();
        this.noSelection.classList.add('hidden');
        this.detailContent.classList.remove('hidden');
        this.cameraTarget.textContent = `시점: ${char.name} 추적`;
        this.updateDetail();
    }

    updateDetail() {
        const char = this.game.getSelectedCharacter();
        if (!char) return;

        const pInfo = PERSONALITIES[char.personality];
        this.charAvatarBox.style.backgroundColor = char.color;
        this.charName.textContent = char.name;
        this.charPersonalityTag.textContent = pInfo.name;
        this.charDesc.textContent = pInfo.desc;
        this.charState.textContent = char.getStateLabel();

        for (const [key, obj] of Object.entries(this.bars)) {
            const val = Math.round(char.needs[key]);
            obj.val.textContent = val;
            obj.fill.style.width = `${val}%`;
            obj.fill.style.backgroundColor = val < 25 ? '#ef4444' : (val < 50 ? '#f59e0b' : '#10b981');
        }

        this.relationList.innerHTML = '';
        this.game.characters.forEach(other => {
            if (other.id === char.id) return;
            this.game.relationManager.initPair(char, other);
            const rel = this.game.relationManager.getRelation(char.id, other.id);
            const tier = this.game.relationManager.getTierLabel(rel.score);

            const borderCol = rel.score >= 15 ? '#10b981' : (rel.score <= -15 ? '#ef4444' : '#52525b');
            const li = document.createElement('li');
            li.className = 'rel-item';
            li.style.borderLeftColor = borderCol;
            li.innerHTML = `
                <div class="rel-top">
                    <span>대상: ${other.name}</span>
                    <span>${tier} (${rel.score > 0 ? '+' : ''}${rel.score})</span>
                </div>
                <div class="rel-thought">"${rel.thought}"</div>
            `;
            this.relationList.appendChild(li);
        });
    }

    updateClock(day, hour, minute) {
        const hh = String(hour).padStart(2, '0');
        const mm = String(minute).padStart(2, '0');
        this.timeDisplay.textContent = `DAY ${day} | ${hh}:${mm}`;
    }

    addLog(message, type = 'normal') {
        const div = document.createElement('div');
        div.className = `log-entry log-${type}`;
        div.textContent = message;
        this.logList.appendChild(div);

        if (this.logList.children.length > 50) {
            this.logList.removeChild(this.logList.firstChild);
        }
        this.logContainer.scrollTop = this.logContainer.scrollHeight;
    }
}
