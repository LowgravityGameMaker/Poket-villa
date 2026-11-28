import { WORLD_CONFIG, PERSONALITIES } from './config.js?v=4';

export class Character {
    constructor({ id, name, personality, appearance, x }) {
        this.id = id;
        this.name = name;
        this.personality = personality;

        // 커스텀 외형 데이터
        this.appearance = appearance || {
            hairStyle: 'SHORT',
            hairColor: '#18181b',
            skinColor: '#fde68a',
            outfitColor: '#6366f1'
        };
        this.color = this.appearance.outfitColor; // 탭 인디케이터용 대표색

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

        if (this.targetX !== null) {
            ctx.fillStyle = '#3b82f6';
            ctx.fillRect(this.targetX - 8, this.y - 2, 16, 4);
            ctx.fillStyle = '#93c5fd';
            ctx.fillRect(this.targetX - 2, this.y - 12, 4, 10);
        }

        if (isSelected) {
            ctx.fillStyle = '#60a5fa';
            ctx.beginPath();
            ctx.moveTo(this.x, drawY - 12);
            ctx.lineTo(this.x - 6, drawY - 20);
            ctx.lineTo(this.x + 6, drawY - 20);
            ctx.fill();
        }

        // 그림자
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(drawX + 2, this.y - 3, this.width - 4, 5);

        // 파츠별 도트 캐릭터 그리기
        Character.drawSprite(ctx, drawX, drawY, this.appearance, this.dir, this.state === 'REST');

        // 이름표
        ctx.fillStyle = '#e4e4e7';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(this.name, this.x, this.y + 13);

        if (this.speechBubble) {
            this._drawSpeechBubble(ctx, this.x, drawY - 24, this.speechBubble);
        }
    }

    // 정적 도트 스프라이트 렌더러 (월드, 상태창 초상화, 커스텀 미리보기 공용)
    static drawSprite(ctx, drawX, drawY, app, dir = 1, isResting = false) {
        // 1. 장발 뒷머리 레이어
        if (app.hairStyle === 'LONG') {
            ctx.fillStyle = app.hairColor;
            ctx.fillRect(drawX + 2, drawY + 4, 20, 22);
        }

        // 2. 다리/신발
        ctx.fillStyle = '#27272a';
        ctx.fillRect(drawX + 6, drawY + 30, 5, 6);
        ctx.fillRect(drawX + 13, drawY + 30, 5, 6);

        // 3. 의상 (상의)
        ctx.fillStyle = app.outfitColor;
        ctx.fillRect(drawX + 4, drawY + 16, 16, 14);

        // 4. 얼굴 (피부 톤)
        ctx.fillStyle = app.skinColor;
        ctx.fillRect(drawX + 4, drawY + 2, 16, 14);

        // 5. 눈
        ctx.fillStyle = '#18181b';
        const eyeOffset = dir === 1 ? 12 : 6;
        if (isResting) {
            ctx.fillRect(drawX + eyeOffset, drawY + 9, 4, 2);
        } else {
            ctx.fillRect(drawX + eyeOffset, drawY + 7, 3, 4);
        }

        // 6. 헤어 스타일 앞/윗머리 레이어
        ctx.fillStyle = app.hairColor;
        ctx.fillRect(drawX + 3, drawY, 18, 5); // 윗머리 공통

        if (app.hairStyle === 'SHORT') {
            const sideX = dir === 1 ? drawX + 3 : drawX + 17;
            ctx.fillRect(sideX, drawY + 4, 4, 7);
        } else if (app.hairStyle === 'BOB') {
            ctx.fillRect(drawX + 2, drawY + 4, 4, 12);
            ctx.fillRect(drawX + 18, drawY + 4, 4, 12);
        } else if (app.hairStyle === 'LONG') {
            ctx.fillRect(drawX + 3, drawY + 4, 3, 14);
            ctx.fillRect(drawX + 18, drawY + 4, 3, 14);
        } else if (app.hairStyle === 'SPIKY') {
            ctx.fillRect(drawX + 5, drawY - 3, 3, 3);
            ctx.fillRect(drawX + 11, drawY - 4, 3, 4);
            ctx.fillRect(drawX + 16, drawY - 2, 3, 2);
        }
    }

    _drawSpeechBubble(ctx, x, y, text) {
        ctx.font = '11px sans-serif';
        const maxLineWidth = 140;
        const lineHeight = 14;
        const paddingX = 8;
        const paddingY = 6;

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

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 2;
        ctx.strokeRect(boxX, boxY, boxW, boxH);

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(x - 3), boxY + boxH, 6, 4);

        ctx.fillStyle = '#18181b';
        ctx.textAlign = 'center';
        lines.forEach((line, idx) => {
            ctx.fillText(line, x, boxY + paddingY + (idx + 1) * lineHeight - 3);
        });
    }
}
