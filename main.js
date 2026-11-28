
import { WORLD_CONFIG } from './config.js';
import { Character } from './character.js';
import { RelationManager } from './relation.js';
import { UIManager } from './ui.js';

class PocketVillaGame {
    constructor() {
        this.canvas = document.getElementById('world-canvas');
        this.ctx = this.canvas.getContext('2d');

        this.characters = [];
        this.selectedId = null;
        this.cameraX = 0;

        // 드래그 스크롤용 변수
        this.isDragging = false;
        this.dragStartX = 0;
        this.cameraStartX = 0;

        // 게임 내 시간 (현실 1초 = 게임 5분)
        this.day = 1;
        this.hour = 8;
        this.minute = 0;
        this.tickAccumulator = 0;
        this.lastFrameTime = performance.now();

        this.relationManager = new RelationManager();
        this.ui = new UIManager(this);

        this._initWorld();
        this._bindCanvasEvents();
        this._resizeCanvas();
        window.addEventListener('resize', () => this._resizeCanvas());

        requestAnimationFrame((t) => this.loop(t));
    }

    _initWorld() {
        // 초기 테스트 입주민 4명 배치 (추후 커스터마이징 시스템과 연결)
        this.characters = [
            new Character({ id: 'c1', name: '시우', personality: 'CYNICAL', color: '#6366f1', x: 200 }),
            new Character({ id: 'c2', name: '하린', personality: 'HYPER', color: '#f43f5e', x: 420 }),
            new Character({ id: 'c3', name: '도윤', personality: 'CALM', color: '#10b981', x: 680 }),
            new Character({ id: 'c4', name: '서아', personality: 'SENSITIVE', color: '#eab308', x: 920 })
        ];

        this.ui.initCharacterTabs(this.characters);
        this.ui.addLog('포켓 빌라 관찰 시스템이 가동되었습니다.', 'sys');
    }

    _resizeCanvas() {
        const rect = this.canvas.parentElement.getBoundingClientRect();
        this.canvas.width = rect.width;
        this.canvas.height = rect.height;
    }

    _bindCanvasEvents() {
        const getClientX = (e) => e.touches ? e.touches[0].clientX : e.clientX;
        const getClientY = (e) => e.touches ? e.touches[0].clientY : e.clientY;

        const onDown = (e) => {
            this.isDragging = true;
            this.dragStartX = getClientX(e);
            this.cameraStartX = this.cameraX;
            this.downX = this.dragStartX;
            this.downY = getClientY(e);
        };

        const onMove = (e) => {
            if (!this.isDragging) return;
            const dx = getClientX(e) - this.dragStartX;
            if (Math.abs(dx) > 5) {
                // 수동 드래그 시 카메라 추적 해제
                this.selectedId = null;
                this.ui.updateSelection(null);
                this.cameraX = Math.max(0, Math.min(WORLD_CONFIG.width - this.canvas.width, this.cameraStartX - dx));
            }
        };

        const onUp = (e) => {
            if (!this.isDragging) return;
            this.isDragging = false;

            // 드래그가 아닌 짧은 터치(탭)인 경우 캐릭터 선택 판정
            const upX = e.changedTouches ? e.changedTouches[0].clientX : e.clientX;
            if (Math.abs(upX - this.downX) < 8) {
                const rect = this.canvas.getBoundingClientRect();
                const worldClickX = (upX - rect.left) + this.cameraX;
                this._handleCanvasTap(worldClickX);
            }
        };

        this.canvas.addEventListener('mousedown', onDown);
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);

