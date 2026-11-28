import { PERSONALITIES, CUSTOM_PALETTE, RELATION_STATUS } from './config.js?v=5';
import { Character } from './character.js?v=5';

export class UIManager {
    constructor(game) {
        this.game = game;

        this.timeDisplay = document.getElementById('time-display');
        this.cameraTarget = document.getElementById('camera-target');
        this.moveBanner = document.getElementById('move-mode-banner');
        this.charSelector = document.getElementById('char-selector');
        this.noSelection = document.getElementById('no-selection');
        this.detailContent = document.getElementById('detail-content');

        this.portraitCanvas = document.getElementById('char-portrait');
        this.portraitCtx = this.portraitCanvas.getContext('2d');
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

        // 에러 원인이었던 배열 [0] 인덱스 정확히 수정!
        this.draftAppearance = {
            hairStyle: CUSTOM_PALETTE.hairStyles[0].id,
            hairColor: CUSTOM_PALETTE.hairColors[0],
            skinColor: CUSTOM_PALETTE.skinColors[0],
            outfitColor: CUSTOM_PALETTE.outfitColors[0]
        };

        this._bindActions();
        this._initCreatorModal();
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
