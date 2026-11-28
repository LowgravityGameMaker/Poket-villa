
import { PERSONALITIES } from './config.js';

export class UIManager {
    constructor(game) {
        this.game = game;

        // DOM 요소 캐싱
        this.timeDisplay = document.getElementById('time-display');
        this.cameraTarget = document.getElementById('camera-target');
        this.charSelector = document.getElementById('char-selector');
        this.noSelection = document.getElementById('no-selection');
        this.detailContent = document.getElementById('detail-content');

        this.charName = document.getElementById('char-name');
        this.charTrait = document.getElementById('char-trait');
        this.charState = document.getElementById('char-state');

        this.bars = {
            hunger: document.getElementById('bar-hunger'),
            energy: document.getElementById('bar-energy'),
            social: document.getElementById('bar-social'),
            stress: document.getElementById('bar-stress')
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
            btn.textContent = char.name;
            btn.dataset.id = char.id;
            btn.addEventListener('click', () => this.game.selectCharacter(char.id));
            this.charSelector.appendChild(btn);
        });
    }

    _bindActions() {
        // 관리자 개입 버튼 3종
        document.getElementById('btn-move').addEventListener('click', () => {
            const char = this.game.getSelectedCharacter();
            if (!char) return;
            const randomX = 100 + Math.random() * 1000;
            char.forceMoveTo(randomX);
            this.addLog(`[관리자] ${char.name}에게 복도 이동을 유도했습니다.`, 'sys');
        });

        document.getElementById('btn-gift').addEventListener('click', () => {
            const char = this.game.getSelectedCharacter();
            if (!char) return;
            char.needs.hunger = Math.min(100, char.needs.hunger + 30);
            char.needs.stress = Math.min(100, char.needs.stress + 10);
            char.say("오, 복도에 맛있는 간식이 떨어져 있네!", 3);
            this.addLog(`[관리자] ${char.name} 근처에 간식을 배치했습니다. (배고픔/평온 회복)`, 'good');
            this.updateDetail();
        });

        document.getElementById('btn-intro').addEventListener('click', () => {
            const char = this.game.getSelectedCharacter();
            if (!char) return;
            const others = this.game.characters.filter(c => c.id !== char.id);
            if (others.length === 0) return;
            const target = others[Math.floor(Math.random() * others.length)];
            char.forceMoveTo(target.x + (Math.random() < 0.5 ? -25 : 25));
            this.addLog(`[관리자] ${char.name}의 동선을 ${target.name} 쪽으로 유도했습니다.`, 'sys');
        });
    }

    updateSelection(selectedId) {
        // 탭 활성화 표시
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
        this.charName.textContent = char.name;
        this.charTrait.textContent = `${pInfo.name} · ${pInfo.desc}`;
        this.charState.textContent = char.getStateLabel();

        // 욕구 게이지 업데이트
        for (const [key, el] of Object.entries(this.bars)) {
            const val = Math.round(char.needs[key]);
            el.style.width = `${val}%`;
            el.style.backgroundColor = val < 25 ? '#ef4444' : (val < 50 ? '#f59e0b' : '#10b981');
        }

        // 단방향 인간관계 리스트 업데이트
        this.relationList.innerHTML = '';
        this.game.characters.forEach(other => {
            if (other.id === char.id) return;
            this.game.relationManager.initPair(char, other);
            const rel = this.game.relationManager.getRelation(char.id, other.id);
            const tier = this.game.relationManager.getTierLabel(rel.score);

            const li = document.createElement('li');
            li.innerHTML = `<strong>→ ${other.name}</strong> [${tier} / ${rel.score}점] : <span style="color:#a1a1aa">"${rel.thought}"</span>`;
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

        // 로그가 너무 많이 쌓이면 오래된 것 제거
        if (this.logList.children.length > 50) {
            this.logList.removeChild(this.logList.firstChild);
        }
        this.logContainer.scrollTop = this.logContainer.scrollHeight;
    }
}