        this.canvas.addEventListener('touchstart', onDown, { passive: true });
        window.addEventListener('touchmove', onMove, { passive: true });
        window.addEventListener('touchend', onUp);
    }

    _handleCanvasTap(worldX) {
        // 클릭 위치 근처 캐릭터 찾기
        const clicked = this.characters.find(c => Math.abs(c.x - worldX) < 25);
        if (clicked) {
            this.selectCharacter(clicked.id);
        }
    }

    selectCharacter(id) {
        this.selectedId = id;
        this.ui.updateSelection(id);
    }

    getSelectedCharacter() {
        return this.characters.find(c => c.id === this.selectedId) || null;
    }

    loop(now) {
        const dt = Math.min(0.1, (now - this.lastFrameTime) / 1000);
        this.lastFrameTime = now;

        this.update(dt);
        this.render();

        requestAnimationFrame((t) => this.loop(t));
    }

    update(dt) {
        // 캐릭터 업데이트
        this.characters.forEach(c => c.update(dt));

        // 근접 캐릭터 간 대화 판정
        this._checkInteractions();

        // 선택된 캐릭터가 있으면 카메라가 부드럽게 추적
        const target = this.getSelectedCharacter();
        if (target) {
            const desiredCamX = target.x - this.canvas.width / 2;
            const clampedCamX = Math.max(0, Math.min(WORLD_CONFIG.width - this.canvas.width, desiredCamX));
            this.cameraX += (clampedCamX - this.cameraX) * 5 * dt;
        }

        // 1초 단위 게임 틱 (시간 및 욕구 갱신)
        this.tickAccumulator += dt * 1000;
        if (this.tickAccumulator >= WORLD_CONFIG.tickRate) {
            this.tickAccumulator -= WORLD_CONFIG.tickRate;
            this._onGameTick();
        }
    }

    _checkInteractions() {
        for (let i = 0; i < this.characters.length; i++) {
            for (let j = i + 1; j < this.characters.length; j++) {
                const a = this.characters[i];
                const b = this.characters[j];

                if (a.state === 'TALK' || b.state === 'TALK' || a.state === 'REST' || b.state === 'REST') continue;
                if (a.cooldowns.has(b.id) || b.cooldowns.has(a.id)) continue;

                const dist = Math.abs(a.x - b.x);
                if (dist <= WORLD_CONFIG.talkDistance && Math.random() < 0.03) {
                    this._startConversation(a, b);
                }
            }
        }
    }

    _startConversation(a, b) {
        // 둘 중 한 명이 먼저 말을 검
        const [speaker, listener] = Math.random() < 0.5 ? [a, b] : [b, a];

        speaker.state = 'TALK';
        listener.state = 'TALK';
        speaker.stateTimer = 4.5;
        listener.stateTimer = 4.5;
        speaker.dir = listener.x > speaker.x ? 1 : -1;
        listener.dir = speaker.x > listener.x ? 1 : -1;

        speaker.cooldowns.set(listener.id, WORLD_CONFIG.talkCooldown);
        listener.cooldowns.set(speaker.id, WORLD_CONFIG.talkCooldown);

        // 사교 욕구 소폭 회복
        speaker.needs.social = Math.min(100, speaker.needs.social + 8);
        listener.needs.social = Math.min(100, listener.needs.social + 8);

        const result = this.relationManager.interact(speaker, listener);

        speaker.say(result.speakerText, 4);
        setTimeout(() => {
            if (listener.state === 'TALK') listener.say(result.listenerText, 3.5);
        }, 1200);

        const logType = result.deltaB > 0 ? 'good' : (result.deltaB < 0 ? 'bad' : 'normal');
        this.ui.addLog(`${speaker.name} → ${listener.name}: "${result.speakerText}" (호감 ${result.deltaB >= 0 ? '+' : ''}${result.deltaB})`, logType);
        this.ui.updateDetail();
    }

    _onGameTick() {
        this.minute += 5;
        if (this.minute >= 60) {
            this.minute = 0;
            this.hour++;
            if (this.hour >= 24) {
                this.hour = 0;
                this.day++;
            }
        }
        this.ui.updateClock(this.day, this.hour, this.minute);

        this.characters.forEach(c => c.tickNeeds());
        this.ui.updateDetail();
    }

    render() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        ctx.save();
        ctx.translate(-Math.round(this.cameraX), 0);

        // 포켓 빌라 복도 배경 그리기
        this._drawVillaBackground(ctx);

        // 입주민 캐릭터 그리기
        this.characters.forEach(c => {
            c.draw(ctx, c.id === this.selectedId);
        });

        ctx.restore();
    }

    _drawVillaBackground(ctx) {
        const groundY = WORLD_CONFIG.groundY;

        // 벽면
        ctx.fillStyle = '#27272a';
        ctx.fillRect(0, 0, WORLD_CONFIG.width, groundY);

        // 벽지 띠
        ctx.fillStyle = '#3f3f46';
        ctx.fillRect(0, groundY - 60, WORLD_CONFIG.width, 4);

        // 일정 간격으로 방문과 창문 배치 (빌라 복도 느낌)
        for (let x = 80; x < WORLD_CONFIG.width - 80; x += 260) {
            // 방문
            ctx.fillStyle = '#52525b';
            ctx.fillRect(x, groundY - 95, 54, 95);
            ctx.fillStyle = '#71717a';
            ctx.fillRect(x + 6, groundY - 89, 42, 83);
            // 문손잡이
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(x + 40, groundY - 48, 5, 5);

            // 복도 창문
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(x + 110, groundY - 110, 70, 50);
            ctx.strokeStyle = '#71717a';
            ctx.lineWidth = 3;
            ctx.strokeRect(x + 110, groundY - 110, 70, 50);
        }

        // 바닥 (나무 마루 느낌)
        ctx.fillStyle = '#451a03';
        ctx.fillRect(0, groundY, WORLD_CONFIG.width, this.canvas.height - groundY);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(0, groundY, WORLD_CONFIG.width, 6);
    }
}

window.addEventListener('DOMContentLoaded', () => {
    new PocketVillaGame();
});
