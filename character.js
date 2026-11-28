import { WORLD_CONFIG, PERSONALITIES } from './config.js';

export class Character {
    constructor({ id, name, personality, color, x }) {
        this.id = id;
        this.name = name;
        this.personality = personality;
        this.color = color;

        this.x = x;
        this.y = WORLD_CONFIG.groundY;
        this.width = 24;
        this.height = 36;
        this.dir = 1;
        this.speed = personality === 'HYPER' ? 55 : (personality === 'CALM' ? 30 : 40);

        this.state = 'WALK';
        this.stateTimer = 2 + Math.random() * 3;
        this.targetX = null;

        this.needs = {
            hunger: 75 + Math.random() * 20,
            energy: 80 + Math.random() * 20,
            social: 70 + Math.random() * 20,
            stress: 85 + Math.random() * 15
        };

        this.speechBubble = null;
        this.speechTimer = 0;
        this.cooldowns = new Map();
    }

    getStateLabel() {
        if (this.targetX !== null) return '지정 위치 이동 중';
        const map = {
            IDLE: '대기 중',
            WALK: '복도 산책 중',
            TALK: '대화 중',
            REST: '휴식 중'
        };
        return map[this.state] || '대기 중';
    }

    say(text, duration = 4) {
        this.speechBubble = text;
        this.speechTimer = duration;
    }

    forceMoveTo(targetX) {
        this.targetX = Math.round(Math.max(30, Math.min(WORLD_CONFIG.width - 30, targetX)));
        this.state = 'WALK';
        this.stateTimer = 15;
        this.say("저쪽으로 가봐야겠다.", 2.2);
    }

    update(dt) {
        if (this.speechTimer > 0) {
            this.speechTimer -= dt;
            if (this.speechTimer <= 0) this.speechBubble = null;
        }

        for (const [otherId, time] of this.cooldowns.entries()) {
            if (time - dt <= 0) this.cooldowns.delete(otherId);
            else this.cooldowns.set(otherId, time - dt);
        }

        if (this.state === 'TALK') {
            this.stateTimer -= dt;
            if (this.stateTimer <= 0) {
                this.state = 'IDLE';
                this.stateTimer = 1.5;
            }
            return;
        }

        if (this.targetX !== null) {
            const diff = this.targetX - this.x;
            if (Math.abs(diff) < 4) {
                this.x = this.targetX;
                this.targetX = null;
                this.state = 'IDLE';
                this.stateTimer = 2.5;
            } else {
                this.dir = diff > 0 ? 1 : -1;
                this.x += this.dir * (this.speed * 1.35) * dt;
            }
            return;
        }

        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
            this._pickNextAction();
        }

        if (this.state === 'WALK') {
            this.x += this.dir * this.speed * dt;
            if (this.x < 30) {
                this.x = 30;
                this.dir = 1;
            } else if (this.x > WORLD_CONFIG.width - 30) {
                this.x = WORLD_CONFIG.width - 30;
                this.dir = -1;
            }
        }
    }

    _pickNextAction() {
        if (this.needs.energy < 30 && Math.random() < 0.6) {
            this.state = 'REST';
            this.stateTimer = 4 + Math.random() * 3;
            return;
        }

        const rand = Math.random();
        if (rand < 0.55) {
            this.state = 'WALK';
            this.dir = Math.random() < 0.5 ? 1 : -1;
            this.stateTimer = 2 + Math.random() * 4;
        } else {
            this.state = 'IDLE';
            this.stateTimer = 1.5 + Math.random() * 2.5;
        }
    }

    tickNeeds() {
        const p = PERSONALITIES[this.personality];
        this.needs.hunger = Math.max(0, this.needs.hunger - 0.5);
        this.needs.social = Math.max(0, this.needs.social - p.socialDecay);

        if (this.state === 'REST') {
            this.needs.energy = Math.min(100, this.needs.energy + 2.5);
            this.needs.stress = Math.min(100, this.needs.stress + 1.0);
        } else {
            this.needs.energy = Math.max(0, this.needs.energy - 0.4);
        }

        if (this.needs.hunger < 20 || this.needs.energy < 20) {
            this.needs.stress = Math.max(0, this.needs.stress - 0.8);
        }
    }

    draw(ctx, isSelected) {
        const drawX = Math.round(this.x - this.width / 2);
        const drawY = Math.round(this.y - this.height);

        // 강제 이동 목표 지점 마커 표시
        if (this.targetX !== null) {
            ctx.fillStyle = '#3b82f6';
            ctx.fillRect(this.targetX - 8, this.y - 2, 16, 4);
            ctx.fillStyle = '#93c5fd';
            ctx.fillRect(this.targetX - 2, this.y - 12, 4, 10);
        }

        // 선택 표시 화살표
        if (isSelected) {
            ctx.fillStyle = '#60a5fa';
            ctx.beginPath();
            ctx.moveTo(this.x, drawY - 10);
            ctx.lineTo(this.x - 6, drawY - 18);
            ctx.lineTo(this.x + 6, drawY - 18);
            ctx.fill();
        }

        // 그림자
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(drawX + 2, this.y - 3, this.width - 4, 5);

        // 몸통
        ctx.fillStyle = this.color;
        ctx.fillRect(drawX + 4, drawY + 14, 16, 18);

        // 머리
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(drawX + 4, drawY, 16, 14);

        // 눈
        ctx.fillStyle = '#18181b';
        const eyeOffset = this.dir === 1 ? 12 : 6;
        if (this.state === 'REST') {
            ctx.fillRect(drawX + eyeOffset, drawY + 7, 4, 2);
        } else {
            ctx.fillRect(drawX + eyeOffset, drawY + 5, 3, 4);
        }

        // 이름표
        ctx.fillStyle = '#e4e4e7';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(this.name, this.x, this.y + 13);

        // 자동 줄바꿈 말풍선
        if (this.speechBubble) {
            this._drawSpeechBubble(ctx, this.x, drawY - 22, this.speechBubble);
        }
    }

    _drawSpeechBubble(ctx, x, y, text) {
        ctx.font = '11px sans-serif';
        const maxLineWidth = 140;
        const lineHeight = 14;
        const paddingX = 8;
        const paddingY = 6;

        // 글자 단위 줄바꿈 계산 (절대 잘리지 않음)
        const lines = [];
        let currentLine = '';
        for (const char of text) {
            const testLine = currentLine + char;
            if (ctx.measureText(testLine).width > maxLineWidth && currentLine.length > 0) {
                lines.push(currentLine);
                currentLine = char;
            } else {
                currentLine = testLine;
            }
        }
        if (currentLine) lines.push(currentLine);

        const widestLine = Math.max(...lines.map(l => ctx.measureText(l).width));
        const boxW = Math.max(44, widestLine + paddingX * 2);
        const boxH = lines.length * lineHeight + paddingY * 2;
        const boxX = Math.round(x - boxW / 2);
        const boxY = Math.round(y - boxH);

        // 말풍선 배경 및 테두리
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 2;
        ctx.strokeRect(boxX, boxY, boxW, boxH);

        // 말풍선 꼬리
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(x - 3), boxY + boxH, 6, 4);

        // 텍스트 출력
        ctx.fillStyle = '#18181b';
        ctx.textAlign = 'center';
        lines.forEach((line, idx) => {
            ctx.fillText(line, x, boxY + paddingY + (idx + 1) * lineHeight - 3);
        });
    }
}
