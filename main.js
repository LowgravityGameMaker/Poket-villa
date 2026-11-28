import { WORLD_CONFIG } from './config.js?v=2';
import { Character } from './character.js?v=2';
import { RelationManager } from './relation.js?v=2';
import { UIManager } from './ui.js?v=2';

class PocketVillaGame {
    constructor() {
        this.canvas = document.getElementById('world-canvas');
        this.ctx = this.canvas.getContext('2d');

        this.characters = [];
        this.selectedId = null;
        this.cameraX = 0;
        this.isMoveMode = false;

        this.isDragging = false;
        this.dragStartX = 0;
        this.cameraStartX = 0;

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

    toggleMoveMode(forceState = null) {
        this.isMoveMode = forceState !== null ? forceState : !this.isMoveMode;
        this.ui.setMoveModeUI(this.isMoveMode);
    }

    _bindCanvasEvents() {
        const getClientX = (e) => e.touches ? e.touches.clientX : e.clientX;

        const onDown = (e) => {
            this.isDragging = true;
            this.dragStartX = getClientX(e);
            this.cameraStartX = this.cameraX;
            this.downX = this.dragStartX;
        };

        const onMove = (e) => {
            if (!this.isDragging) return;
            const dx = getClientX(e) - this.dragStartX;
            if (Math.abs(dx) > 6) {
                if (!this.isMoveMode) {
                    this.selectedId = null;
                    this.ui.updateSelection(null);
                }
                this.cameraX = Math.max(0, Math.min(WORLD_CONFIG.width - this.canvas.width, this.cameraStartX - dx));
            }
        };

        const onUp = (e) => {
            if (!this.isDragging) return;
            this.isDragging = false;

            const upX = e.changedTouches ? e.changedTouches.clientX : e.clientX;
            if (Math.abs(upX - this.downX) < 8) {
                const rect = this.canvas.getBoundingClientRect();
                const worldClickX = Math.round((upX - rect.left) + this.cameraX);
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
        // 강제 이동 모드일 경우 해당 위치로 즉시 이동 명령
        if (this.isMoveMode) {
            const char = this.getSelectedCharacter();
            if (char) {
                char.forceMoveTo(worldX);
                this.ui.addLog(`[관리자] ${char.name}을(를) 복도 ${worldX}m 지점으로 이동시켰습니다.`, 'sys');
                this.ui.updateDetail();
            }
            this.toggleMoveMode(false);
            return;
        }

        const clicked = this.characters.find(c => Math.abs(c.x - worldX) < 25);
        if (clicked) {
            this.selectCharacter(clicked.id);
        }
    }

    selectCharacter(id) {
        this.toggleMoveMode(false);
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
        this.characters.forEach(c => c.update(dt));
        this._checkInteractions();

        // 이동 모드 중에는 카메라가 강제 고정되지 않아 원하는 곳을 스크롤해 찍을 수 있음
        const target = this.getSelectedCharacter();
        if (target && !this.isMoveMode) {
            const desiredCamX = target.x - this.canvas.width / 2;
            const clampedCamX = Math.max(0, Math.min(WORLD_CONFIG.width - this.canvas.width, desiredCamX));
            this.cameraX += (clampedCamX - this.cameraX) * 5 * dt;
        }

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
                if (dist <= WORLD_CONFIG.talkDistance && Math.random() < 0.035) {
                    this._startConversation(a, b);
                }
            }
        }
    }

    _startConversation(a, b) {
        const [speaker, listener] = Math.random() < 0.5 ? [a, b] : [b, a];

        speaker.state = 'TALK';
        listener.state = 'TALK';
        speaker.stateTimer = 4.5;
        listener.stateTimer = 4.5;
        speaker.dir = listener.x > speaker.x ? 1 : -1;
        listener.dir = speaker.x > listener.x ? 1 : -1;

        speaker.cooldowns.set(listener.id, WORLD_CONFIG.talkCooldown);
        listener.cooldowns.set(speaker.id, WORLD_CONFIG.talkCooldown);

        speaker.needs.social = Math.min(100, speaker.needs.social + 8);
        listener.needs.social = Math.min(100, listener.needs.social + 8);

        const result = this.relationManager.interact(speaker, listener);

        speaker.say(result.speakerText, 4.2);
        setTimeout(() => {
            if (listener.state === 'TALK') listener.say(result.listenerText, 3.8);
        }, 1200);

        const logType = result.deltaB > 0 ? 'good' : (result.deltaB < 0 ? 'bad' : 'normal');
        this.ui.addLog(`${speaker.name} -> ${listener.name}: "${result.speakerText}" (호감 ${result.deltaB >= 0 ? '+' : ''}${result.deltaB})`, logType);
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

        this._drawVillaBackground(ctx);

        this.characters.forEach(c => {
            c.draw(ctx, c.id === this.selectedId);
        });

        ctx.restore();
    }

    _drawVillaBackground(ctx) {
        const groundY = WORLD_CONFIG.groundY;

        ctx.fillStyle = '#27272a';
        ctx.fillRect(0, 0, WORLD_CONFIG.width, groundY);

        ctx.fillStyle = '#3f3f46';
        ctx.fillRect(0, groundY - 60, WORLD_CONFIG.width, 4);

        for (let x = 80; x < WORLD_CONFIG.width - 80; x += 260) {
            // 방문 및 호수 표시
            ctx.fillStyle = '#52525b';
            ctx.fillRect(x, groundY - 95, 54, 95);
            ctx.fillStyle = '#71717a';
            ctx.fillRect(x + 6, groundY - 89, 42, 83);
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(x + 40, groundY - 48, 5, 5);

            // 창문
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(x + 110, groundY - 110, 70, 50);
            ctx.strokeStyle = '#71717a';
            ctx.lineWidth = 3;
            ctx.strokeRect(x + 110, groundY - 110, 70, 50);
        }

        // 바닥 및 거리 눈금
        ctx.fillStyle = '#451a03';
        ctx.fillRect(0, groundY, WORLD_CONFIG.width, this.canvas.height - groundY);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(0, groundY, WORLD_CONFIG.width, 6);

        ctx.fillStyle = '#a1a1aa';
        ctx.font = '9px monospace';
        ctx.textAlign = 'center';
        for (let m = 100; m < WORLD_CONFIG.width; m += 200) {
            ctx.fillText(`${m}m`, m, groundY + 26);
        }
    }
}

window.addEventListener('DOMContentLoaded', () => {
    new PocketVillaGame();
});
